/**
 * TemplateSampler — Visual grid of template previews on the homepage.
 * Shows 6 templates with their themed colors to demonstrate variety.
 * Like Gamma's template grid that makes you want to click.
 */

import { useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, useInView } from "framer-motion";
import { HeatCells, generateHeatData } from "@/components/micro/HeatCells";

const SAMPLE_TEMPLATES = [
  { title: "Board Update", category: "Strategy", gradient: "from-slate-700 to-blue-900", text: "text-blue-100" },
  { title: "Investor Pitch", category: "Startup", gradient: "from-rose-400 to-orange-300", text: "text-rose-950" },
  { title: "Go-to-Market", category: "Sales", gradient: "from-yellow-300 to-lime-400", text: "text-green-950" },
  { title: "Product Roadmap", category: "Product", gradient: "from-indigo-950 to-violet-950", text: "text-violet-200" },
  { title: "Quarterly Review", category: "Operations", gradient: "from-violet-200 to-indigo-100", text: "text-indigo-950" },
  { title: "AI Strategy", category: "AI & Data", gradient: "from-emerald-900 to-green-950", text: "text-emerald-200" },
  { title: "Sales Enablement", category: "Sales", gradient: "from-pink-400 to-fuchsia-500", text: "text-white" },
  { title: "Crisis Comms", category: "Leadership", gradient: "from-orange-700 to-amber-800", text: "text-amber-100" },
];

export default function TemplateSampler() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const heatData = useMemo(() => generateHeatData(16, 5), []);

  return (
    <section className="px-4 py-16 sm:py-20 border-t border-border/30" ref={ref}>
      <div className="container-wide">
        <motion.div
          className="mb-10 flex flex-wrap items-end justify-between gap-4"
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5 }}
        >
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              98 templates, all AI-customizable
            </h2>
            <p className="mt-2 text-muted-foreground">
              Board decks, pitch decks, strategy briefs, and more. Each one adapts to your content.
            </p>
          </div>
          <Button variant="outline" asChild className="gap-2">
            <Link to="/templates">
              Browse all <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </motion.div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
          {SAMPLE_TEMPLATES.map((t, i) => (
            <motion.div
              key={t.title}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={inView ? { opacity: 1, y: 0, scale: 1 } : {}}
              transition={{ duration: 0.4, delay: 0.1 + i * 0.08 }}
            >
            <Link
              to="/templates"
              className="group relative aspect-[4/3] overflow-hidden rounded-xl transition-all hover:scale-[1.03] hover:shadow-xl block"
            >
              <div
                className={`absolute inset-0 bg-gradient-to-br ${t.gradient} flex flex-col justify-end p-4`}
              >
                <p className={`text-[10px] font-medium uppercase tracking-wider opacity-70 ${t.text}`}>
                  {t.category}
                </p>
                <h3 className={`text-sm font-bold leading-tight sm:text-base ${t.text}`}>
                  {t.title}
                </h3>
              </div>
            </Link>
            </motion.div>
          ))}
        </div>

        {/* Activity heat map — shows templates are actively used */}
        <motion.div
          className="mt-6 flex items-center justify-between rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3"
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.5, delay: 0.8 }}
        >
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground">Template usage this month</p>
            <p className="text-[9px] text-muted-foreground/50">Active across all categories</p>
          </div>
          <HeatCells data={heatData} cellSize={8} color="#3b82f6" />
        </motion.div>
      </div>
    </section>
  );
}
