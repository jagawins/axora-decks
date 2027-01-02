import { invokeSignedIn } from "@/lib/supabase-function-client";
import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Sparkles, Loader2, Presentation, Share2, Image, ImageOff, Wand2, LayoutTemplate, FileText, Zap, Palette, FlaskConical, ChevronDown, Mic, MicOff } from "lucide-react";
import ResearchModeWizard from "@/components/create/ResearchModeWizard";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileGenerationOverlay } from "@/components/MobileGenerationOverlay";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Badge } from "@/components/ui/badge";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import {
  CREATE_PRESETS,
  BASE_DEFAULTS,
  matchPreset,
  type PresetId,
} from "@/lib/create-presets";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useProGate } from "@/hooks/use-pro-gate";
import { aiEngine } from "@/lib/ai-engine";
import { sanitizeContent, sanitizeListItems } from "@/lib/sanitize";
import { THEMES, DEFAULT_THEME, type ThemeId } from "@/lib/themes";
import { Switch } from "@/components/ui/switch";
import { type BrandKit, isBrandKitConfigured } from "@/lib/brand";
import {
  readCreateDraft,
  readLegacyPrompt,
  clearCreateDraft,
  saveCreateDraft,
  isDraftStorageAvailable,
  cleanPromptText,
  MAX_PROMPT_LENGTH,
  promptLength,
  CARD_COUNT_OPTIONS as DRAFT_CARD_COUNTS,
  LANGUAGE_OPTIONS,
} from "@/lib/create-draft";
import { DICTATION_UNSUPPORTED_MESSAGE, startBrowserDictation } from "@/lib/browser-dictation";
import { trackProductEvent, type GenerationFailureStage } from "@/lib/product-events";

// Types
type OutputType = "presentation" | "social";
type DensityLevel = "vibes" | "minimal" | "context" | "plenty";
type VisualsMode = "none" | "stock" | "ai" | "hybrid";

interface GenerationSpec {
  outputType: OutputType;
  cardsCount: number;
  theme: ThemeId;
  language: string;
  density: DensityLevel;
  visualsMode: VisualsMode;
  prompt: string;
}

// Constants — the draft module is the single source of truth for the
// option values, so a restored draft can never apply an unknown setting.
const CARD_COUNT_OPTIONS = DRAFT_CARD_COUNTS;
const LANGUAGES = LANGUAGE_OPTIONS;

const DENSITY_OPTIONS: { value: DensityLevel; label: string; description: string }[] = [
  { value: "vibes", label: "Just vibes", description: "Images & headings, minimal text" },
  { value: "minimal", label: "Minimal text", description: "Max 3 bullets, short sentences" },
  { value: "context", label: "A little context", description: "3-5 bullets, one table allowed" },
  { value: "plenty", label: "Plenty of text", description: "Paragraphs and more tables" },
];

const VISUALS_OPTIONS: { value: VisualsMode; label: string; description: string; icon: typeof Image }[] = [
  { value: "none", label: "No images", description: "Text only", icon: ImageOff },
  { value: "stock", label: "Stock photos", description: "Pexels library", icon: Image },
  { value: "ai", label: "AI generated", description: "Custom visuals", icon: Wand2 },
  { value: "hybrid", label: "Hybrid", description: "Stock + AI fallback", icon: Sparkles },
];

const EXAMPLE_PROMPTS = [
  "Q3 2024 Sales Performance Review for the Board",
  "Product launch strategy for AI-powered CRM",
  "Cloud migration benefits for healthcare IT",
  "Series A pitch deck for fintech startup",
  "Team onboarding: Engineering culture and values",
  "Market analysis: Electric vehicle trends 2025",
];

/** Free-plan truth, derived from the existing subscription configuration. */
const FREE_PROJECT_LIMIT = SUBSCRIPTION_TIERS.free.limits.projects;
const FREE_GENERATION_LIMIT = SUBSCRIPTION_TIERS.free.limits.aiGenerationsPerMonth;

/* ── Live generation timer ──────────────────────────────── */
function GenerationTimer({ startTime }: { startTime: number | null }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!startTime) return;
    const interval = setInterval(() => {
      setElapsed(Math.round((performance.now() - startTime) / 100) / 10);
    }, 100);
    return () => clearInterval(interval);
  }, [startTime]);
  if (!startTime) return null;
  return <span className="ml-1 font-mono text-xs opacity-70">{elapsed.toFixed(1)}s</span>;
}

