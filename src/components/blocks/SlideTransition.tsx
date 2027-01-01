/**
 * SlideTransition — Wraps slide content with smooth enter/exit animations.
 * Used in the editor, presenter, and preview modes.
 *
 * Uses framer-motion for GPU-accelerated transitions.
 */

import { ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";

export type TransitionType = "fade" | "slide-up" | "slide-left" | "scale" | "none";

interface SlideTransitionProps {
  children: ReactNode;
  slideKey: string | number;
  transition?: TransitionType;
  duration?: number;
}

const variants: Record<TransitionType, {
  initial: Record<string, number>;
  animate: Record<string, number>;
  exit: Record<string, number>;
}> = {
  fade: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
  },
  "slide-up": {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -10 },
  },
  "slide-left": {
    initial: { opacity: 0, x: 30 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -30 },
  },
  scale: {
    initial: { opacity: 0, scale: 0.96 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 1.02 },
  },
  none: {
    initial: { opacity: 1 },
    animate: { opacity: 1 },
    exit: { opacity: 1 },
  },
};

export function SlideTransition({
  children,
  slideKey,
  transition = "fade",
  duration = 0.3,
}: SlideTransitionProps) {
  if (transition === "none") {
    return <>{children}</>;
  }

  const v = variants[transition];

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={slideKey}
        initial={v.initial}
        animate={v.animate}
        exit={v.exit}
        transition={{ duration, ease: [0.25, 0.1, 0.25, 1] }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * BlockEntrance — Subtle entrance animation for individual blocks
 * when they first appear in the editor.
 */
export function BlockEntrance({
  children,
  index = 0,
  enabled = true,
}: {
  children: ReactNode;
  index?: number;
  enabled?: boolean;
}) {
  if (!enabled) return <>{children}</>;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.35,
        delay: Math.min(index * 0.06, 0.4),
        ease: [0.25, 0.1, 0.25, 1],
      }}
    >
      {children}
    </motion.div>
  );
}
