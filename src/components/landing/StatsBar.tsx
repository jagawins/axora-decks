/**
 * StatsBar — Animated stats strip with counting numbers.
 * Numbers count up when scrolled into view using requestAnimationFrame.
 * Each stat stagger-fades in with framer-motion.
 */

import { useRef, useState, useEffect } from "react";
import { motion, useInView } from "framer-motion";

interface Stat {
  value: number;
  suffix?: string;
  prefix?: string;
  label: string;
}

const STATS: Stat[] = [
  { prefix: "< ", value: 15, suffix: "s", label: "Deck generation" },
  { value: 96, suffix: "%", label: "Voice accuracy" },
  { value: 98, label: "Templates" },
  { value: 7, label: "Interactive types" },
  { value: 20, label: "Themes" },
];

function CountUp({ target, prefix, suffix, active }: {
  target: number; prefix?: string; suffix?: string; active: boolean;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!active) return;
    const duration = 1400;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
      setDisplay(Math.round(eased * target));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [active, target]);

  return <>{prefix}{active ? display : 0}{suffix}</>;
}

export default function StatsBar() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-50px" });

  return (
    <section className="border-y border-border/30 bg-muted/20 px-4 py-8" ref={ref}>
      <div className="container-wide">
        <div className="flex flex-wrap items-center justify-between gap-6">
          {STATS.map((s, i) => (
            <motion.div
              key={s.label}
              className="text-center flex-1 min-w-[100px]"
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.1 }}
            >
              <p className="text-2xl font-bold tracking-tight text-accent sm:text-3xl">
                <CountUp target={s.value} prefix={s.prefix} suffix={s.suffix} active={inView} />
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