function normalizeBlockContent(type: string, content: Record<string, unknown>): Record<string, unknown> {
  const normalized = { ...content };
  
  switch (type) {
    case "list":
      if (!Array.isArray(normalized.items)) {
        if (Array.isArray(content.list)) normalized.items = content.list;
        else if (Array.isArray(content.points)) normalized.items = content.points;
        else if (Array.isArray(content.bullets)) normalized.items = content.bullets;
      }
      if (normalized.ordered === undefined) {
        normalized.ordered = false;
      }
      break;
    case "heading":
      if (normalized.level === undefined) {
        normalized.level = content.heading_level ?? content.size ?? 1;
      }
      if (normalized.text === undefined) {
        normalized.text = content.heading ?? content.title ?? content.value ?? "";
      }
      break;
    case "text":
      if (normalized.text === undefined) {
        normalized.text = content.paragraph ?? content.body ?? content.content ?? content.value ?? "";
      }
      break;
    case "callout":
      if (normalized.text === undefined) {
        normalized.text = content.message ?? content.content ?? content.body ?? "";
      }
      if (normalized.icon === undefined) {
        normalized.icon = content.type ?? content.variant ?? "info";
      }
      break;
    case "table":
      if (!Array.isArray(normalized.headers)) {
        normalized.headers = content.header ?? content.columns ?? [];
      }
      if (!Array.isArray(normalized.rows)) {
        normalized.rows = content.data ?? content.cells ?? [];
      }
      break;
    case "two_col":
      if (normalized.left === undefined) {
        normalized.left = content.left_column ?? content.column1 ?? content.col1 ?? "";
      }
      if (normalized.right === undefined) {
        normalized.right = content.right_column ?? content.column2 ?? content.col2 ?? "";
      }
      break;
    case "image":
      if (normalized.query === undefined) {
        normalized.query = content.search ?? content.keywords ?? content.topic ?? "";
      }
      if (normalized.alt === undefined) {
        normalized.alt = content.alt_text ?? content.description ?? "";
      }
      break;
  }
  
  return normalized;
}

