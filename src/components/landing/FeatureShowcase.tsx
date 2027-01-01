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

        {/* Primary features — 3 large cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          {PRIMARY_FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 30 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: 0.1 + i * 0.15 }}
            >
            <Link
              to={f.href}
              className="group relative flex flex-col rounded-2xl border border-border/50 bg-card p-6 transition-all hover:border-border hover:shadow-lg hover:shadow-black/5 hover:-translate-y-0.5 h-full"
            >
              <div className="mb-4 h-1 w-10 rounded-full" style={{ backgroundColor: f.color }} />
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: `${f.color}15` }}>
                <f.icon className="h-5 w-5" style={{ color: f.color }} />
              </div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold tracking-tight">{f.title}</h3>
                {f.badge && (
                  <span className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">{f.badge}</span>
                )}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
              <div className="mt-auto pt-4">
                <span className="inline-flex items-center gap-1 text-xs font-medium transition-colors group-hover:gap-2" style={{ color: f.color }}>
                  Learn more <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
            </motion.div>
          ))}
        </div>

        {/* Secondary features — compact horizontal row */}
        <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-9">
          {SECONDARY_FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={inView ? { opacity: 1, scale: 1 } : {}}
              transition={{ duration: 0.3, delay: 0.5 + i * 0.05 }}
            >
            <Link
              to={f.href}
              className="group flex flex-col items-center rounded-xl border border-border/30 bg-card/50 p-3 text-center transition-all hover:border-border/60 hover:bg-card hover:shadow-md hover:-translate-y-0.5"
            >
              <div
                className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${f.color}12` }}
              >
                <f.icon className="h-4 w-4" style={{ color: f.color }} />
              </div>
              <h4 className="text-xs font-semibold leading-tight">{f.title}</h4>
              {f.badge && (
                <span className="mt-1 rounded-full bg-accent/10 px-1.5 py-px text-[9px] font-bold text-accent">{f.badge}</span>
              )}
              <p className="mt-1 text-[10px] leading-snug text-muted-foreground/70 line-clamp-2">{f.desc}</p>
            </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
