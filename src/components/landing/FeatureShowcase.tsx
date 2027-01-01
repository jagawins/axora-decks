/**
 * FeatureShowcase — Two-tier feature display.
 * Top row: 3 hero features (large cards with descriptions).
 * Bottom: scrollable row of secondary capabilities.
 */

import { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useInView } from "framer-motion";
import {
  Mic, Sparkles, BarChart3, FileText, Presentation,
  Zap, ArrowRight, Cloud, MessageSquare, Layers,
  Palette, Upload, QrCode,
} from "lucide-react";

interface Feature {
  icon: React.ElementType;
  title: string;
  desc: string;
  color: string;
  href: string;
  badge?: string;
}

const PRIMARY_FEATURES: Feature[] = [
  {
    icon: Sparkles,
    title: "AI deck generation",
    desc: "One sentence becomes a full deck. Answer-first structure, evidence slides, action titles. 98 templates, 20 themes. Under 15 seconds.",
    color: "#7C3AED",
    href: "/create",
  },
  {
    icon: BarChart3,
    title: "Live audience interaction",
    desc: "Polls, word clouds, Q&A, quizzes, and ratings — all from a QR code. Audience votes from their phone. Post-session reports with analytics.",
    color: "#3B82F6",
    href: "/live-polls",
    badge: "NEW",
  },
  {
    icon: FileText,
    title: "Meeting notes to deck",
    desc: "Record any meeting. AI transcribes and summarizes decisions, action items, and follow-ups. Create a deck from the transcript in one click.",
    color: "#06B6D4",
    href: "/dashboard?tab=meeting-notes",
  },
];

const SECONDARY_FEATURES: Feature[] = [
  {
    icon: Mic,
    title: "Voice input",
    desc: "Speak your brief. 96% accuracy.",
    color: "#EF4444",
    href: "/create",
  },
  {
    icon: Cloud,
    title: "Word cloud",
    desc: "Audience words, live on screen.",
    color: "#8B5CF6",
    href: "/live-polls",
    badge: "NEW",
  },
  {
    icon: MessageSquare,
    title: "Q&A with upvotes",
    desc: "Top questions rise to the top.",
    color: "#EC4899",
    href: "/live-polls",
    badge: "NEW",
  },
  {
    icon: Presentation,
    title: "Speech coaching",
    desc: "Vocal tips and delivery prep.",
    color: "#F59E0B",
    href: "/executive",
  },
  {
    icon: Layers,
    title: "Slide library",
    desc: "Search and reuse past slides.",
    color: "#14B8A6",
    href: "/dashboard",
    badge: "NEW",
  },
  {
    icon: Palette,
    title: "Brand kit",
    desc: "Logo, colors, fonts — auto-applied.",
    color: "#F43F5E",
    href: "/settings?tab=brand",
    badge: "NEW",
  },
  {
    icon: Upload,
    title: "PPTX import",
    desc: "Bring in existing presentations.",
    color: "#10B981",
    href: "/dashboard",
    badge: "NEW",
  },
  {
    icon: QrCode,
    title: "Presenter companion",
    desc: "QR on slide. Notes on phone.",
    color: "#F97316",
    href: "/features",
  },
  {
    icon: Zap,
    title: "Claude integration",
    desc: "'Make a deck' from any Claude chat.",
    color: "#6366F1",
    href: "/integrations/claude",
  },
];

/* ── Frosted glass card wrapper ── */
const GlassCard = ({ children, className, delay = 0, inView, span }: {
  children: React.ReactNode; className?: string; delay?: number; inView: boolean;
  span?: "col-2" | "row-2";
}) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    animate={inView ? { opacity: 1, y: 0 } : {}}
    transition={{ duration: 0.45, delay, ease: [0.25, 0.1, 0.25, 1] }}
    className={cn(
      "group relative rounded-2xl border border-white/[0.06] bg-white/[0.025] backdrop-blur-md p-5 transition-all hover:border-white/[0.12] hover:bg-white/[0.04]",
      span === "col-2" && "sm:col-span-2",
      span === "row-2" && "sm:row-span-2",
      className
    )}
  >
    {children}
  </motion.div>
);

/* ── Live miniatures inside feature cards ── */

