/**
 * Live Adaptive Presentation System
 *
 * During a presentation, the presenter captures audience inputs
 * (requirements, constraints, preferences). Downstream slides
 * regenerate in real-time using Claude AI to reflect those inputs.
 *
 * Example flow:
 * 1. Slide 3: Presenter asks "What's your target RPO/RTO?"
 * 2. Customer says "RPO: 1 hour, RTO: 15 minutes"
 * 3. Presenter types it into the Live Input block
 * 4. Slides 6-10 regenerate: architecture, sizing, pricing adapt
 * 5. By slide 6, the topology already reflects the customer's needs
 *
 * Components:
 * - LiveInputBlock: captures audience data during presentation
 * - LiveVariableContext: stores variables across the deck
 * - AdaptiveBlock: a block that regenerates when variables change
 */

import { invokeSignedIn } from "@/lib/supabase-function-client";
import { useProGate } from "@/hooks/use-pro-gate";
import { useState, useCallback, useRef, createContext, useContext } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import {
  Zap, Loader2, Check, Variable, RefreshCw, Sparkles,
  MessageSquare, ArrowRight
} from "lucide-react";

/* ── Variable Context ───────────────────────────────────── */

interface LiveVariable {
  key: string;
  label: string;
  value: string;
  type: "text" | "number" | "select";
  options?: string[];
  updatedAt: number;
}

interface LiveVariableContextType {
  variables: Record<string, LiveVariable>;
  setVariable: (key: string, value: string) => void;
  getVariable: (key: string) => string;
}

export const LiveVariableContext = createContext<LiveVariableContextType>({
  variables: {},
  setVariable: () => {},
  getVariable: () => "",
});

export function LiveVariableProvider({ children }: { children: React.ReactNode }) {
  const [variables, setVariables] = useState<Record<string, LiveVariable>>({});

  const setVariable = useCallback((key: string, value: string) => {
    setVariables(prev => ({
      ...prev,
      [key]: { ...prev[key], key, value, updatedAt: Date.now() },
    }));
  }, []);

  const getVariable = useCallback((key: string) => {
    return variables[key]?.value || "";
  }, [variables]);

  return (
    <LiveVariableContext.Provider value={{ variables, setVariable, getVariable }}>
      {children}
    </LiveVariableContext.Provider>
  );
}

/* ── Live Input Block ───────────────────────────────────── */

export interface LiveInputPayload {
  title?: string;
  description?: string;
  inputs: {
    key: string;
    label: string;
    type: "text" | "number" | "select";
    placeholder?: string;
    options?: string[];
    unit?: string;
  }[];
}

