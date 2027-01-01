/**
 * SparkBars — interior.dev-inspired animated stat bars.
 * Bars animate to their values on mount/scroll. Hover shows
 * the exact value in a floating legend. Small overshoot settle.
 */

import { useState, useRef } from "react";
import { motion, useInView } from "framer-motion";

interface SparkBarData {
  label: string;
  value: number;
  color?: string;
}

interface SparkBarsProps {
  data: SparkBarData[];
  height?: number;
  className?: string;
}

export function SparkBars({ data, height = 48, className }: SparkBarsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <div ref={ref} className={className}>
      {/* Floating legend */}
      {hoveredIndex !== null && (
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] text-muted-foreground">
            {data[hoveredIndex].label}
          </span>
          <span className="text-[10px] font-bold text-accent tabular-nums">
            {data[hoveredIndex].value.toLocaleString()}
          </span>
        </div>
      )}
      <div className="flex items-end gap-[2px]" style={{ height }}>
        {data.map((d, i) => {
          const pct = (d.value / maxValue) * 100;
          return (
            <motion.div
              key={d.label}
              className="flex-1 rounded-t-sm cursor-pointer transition-opacity"
              style={{
                backgroundColor: d.color || "var(--accent, #3b82f6)",
                opacity: hoveredIndex === null || hoveredIndex === i ? 1 : 0.3,
              }}
              initial={{ height: 0 }}
              animate={inView ? { height: `${pct}%` } : { height: 0 }}
              transition={{
                duration: 0.6,
                delay: i * 0.05,
                type: "spring",
                damping: 15,
                stiffness: 200,
              }}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
            />
          );
        })}
      </div>
    </div>
  );
}