function MiniPoll({ inView }: { inView: boolean }) {
  return (
    <div className="mt-3 space-y-1.5">
      {[
        { label: "Approve", pct: 68, delay: 0 },
        { label: "Delay", pct: 22, delay: 0.2 },
        { label: "More data", pct: 10, delay: 0.4 },
      ].map((o) => (
        <div key={o.label} className="relative h-6 rounded-md bg-white/[0.04] overflow-hidden">
          <motion.div
            className="absolute inset-y-0 left-0 rounded-md bg-[#3b82f6]/20"
            initial={{ width: "0%" }}
            animate={inView ? { width: `${o.pct}%` } : {}}
            transition={{ duration: 1, delay: 0.5 + o.delay, ease: "easeOut" }}
          />
          <div className="relative flex items-center justify-between px-2 h-full">
            <span className="text-[10px] font-medium text-muted-foreground">{o.label}</span>
            <motion.span
              className="text-[10px] font-bold text-accent"
              initial={{ opacity: 0 }}
              animate={inView ? { opacity: 1 } : {}}
              transition={{ duration: 0.3, delay: 1 + o.delay }}
            >{o.pct}%</motion.span>
          </div>
        </div>
      ))}
    </div>
  );
}

function MiniWordCloud({ inView }: { inView: boolean }) {
  const words = [
    { w: "growth", s: 22 }, { w: "market", s: 18 }, { w: "risk", s: 15 },
    { w: "timing", s: 13 }, { w: "budget", s: 12 }, { w: "talent", s: 11 },
  ];
  return (
    <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1 justify-center">
      {words.map(({ w, s }, i) => (
        <motion.span
          key={w}
          className="text-accent font-bold"
          style={{ fontSize: `${s}px`, opacity: 0.5 + (s / 22) * 0.5 }}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={inView ? { opacity: 0.5 + (s / 22) * 0.5, scale: 1 } : {}}
          transition={{ duration: 0.3, delay: 0.6 + i * 0.15 }}
        >{w}</motion.span>
      ))}
    </div>
  );
}

