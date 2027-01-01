/**
 * ExportPreviewGate — "Preview before you pay" conversion trigger.
 *
 * When a free user clicks Export, instead of immediately blocking:
 * 1. Shows a blurred preview of their deck as PPTX/PDF
 * 2. "Your deck will look like this" with a watermark overlay
 * 3. "Remove watermark and export" CTA
 *
 * This converts better than a hard gate because:
 * - Loss aversion: they can SEE their work, almost ready
 * - Reduces risk perception: "it really does look good"
 * - The watermark creates urgency without blocking
 */

import { motion, AnimatePresence } from "framer-motion";
import {
  Download, X, Lock, ArrowRight, Check, Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import { useState } from "react";

interface ExportPreviewGateProps {
  open: boolean;
  onClose: () => void;
  format: "pptx" | "pdf";
  deckTitle: string;
  slideCount: number;
}

export function ExportPreviewGate({
  open,
  onClose,
  format,
  deckTitle,
  slideCount,
}: ExportPreviewGateProps) {
  const { createCheckout } = useSubscription();
  const [loading, setLoading] = useState(false);

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const priceId = SUBSCRIPTION_TIERS.pro.monthlyPriceId;
      if (priceId) {
        const url = await createCheckout(priceId);
        if (url) window.open(url, "_blank");
      }
    } catch {} finally {
      setLoading(false);
    }
  };

  const formatLabel = format === "pptx" ? "PowerPoint" : "PDF";
  const formatExt = format === "pptx" ? ".pptx" : ".pdf";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="relative w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
          >
            <button
              onClick={onClose}
              className="absolute right-3 top-3 rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Mock export preview */}
            <div className="relative bg-muted/20 p-6 pb-4">
              {/* File icon with format */}
              <div className="mx-auto w-fit">
                <div className="relative">
                  {/* File shape */}
                  <div className="w-32 h-40 bg-gradient-to-b from-white to-gray-100 rounded-lg shadow-lg border border-gray-200 flex flex-col items-center justify-center overflow-hidden">
                    {/* Mini slide previews */}
                    <div className="grid grid-cols-2 gap-1 p-3 w-full">
                      {Array.from({ length: Math.min(slideCount, 4) }).map((_, i) => (
                        <div
                          key={i}
                          className="aspect-[16/10] rounded-sm bg-gradient-to-br from-indigo-500 to-blue-600 opacity-80"
                        />
                      ))}
                    </div>
                    {/* Watermark overlay */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="rotate-[-20deg] text-black/[0.08] text-2xl font-black tracking-wider select-none">
                        AXIVA FREE
                      </div>
                    </div>
                  </div>
                  {/* Format badge */}
                  <div className="absolute -bottom-2 -right-2 rounded-md bg-accent px-2 py-0.5 text-[10px] font-bold text-white shadow-lg">
                    {formatExt}
                  </div>
                </div>
              </div>

              <div className="text-center mt-4">
                <p className="text-sm font-semibold">{deckTitle}</p>
                <p className="text-xs text-muted-foreground">
                  {slideCount} slides · Ready to export as {formatLabel}
                </p>
              </div>
            </div>

            {/* Upgrade prompt */}
            <div className="px-6 py-5 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-amber-500" />
                  <span className="text-sm font-semibold">
                    Free exports include a watermark
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Upgrade to Pro to export clean {formatLabel} files — no watermark, full quality, ready to present.
                </p>
              </div>

              {/* What Pro includes */}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { icon: Check, text: "No watermark" },
                  { icon: Check, text: "PPTX & PDF" },
                  { icon: Check, text: "Brand kit applied" },
                  { icon: Check, text: "QR presenter view" },
                ].map((f) => (
                  <div key={f.text} className="flex items-center gap-1.5">
                    <f.icon className="h-3 w-3 text-green-500" />
                    <span className="text-[11px]">{f.text}</span>
                  </div>
                ))}
              </div>

              {/* CTAs */}
              <div className="space-y-2 pt-1">
                <Button
                  variant="hero"
                  className="w-full h-10 gap-2 text-sm shadow-lg shadow-accent/20"
                  onClick={handleUpgrade}
                  disabled={loading}
                >
                  Remove watermark — Start free trial
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
                <button
                  onClick={onClose}
                  className="w-full text-center text-[11px] text-muted-foreground hover:text-foreground py-1"
                >
                  Export with watermark (PNG only)
                </button>
              </div>

              <p className="text-[10px] text-muted-foreground text-center">
                14-day free trial · ${SUBSCRIPTION_TIERS.pro.monthlyPrice}/month after · Cancel anytime
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
