/**
 * FeatureShowcase — Visual feature cards with bold colors.
 * Each card has a colored accent bar, icon, and sharp copy.
 * No screenshots (we don't have polished ones yet) — uses
 * the icon + description pattern like Linear/Notion.
 */

import { Link } from "react-router-dom";
import {
  Mic, Sparkles, BarChart3, FileText, Presentation,
  Zap, ArrowRight,
} from "lucide-react";

const FEATURES = [
  {
    icon: Mic,
    title: "Voice input",
    desc: "Speak your brief or record a meeting. OpenAI transcribes at 96% accuracy. Your words become slides.",
    color: "#EF4444",
    href: "/create",
  },
  {
    icon: Sparkles,
    title: "AI generation",
    desc: "One sentence becomes a full deck. Answer-first structure, evidence slides, action titles. Under 15 seconds.",
    color: "#7C3AED",
    href: "/create",
  },
  {
    icon: BarChart3,
    title: "Live polls",
    desc: "QR code on screen. Audience votes from their phone. Results update live. No separate tool.",
    color: "#3B82F6",
    href: "/features",
  },
  {
    icon: FileText,
    title: "Meeting notes",
    desc: "Record, transcribe, summarize. Decisions, action items, follow-ups. Create a deck from the transcript.",
    color: "#06B6D4",
    href: "/dashboard?tab=meeting-notes",
  },
  {
    icon: Presentation,
    title: "Speech coaching",
    desc: "Vocal tips, story structure, pre-flight checklist. The only tool that coaches you on delivery.",
    color: "#F59E0B",
    href: "/executive",
  },
  {
    icon: Zap,
    title: "In Claude's directory",
    desc: "Say 'make a deck' in any Claude conversation. AXIVA builds it and returns a link. No app switching.",
    color: "#10B981",
    href: "/integrations/claude",
  },
];

export default function FeatureShowcase() {
  return (
    <section className="px-4 py-16 sm:py-20">
      <div className="container-wide">
        <div className="mb-10 max-w-xl">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Everything between the idea and the room
          </h2>
          <p className="mt-3 text-muted-foreground">
            Create, prepare, present, and follow up. One tool.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Link
              key={f.title}
              to={f.href}
              className="group relative flex flex-col rounded-2xl border border-border/50 bg-card p-6 transition-all hover:border-border hover:shadow-lg hover:shadow-black/5 hover:-translate-y-0.5"
            >
              {/* Accent bar */}
              <div
                className="mb-4 h-1 w-10 rounded-full"
                style={{ backgroundColor: f.color }}
              />

              <div
                className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${f.color}15` }}
              >
                <f.icon className="h-5 w-5" style={{ color: f.color }} />
              </div>

              <h3 className="text-base font-semibold tracking-tight">
                {f.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {f.desc}
              </p>

              <div className="mt-auto pt-4">
                <span
                  className="inline-flex items-center gap-1 text-xs font-medium transition-colors group-hover:gap-2"
                  style={{ color: f.color }}
                >
                  Learn more
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