function MiniSlides({ inView }: { inView: boolean }) {
  const slides = [
    "from-indigo-600 to-blue-700",
    "from-slate-700 to-slate-800",
    "from-emerald-700 to-teal-800",
  ];
  return (
    <div className="mt-3 flex gap-1.5">
      {slides.map((g, i) => (
        <motion.div
          key={i}
          className={`flex-1 aspect-[16/10] rounded-md bg-gradient-to-br ${g}`}
          initial={{ opacity: 0, scale: 0.85 }}
          animate={inView ? { opacity: 1, scale: 1 } : {}}
          transition={{ duration: 0.35, delay: 0.5 + i * 0.15 }}
        >
          <div className="p-1.5">
            <div className="h-1 w-8 rounded bg-white/30 mb-1" />
            <div className="h-0.5 w-6 rounded bg-white/15" />
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function MiniMeeting({ inView }: { inView: boolean }) {
  return (
    <div className="mt-3 space-y-1">
      {[
        { dot: "#10b981", text: "Approved Q1 budget" },
        { dot: "#f59e0b", text: "Sarah → revised timeline" },
        { dot: "#06b6d4", text: "Reconvene in 2 weeks" },
      ].map((item, i) => (
        <motion.div
          key={i}
          className="flex items-center gap-2"
          initial={{ opacity: 0, x: -10 }}
          animate={inView ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.3, delay: 0.6 + i * 0.15 }}
        >
          <div className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: item.dot }} />
          <span className="text-[10px] text-muted-foreground">{item.text}</span>
        </motion.div>
      ))}
    </div>
  );
}

import { cn } from "@/lib/utils";

export default function FeatureShowcase() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const inView = useInView(sectionRef, { once: true, margin: "-80px" });

  return (
    <section className="px-4 py-16 sm:py-20" ref={sectionRef}>
      <div className="container-wide">
        <motion.div
          className="mb-10 max-w-xl"
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Everything between the idea and the room
          </h2>
          <p className="mt-3 text-muted-foreground">
            Create, engage your audience, capture meetings, and follow up. One tool.
          </p>
        </motion.div>

        {/* Asymmetric bento grid — hero card spans 2 cols */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

          {/* AI generation — hero card, spans 2 cols */}
          <GlassCard span="col-2" delay={0.1} inView={inView}>
            <div className="sm:flex sm:gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7c3aed]/15">
                    <Sparkles className="h-4 w-4 text-[#7c3aed]" />
                  </div>
                  <h3 className="text-sm font-semibold">AI deck generation</h3>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  One sentence becomes a full deck. Answer-first structure, action titles, evidence slides. 98 templates, 20 themes. Under 15 seconds.
                </p>
              </div>
              <div className="sm:w-48 shrink-0">
                <MiniSlides inView={inView} />
              </div>
            </div>
          </GlassCard>

          {/* Live polls */}
          <GlassCard delay={0.2} inView={inView}>
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3b82f6]/15">
                <BarChart3 className="h-3.5 w-3.5 text-[#3b82f6]" />
              </div>
              <h3 className="text-xs font-semibold">Live polls</h3>
              <span className="rounded-full bg-accent/10 px-1.5 py-px text-[8px] font-bold text-accent">NEW</span>
            </div>
            <p className="text-[10px] text-muted-foreground">QR code. Phone to vote. Results live.</p>
            <MiniPoll inView={inView} />
          </GlassCard>

          {/* Word cloud */}
          <GlassCard delay={0.25} inView={inView}>
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8b5cf6]/15">
                <Cloud className="h-3.5 w-3.5 text-[#8b5cf6]" />
              </div>
              <h3 className="text-xs font-semibold">Word cloud</h3>
              <span className="rounded-full bg-accent/10 px-1.5 py-px text-[8px] font-bold text-accent">NEW</span>
            </div>
            <p className="text-[10px] text-muted-foreground">Audience types. Cloud builds live.</p>
            <MiniWordCloud inView={inView} />
          </GlassCard>

          {/* Meeting notes */}
          <GlassCard delay={0.3} inView={inView}>
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#06b6d4]/15">
                <FileText className="h-3.5 w-3.5 text-[#06b6d4]" />
              </div>
              <h3 className="text-xs font-semibold">Meeting notes</h3>
            </div>
            <p className="text-[10px] text-muted-foreground">Record → transcribe → summarize → deck.</p>
            <MiniMeeting inView={inView} />
          </GlassCard>

          {/* Q&A */}
          <GlassCard delay={0.35} inView={inView}>
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ec4899]/15">
                <MessageSquare className="h-3.5 w-3.5 text-[#ec4899]" />
              </div>
              <h3 className="text-xs font-semibold">Q&A with upvotes</h3>
              <span className="rounded-full bg-accent/10 px-1.5 py-px text-[8px] font-bold text-accent">NEW</span>
            </div>
            <p className="text-[10px] text-muted-foreground">Audience asks. Top questions rise.</p>
            <div className="mt-3 space-y-1">
              {["What's the timeline?", "Budget impact?"].map((q, i) => (
                <motion.div
                  key={q}
                  className="flex items-center gap-2 rounded-md bg-white/[0.03] px-2 py-1"
                  initial={{ opacity: 0, x: -8 }}
                  animate={inView ? { opacity: 1, x: 0 } : {}}
                  transition={{ duration: 0.3, delay: 0.7 + i * 0.15 }}
                >
                  <span className="text-[9px] font-bold text-accent">▲{7 - i * 2}</span>
                  <span className="text-[10px] text-muted-foreground">{q}</span>
                </motion.div>
              ))}
            </div>
          </GlassCard>

          {/* Bottom row: smaller capability cards */}
          {[
            { icon: Mic, title: "Voice input", desc: "Speak. 96% accuracy.", color: "#EF4444" },
            { icon: Presentation, title: "Speech coaching", desc: "Delivery tips + prep.", color: "#F59E0B" },
            { icon: Palette, title: "Brand kit", desc: "Logo + colors auto-applied.", color: "#F43F5E", badge: "NEW" },
            { icon: Upload, title: "Import PPTX", desc: "Bring existing decks.", color: "#10B981", badge: "NEW" },
            { icon: Layers, title: "Slide library", desc: "Search past slides.", color: "#14B8A6", badge: "NEW" },
            { icon: Zap, title: "Claude MCP", desc: "'Make a deck' anywhere.", color: "#6366F1" },
          ].map((f, i) => (
            <motion.div
              key={f.title}
              className="rounded-xl border border-white/[0.05] bg-white/[0.02] p-3 flex items-center gap-3 transition-all hover:border-white/[0.1] hover:bg-white/[0.03]"
              initial={{ opacity: 0, y: 12 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.3, delay: 0.4 + i * 0.06 }}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${f.color}15` }}>
                <f.icon className="h-4 w-4" style={{ color: f.color }} />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold">{f.title}</span>
                  {f.badge && <span className="rounded-full bg-accent/10 px-1 py-px text-[7px] font-bold text-accent">{f.badge}</span>}
                </div>
                <span className="text-[10px] text-muted-foreground">{f.desc}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
