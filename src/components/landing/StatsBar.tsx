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
    <section className="px-4 py-10" ref={ref}>
      <div className="container-wide">
        <div className="flex flex-wrap items-center justify-center gap-3">
          {STATS.map((s, i) => (
            <motion.div
              key={s.label}
              className="flex items-center gap-2.5 rounded-full border border-white/[0.06] bg-white/[0.025] backdrop-blur-md px-5 py-2.5"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={inView ? { opacity: 1, scale: 1 } : {}}
              transition={{ duration: 0.4, delay: i * 0.08 }}
            >
              <span className="text-lg font-bold tracking-tight text-accent sm:text-xl">
                <CountUp target={s.value} prefix={s.prefix} suffix={s.suffix} active={inView} />
              </span>
              <span className="text-xs text-muted-foreground">{s.label}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
