/**
 * DeckQualityBadge — Live quality score in the editor toolbar.
 * Shows a letter grade that updates as the user edits.
 * Click to expand and see specific issues with auto-fix suggestions.
 */

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2, AlertTriangle, Info, ChevronDown, Sparkles, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { QuotaRing } from "@/components/micro/QuotaRing";
import {
  checkDeckQuality,
  getQualityLabel,
  type QualityIssue,
  type QualityReport,
} from "@/lib/deck-quality";

interface DeckQualityBadgeProps {
  blocks: Array<{ type: string; content: Record<string, unknown> }>;
}

export function DeckQualityBadge({ blocks }: DeckQualityBadgeProps) {
  const [expanded, setExpanded] = useState(false);

  const report: QualityReport = useMemo(
    () => checkDeckQuality(blocks),
    [blocks]
  );

  const { label, color, emoji } = getQualityLabel(report.score);

  const errorCount = report.issues.filter((i) => i.severity === "error").length;
  const warningCount = report.issues.filter((i) => i.severity === "warning").length;

  return (
    <div className="relative">
      {/* Badge */}
      <button
        onClick={() => setExpanded(!expanded)}
        className={cn(
          "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all",
          "border hover:shadow-md",
          report.score >= 80
            ? "border-green-500/30 bg-green-500/10 text-green-500 hover:bg-green-500/15"
            : report.score >= 60
            ? "border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/15"
            : "border-red-500/30 bg-red-500/10 text-red-500 hover:bg-red-500/15"
        )}
      >
        <span className="text-sm">{emoji}</span>
        <span className="hidden sm:inline">{label}</span>
        <ChevronDown
          className={cn(
            "h-3 w-3 transition-transform",
            expanded && "rotate-180"
          )}
        />
      </button>

      {/* Expanded panel */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: -5, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -5, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-border bg-card shadow-xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" style={{ color }} />
                <span className="text-sm font-semibold">Deck Quality</span>
              </div>
              <div className="flex items-center gap-3">
                <QuotaRing
                  value={report.score}
                  label=""
                  size={36}
                  strokeWidth={3}
                  color={color}
                />
                <button
                  onClick={() => setExpanded(false)}
                  className="rounded p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Issues */}
            <div className="max-h-60 overflow-y-auto">
              {report.issues.length === 0 ? (
                <div className="flex items-center gap-2 px-4 py-6 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-green-500" />
                  <div>
                    <p className="text-sm font-semibold text-green-500">
                      Perfect score
                    </p>
                    <p className="text-xs text-muted-foreground">
                      No design issues found
                    </p>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-border/30">
                  {report.issues.map((issue, i) => (
                    <IssueRow key={i} issue={issue} />
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            {report.issues.length > 0 && (
              <div className="border-t border-border/50 px-4 py-2.5">
                <p className="text-[10px] text-muted-foreground">
                  {errorCount > 0 && (
                    <span className="text-red-500 font-medium">
                      {errorCount} error{errorCount > 1 ? "s" : ""}
                    </span>
                  )}
                  {errorCount > 0 && warningCount > 0 && " · "}
                  {warningCount > 0 && (
                    <span className="text-amber-500 font-medium">
                      {warningCount} warning{warningCount > 1 ? "s" : ""}
                    </span>
                  )}
                  {" · "}
                  Fix these for a higher score
                </p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function IssueRow({ issue }: { issue: QualityIssue }) {
  const Icon =
    issue.severity === "error"
      ? AlertTriangle
      : issue.severity === "warning"
      ? AlertTriangle
      : Info;

  const iconColor =
    issue.severity === "error"
      ? "text-red-500"
      : issue.severity === "warning"
      ? "text-amber-500"
      : "text-muted-foreground";

  return (
    <div className="flex items-start gap-2.5 px-4 py-2.5">
      <Icon className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", iconColor)} />
      <div className="min-w-0">
        <p className="text-xs leading-relaxed">{issue.message}</p>
        {issue.slideIndex >= 0 && (
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Slide {issue.slideIndex + 1}
          </p>
        )}
      </div>
    </div>
  );
}