export default function Create() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { allowPro, isPaid } = useProGate();
  const isMobile = useIsMobile();
  
  // State
  const [researchMode, setResearchMode] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showMoreWays, setShowMoreWays] = useState(false);
  const [outputType, setOutputType] = useState<OutputType>("presentation");
  const [cardsCount, setCardsCount] = useState(10);
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);
  const [language, setLanguage] = useState("en-US");
  const [density, setDensity] = useState<DensityLevel>("context");
  const [visualsMode, setVisualsMode] = useState<VisualsMode>("stock");
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceTranscribing, setVoiceTranscribing] = useState(false);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const stopDictationRef = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDictationRef.current?.(), []);
  const [genStartTime, setGenStartTime] = useState<number | null>(null);
  const [genElapsed, setGenElapsed] = useState<number | null>(null);
  const [searchParams] = useSearchParams();

  const [restoredBrief, setRestoredBrief] = useState(false);
  const [briefNotice, setBriefNotice] = useState<string | null>(null);

  // Prompt sources, in priority order:
  // 1. URL ?prompt= (Speech Prep, Timeline, Smart Slides, template links)
  // 2. A saved creation draft from the homepage brief (survives sign-in / reload)
  // 3. The legacy prefill key written by older builds
  const [useBrandKit, setUseBrandKit] = useState(false);
  /** Set once restoration has run, so autosave can never overwrite a draft first. */
  const hydratedRef = useRef(false);
  /** True when a restored draft explicitly asked for the brand kit to stay off. */
  const brandKitChoiceRef = useRef<boolean | null>(null);

  useEffect(() => {
    const urlPrompt = cleanPromptText(searchParams.get("prompt") ?? "");
    if (urlPrompt.trim()) {
      if (urlPrompt.length > MAX_PROMPT_LENGTH) {
        setBriefNotice(
          `That brief is ${urlPrompt.length.toLocaleString()} characters, longer than the ${MAX_PROMPT_LENGTH.toLocaleString()} character limit. It is kept in full below — shorten it to generate.`
        );
      }
      // Keep the whole text visible: never silently truncate someone's brief.
      setPrompt(urlPrompt);
      hydratedRef.current = true;
      return;
    }
    const draft = readCreateDraft();
    if (draft) {
      setPrompt(draft.prompt);
      setRestoredBrief(true);
      const sset = draft.settings;
      if (sset.outputType) setOutputType(sset.outputType);
      if (sset.cardsCount) setCardsCount(sset.cardsCount);
      if (sset.theme) setTheme(sset.theme as ThemeId);
      if (sset.language) setLanguage(sset.language);
      if (sset.density) setDensity(sset.density);
      if (sset.visualsMode) setVisualsMode(sset.visualsMode);
      if (typeof sset.useBrandKit === "boolean") {
        brandKitChoiceRef.current = sset.useBrandKit;
        setUseBrandKit(sset.useBrandKit);
      }
      trackProductEvent("create_draft_restored", { source: "create_page" });
      hydratedRef.current = true;
      return;
    }
    const legacy = readLegacyPrompt();
    if (legacy) {
      setPrompt(legacy);
      setRestoredBrief(true);
    }
    hydratedRef.current = true;
    // Runs once per search-param change; restoring must not fight user edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const storageAvailable = useMemo(() => isDraftStorageAvailable(), []);

  /** The brief form is usable on arrival: record the view, never the brief. */
  useEffect(() => {
    trackProductEvent("create_viewed", { source: "create_page" });
  }, []);

  /**
   * Autosave the current brief and settings, so a reload keeps the latest
   * version rather than a stale one. Guarded on hydration so the first render
   * can never overwrite a restored draft with empty defaults.
   */
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (!prompt.trim()) return;
    // Over-limit briefs are never stored: the visitor must shorten first.
    if (promptLength(prompt) > MAX_PROMPT_LENGTH) return;
    const timer = setTimeout(() => {
      saveCreateDraft(prompt, {
        outputType,
        cardsCount,
        theme,
        language,
        density,
        visualsMode,
        useBrandKit,
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [prompt, outputType, cardsCount, theme, language, density, visualsMode, useBrandKit]);

  const [brandKit, setBrandKit] = useState<BrandKit | null>(null);
  const [mobileOverlayVisible, setMobileOverlayVisible] = useState(false);

  // iOS keyboard height detection via visualViewport
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const handler = () => {
      document.documentElement.style.setProperty(
        '--keyboard-height',
        `${window.innerHeight - vv.height}px`
      );
    };
    vv.addEventListener('resize', handler);
    return () => {
      vv.removeEventListener('resize', handler);
      document.documentElement.style.setProperty('--keyboard-height', '0px');
    };
  }, []);

  // Load brand kit
  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("brand_kit")
      .eq("user_id", user.id)
      .single()
      .then(({ data }) => {
        if (data?.brand_kit && isBrandKitConfigured(data.brand_kit as BrandKit)) {
          setBrandKit(data.brand_kit as BrandKit);
          // Default on when configured, but never override an explicit "off"
          // carried in from the restored brief.
          if (brandKitChoiceRef.current !== false) setUseBrandKit(true);
        }
      });
  }, [user]);

  const selectedDensity = DENSITY_OPTIONS.find(d => d.value === density);
  const selectedVisuals = VISUALS_OPTIONS.find(v => v.value === visualsMode);

  const handleExampleClick = (example: string) => {
    setPrompt(example);
  };

  const handleSmartSlides = () => {
    setShowMoreWays(false);
    setPrompt("Create a Smart Slides deck with live_input blocks for capturing audience requirements (RPO, RTO, budget, headcount) and adaptive_blocks that regenerate downstream slides based on those inputs. Include a voice_input block for speech recognition.");
  };

  const handleVoiceSlide = () => {
    setShowMoreWays(false);
    setPrompt("Create a Voice Slide presentation with voice_input blocks that use OpenAI-powered transcription to capture what the audience says in real-time. Include adaptive_blocks on downstream slides that regenerate based on the captured voice input. The presentation should listen to the audience and adapt its architecture, pricing, and recommendations slides automatically.");
  };

  // ── Voice recording for the prompt input ──
  const startVoiceRecording = async () => {
    if (!user || !isPaid) {
      // Visitors and free accounts dictate with the browser; AI transcription is Pro.
      setBriefNotice(null);
      const stop = startBrowserDictation({
        onText: (text) => setPrompt((prev) => (prev ? prev + " " : "") + text),
        onEnd: () => {
          stopDictationRef.current = null;
          setVoiceRecording(false);
        },
      });
      if (!stop) {
        setBriefNotice(DICTATION_UNSUPPORTED_MESSAGE);
        return;
      }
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
          formData.append("audio", blob, "voice-brief.webm");
          formData.append("language", "en");
          formData.append("context", "Executive presentation creation. The user is describing what deck they want to create.");

          const { data, error } = await invokeSignedIn("transcribe-audio", {
            body: formData,
          });

          if (error) throw error;
          if (data?.text) {
            setPrompt(prev => (prev ? prev + " " : "") + data.text);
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
      console.error("Microphone access denied");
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

  /** Which preset matches the current settings — null means Custom. */
  const activePreset = matchPreset({
    outputType,
    cardsCount,
    theme,
    language,
    density,
    visualsMode,
  });

  /**
   * Apply a configuration shortcut. Only settings change: the brief is never
   * touched, and the brand-kit preference is deliberately left alone.
   */
  const applyPreset = (id: PresetId) => {
    const preset = CREATE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    const c = preset.config;
    setOutputType(c.outputType);
    setCardsCount(c.cardsCount);
    setTheme(c.theme);
    setLanguage(c.language);
    setDensity(c.density);
    setVisualsMode(c.visualsMode);
    trackProductEvent("configuration_selected", {
      preset: id,
      slide_count: c.cardsCount,
      density: c.density,
    });
  };

  /** Concise, always-visible transparency line: defaults plus anything non-default. */
  const summaryChips = [
    `${cardsCount} slides`,
    THEMES[theme].label,
    LANGUAGES.find((l) => l.value === language)?.label ?? language,
    ...(outputType !== BASE_DEFAULTS.outputType ? ["Social cards"] : []),
    ...(density !== BASE_DEFAULTS.density ? [selectedDensity?.label ?? density] : []),
    ...(visualsMode !== BASE_DEFAULTS.visualsMode ? [selectedVisuals?.label ?? visualsMode] : []),
  ];

  const resolveImages = async (blocks: any[], projectId: string): Promise<any[]> => {
    if (visualsMode === "none") return blocks;
    
    // Collect image blocks that need resolution
    const imageBlocks = blocks
      .map((block, index) => ({ ...block, originalIndex: index }))
      .filter(block => block.type === "image" && block.content?.query);

    if (imageBlocks.length === 0) return blocks;

    try {
      const { data, error } = await invokeSignedIn("resolve-images", {
        body: {
          images: imageBlocks.map(block => ({
            blockIndex: block.originalIndex,
            query: block.content.query,
            alt: block.content.alt || block.content.query,
            caption: block.content.caption,
            aspect: block.content.aspect || "16:9",
          })),
          mode: visualsMode,
          projectId,
        },
      });

      if (error) throw error;

      // Update blocks with resolved images
      const resolvedImages = data?.images || [];
      const updatedBlocks = [...blocks];
      
      resolvedImages.forEach((resolved: any) => {
        const blockIndex = resolved.blockIndex;
        if (updatedBlocks[blockIndex]) {
          updatedBlocks[blockIndex].content = {
            ...updatedBlocks[blockIndex].content,
            src: resolved.src,
            provider: resolved.provider,
            credit: resolved.credit,
          };
        }
      });

      return updatedBlocks;
    } catch (error) {
      console.error("Image resolution error:", error);
      // Return blocks unchanged if image resolution fails
      return blocks;
    }
  };

  const promptChars = promptLength(prompt);
  const promptTooLong = promptChars > MAX_PROMPT_LENGTH;

  const currentSettings = () => ({
    outputType,
    cardsCount,
    theme,
    language,
    density,
    visualsMode,
    useBrandKit,
  });

  /** A project we already created for this brief, reused on retry. */
  const pendingProjectRef = useRef<string | null>(null);

  const handleGenerate = async () => {
    setBriefNotice(null);
    if (!prompt.trim()) {
      toast({ title: "Please enter a prompt", variant: "destructive" });
      return;
    }
    if (promptTooLong) {
      trackProductEvent("generation_failed", { stage: "validation" });
      setBriefNotice(
        `Your brief is ${promptChars.toLocaleString()} characters. Please shorten it to ${MAX_PROMPT_LENGTH.toLocaleString()} or fewer.`
      );
      return;
    }

    // Always persist the brief before generating, so a failure never loses it.
    const saved = saveCreateDraft(prompt, currentSettings());

    if (!user) {
      if (!saved.ok) {
        // We cannot retain the brief across the sign-in hand-off, so we do not
        // pretend to: keep the visitor here with a real next step.
        setBriefNotice(
          "reason" in saved && saved.reason === "storage"
            ? "This browser is blocking storage, so we cannot keep your brief while you sign in. Copy your brief first, or open AXIVA in a normal (non-private) window."
            : "We could not keep your brief. Please check it and try again."
        );
        return;
      }
      trackProductEvent("create_intent_stored", {
        source: "create_page",
        prompt_length: promptChars,
        signed_in: false,
      });
      toast({
        title: "Create a free account to continue",
        description: "Your brief is saved in this tab and will be waiting for you.",
      });
      navigate("/auth?mode=signup&next=%2Fcreate");
      return;
    }

    setGenerating(true);
    setGenStartTime(performance.now());
    setGenElapsed(null);
    if (isMobile) setMobileOverlayVisible(true);
    trackProductEvent("generation_started", {
      preset: activePreset ?? "custom",
      slide_count: cardsCount,
      density,
      signed_in: true,
    });

    /** Stage enum for failure telemetry — never a raw error message. */
    let stage: GenerationFailureStage = "project";

    try {
      // Build generation spec
      const spec: GenerationSpec = {
        outputType,
        cardsCount,
        theme,
        language,
        density,
        visualsMode,
        prompt: prompt.trim(),
      };

      // Create project first, applying brand kit if enabled
      const projectInsert: any = {
        title: prompt.trim().substring(0, 100),
        user_id: user.id,
        theme,
      };
      if (useBrandKit && brandKit) {
        projectInsert.brand_kit = brandKit;
      }

      // Reuse the project created by a previous failed attempt instead of
      // leaving empty decks behind on every retry.
      let projectId = pendingProjectRef.current;
      if (projectId) {
        const { data: existing, error: lookupError } = await supabase
          .from("projects")
          .select("id")
          .eq("id", projectId)
          .maybeSingle();
        // A lookup that failed (offline, transient error) tells us nothing:
        // stop rather than risk creating a duplicate deck.
        if (lookupError) {
          throw new Error("We could not reach your decks. Please try again.");
        }
        if (!existing) {
          projectId = null;
        } else {
          // Settings may have changed since the failed attempt: keep the
          // existing deck's metadata in step with the current choices.
          const { error: updateError } = await supabase
            .from("projects")
            .update({
              title: projectInsert.title,
              theme: projectInsert.theme,
              brand_kit: useBrandKit && brandKit ? (brandKit as any) : null,
            })
            .eq("id", projectId);
          if (updateError) {
            throw new Error("We could not update your deck settings. Please try again.");
          }
        }
      }
      if (!projectId) {
        const { data: newProject, error: projectError } = await supabase
          .from("projects")
          .insert(projectInsert)
          .select()
          .single();

        if (projectError || !newProject) {
          throw new Error("We could not start your deck. Please try again.");
        }
        projectId = newProject.id;
      }
      pendingProjectRef.current = projectId;

      // Build enhanced prompt with density constraints
      const densityInstructions = getDensityInstructions(density);
      const visualsInstruction = visualsMode !== "none" 
        ? `\n\nInclude image blocks where visuals would enhance the presentation. Use descriptive search queries for images.`
        : "";
      const languageInstruction = language !== "en-US" 
        ? `\n\nLanguage: Generate all content in ${LANGUAGES.find(l => l.value === language)?.label || language}.` 
        : "";
      const brandInstruction = useBrandKit && brandKit?.brandName
        ? `\n\nBrand name: "${brandKit.brandName}". Use this name in the title slide and headers where appropriate.`
        : "";
      
      const enhancedPrompt = `${spec.prompt}

Content Style: ${selectedDensity?.label} - ${selectedDensity?.description}
${densityInstructions}
${visualsInstruction}
${languageInstruction}
${brandInstruction}

Create exactly ${cardsCount} slides/cards.`;

      // Generate using existing AI engine
      stage = "generation";
      const result = await aiEngine.generateFromPrompt({
        topic: spec.prompt,
        prompt: enhancedPrompt,
        tone: "executive",
        slideCount: cardsCount,
      });

      const validBlocks = (result.blocks ?? []).filter(
        (b) => b && typeof b.type === "string" && b.content && typeof b.content === "object"
      );

      if (validBlocks.length === 0) {
        stage = "empty_output";
        throw new Error(
          "The generator did not return any slides. Your brief is kept — please try again."
        );
      }

      let persistedCount = 0;
      {
        // Process and normalize blocks
        let processedBlocks = validBlocks.slice(0, cardsCount).map((block, index) => {
          let sanitized = sanitizeContent(block.content);
          sanitized = normalizeBlockContent(block.type, sanitized);

          if (block.type === "list" && Array.isArray(sanitized.items)) {
            sanitized.items = sanitizeListItems(sanitized.items);
            
            // Apply density constraints to lists
            if (density === "minimal" || density === "vibes") {
              sanitized.items = (sanitized.items as string[]).slice(0, 3);
            } else if (density === "context") {
              sanitized.items = (sanitized.items as string[]).slice(0, 5);
            }
          }

          return {
            project_id: projectId,
            type: block.type,
            content: sanitized,
            order_index: index,
          };
        });

        // Resolve images if needed
        processedBlocks = await resolveImages(processedBlocks, projectId);

        stage = "persist";
        const { error: insertError } = await supabase
          .from("blocks")
          .insert(processedBlocks as any);

        if (insertError) {
          throw new Error(
            "Your slides could not be saved. Your brief is kept — please try again."
          );
        }
        persistedCount = processedBlocks.length;
      }

      // Slides are really persisted: only now is it safe to discard the brief.
      pendingProjectRef.current = null;
      clearCreateDraft();
      toast({ title: "Deck created!", description: "Your AI-generated deck is ready." });
      const elapsed = genStartTime ? Math.round((performance.now() - genStartTime) / 1000 * 10) / 10 : null;
      setGenElapsed(elapsed);

      // Success is only reported once the blocks really exist.
      trackProductEvent("generation_succeeded", {
        preset: activePreset ?? "custom",
        slide_count: cardsCount,
        block_count: persistedCount,
      });

      navigate(`/preview/${projectId}?new=1`);
    } catch (error) {
      console.error("Generation error:", error);
      // The brief stays saved for a retry; nothing is cleared on failure.
      // Only the stage enum is reported: never the message or the deck id.
      trackProductEvent("generation_failed", { stage, slide_count: cardsCount });
      toast({
        title: "Generation failed",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
      setGenStartTime(null);
      setMobileOverlayVisible(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Write your brief | AXIVA</title>
        <meta
          name="description"
          content="Describe your update and AXIVA drafts a structured deck: recommendation, evidence and next steps. Adjust slide count, theme and density whenever you want to."
        />
      </Helmet>

      {/* Restrained, page-local navigation: this page only. */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <nav
          aria-label="AXIVA"
          className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between gap-3 px-4"
        >
          <Link to="/" className="text-base font-semibold tracking-tight text-foreground">
            AXIVA
          </Link>
          <div className="flex items-center gap-1.5">
            <Link
              to="/demo"
              className="rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Sample decks
            </Link>
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:text-accent"
              >
                My decks
              </Link>
            ) : (
              <Link
                to="/auth?next=%2Fcreate"
                className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition-colors hover:text-accent"
              >
                Sign in
              </Link>
            )}
          </div>
        </nav>
      </header>

      <main className="min-h-screen px-4 pb-16 pt-8">
        <div className="mx-auto w-full max-w-3xl">
          {/* Calm header + journey cue */}
          <div className="mb-8">
            <ol className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
              <li aria-current="step" className="rounded-full bg-accent/10 px-2.5 py-1 text-accent">
                1. Brief
              </li>
              <li aria-hidden="true">·</li>
              <li className="px-1 py-1">2. Create</li>
              <li aria-hidden="true">·</li>
              <li className="px-1 py-1">3. Review</li>
            </ol>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Write your brief
            </h1>
            <p className="mt-2 text-base text-muted-foreground">
              Say what you need to land. Next, AXIVA drafts the slides — then you review and edit them.
            </p>
            {restoredBrief && (
              <p className="mt-4 rounded-lg border border-accent/30 bg-accent/5 px-4 py-2.5 text-sm text-foreground">
                We brought your brief back — edit it or generate when you're ready.
              </p>
            )}
            {briefNotice && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-2.5 text-sm text-foreground"
              >
                {briefNotice}
              </p>
            )}
          </div>

          {researchMode ? (
            <div className="space-y-4">
              <button
                onClick={() => setResearchMode(false)}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                ← Back to your brief
              </button>
              <ResearchModeWizard />
            </div>
          ) : (
            <div className="space-y-6 rounded-2xl border border-border/60 bg-card/50 p-5 backdrop-blur-sm sm:p-7">
              {/* 1. The brief, first */}
              <div
                className="space-y-3"
                style={{
                  paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + var(--keyboard-height, 0px))",
                  transition: "padding-bottom 0.1s ease",
                }}
              >
                <Label htmlFor="prompt" className="text-sm font-medium">
                  What would you like to create?
                </Label>
                <div className="relative">
                  <Textarea
                    id="prompt"
                    placeholder={voiceRecording ? "🎙️ Listening... speak your deck brief now" : voiceTranscribing ? "✨ Transcribing your voice..." : "e.g. Q4 performance update for the board: where we landed, what changed, and what I need approved."}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    aria-describedby="prompt-counter"
                    aria-invalid={promptTooLong || undefined}
                    className={cn(
                      "min-h-[112px] resize-y overflow-y-auto bg-muted/50 text-base sm:min-h-[132px] pr-14",
                      voiceRecording && "ring-2 ring-red-500/50 border-red-500/50"
                    )}
                    disabled={generating || voiceTranscribing}
                  />
                  {/* Microphone button */}
                  <button
                    type="button"
                    onClick={voiceRecording ? stopVoiceRecording : startVoiceRecording}
                    disabled={generating || voiceTranscribing}
                    className={cn(
                      "absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full transition-all",
                      voiceRecording
                        ? "bg-red-500 text-white shadow-lg shadow-red-500/30 animate-pulse"
                        : voiceTranscribing
                        ? "bg-muted text-muted-foreground cursor-wait"
                        : "bg-red-500/10 text-red-500 hover:bg-red-500/20 hover:shadow-md"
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
                  {voiceTranscribing && (
                    <div className="absolute right-14 top-3 flex items-center gap-2 rounded-full bg-accent/10 px-3 py-2">
                      <Sparkles className="h-3 w-3 text-accent animate-pulse" />
                      <span className="text-xs font-medium text-accent">Transcribing</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <p
                    id="prompt-counter"
                    className={cn("text-xs", promptTooLong ? "text-destructive" : "text-muted-foreground")}
                  >
                    {promptChars.toLocaleString()} / {MAX_PROMPT_LENGTH.toLocaleString()} characters
                    {promptTooLong ? " — please shorten your brief before generating." : ""}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Mic className="h-3 w-3" /> Tap mic to speak your brief
                  </p>
                </div>
                {!storageAvailable && (
                  <p className="text-xs text-muted-foreground">
                    This browser is blocking storage, so your brief cannot be kept if you
                    leave this page. Copy it somewhere safe first.
                  </p>
                )}
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {EXAMPLE_PROMPTS.slice(0, 3).map((example) => (
                    <button
                      key={example}
                      onClick={() => handleExampleClick(example)}
                      disabled={generating}
                      className={cn(
                        "min-h-[36px] shrink-0 rounded-full border border-border/50 px-3 py-1.5 text-xs",
                        "bg-muted/30 text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground",
                        "disabled:opacity-50"
                      )}
                    >
                      {example.length > 28 ? example.slice(0, 28) + "…" : example}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Concise settings summary, always visible */}
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/40 bg-muted/30 p-3">
                <span className="text-xs font-medium text-muted-foreground">
                  {activePreset
                    ? CREATE_PRESETS.find((p) => p.id === activePreset)?.label
                    : "Custom"}
                  :
                </span>
                {summaryChips.map((chip) => (
                  <Badge key={chip} variant="secondary" className="text-xs">
                    {chip}
                  </Badge>
                ))}
              </div>

              {/* 3. The single primary action, before anything optional */}
              <div className="space-y-3">
                <Button
                  variant="hero"
                  size="lg"
                  className="w-full"
                  onClick={handleGenerate}
                  disabled={!prompt.trim() || promptTooLong || generating}
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin mr-2" aria-hidden="true" />
                      Generating… <GenerationTimer startTime={genStartTime} />
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-5 w-5 mr-2" aria-hidden="true" />
                      {user ? "Generate deck" : "Continue — set up a free account"}
                    </>
                  )}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Free plan: {FREE_PROJECT_LIMIT} decks and {FREE_GENERATION_LIMIT} AI
                  generations a month, no card needed to generate. PowerPoint and PDF export
                  require Pro.
                </p>
              </div>

              {/* 4. Optional presets */}
              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground" id="preset-label">
                  Shape it like a…{" "}
                  <span className="font-normal text-muted-foreground">(optional)</span>
                </p>
                <div role="group" aria-labelledby="preset-label" className="grid gap-2 sm:grid-cols-3">
                  {CREATE_PRESETS.map((p) => {
                    const selected = activePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => applyPreset(p.id)}
                        aria-pressed={selected}
                        disabled={generating}
                        className={cn(
                          "min-h-[56px] rounded-xl border px-3 py-2.5 text-left transition-colors",
                          selected
                            ? "border-accent bg-accent/10"
                            : "border-border/60 bg-muted/20 hover:border-accent/50"
                        )}
                      >
                        <span className="block text-sm font-medium text-foreground">{p.label}</span>
                        <span className="block text-xs text-muted-foreground">{p.summary}</span>
                        {p.recommended && (
                          <span className="mt-1 inline-block text-[11px] font-medium text-accent">
                            Recommended
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>


              {/* 4. Detailed controls, closed by default */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowCustomize((v) => !v)}
                  aria-expanded={showCustomize}
                  aria-controls="customize-panel"
                  className="flex min-h-[44px] w-full items-center justify-between rounded-lg border border-border/50 px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/40"
                >
                  Customize
                  <ChevronDown
                    aria-hidden="true"
                    className={cn("h-4 w-4 transition-transform", showCustomize && "rotate-180")}
                  />
                </button>
                <div id="customize-panel" hidden={!showCustomize} className="pt-4">
                  {showCustomize && (
                    <div className="space-y-6">
                      <div className="space-y-3">
                        <Label className="text-sm font-medium">Output type</Label>
                        <ToggleGroup
                          type="single"
                          value={outputType}
                          onValueChange={(v) => v && setOutputType(v as OutputType)}
                          className="justify-start"
                        >
                          <ToggleGroupItem
                            value="presentation"
                            className="gap-2 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
                          >
                            <Presentation className="h-4 w-4" aria-hidden="true" />
                            Presentation
                          </ToggleGroupItem>
                          <ToggleGroupItem
                            value="social"
                            className="gap-2 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
                          >
                            <Share2 className="h-4 w-4" aria-hidden="true" />
                            Social cards
                          </ToggleGroupItem>
                        </ToggleGroup>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        <div className="space-y-2">
                          <Label htmlFor="cards-count" className="text-sm font-medium">Slides</Label>
                          <Select value={String(cardsCount)} onValueChange={(v) => setCardsCount(Number(v))}>
                            <SelectTrigger id="cards-count" className="bg-muted/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CARD_COUNT_OPTIONS.map((count) => (
                                <SelectItem key={count} value={String(count)}>
                                  {count} slides
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="theme" className="text-sm font-medium">Theme</Label>
                          <Select value={theme} onValueChange={(v) => setTheme(v as ThemeId)}>
                            <SelectTrigger id="theme" className="bg-muted/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(THEMES).map(([id, { label }]) => (
                                <SelectItem key={id} value={id}>
                                  {label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="language" className="text-sm font-medium">Language</Label>
                          <Select value={language} onValueChange={setLanguage}>
                            <SelectTrigger id="language" className="bg-muted/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {LANGUAGES.map((lang) => (
                                <SelectItem key={lang.value} value={lang.value}>
                                  {lang.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="density" className="text-sm font-medium">Density</Label>
                          <Select value={density} onValueChange={(v) => setDensity(v as DensityLevel)}>
                            <SelectTrigger id="density" className="bg-muted/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {DENSITY_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="visuals" className="text-sm font-medium">Visuals</Label>
                          <Select value={visualsMode} onValueChange={(v) => setVisualsMode(v as VisualsMode)}>
                            <SelectTrigger id="visuals" className="bg-muted/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {VISUALS_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {brandKit && isBrandKitConfigured(brandKit) && (
                        <div className="flex items-center justify-between rounded-xl border border-border/50 bg-muted/20 p-4">
                          <div className="flex items-center gap-3">
                            <Palette className="h-5 w-5 text-accent" aria-hidden="true" />
                            <div>
                              <p className="text-sm font-medium text-foreground">Use my brand kit</p>
                              <p className="text-xs text-muted-foreground">
                                Apply {brandKit.brandName ? `"${brandKit.brandName}"` : "your"} brand colors, fonts & logo
                              </p>
                            </div>
                          </div>
                          <Switch
                            checked={useBrandKit}
                            onCheckedChange={(v) => {
                              brandKitChoiceRef.current = v;
                              setUseBrandKit(v);
                            }}
                            aria-label="Use my brand kit"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>


              {/* 6. Everything else stays reachable */}
              <div className="border-t border-border/50 pt-4">
                <button
                  type="button"
                  onClick={() => setShowMoreWays((v) => !v)}
                  aria-expanded={showMoreWays}
                  aria-controls="more-ways-panel"
                  className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-1 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  More ways to create
                  <ChevronDown
                    aria-hidden="true"
                    className={cn("h-4 w-4 transition-transform", showMoreWays && "rotate-180")}
                  />
                </button>
                <div id="more-ways-panel" hidden={!showMoreWays} className="pt-3">
                  {showMoreWays && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        onClick={() => allowPro("Deep research") && setResearchMode(true)}
                        className="flex min-h-[56px] items-start gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 text-left hover:border-accent/50"
                      >
                        <FlaskConical className="mt-0.5 h-4 w-4 text-accent" aria-hidden="true" />
                        <span>
                          <span className="block text-sm font-medium text-foreground">Research mode{!isPaid && " (Pro)"}</span>
                          <span className="block text-xs text-muted-foreground">
                            Align, research, approve an outline, then generate
                          </span>
                        </span>
                      </button>
                      <button
                        onClick={handleSmartSlides}
                        className="flex min-h-[56px] items-start gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 text-left hover:border-accent/50"
                      >
                        <Zap className="mt-0.5 h-4 w-4 text-accent" aria-hidden="true" />
                        <span>
                          <span className="block text-sm font-medium text-foreground">Smart Slides</span>
                          <span className="block text-xs text-muted-foreground">
                            Slides that adapt live to audience input
                          </span>
                        </span>
                      </button>
                      <button
                        onClick={handleVoiceSlide}
                        className="flex min-h-[56px] items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/[0.04] p-3 text-left hover:border-amber-500/60 hover:bg-amber-500/[0.08] transition-all"
                      >
                        <Mic className="mt-0.5 h-4 w-4 text-amber-500" aria-hidden="true" />
                        <span>
                          <span className="block text-sm font-medium text-foreground">Voice Slide <span className="text-[9px] ml-1 px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 font-bold uppercase">New</span></span>
                          <span className="block text-xs text-muted-foreground">
                            Speak naturally. AI transcribes and adapts slides.
                          </span>
                        </span>
                      </button>
                      <Link
                        to="/templates"
                        className="flex min-h-[56px] items-start gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 text-left hover:border-accent/50"
                      >
                        <LayoutTemplate className="mt-0.5 h-4 w-4 text-accent" aria-hidden="true" />
                        <span>
                          <span className="block text-sm font-medium text-foreground">Use a template</span>
                          <span className="block text-xs text-muted-foreground">
                            Executive-ready starting points
                          </span>
                        </span>
                      </Link>
                      <button
                        onClick={() => {
                          setShowMoreWays(false);
                          document.getElementById("prompt")?.focus();
                        }}
                        className="flex min-h-[56px] items-start gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 text-left hover:border-accent/50"
                      >
                        <FileText className="mt-0.5 h-4 w-4 text-accent" aria-hidden="true" />
                        <span>
                          <span className="block text-sm font-medium text-foreground">Paste notes or an outline</span>
                          <span className="block text-xs text-muted-foreground">
                            Paste straight into the brief above
                          </span>
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Mobile generation overlay */}
      <MobileGenerationOverlay visible={mobileOverlayVisible} promptText={prompt} />
    </>
  );
}

function getDensityInstructions(density: DensityLevel): string {
  switch (density) {
    case "vibes":
      return `
DENSITY CONSTRAINTS (STRICT):
- Prefer image blocks and large headings
- Minimal text content - only essential phrases
- No paragraphs or long sentences
- Lists: maximum 2-3 very short items
- No tables
- Focus on visual impact and bold statements`;
    
    case "minimal":
      return `
DENSITY CONSTRAINTS (STRICT):
- Maximum 3 bullet points per list
- Maximum 2 sentences per text block
- Keep all content concise and punchy
- No tables unless absolutely essential
- Prefer short, impactful statements`;
    
    case "context":
      return `
DENSITY CONSTRAINTS (STRICT):
- Lists: 3-5 bullet points allowed
- Allow one table if relevant
- Text blocks: 2-3 sentences max
- Balance between detail and readability
- Include supporting context but stay focused`;
    
    case "plenty":
      return `
DENSITY CONSTRAINTS:
- Allow longer paragraphs for detailed explanations
- Multiple tables permitted
- Lists can have 5+ items with descriptions
- Include comprehensive context and data
- Detailed analysis and supporting information welcome`;
    
    default:
      return "";
  }
}
