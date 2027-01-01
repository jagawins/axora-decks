/**
 * QuotaRing — interior.dev-inspired circular progress with overshoot.
 * The ring animates to its value with a spring that slightly overshoots
 * then settles — feels alive, not mechanical.
 */

import { useRef } from "react";
import { motion, useInView } from "framer-motion";

interface QuotaRingProps {
  value: number; // 0-100
  label: string;
  sublabel?: string;
  size?: number;
  strokeWidth?: number;
  color?: string;
  className?: string;
}

export function QuotaRing({
  value,
  label,
  sublabel,
  size = 80,
  strokeWidth = 6,
  color = "var(--accent, #3b82f6)",
  className,
}: QuotaRingProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div ref={ref} className={`flex flex-col items-center gap-1.5 ${className || ""}`}>
      <div className="relative" style={{ width: size, height: size }}>
        {/* Background ring */}
        <svg width={size} height={size} className="rotate-[-90deg]">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-white/[0.06]"
          />
          {/* Animated fill ring */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={inView ? { strokeDashoffset: offset } : { strokeDashoffset: circumference }}
            transition={{
              duration: 1,
              delay: 0.2,
              type: "spring",
              damping: 12,
              stiffness: 100,
            }}
          />
        </svg>
        {/* Center value */}
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold tabular-nums">{value}%</span>
        </div>
      </div>
      <span className="text-[10px] font-medium text-muted-foreground">{label}</span>
      {sublabel && (
        <span className="text-[9px] text-muted-foreground/60">{sublabel}</span>
      )}
    </div>
  );
}
