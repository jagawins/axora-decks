/**
 * FinalCTA — Bottom call-to-action section.
 * Animated entrance with glowing CTA button.
 */

import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, useInView } from "framer-motion";

export default function FinalCTA() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="relative px-4 py-20 sm:py-28 overflow-hidden" ref={ref}>
      {/* Background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="h-[400px] w-[600px] rounded-full bg-[#3b82f6]/[0.07] blur-[150px]" />
        <div className="absolute top-10 right-1/3 h-[250px] w-[350px] rounded-full bg-[#7c3aed]/[0.05] blur-[130px]" />
      </div>

      <div className="container-wide text-center relative">
        <motion.h2
          className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl"
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
        >
          Your next presentation starts here
        </motion.h2>
        <motion.p
          className="mx-auto mt-4 max-w-lg text-lg text-muted-foreground"
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.15 }}
        >
          Describe what you need. AI builds the deck. You present with confidence.
        </motion.p>
        <motion.div
          className="mt-8 flex flex-wrap items-center justify-center gap-4"
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <Button variant="hero" size="lg" asChild className="h-12 gap-2 px-8 text-base shadow-lg shadow-accent/20">
            <Link to="/auth?mode=signup&next=%2Fcreate">
              Start free <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" size="lg" asChild className="h-12 px-8">
            <Link to="/demo">View sample deck</Link>
          </Button>
        </motion.div>
        <motion.p
          className="mt-4 text-sm text-muted-foreground"
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          Free forever for 3 decks. No credit card.
        </motion.p>
      </div>
    </section>
  );
}
