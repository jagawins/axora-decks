/**
 * HeroProductDemo — Auto-playing product demo in the hero.
 * Shows AXIVA building a deck from a prompt in real-time.
 *
 * Sequence:
 * 1. Typing animation in a mock prompt field
 * 2. "Generating..." spinner with progress
 * 3. Slides appearing one by one with content
 * 4. Final deck with quality badge
 *
 * This replaces the static SampleDeckExplorer and converts
 * better because visitors see the product actually working.
 */

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, BarChart3, Mic, CheckCircle2,
  Cloud, MessageSquare, FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Demo sequence steps ─────────────────────────────

type DemoStep =
  | "typing"
  | "generating"
  | "slides-appearing"
  | "quality-check"
  | "features-flash"
  | "restart-pause";

const PROMPT_TEXT = "Board update on Q4 results and next year plan";

// Mock slides that "appear" during generation
const MOCK_SLIDES = [
  {
    type: "Title",
    title: "Q4 Board Update",
    subtitle: "FY2026 Results & FY2027 Plan",
    gradient: "from-indigo-600 to-blue-700",
  },
  {
    type: "Stats",
    title: "Key Metrics",
    stats: [
      { label: "Revenue", value: "$487M", change: "+12%" },
      { label: "Margin", value: "34.2%", change: "+180bps" },
      { label: "NPS", value: "72", change: "+8" },
    ],
    gradient: "from-slate-800 to-slate-900",
  },
  {
    type: "Recommendation",
    title: "Strategic Recommendation",
    body: "Shift spend from mid-market into enterprise. Evidence supports 2.4x higher LTV.",
    gradient: "from-emerald-700 to-teal-800",
  },
  {
    type: "Next Steps",
    title: "Next 90 Days",
    items: ["Reallocate Q1 pipeline budget", "Hire 3 enterprise AEs", "Launch pilot with 2 accounts"],
    gradient: "from-violet-700 to-purple-800",
  },
];

