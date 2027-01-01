import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Mic, MicOff, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import HeroProductDemo from "@/components/landing/HeroProductDemo";
import {
  saveCreateDraft,
  MAX_PROMPT_LENGTH,
  isDraftStorageAvailable,
  promptLength,
} from "@/lib/create-draft";
import { trackProductEvent } from "@/lib/product-events";
import { trackABEvent } from "@/lib/ab-testing";
import { DICTATION_UNSUPPORTED_MESSAGE, startBrowserDictation } from "@/lib/browser-dictation";

/** Starters fill the brief field with a real, editable starting point. */
const STARTERS: { id: string; label: string; text: string }[] = [
  {
    id: "board_update",
    label: "Board update",
    text:
      "Quarterly board update. We finished ahead of plan and I need approval to shift spend from mid-market into enterprise next year. Cover the recommendation, the evidence behind it, the risks, and what happens if the board approves.",
  },
  {
    id: "investor_pitch",
    label: "Investor pitch",
    text:
      "Series A pitch. We are raising to expand a product that already works in one segment into three more. Make the ask explicit, show traction and retention, name the risks honestly, and end with the process from here.",
  },
  {
    id: "strategy_review",
    label: "Strategy review",
    text:
      "Strategy review for the executive committee. We must choose between concentrating on regulated verticals or continuing a broad mid-market motion. Give a clear recommendation, the evidence for it, what we are giving up, and the first thirty days.",
  },
];

