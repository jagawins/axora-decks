/**
 * EngagementNudge — Context-aware upgrade prompts on the dashboard.
 *
 * Shows different messages based on user behavior:
 * - New user (0 decks): Welcome + quick-start
 * - Active user (1-2 decks): Show what they're missing
 * - At limit (3 decks): Urgency + upgrade
 * - Returning user (hasn't created in 7+ days): Re-engagement
 *
 * Research: "Social proof at the right moment... works best
 * not on the pricing page, but in the moment when a user
 * is weighing the decision." — Appcues
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, ArrowRight, X, Download, BarChart3,
  Mic, Crown, Zap, Gift,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";
import {
  getDeckGenCount,
  getEffectiveDeckLimit,
  getDecksRemaining,
  isInReverseTrial,
  getReverseTrialHoursLeft,
} from "@/lib/usage-gates";
import { cn } from "@/lib/utils";

type NudgeType =
  | "reverse-trial"
  | "first-deck-done"
  | "second-deck"
  | "limit-approaching"
  | "at-limit"
  | "win-back"
  | null;

function getNudgeType(tier: string, deckCount: number, projectCount: number): NudgeType {
  if (tier !== "free") return null;

  // Reverse trial active — countdown urgency
  if (isInReverseTrial()) return "reverse-trial";

  const limit = getEffectiveDeckLimit(tier);

  // At limit
  if (projectCount >= limit) return "at-limit";

  // Approaching limit (1 away)
  if (projectCount === limit - 1) return "limit-approaching";

  // Just created first deck
  if (deckCount === 1) return "first-deck-done";

  // Created second deck — they're engaged
  if (deckCount === 2) return "second-deck";

  return null;
}

interface EngagementNudgeProps {
  projectCount: number;
}

export function EngagementNudge({ projectCount }: EngagementNudgeProps) {
  const { subscription, createCheckout } = useSubscription();
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(false);

  const deckCount = getDeckGenCount();
  const nudgeType = getNudgeType(subscription.tier, deckCount, projectCount);

  if (!nudgeType || dismissed) return null;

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

  const configs: Record<NonNullable<NudgeType>, {
    icon: typeof Sparkles;
    iconColor: string;
    bgColor: string;
    borderColor: string;
    title: string;
    subtitle: string;
    cta: string;
    ctaAction: "upgrade" | "create" | "explore";
    secondaryCta?: string;
  }> = {
    "reverse-trial": {
      icon: Gift,
      iconColor: "text-purple-500",
      bgColor: "bg-purple-500/5",
      borderColor: "border-purple-500/20",
      title: `${getReverseTrialHoursLeft()}h left on your full-access trial`,
      subtitle: "You have Pro access right now — try PPTX export, brand kit, and unlimited AI. After that it's the free tier.",
      cta: "Keep Pro — $29/month",
      ctaAction: "upgrade",
    },
    "first-deck-done": {
      icon: Sparkles,
      iconColor: "text-green-500",
      bgColor: "bg-green-500/5",
      borderColor: "border-green-500/20",
      title: "Nice — your first deck is built",
      subtitle: "You have 2 more free decks. Pro users create unlimited decks with PPTX export, brand kit, and live polls.",
      cta: "Try Pro free for 14 days",
      ctaAction: "upgrade",
      secondaryCta: "Create another deck",
    },
    "second-deck": {
      icon: Zap,
      iconColor: "text-amber-500",
      bgColor: "bg-amber-500/5",
      borderColor: "border-amber-500/20",
      title: "You're on a roll — 1 free deck left",
      subtitle: "Upgrade now to keep building. Pro includes PPTX export, meeting notes, and word clouds for your audience.",
      cta: "Upgrade to Pro",
      ctaAction: "upgrade",
    },
    "limit-approaching": {
      icon: Crown,
      iconColor: "text-amber-500",
      bgColor: "bg-amber-500/5",
      borderColor: "border-amber-500/20",
      title: "Last free deck available",
      subtitle: "After this, you'll need Pro to create more. Start your 14-day trial now — cancel anytime.",
      cta: "Start free trial",
      ctaAction: "upgrade",
    },
    "at-limit": {
      icon: Crown,
      iconColor: "text-accent",
      bgColor: "bg-accent/5",
      borderColor: "border-accent/20",
      title: "You've reached the free limit",
      subtitle: "Upgrade to Pro for unlimited decks, PPTX/PDF export, brand kit, live polls with reports, and meeting notes.",
      cta: "Upgrade to Pro — 14 days free",
      ctaAction: "upgrade",
    },
    "win-back": {
      icon: Mic,
      iconColor: "text-cyan-500",
      bgColor: "bg-cyan-500/5",
      borderColor: "border-cyan-500/20",
      title: "Welcome back",
      subtitle: "While you were away we added word clouds, Q&A, slide library search, and brand kit. Try them free.",
      cta: "See what's new",
      ctaAction: "explore",
    },
  };

  const config = configs[nudgeType];

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "relative rounded-xl border p-4 mb-4",
        config.bgColor,
        config.borderColor
      )}
    >
      <button
        onClick={() => setDismissed(true)}
        className="absolute right-3 top-3 rounded-full p-1 text-muted-foreground hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>

      <div className="flex items-start gap-3">
        <div className={cn("mt-0.5 shrink-0", config.iconColor)}>
          <config.icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold pr-6">{config.title}</p>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
            {config.subtitle}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {config.ctaAction === "upgrade" ? (
              <Button
                variant="hero"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={handleUpgrade}
                disabled={loading}
              >
                {config.cta}
                <ArrowRight className="h-3 w-3" />
              </Button>
            ) : config.ctaAction === "create" ? (
              <Button variant="hero" size="sm" className="h-8 gap-1.5 text-xs" asChild>
                <Link to="/create">{config.cta} <ArrowRight className="h-3 w-3" /></Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" asChild>
                <Link to="/features">{config.cta} <ArrowRight className="h-3 w-3" /></Link>
              </Button>
            )}
            {config.secondaryCta && (
              <Button variant="ghost" size="sm" className="h-8 text-xs" asChild>
                <Link to="/create">{config.secondaryCta}</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
