/**
 * PollReport — Post-session analytics report for a live poll.
 *
 * Shows: total participants, response breakdown, timeline,
 * word cloud visualization, Q&A questions ranked by votes,
 * and export option.
 *
 * Route: /polls/:id/report
 */

import { useState, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { SparkBars } from "@/components/micro/SparkBars";
import { QuotaRing } from "@/components/micro/QuotaRing";
import {
  BarChart3, Users, MessageSquare, Cloud, Clock,
  ArrowLeft, Download, ChevronUp, Trophy, Star,
  Copy, Check, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { csvCell } from "@/lib/csv";

interface PollData {
  id: string;
  code: string;
  poll_type: string;
  question: string;
  options: string[];
  results: Record<string, number>;
  participant_count: number;
  is_active: boolean;
  created_at: string;
  correct_answer?: string | null;
}

interface VoteRecord {
  id: string;
  choice: string;
  created_at: string;
  voter_id: string;
}

export default function PollReport() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [poll, setPoll] = useState<PollData | null>(null);
  const [votes, setVotes] = useState<VoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id || !user) return;
    (async () => {
      // Load poll
      const { data: pollData } = await supabase
        .from("live_polls" as any)
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single();

      if (pollData) {
        setPoll(pollData as unknown as PollData);

        // Load individual votes
        const { data: voteData } = await supabase
          .from("live_poll_votes" as any)
          .select("*")
          .eq("poll_id", id)
          .order("created_at", { ascending: true });

        setVotes((voteData || []) as unknown as VoteRecord[]);
      }
      setLoading(false);
    })();
  }, [id, user]);

  // Computed stats
  const stats = useMemo(() => {
    if (!poll) return null;
    const results = poll.results || {};
    const totalResponses = Object.values(results).reduce((a, b) => a + b, 0);
    const uniqueVoters = new Set(votes.map((v) => v.voter_id.split(":")[0])).size;
    const topChoice = Object.entries(results).sort(([, a], [, b]) => b - a)[0];
    const duration = votes.length > 1
      ? Math.round(
          (new Date(votes[votes.length - 1].created_at).getTime() -
            new Date(votes[0].created_at).getTime()) /
            60000
        )
      : 0;

    return {
      totalResponses,
      uniqueVoters: uniqueVoters || totalResponses,
      topChoice: topChoice ? topChoice[0] : "-",
      topChoicePct: topChoice && totalResponses > 0
        ? Math.round((topChoice[1] / totalResponses) * 100)
        : 0,
      duration,
      results,
    };
  }, [poll, votes]);

  const exportCSV = () => {
    if (!poll || !stats) return;
    const lines = ["Choice,Votes,Percentage"];
    Object.entries(stats.results)
      .sort(([, a], [, b]) => b - a)
      .forEach(([choice, count]) => {
        const pct = stats.totalResponses > 0
          ? Math.round((count / stats.totalResponses) * 100)
          : 0;
        lines.push(`${csvCell(choice)},${count},${pct}%`);
      });
    lines.push("");
    lines.push(`Total Responses,${stats.totalResponses}`);
    lines.push(`Unique Participants,${stats.uniqueVoters}`);
    lines.push(`Duration,${stats.duration} min`);

    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `poll-report-${poll.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyLink = () => {
    if (!poll) return;
    navigator.clipboard.writeText(`https://axiva.ai/live/${poll.code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (!poll || !stats) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
        <BarChart3 className="h-12 w-12 text-muted-foreground mb-4" />
        <h1 className="text-xl font-bold mb-2">Report Not Found</h1>
        <p className="text-sm text-muted-foreground mb-4">
          This poll doesn't exist or you don't have access.
        </p>
        <Button variant="outline" asChild>
          <Link to="/dashboard?tab=live-polls">Back to Polls</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Poll Report — {poll.question} — AXIVA</title>
      </Helmet>

      {/* Header */}
      <header className="border-b border-border/30 bg-card/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard?tab=live-polls"
              className="rounded-lg p-2 hover:bg-muted transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-sm font-bold">Session Report</h1>
              <p className="text-xs text-muted-foreground font-mono">#{poll.code}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={copyLink}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Share"}
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={exportCSV}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* Poll question */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-bold text-accent uppercase tracking-wider">
              {poll.poll_type === "quiz" ? "Quiz" : poll.poll_type === "wordcloud" ? "Word Cloud" : poll.poll_type === "qa" ? "Q&A" : "Poll"}
            </span>
            <span className={cn(
              "text-[10px] font-semibold px-2 py-0.5 rounded-full",
              poll.is_active ? "bg-green-500/10 text-green-500" : "bg-muted text-muted-foreground"
            )}>
              {poll.is_active ? "Active" : "Closed"}
            </span>
          </div>
          <h2 className="text-2xl font-bold">{poll.question}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Created {new Date(poll.created_at).toLocaleDateString("en-US", {
              month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
            })}
          </p>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="rounded-xl border border-border/30 bg-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <Users className="h-4 w-4 text-accent" />
              <span className="text-xs text-muted-foreground">Participants</span>
            </div>
            <p className="text-2xl font-bold">{stats.uniqueVoters}</p>
          </div>
          <div className="rounded-xl border border-border/30 bg-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="h-4 w-4 text-accent" />
              <span className="text-xs text-muted-foreground">Responses</span>
            </div>
            <p className="text-2xl font-bold">{stats.totalResponses}</p>
          </div>
          <div className="rounded-xl border border-border/30 bg-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <Trophy className="h-4 w-4 text-accent" />
              <span className="text-xs text-muted-foreground">Top Response</span>
            </div>
            <p className="text-lg font-bold truncate">{stats.topChoice}</p>
            <p className="text-xs text-muted-foreground">{stats.topChoicePct}%</p>
          </div>
          <div className="rounded-xl border border-border/30 bg-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-4 w-4 text-accent" />
              <span className="text-xs text-muted-foreground">Duration</span>
            </div>
            <p className="text-2xl font-bold">{stats.duration}<span className="text-sm font-normal text-muted-foreground"> min</span></p>
          </div>
        </div>

        {/* Results breakdown */}
        {poll.poll_type === "wordcloud" ? (
          <div className="rounded-xl border border-border/30 bg-card p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Cloud className="h-4 w-4 text-accent" />
              Word Cloud
            </h3>
            <div className="flex flex-wrap gap-x-4 gap-y-2 justify-center py-4">
              {Object.entries(stats.results)
                .sort(([, a], [, b]) => b - a)
                .map(([word, count]) => {
                  const max = Math.max(...Object.values(stats.results));
                  const size = 16 + (count / max) * 32;
                  const opacity = 0.4 + (count / max) * 0.6;
                  return (
                    <span
                      key={word}
                      className="text-accent font-bold"
                      style={{ fontSize: `${size}px`, opacity }}
                      title={`${word}: ${count} responses`}
                    >
                      {word}
                    </span>
                  );
                })}
            </div>
            {/* Word frequency table */}
            <div className="mt-4 border-t border-border/20 pt-4">
              <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                {Object.entries(stats.results)
                  .sort(([, a], [, b]) => b - a)
                  .map(([word, count]) => (
                    <div key={word} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-muted/20">
                      <span className="text-sm font-medium">{word}</span>
                      <span className="text-xs text-muted-foreground">{count}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        ) : poll.poll_type === "qa" ? (
          <div className="rounded-xl border border-border/30 bg-card p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-accent" />
              Questions ({Object.keys(stats.results).length})
            </h3>
            <div className="space-y-2">
              {Object.entries(stats.results)
                .sort(([, a], [, b]) => b - a)
                .map(([question, upvotes], i) => (
                  <div key={i} className="flex items-start gap-3 rounded-xl border border-border/20 p-3">
                    <div className="flex flex-col items-center gap-0.5 rounded-lg bg-accent/10 px-2 py-1.5 text-accent">
                      <ChevronUp className="h-4 w-4" />
                      <span className="text-xs font-bold">{upvotes}</span>
                    </div>
                    <p className="text-sm pt-1.5 flex-1">{question}</p>
                  </div>
                ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border/30 bg-card p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-accent" />
              Response Breakdown
            </h3>

            {/* SparkBars visualization — animated, hoverable */}
            <SparkBars
              data={Object.entries(stats.results)
                .sort(([, a], [, b]) => b - a)
                .map(([choice, count]) => ({
                  label: poll.poll_type === "rating"
                    ? `${"★".repeat(Number(choice))}${"☆".repeat(5 - Number(choice))}`
                    : choice,
                  value: count,
                  color: poll.poll_type === "quiz" && poll.correct_answer === choice
                    ? "#10b981" : "#3b82f6",
                }))}
              height={80}
              className="mb-4"
            />

            {/* Detailed breakdown */}
            <div className="space-y-2">
              {Object.entries(stats.results)
                .sort(([, a], [, b]) => b - a)
                .map(([choice, count]) => {
                  const pct = stats.totalResponses > 0
                    ? Math.round((count / stats.totalResponses) * 100)
                    : 0;
                  const isCorrect = poll.poll_type === "quiz" && poll.correct_answer === choice;
                  return (
                    <div key={choice} className="flex items-center justify-between py-1">
                      <span className={cn("text-sm font-medium flex items-center gap-1.5",
                        isCorrect && "text-green-500"
                      )}>
                        {isCorrect && <Check className="h-3.5 w-3.5" />}
                        {poll.poll_type === "rating"
                          ? `${"★".repeat(Number(choice))}${"☆".repeat(5 - Number(choice))}`
                          : choice}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
                        <span className="text-sm font-bold text-accent tabular-nums w-10 text-right">{pct}%</span>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Engagement ring */}
            {stats.totalResponses > 0 && (
              <div className="flex justify-center pt-4 border-t border-border/20 mt-4">
                <QuotaRing
                  value={Math.min(100, Math.round((stats.totalResponses / Math.max(stats.uniqueVoters, 10)) * 100))}
                  label="Response rate"
                  sublabel={`${stats.totalResponses} of ${stats.uniqueVoters} participants`}
                  size={80}
                  strokeWidth={6}
                />
              </div>
            )}
          </div>
        )}

        {/* Vote timeline */}
        {votes.length > 0 && (
          <div className="rounded-xl border border-border/30 bg-card p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-accent" />
              Response Timeline
            </h3>
            <div className="space-y-1 max-h-60 overflow-y-auto">
              {votes.slice(-20).map((v, i) => (
                <div key={v.id || i} className="flex items-center gap-3 text-xs py-1 border-b border-border/10 last:border-0">
                  <span className="text-muted-foreground font-mono w-16 shrink-0">
                    {new Date(v.created_at).toLocaleTimeString("en-US", {
                      hour: "2-digit", minute: "2-digit", second: "2-digit",
                    })}
                  </span>
                  <span className="font-medium truncate">{v.choice}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