export function LiveInputBlock({ payload }: { payload: LiveInputPayload }) {
  const { title = "Live Input", description, inputs = [] } = payload;
  const { setVariable, variables } = useContext(LiveVariableContext);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="w-full rounded-xl border-2 border-amber-500/30 bg-amber-500/[0.03] p-5 space-y-4">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
          <Zap className="h-4 w-4 text-amber-500" />
        </div>
        <div>
          <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block">Live Input</span>
          <p className="text-base font-bold">{title}</p>
        </div>
      </div>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}

      <div className="space-y-3">
        {inputs.map(input => (
          <div key={input.key} className="space-y-1.5">
            <label className="text-sm font-semibold">{input.label}</label>
            {input.type === "select" && input.options ? (
              <div className="flex flex-wrap gap-2">
                {input.options.map(opt => (
                  <button key={opt} onClick={() => setVariable(input.key, opt)}
                    className={cn("px-3 py-2 rounded-lg border text-sm font-medium transition-all active:scale-95",
                      variables[input.key]?.value === opt ? "border-amber-500 bg-amber-500/10 text-amber-600" : "border-border/50 hover:border-amber-500/30")}>
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type={input.type === "number" ? "number" : "text"}
                  placeholder={input.placeholder || ""}
                  value={variables[input.key]?.value || ""}
                  onChange={e => setVariable(input.key, e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-border/50 bg-background text-sm outline-none focus:border-amber-500/50 transition-colors"
                />
                {input.unit && <span className="text-xs text-muted-foreground shrink-0">{input.unit}</span>}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 pt-2">
        <Button size="sm" className="gap-1.5 bg-amber-500 hover:bg-amber-600 text-white" onClick={handleSave}>
          {saved ? <Check className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
          {saved ? "Saved" : "Apply to remaining slides"}
        </Button>
        <p className="text-[10px] text-muted-foreground">Downstream slides will adapt to these inputs</p>
      </div>
    </div>
  );
}

/* ── Adaptive Block ─────────────────────────────────────── */

export interface AdaptiveBlockPayload {
  title?: string;
  basePrompt: string;
  variableKeys: string[];
  generatedContent?: string;
}

export function AdaptiveBlock({ payload }: { payload: AdaptiveBlockPayload }) {
  const { title, basePrompt, variableKeys = [], generatedContent } = payload;
  const { variables, getVariable } = useContext(LiveVariableContext);
  const [content, setContent] = useState(generatedContent || "");
  const [generating, setGenerating] = useState(false);
  const [lastGenerated, setLastGenerated] = useState(0);
  const { allowPro } = useProGate();

  // Check if any referenced variables have been updated since last generation
  const hasUpdates = variableKeys.some(key => {
    const v = variables[key];
    return v && v.updatedAt > lastGenerated;
  });

  const regenerate = async () => {
    if (!allowPro("Adaptive slides")) return;
    setGenerating(true);
    try {
      // Build context from variables
      const context = variableKeys
        .map(key => `${key}: ${getVariable(key) || "(not set)"}`)
        .join("\n");

      const { data, error } = await invokeSignedIn("generate-outline", {
        body: {
          topic: "Adaptive slide content",
          purpose: "live",
          prompt: `Based on these live inputs from the audience:\n\n${context}\n\n${basePrompt}\n\nGenerate concise, specific content. Use actual numbers from the inputs. No placeholder text. Be direct and actionable.`,
          tone: "executive",
          cardsCount: 1,
        },
      });

      if (error) throw error;

      const outline = data?.outline;
      if (outline?.sections) {
        const text = outline.sections.map((s: any) =>
          `**${s.heading}**\n${s.bullets?.join('\n') || s.description || ''}`
        ).join('\n\n');
        setContent(text);
      }
      setLastGenerated(Date.now());
    } catch (err) {
      console.error("Adaptive block generation failed:", err);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className={cn("w-full rounded-xl border p-5 space-y-3 transition-all",
      hasUpdates ? "border-amber-500/40 bg-amber-500/[0.02]" : "border-border/50 bg-card/30")}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className={cn("h-4 w-4", hasUpdates ? "text-amber-500" : "text-accent")} />
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            {hasUpdates ? "New inputs available" : "Adaptive content"}
          </span>
        </div>
        <Button variant="ghost" size="sm" className={cn("text-xs gap-1.5", hasUpdates && "text-amber-500")}
          onClick={regenerate} disabled={generating}>
          {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          {generating ? "Adapting..." : hasUpdates ? "Adapt now" : "Regenerate"}
        </Button>
      </div>

      {title && <h3 className="text-base font-bold">{title}</h3>}

      {content ? (
        <div className="space-y-2">
          {content.split('\n').map((line, i) => {
            if (line.startsWith('**') && line.endsWith('**')) return <p key={i} className="text-sm font-bold mt-3">{line.replace(/\*\*/g, '')}</p>;
            if (line.startsWith('- ') || line.startsWith('* ')) return <p key={i} className="text-sm text-muted-foreground pl-4">{line.replace(/^[-*] /, '• ')}</p>;
            if (line.trim() === '') return <div key={i} className="h-1" />;
            return <p key={i} className="text-sm">{line}</p>;
          })}
        </div>
      ) : (
        <div className="text-center py-6 space-y-2">
          <p className="text-sm text-muted-foreground">This slide adapts based on audience inputs.</p>
          <p className="text-xs text-muted-foreground">
            Waiting for: {variableKeys.map(k => <span key={k} className="font-mono text-amber-500 mx-1">{k}</span>)}
          </p>
          {variableKeys.some(k => getVariable(k)) && (
            <Button size="sm" className="gap-1.5 mt-2" onClick={regenerate}>
              <Sparkles className="h-3.5 w-3.5" /> Generate now
            </Button>
          )}
        </div>
      )}

      {/* Variable references */}
      {variableKeys.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border/30">
          {variableKeys.map(key => {
            const val = getVariable(key);
            return (
              <span key={key} className={cn("text-[9px] px-2 py-0.5 rounded-full border",
                val ? "border-amber-500/30 bg-amber-500/5 text-amber-600" : "border-border/30 text-muted-foreground")}>
                {key}: {val || "pending"}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Phase 2: Voice-Triggered Adaptation ───────────────── */

/**
 * VoiceInputBlock — listens to the presenter's speech via the
 * browser's Web Speech API. When it detects key parameters
 * (RPO, RTO, budget, headcount, etc.), it auto-fills the
 * LiveVariable context. Downstream AdaptiveBlocks then regenerate.
 *
 * How it works:
 * 1. Presenter clicks "Start Listening"
 * 2. Browser captures speech in real-time
 * 3. Transcript is shown as rolling text
 * 4. AI extracts key-value pairs from the transcript
 * 5. Variables are set in context → downstream slides adapt
 */

export interface VoiceInputPayload {
  title?: string;
  description?: string;
  /** Variable keys to listen for — AI will extract these from speech */
  targetVariables: {
    key: string;
    label: string;
    hint?: string;  // e.g., "a time duration like '15 minutes' or '4 hours'"
  }[];
}

export function VoiceInputBlock({ payload }: { payload: VoiceInputPayload }) {
  const { title = "Voice Input", description, targetVariables = [] } = payload;
  const { setVariable, variables } = useContext(LiveVariableContext);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extracted, setExtracted] = useState<Record<string, string>>({});
  const [supported, setSupported] = useState(true);
  const { allowPro, isPaid } = useProGate();
  // Until someone picks a mode, paid accounts get AI transcription and everyone else the browser's.
  const [pickedPro, setUseProTranscription] = useState<boolean | null>(null);
  const useProTranscription = pickedPro ?? isPaid;
  const [transcribing, setTranscribing] = useState(false);

  // Refs for audio recording (Pro mode) and browser speech (Free mode)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recognitionRef = useState<any>(null);

  const SpeechRecognition = typeof window !== "undefined"
    ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    : null;

  // ── Pro mode: record audio + OpenAI Transcribe ──
  const startProListening = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm",
      });
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        // Stop all tracks
        stream.getTracks().forEach(t => t.stop());

        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size < 1000) {
          setTranscript(prev => prev || "(No audio captured. Speak closer to the microphone.)");
          return;
        }

        // Send to OpenAI via edge function
        setTranscribing(true);
        try {
          const formData = new FormData();
          formData.append("audio", audioBlob, "recording.webm");
          formData.append("language", "en");
          // Add context about what variables we're looking for
          const contextHint = targetVariables
            .map(v => `${v.label}: ${v.hint || v.key}`)
            .join(", ");
          formData.append("context", `Business presentation. Listen for: ${contextHint}`);

          const { data, error } = await invokeSignedIn("transcribe-audio", {
            body: formData,
          });

          if (error) throw error;
          if (data?.text) {
            setTranscript(prev => (prev ? prev + " " : "") + data.text);
          }
        } catch (err) {
          console.error("Pro transcription failed, falling back:", err);
          // Don't clear transcript, keep what we have
        } finally {
          setTranscribing(false);
        }
      };

      // Record in 30-second chunks for interim processing
      mediaRecorder.start(30000);
      mediaRecorderRef.current = mediaRecorder;
      setListening(true);
    } catch (err) {
      console.error("Microphone access denied:", err);
      setSupported(false);
    }
  };

  const stopProListening = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    mediaRecorderRef.current = null;
    setListening(false);
  };

  // ── Free mode: browser Web Speech API ──
  const startBrowserListening = () => {
    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    let finalTranscript = transcript;

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript + " ";
        } else {
          interim += result[0].transcript;
        }
      }
      setTranscript(finalTranscript + interim);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      if (event.error !== "no-speech") {
        setListening(false);
      }
    };

    recognition.onend = () => {
      if (listening) {
        try { recognition.start(); } catch {}
      }
    };

    try {
      recognition.start();
      recognitionRef[1](recognition);
      setListening(true);
    } catch (err) {
      console.error("Failed to start speech recognition:", err);
    }
  };

  const startListening = () => {
    if (useProTranscription) {
      startProListening();
    } else {
      startBrowserListening();
    }
  };

  const stopListening = () => {
    if (useProTranscription) {
      stopProListening();
    } else {
      if (recognitionRef[0]) {
        recognitionRef[0].stop();
      }
      setListening(false);
    }
  };

  const extractVariables = async () => {
    if (!transcript.trim() || !allowPro("Adaptive slides")) return;
    setExtracting(true);

    try {
      const variableDescriptions = targetVariables
        .map(v => `- "${v.key}" (${v.label}): ${v.hint || "any relevant value"}`)
        .join("\n");

      const { data, error } = await invokeSignedIn("generate-outline", {
        body: {
          topic: "Variable extraction",
          purpose: "live",
          prompt: `Extract specific values from this meeting transcript. Return ONLY the key-value pairs as a simple list, one per line, in format "key: value". If a value was not mentioned, skip it.

Variables to extract:
${variableDescriptions}

Transcript:
"${transcript}"

Return ONLY lines like:
rpo: 15 minutes
rto: 4 hours

No other text. No explanations. Just the key: value pairs that were actually mentioned.`,
          tone: "executive",
          cardsCount: 1,
        },
      });

      if (error) throw error;

      const outline = data?.outline;
      const responseText = outline?.sections?.[0]?.bullets?.join("\n") 
        || outline?.sections?.[0]?.description 
        || "";

      // Parse key-value pairs
      const newExtracted: Record<string, string> = {};
      responseText.split("\n").forEach((line: string) => {
        const match = line.match(/^([a-z_]+)\s*:\s*(.+)$/i);
        if (match) {
          const key = match[1].trim().toLowerCase();
          const val = match[2].trim();
          const target = targetVariables.find(v => v.key.toLowerCase() === key);
          if (target) {
            newExtracted[target.key] = val;
            setVariable(target.key, val);
          }
        }
      });

      setExtracted(newExtracted);
    } catch (err) {
      console.error("Variable extraction failed:", err);
    } finally {
      setExtracting(false);
    }
  };

  if (!supported || !SpeechRecognition) {
    return (
      <div className="w-full rounded-xl border border-border/50 bg-card/30 p-5 text-center space-y-2">
        <MessageSquare className="h-6 w-6 text-muted-foreground mx-auto" />
        <p className="text-sm text-muted-foreground">Voice input requires Chrome or Edge browser with microphone access.</p>
        <p className="text-xs text-muted-foreground">You can still type values manually in the Live Input blocks above.</p>
      </div>
    );
  }

  return (
    <div className={cn("w-full rounded-xl border-2 p-5 space-y-4 transition-all",
      listening ? "border-red-500/40 bg-red-500/[0.02]" : "border-violet-500/30 bg-violet-500/[0.03]")}>
      
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center",
          listening ? "bg-red-500/10" : "bg-violet-500/10")}>
          <MessageSquare className={cn("h-4 w-4", listening ? "text-red-500" : "text-violet-500")} />
        </div>
        <div className="flex-1">
          <span className={cn("text-[10px] font-bold uppercase tracking-wider block",
            listening ? "text-red-500" : "text-violet-500")}>
            {listening ? "Listening..." : "Voice Input"}
          </span>
          <p className="text-base font-bold">{title}</p>
        </div>
        {listening && (
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-[10px] text-red-500 font-bold">LIVE</span>
          </div>
        )}
      </div>

      {description && <p className="text-sm text-muted-foreground">{description}</p>}

      {/* Pro/Free toggle */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => allowPro("AI transcription") && setUseProTranscription(true)}
          className={cn("text-[10px] px-2.5 py-1 rounded-full border transition-all",
            useProTranscription ? "border-violet-500/40 bg-violet-500/10 text-violet-500 font-bold" : "border-border/30 text-muted-foreground")}
        >
          Pro (OpenAI Transcribe)
        </button>
        <button
          onClick={() => setUseProTranscription(false)}
          className={cn("text-[10px] px-2.5 py-1 rounded-full border transition-all",
            !useProTranscription ? "border-violet-500/40 bg-violet-500/10 text-violet-500 font-bold" : "border-border/30 text-muted-foreground")}
        >
          Free (Browser Speech)
        </button>
      </div>

      {/* Transcribing indicator */}
      {transcribing && (
        <div className="flex items-center gap-2 text-xs text-violet-500">
          <Loader2 className="h-3 w-3 animate-spin" />
          Transcribing with OpenAI...
        </div>
      )}

      {/* Transcript */}
      {transcript && (
        <div className="rounded-lg border border-border/30 bg-background/50 p-3 max-h-32 overflow-y-auto">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Transcript</p>
          <p className="text-sm leading-relaxed">{transcript}</p>
        </div>
      )}

      {/* Detected variables */}
      {Object.keys(extracted).length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold text-green-600 uppercase tracking-wider">Detected from speech</p>
          <div className="flex flex-wrap gap-2">
            {targetVariables.map(v => {
              const val = extracted[v.key] || variables[v.key]?.value;
              return (
                <span key={v.key} className={cn("text-xs px-2.5 py-1 rounded-full border",
                  val ? "border-green-500/30 bg-green-500/10 text-green-700" : "border-border/30 text-muted-foreground")}>
                  {v.label}: {val || "not detected"}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center gap-2 pt-1">
        {!listening ? (
          <Button size="sm" className="gap-1.5 bg-violet-500 hover:bg-violet-600 text-white" onClick={startListening}>
            <MessageSquare className="h-3.5 w-3.5" /> Start Listening
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="gap-1.5 border-red-500/30 text-red-500 hover:bg-red-500/5" onClick={() => { stopListening(); }}>
            <div className="w-3 h-3 rounded-sm bg-red-500" /> Stop
          </Button>
        )}

        {transcript && (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={extractVariables} disabled={extracting}>
            {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {extracting ? "Extracting..." : "Extract values"}
          </Button>
        )}
      </div>

      {/* What we're listening for */}
      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-border/30">
        <span className="text-[9px] text-muted-foreground mr-1">Listening for:</span>
        {targetVariables.map(v => (
          <span key={v.key} className="text-[9px] px-2 py-0.5 rounded-full border border-border/30 text-muted-foreground">
            {v.label}
          </span>
        ))}
      </div>
    </div>
  );
}
