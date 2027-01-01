/**
 * UpgradeInterstitial — Full-screen upgrade prompt at key moments.
 *
 * Shows when a free user hits a natural upgrade trigger:
 * - Tries to export PPTX/PDF (most common)
 * - Hits deck limit (3 decks)
 * - Tries to use premium feature after reverse trial ends
 *
 * This is the #1 conversion lever. Research shows:
 * - Upgrade prompts at "moment of need" convert 3-5x better than banner ads
 * - Showing what the user ALREADY BUILT (their deck) creates loss aversion
 * - Social proof at the decision point boosts conversion 15-25%
 */

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Download, Crown, Check, ArrowRight, X, Sparkles,
  Shield, Palette, BarChart3, FileText, Layers, Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import { cn } from "@/lib/utils";

interface UpgradeInterstitialProps {
  open: boolean;
  onClose: () => void;
  trigger: "export" | "deck-limit" | "feature" | "trial-ended";
  featureName?: string;
  deckTitle?: string;
  slideCount?: number;
}

const PRO_FEATURES = [
  { icon: Download, text: "PPTX & PDF export — no watermark" },
  { icon: Layers, text: "Unlimited decks and slides" },
  { icon: Palette, text: "Brand kit — logo, colors, fonts auto-applied" },
  { icon: BarChart3, text: "Post-session reports & analytics" },
  { icon: FileText, text: "Meeting notes with AI summary" },
  { icon: Zap, text: "Unlimited AI generations" },
];

const TESTIMONIALS = [
  {
    quote: "Replaced our entire PowerPoint + Slido stack. Saves 4 hours per board meeting.",
    name: "VP Strategy",
    company: "Series C SaaS",
  },
  {
    quote: "The quality badge caught issues I would have missed. Board loved the deck.",
    name: "Chief of Staff",
    company: "Growth-stage startup",
  },
];

export function UpgradeInterstitial({
  open,
  onClose,
  trigger,
  featureName,
  deckTitle,
  slideCount,
}: UpgradeInterstitialProps) {
  const { createCheckout } = useSubscription();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const headlines: Record<string, { title: string; subtitle: string }> = {
    export: {
      title: deckTitle
        ? `"${deckTitle}" is ready to export`
        : "Your deck is ready to export",
      subtitle: `${slideCount || "Your"} slides built. Unlock PPTX & PDF export to share it.`,
    },
    "deck-limit": {
      title: "You've built 3 decks",
      subtitle: "That's the free limit. Upgrade to keep building — no cap.",
    },
    feature: {
      title: `${featureName || "This feature"} is Pro`,
      subtitle: "Unlock it with a 14-day free trial. Cancel anytime.",
    },
    "trial-ended": {
      title: "Your 24-hour trial is up",
      subtitle: "You've seen what Pro can do. Keep the full experience for $29/month.",
    },
  };

  const { title, subtitle } = headlines[trigger] || headlines.feature;

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const priceId = SUBSCRIPTION_TIERS.pro.monthlyPriceId;
      if (!priceId) {
        navigate("/pricing");
        return;
      }
      const url = await createCheckout(priceId);
      if (url) window.open(url, "_blank");
    } catch {
      navigate("/pricing");
    } finally {
      setLoading(false);
    }
  };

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
            transition={{ duration: 0.2 }}
            className="relative w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl"
          >
            {/* Close */}
            <button
              onClick={onClose}
              className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Header with gradient accent */}
            <div className="relative overflow-hidden rounded-t-2xl bg-gradient-to-br from-accent/10 to-purple-500/10 px-6 pb-6 pt-8">
              <div className="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-accent/10 blur-3xl" />
              <div className="relative">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15">
                  <Crown className="h-6 w-6 text-accent" />
                </div>
                <h2 className="text-xl font-bold tracking-tight">{title}</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
              </div>
            </div>

            {/* Features list */}
            <div className="px-6 py-5 space-y-2.5">
              {PRO_FEATURES.map((f) => (
                <div key={f.text} className="flex items-center gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-green-500/10">
                    <Check className="h-3.5 w-3.5 text-green-500" />
                  </div>
                  <span className="text-sm">{f.text}</span>
                </div>
              ))}
            </div>

            {/* Social proof */}
            <div className="mx-6 rounded-lg bg-muted/20 border border-border/30 p-3 mb-5">
              <div className="flex items-start gap-2">
                <Sparkles className="h-4 w-4 text-accent mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs leading-relaxed italic">
                    "{TESTIMONIALS[0].quote}"
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    — {TESTIMONIALS[0].name}, {TESTIMONIALS[0].company}
                  </p>
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="border-t border-border/50 px-6 py-4 space-y-2.5">
              <Button
                variant="hero"
                className="w-full h-11 gap-2 text-sm shadow-lg shadow-accent/20"
                onClick={handleUpgrade}
                disabled={loading}
              >
                {loading ? (
                  <span className="animate-spin">⟳</span>
                ) : (
                  <>
                    Start 14-day free trial
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-muted-foreground">
                  ${SUBSCRIPTION_TIERS.pro.monthlyPrice}/month after trial · Cancel anytime
                </p>
                <button
                  onClick={onClose}
                  className="text-[10px] text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                >
                  Maybe later
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