const Hero = () => {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [brief, setBrief] = useState("");
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Voice input state
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceTranscribing, setVoiceTranscribing] = useState(false);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const stopDictationRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDictationRef.current?.(), []);

  const startVoiceRecording = async () => {
    if (!user) {
      // Visitors dictate with the browser; the paid service needs an account.
      setError(null);
      const stop = startBrowserDictation({
        onText: (text) => {
          noteStart();
          setBrief((prev) => (prev ? prev + " " : "") + text);
        },
        onEnd: () => {
          stopDictationRef.current = null;
          setVoiceRecording(false);
        },
      });
      if (!stop) {
        setError(DICTATION_UNSUPPORTED_MESSAGE);
        return;
      }
      trackProductEvent("brief_started", { source: "home_hero_voice" });
      stopDictationRef.current = stop;
      setVoiceRecording(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus" : "audio/webm",
      });
      voiceChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) voiceChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(voiceChunksRef.current, { type: "audio/webm" });
        if (blob.size < 500) return;
        setVoiceTranscribing(true);
        try {
          const formData = new FormData();
          formData.append("audio", blob, "hero-voice.webm");
          formData.append("language", "en");
          formData.append("context", "Executive presentation creation brief. The user is describing what deck they want to build.");
          const { data, error: fnErr } = await supabase.functions.invoke("transcribe-audio", { body: formData });
          if (fnErr) throw fnErr;
          if (data?.text) {
            noteStart();
            setBrief(prev => (prev ? prev + " " : "") + data.text);
            trackProductEvent("brief_started", { source: "home_hero_voice" });
          }
        } catch (err) {
          console.error("Voice transcription failed:", err);
        } finally {
          setVoiceTranscribing(false);
        }
      };
      recorder.start();
      voiceRecorderRef.current = recorder;
      setVoiceRecording(true);
    } catch {
      // Mic access denied — silently fail
    }
  };

  const stopVoiceRecording = () => {
    stopDictationRef.current?.();
    if (voiceRecorderRef.current && voiceRecorderRef.current.state !== "inactive") {
      voiceRecorderRef.current.stop();
    }
    voiceRecorderRef.current = null;
    setVoiceRecording(false);
  };

  useEffect(() => {
    trackABEvent("hero_headline", "impression");
  }, []);

  const noteStart = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    trackProductEvent("brief_started", { source: "home_hero" });
  };

  const applyStarter = (starter: (typeof STARTERS)[number]) => {
    noteStart();
    setBrief(starter.text);
    trackProductEvent("brief_started", { source: "home_hero", starter: starter.id });
    textareaRef.current?.focus();
  };

  // Count the full text (whitespace included) so the bound cannot be evaded.
  const chars = promptLength(brief);
  const tooLong = chars > MAX_PROMPT_LENGTH;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const text = brief;
    if (!text.trim()) {
      textareaRef.current?.focus();
      return;
    }
    if (tooLong) {
      setError(
        `Your brief is ${chars.toLocaleString()} characters. Please shorten it to ${MAX_PROMPT_LENGTH.toLocaleString()} or fewer.`
      );
      textareaRef.current?.focus();
      return;
    }
    const saved = saveCreateDraft(text);
    if (!saved.ok) {
      // We cannot carry the brief to the next page, so we stay here and say so
      // rather than claiming it was saved.
      setError(
        "reason" in saved && saved.reason === "storage"
          ? "This browser is blocking storage, so we cannot carry your brief to the next step. Copy it first, then continue — or open AXIVA in a normal (non-private) window."
          : "We could not keep your brief. Please check it and try again."
      );
      textareaRef.current?.focus();
      return;
    }
    trackProductEvent("create_intent_stored", {
      source: "home_hero",
      prompt_length: text.length,
      signed_in: !!user,
    });
    trackProductEvent("brief_submitted", { source: "home_hero" });
    trackABEvent("hero_headline", "click", "brief_submit");
    if (user) {
      navigate("/create");
    } else {
      navigate("/auth?mode=signup&next=%2Fcreate");
    }
  };

  return (
    <section className="relative overflow-hidden border-b border-border/40 px-4 pb-14 pt-20 sm:pb-20 sm:pt-28">
      {/* Command Center gradient orb — single blue-purple light source */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/3 h-[500px] w-[700px] max-w-none rounded-full bg-[#3b82f6]/[0.08] blur-[160px]" />
        <div className="absolute top-20 right-1/4 h-[300px] w-[400px] max-w-none rounded-full bg-[#7c3aed]/[0.05] blur-[140px]" />
      </div>

      <div className="container-wide relative">
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
          {/* ── Left column: the promise and the brief ── */}
          <div className="max-w-xl">
            <motion.p
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="mb-5 inline-flex items-center gap-2 border-l-2 border-accent pl-3 text-[13px] font-medium uppercase tracking-[0.16em] text-accent"
            >
              Voice-Powered AI Presentations
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="text-[2.1rem] font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]"
            >
              Speak it. Build it.
              <br />
              <span className="text-accent">Present it.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              Describe your deck in one sentence or speak it aloud. AI builds the slides. Add live polls, word clouds, and Q&A for your audience. Record meetings and turn them into decks. Under 15 seconds.
            </motion.p>

            <motion.form
              onSubmit={handleSubmit}
              className="mt-8"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
            >
              <label
                htmlFor="hero-brief"
                className="block text-sm font-medium text-foreground"
              >
                What do you need to present?
              </label>
              <div className="relative mt-3">
                <Textarea
                  id="hero-brief"
                  ref={textareaRef}
                  value={brief}
                  aria-describedby={
                    [brief ? "hero-brief-status" : "", error ? "hero-brief-error" : ""]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                  aria-invalid={tooLong || undefined}
                  onChange={(e) => {
                    noteStart();
                    setBrief(e.target.value);
                  }}
                  rows={4}
                  placeholder={voiceRecording ? "🎙️ Listening... speak your deck brief" : voiceTranscribing ? "✨ Transcribing..." : "e.g. A board update on Q4 results and next quarter’s priorities."}
                  className={cn(
                    "min-h-[112px] resize-y bg-card/60 text-base pr-14",
                    voiceRecording && "ring-2 ring-red-500/50 border-red-500/50"
                  )}
                  disabled={voiceTranscribing}
                />
                {/* Microphone button */}
                <button
                  type="button"
                  onClick={voiceRecording ? stopVoiceRecording : startVoiceRecording}
                  disabled={voiceTranscribing}
                  className={cn(
                    "absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full transition-all",
                    voiceRecording
                      ? "bg-red-500 text-white shadow-lg shadow-red-500/30 animate-pulse"
                      : voiceTranscribing
                      ? "bg-muted text-muted-foreground cursor-wait"
                      : "bg-accent/10 text-accent hover:bg-accent/20 hover:shadow-md"
                  )}
                  title={voiceRecording ? "Stop recording" : voiceTranscribing ? "Transcribing..." : "Speak your brief"}
                >
                  {voiceTranscribing ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : voiceRecording ? (
                    <MicOff className="h-5 w-5" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                </button>
                {/* Recording indicator */}
                {voiceRecording && (
                  <div className="absolute right-14 top-3 flex items-center gap-2 rounded-full bg-red-500/10 px-3 py-2">
                    <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-xs font-medium text-red-500">Recording</span>
                  </div>
                )}
              </div>

              {brief && (
                <p
                  id="hero-brief-status"
                  className={
                    tooLong
                      ? "mt-2 text-[13px] text-destructive"
                      : "mt-2 text-[13px] text-muted-foreground"
                  }
                >
                  {chars.toLocaleString()} / {MAX_PROMPT_LENGTH.toLocaleString()} characters
                </p>
              )}

              {error && (
                <p
                  id="hero-brief-error"
                  role="alert"
                  className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 px-3.5 py-2.5 text-[13px] text-foreground"
                >
                  {error}
                </p>
              )}

              <div className="mt-5 flex items-center gap-5">
                <Button
                  type="submit"
                  variant="hero"
                  size="lg"
                  className="h-12 w-full gap-2 text-base sm:w-auto"
                >
                  Build my deck
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Link
                  to="/demo"
                  className="min-h-[44px] py-3 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  View sample
                </Link>
              </div>

              <p className="mt-3 text-[13px] text-muted-foreground">
                {loading || user
                  ? "Your brief carries over."
                  : "Free account required. Your brief carries over."}
                {!isDraftStorageAvailable() &&
                  " This browser is blocking storage, so copy your brief before continuing."}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-muted-foreground">Start from:</span>
                {STARTERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => applyStarter(s)}
                    className="min-h-[38px] rounded-full border border-border/60 px-3.5 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:border-accent/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </motion.form>
          </div>

          {/* ── Right column: auto-playing product demo in frosted glass ── */}
          <motion.div
            className="lg:pt-2"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.3 }}
          >
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-1.5 backdrop-blur-xl shadow-2xl shadow-black/30">
              <HeroProductDemo />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