export default function HeroProductDemo() {
  const [step, setStep] = useState<DemoStep>("typing");
  const [typedChars, setTypedChars] = useState(0);
  const [generatingPct, setGeneratingPct] = useState(0);
  const [visibleSlides, setVisibleSlides] = useState(0);
  const [showQuality, setShowQuality] = useState(false);
  const [featureIndex, setFeatureIndex] = useState(-1);
  const intervalRef = useRef<ReturnType<typeof setInterval>>();
  const cycleRef = useRef(0);

  // Auto-play the demo sequence
  useEffect(() => {
    const run = () => {
      // Step 1: Type the prompt
      setStep("typing");
      setTypedChars(0);
      setGeneratingPct(0);
      setVisibleSlides(0);
      setShowQuality(false);
      setFeatureIndex(-1);

      let charIdx = 0;
      const typeInterval = setInterval(() => {
        charIdx++;
        setTypedChars(charIdx);
        if (charIdx >= PROMPT_TEXT.length) {
          clearInterval(typeInterval);
          // Step 2: Generating
          setTimeout(() => {
            setStep("generating");
            let pct = 0;
            const genInterval = setInterval(() => {
              pct += Math.random() * 15 + 5;
              if (pct >= 100) {
                pct = 100;
                clearInterval(genInterval);
                // Step 3: Slides appearing
                setTimeout(() => {
                  setStep("slides-appearing");
                  let slideIdx = 0;
                  const slideInterval = setInterval(() => {
                    slideIdx++;
                    setVisibleSlides(slideIdx);
                    if (slideIdx >= MOCK_SLIDES.length) {
                      clearInterval(slideInterval);
                      // Step 4: Quality check
                      setTimeout(() => {
                        setStep("quality-check");
                        setShowQuality(true);
                        // Step 5: Features flash
                        setTimeout(() => {
                          setStep("features-flash");
                          let fi = 0;
                          const featureInterval = setInterval(() => {
                            setFeatureIndex(fi);
                            fi++;
                            if (fi >= 4) {
                              clearInterval(featureInterval);
                              // Pause then restart
                              setTimeout(() => {
                                setStep("restart-pause");
                                cycleRef.current++;
                                setTimeout(run, 2000);
                              }, 2000);
                            }
                          }, 800);
                        }, 1500);
                      }, 600);
                    }
                  }, 500);
                }, 300);
              }
              setGeneratingPct(Math.min(100, Math.round(pct)));
            }, 120);
          }, 500);
        }
      }, 55);
    };

    run();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const FEATURES_FLASH = [
    { icon: BarChart3, label: "Add live poll", color: "#3b82f6" },
    { icon: Cloud, label: "Word cloud", color: "#8b5cf6" },
    { icon: MessageSquare, label: "Q&A", color: "#ec4899" },
    { icon: FileText, label: "Meeting notes", color: "#06b6d4" },
  ];

  return (
    <div className="relative w-full">
      {/* Browser chrome frame */}
      <div className="rounded-xl border border-border/60 bg-card/80 shadow-2xl shadow-black/20 overflow-hidden">
        {/* Title bar */}
        <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-3 py-2">
          <div className="flex gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full bg-red-500/60" />
            <div className="h-2.5 w-2.5 rounded-full bg-yellow-500/60" />
            <div className="h-2.5 w-2.5 rounded-full bg-green-500/60" />
          </div>
          <div className="mx-auto flex items-center gap-1.5 rounded-md bg-background/50 px-3 py-1">
            <span className="text-[10px] text-muted-foreground/60">axiva.ai/create</span>
          </div>
        </div>

        {/* Content area */}
        <div className="p-4 sm:p-5 min-h-[280px] sm:min-h-[320px]">
          {/* Mock prompt input */}
          <div className="mb-4">
            <div className="text-[10px] font-medium text-muted-foreground mb-1.5">
              What do you need to present?
            </div>
            <div className="rounded-lg border border-border/50 bg-background/50 px-3 py-2.5 text-sm min-h-[36px] flex items-center">
              <span className="text-foreground/90">
                {PROMPT_TEXT.slice(0, typedChars)}
              </span>
              {step === "typing" && (
                <span className="ml-0.5 inline-block w-0.5 h-4 bg-accent animate-pulse" />
              )}
            </div>
          </div>

          {/* Generating state */}
          <AnimatePresence mode="wait">
            {step === "generating" && (
              <motion.div
                key="generating"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 mb-4"
              >
                <div className="flex items-center gap-2 text-accent">
                  <Sparkles className="h-4 w-4 animate-pulse" />
                  <span className="text-xs font-medium">Building your deck...</span>
                </div>
                <div className="flex-1 h-1.5 rounded-full bg-muted/30 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-accent"
                    initial={{ width: "0%" }}
                    animate={{ width: `${generatingPct}%` }}
                    transition={{ duration: 0.2 }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {generatingPct}%
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Slides grid */}
          {(step === "slides-appearing" || step === "quality-check" || step === "features-flash" || step === "restart-pause") && (
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {MOCK_SLIDES.map((slide, i) => (
                <motion.div
                  key={`${cycleRef.current}-${i}`}
                  initial={{ opacity: 0, y: 15, scale: 0.92 }}
                  animate={
                    i < visibleSlides
                      ? { opacity: 1, y: 0, scale: 1 }
                      : { opacity: 0, y: 15, scale: 0.92 }
                  }
                  transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
                  className={cn(
                    "rounded-lg overflow-hidden bg-gradient-to-br p-3 sm:p-4",
                    slide.gradient,
                    "aspect-[16/10]"
                  )}
                >
                  <div className="text-[8px] font-semibold uppercase tracking-wider text-white/40 mb-1">
                    {slide.type}
                  </div>
                  <div className="text-[11px] sm:text-xs font-bold text-white leading-tight">
                    {slide.title}
                  </div>
                  {slide.subtitle && (
                    <div className="text-[9px] text-white/60 mt-0.5">{slide.subtitle}</div>
                  )}
                  {slide.stats && (
                    <div className="flex gap-2 mt-2">
                      {slide.stats.map((s) => (
                        <div key={s.label} className="text-center">
                          <div className="text-[11px] font-bold text-white">{s.value}</div>
                          <div className="text-[7px] text-white/50">{s.label}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {slide.body && (
                    <div className="text-[9px] text-white/70 mt-1.5 leading-relaxed line-clamp-2">
                      {slide.body}
                    </div>
                  )}
                  {slide.items && (
                    <div className="mt-1.5 space-y-0.5">
                      {slide.items.map((item, j) => (
                        <div key={j} className="flex items-center gap-1">
                          <div className="h-1 w-1 rounded-full bg-white/40 shrink-0" />
                          <span className="text-[8px] text-white/70">{item}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          )}

          {/* Quality badge animation */}
          <AnimatePresence>
            {showQuality && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center justify-between mt-3"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="text-xs font-medium text-green-500">Quality: A+</span>
                  <span className="text-[10px] text-muted-foreground">
                    4 slides · 12 seconds
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Features flash */}
          {step === "features-flash" && (
            <div className="flex gap-2 mt-3">
              {FEATURES_FLASH.map((f, i) => (
                <motion.div
                  key={f.label}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={
                    i <= featureIndex
                      ? { opacity: 1, scale: 1 }
                      : { opacity: 0, scale: 0.8 }
                  }
                  transition={{ duration: 0.25 }}
                  className="flex items-center gap-1 rounded-full border border-border/40 bg-muted/20 px-2 py-1"
                >
                  <f.icon className="h-3 w-3" style={{ color: f.color }} />
                  <span className="text-[9px] font-medium text-muted-foreground">
                    {f.label}
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Floating badge — "Watch it build" */}
      {step === "typing" && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute -top-3 right-4 flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[10px] font-semibold text-accent-foreground shadow-lg shadow-accent/20"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-foreground/40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-foreground" />
          </span>
          Live demo
        </motion.div>
      )}
    </div>
  );
}
