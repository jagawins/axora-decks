/**
 * HeatCells — interior.dev-inspired activity grid.
 * Cells fill in one-by-one like a GitHub contribution graph.
 * Each cell's opacity maps to its intensity value.
 */

import { useRef } from "react";
import { motion, useInView } from "framer-motion";

interface HeatCellsProps {
  data: number[][]; // rows of intensity values (0-1)
  color?: string;
  cellSize?: number;
  gap?: number;
  className?: string;
}

export function HeatCells({
  data,
  color = "var(--accent, #3b82f6)",
  cellSize = 10,
  gap = 2,
  className,
}: HeatCellsProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });

  let cellIndex = 0;

  return (
    <div ref={ref} className={className}>
      <div className="flex gap-[2px]">
        {data.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-[2px]">
            {col.map((intensity, ri) => {
              const idx = cellIndex++;
              return (
                <motion.div
                  key={ri}
                  className="rounded-[2px]"
                  style={{
                    width: cellSize,
                    height: cellSize,
                    backgroundColor: color,
                  }}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={
                    inView
                      ? { opacity: Math.max(0.08, intensity), scale: 1 }
                      : { opacity: 0, scale: 0 }
                  }
                  transition={{
                    duration: 0.15,
                    delay: idx * 0.012,
                    ease: "easeOut",
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Generate random heat data for demo purposes */
export function generateHeatData(cols: number, rows: number): number[][] {
  return Array.from({ length: cols }, () =>
    Array.from({ length: rows }, () => Math.random() * Math.random())
  );
}
