/**
 * Live Poll Participant Page — /live/:code
 *
 * Audience sees this after scanning QR code or entering event code.
 * Mobile-first, clean, instant voting.
 */

import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { cn } from "@/lib/utils";
import { BarChart3, Check, Loader2, Trophy, X, Send, Cloud, MessageSquare, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { castPollVote } from "@/lib/poll-vote";

interface PollData {
  question: string;
  type: string;
  options: string[] | null;
  results: Record<string, number>;
  correct_answer?: string | null;
}

interface QAEntry {
  id: string;
  text: string;
  upvotes: number;
  myVote: boolean;
}

export default function LivePollParticipant() {
  const { code } = useParams<{ code: string }>();
  const [poll, setPoll] = useState<PollData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [voted, setVoted] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Word Cloud state
  const [wordInput, setWordInput] = useState("");
  const [wordSubmitted, setWordSubmitted] = useState(false);
  const [allWords, setAllWords] = useState<Record<string, number>>({});

  // Q&A state
  const [qaInput, setQaInput] = useState("");
  const [qaSubmitted, setQaSubmitted] = useState(false);
  const [qaEntries, setQaEntries] = useState<QAEntry[]>([]);

  useEffect(() => {
    if (!code) return;
    (async () => {
      try {
        const { data, error: err } = await supabase
          .from("live_polls" as any)
          .select("question, poll_type, options, results, correct_answer")
          .eq("code", code)
          .eq("is_active", true)
          .single();
        if (err || !data) {
          console.error("Poll query error:", err);
          setError("Poll not found. It may have ended or the code is incorrect.");
        } else {
          const d = data as any;
          setPoll({
            question: d.question,
            type: d.poll_type,
            options: d.options as string[] | null,
            results: (d.results || {}) as Record<string, number>,
            correct_answer: d.correct_answer ?? null,
          });
        }
      } catch (e: any) {
        console.error("Poll fetch error:", e);
        setError("Could not load poll. The database may not be set up yet.");
      }
      setLoading(false);
    })();
  }, [code]);

  // Determine voting options based on poll type
  const getVoteOptions = (): string[] => {
    if (!poll) return [];
    if ((poll.type === "multiple-choice" || poll.type === "quiz") && poll.options) return poll.options;
    if (poll.type === "yes-no") return ["Yes", "No", "Need more info"];
    if (poll.type === "rating") return ["1", "2", "3", "4", "5"];
    return Object.keys(poll.results);
  };

  const VOTE_FAILED = "Your response was not saved. Please try again.";

  const vote = async (choice: string) => {
    if (voted || voting || !code) return;
    setVoting(true);
    setNotice(null);
    const result = await castPollVote(code, choice);
    if (result) {
      setVoted(result.choice);
      setPoll((prev) => prev && { ...prev, results: result.results });
      if (result.status === "duplicate") setNotice("You already answered. This is your first answer.");
    } else {
      setNotice(VOTE_FAILED);
    }
    setVoting(false);
  };

  // Word Cloud submission
  const submitWord = async () => {
    if (!wordInput.trim() || wordSubmitted || voting || !code) return;
    setVoting(true);
    setNotice(null);
    const result = await castPollVote(code, wordInput);
    if (result) {
      setAllWords(result.results);
      setWordSubmitted(true);
      setWordInput("");
      if (result.status === "duplicate") setNotice(`You already submitted "${result.choice}".`);
    } else {
      setNotice(VOTE_FAILED);
    }
    setVoting(false);
  };

  const showQuestions = (results: Record<string, number>, mine: string) =>
    setQaEntries((prev) => {
      const voted = new Set(prev.filter((e) => e.myVote).map((e) => e.text)).add(mine);
      return Object.entries(results).map(([text, upvotes]) => ({ id: text, text, upvotes, myVote: voted.has(text) }));
    });

  // Q&A submission
  const submitQuestion = async () => {
    if (!qaInput.trim() || voting || !code) return;
    setVoting(true);
    setNotice(null);
    const result = await castPollVote(code, qaInput);
    if (result) {
      showQuestions(result.results, result.choice);
      setQaSubmitted(result.status === "recorded");
      setQaInput("");
      if (result.status === "duplicate") setNotice("You already asked or upvoted that question.");
    } else {
      setNotice(VOTE_FAILED);
    }
    setVoting(false);
  };

  // Load existing word cloud / Q&A results
  useEffect(() => {
    if (!poll || !code) return;
    if (poll.type === "wordcloud" || poll.type === "qa") {
      setAllWords(poll.results || {});
      if (poll.type === "qa") {
        const entries = Object.entries(poll.results || {}).map(([text, count]) => ({
          id: text,
          text,
          upvotes: count,
          myVote: false,
        }));
        entries.sort((a, b) => b.upvotes - a.upvotes);
        setQaEntries(entries);
      }
    }
  }, [poll, code]);

  const upvoteQuestion = async (entry: QAEntry) => {
    if (entry.myVote || voting || !code) return;
    setVoting(true);
    setNotice(null);
    const result = await castPollVote(code, entry.text);
    if (result) showQuestions(result.results, entry.text);
    else setNotice(VOTE_FAILED);
    setVoting(false);
  };

  const voteOptions = getVoteOptions();
  const totalVotes = poll ? Object.values(poll.results).reduce((a, b) => a + b, 0) : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (error || !poll) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 text-center">
        <BarChart3 className="h-12 w-12 text-muted-foreground mb-4" />
        <h1 className="text-xl font-bold mb-2">Poll Not Found</h1>
        <p className="text-sm text-muted-foreground">{error || "This poll doesn't exist or has ended."}</p>
      </div>
    );
  }

  const pollTitle = poll?.question || "Live Poll";
  const pollDesc = poll?.type === "multiple-choice" && poll?.options
    ? `Vote now: ${poll.options.slice(0, 3).join(" · ")}`
    : poll?.type === "yes-no" ? "Vote: Yes, No, or Need more info"
    : poll?.type === "rating" ? "Rate from 1 to 5 stars"
    : poll?.type === "wordcloud" ? "Submit your word — results appear live"
    : poll?.type === "qa" ? "Ask a question — upvote the ones you care about"
    : "Vote now on AXIVA Live";

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Dynamic OG tags for link previews */}
      <Helmet>
        <title>{pollTitle} — AXIVA Live Poll</title>
        <meta name="description" content={pollDesc} />
        <meta property="og:title" content={`📊 ${pollTitle}`} />
        <meta property="og:description" content={`${pollDesc} — Tap to vote. No login needed.`} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={`https://axiva.ai/live/${code}`} />
        <meta property="og:image" content="https://axiva.ai/og-live-poll.png" />
        <meta property="og:site_name" content="AXIVA Live" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`📊 ${pollTitle}`} />
        <meta name="twitter:description" content={`${pollDesc} — Tap to vote.`} />
      </Helmet>
      {/* Header */}
      <header className="border-b border-border/30 bg-card/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-accent" />
            <span className="text-sm font-bold">AXIVA Live</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-muted-foreground font-mono">#{code}</span>
          </div>
        </div>
      </header>

      {/* Poll content */}
      <main className="flex-1 max-w-lg mx-auto w-full px-4 py-6 space-y-6">
        <div>
          <p className="text-[10px] font-bold text-accent uppercase tracking-wider mb-2">
            {poll.type === "quiz" ? "Live Quiz" : poll.type === "wordcloud" ? "Word Cloud" : poll.type === "qa" ? "Q&A" : "Live Poll"}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold">{poll.question}</h1>
        </div>

        {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}

        {/* Word Cloud input */}
        {poll.type === "wordcloud" && (
          <div className="space-y-4">
            {!wordSubmitted ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Type a word or short phrase:</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={wordInput}
                    onChange={(e) => setWordInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && submitWord()}
                    placeholder="e.g. growth, innovation..."
                    maxLength={40}
                    className="flex-1 rounded-2xl border-2 border-border/50 bg-background px-4 py-3 text-base focus:border-accent/50 focus:outline-none"
                    disabled={voting}
                  />
                  <button
                    onClick={submitWord}
                    disabled={!wordInput.trim() || voting}
                    className="rounded-2xl bg-accent px-5 py-3 text-accent-foreground font-semibold disabled:opacity-50 active:scale-95 transition-transform"
                  >
                    <Send className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-green-500/10 border border-green-500/30">
                <Check className="h-4 w-4 text-green-500" />
                <span className="text-sm text-green-600 font-semibold">Response submitted!</span>
              </div>
            )}
            {/* Live word cloud display */}
            {Object.keys(allWords).length > 0 && (
              <div className="rounded-2xl border border-border/30 bg-card/50 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Cloud className="h-4 w-4 text-accent" />
                  <span className="text-xs font-bold text-accent uppercase tracking-wider">Live Word Cloud</span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1.5 justify-center py-2">
                  {Object.entries(allWords)
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 30)
                    .map(([word, count]) => {
                      const maxCount = Math.max(...Object.values(allWords));
                      const size = 14 + (count / maxCount) * 22;
                      const opacity = 0.4 + (count / maxCount) * 0.6;
                      return (
                        <span
                          key={word}
                          className="text-accent font-bold transition-all"
                          style={{ fontSize: `${size}px`, opacity }}
                        >
                          {word}
                        </span>
                      );
                    })}
                </div>
                <p className="text-[10px] text-muted-foreground text-center mt-2">
                  {Object.values(allWords).reduce((a, b) => a + b, 0)} responses
                </p>
              </div>
            )}
          </div>
        )}

        {/* Q&A input */}
        {poll.type === "qa" && (
          <div className="space-y-4">
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Ask a question or share your thought:</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={qaInput}
                  onChange={(e) => setQaInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submitQuestion()}
                  placeholder="Type your question..."
                  maxLength={300}
                  className="flex-1 rounded-2xl border-2 border-border/50 bg-background px-4 py-3 text-base focus:border-accent/50 focus:outline-none"
                  disabled={voting}
                />
                <button
                  onClick={submitQuestion}
                  disabled={!qaInput.trim() || voting}
                  className="rounded-2xl bg-accent px-5 py-3 text-accent-foreground font-semibold disabled:opacity-50 active:scale-95 transition-transform"
                >
                  <Send className="h-5 w-5" />
                </button>
              </div>
              {qaSubmitted && (
                <div className="flex items-center gap-2 p-2 rounded-lg bg-green-500/10">
                  <Check className="h-3.5 w-3.5 text-green-500" />
                  <span className="text-xs text-green-600 font-medium">Question submitted! You can ask more.</span>
                </div>
              )}
            </div>
            {/* Questions list with upvote */}
            {qaEntries.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-accent" />
                  <span className="text-xs font-bold text-accent uppercase tracking-wider">
                    {qaEntries.length} Questions
                  </span>
                </div>
                {qaEntries
                  .sort((a, b) => b.upvotes - a.upvotes)
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start gap-3 rounded-xl border border-border/30 bg-card/50 p-3"
                    >
                      <button
                        onClick={() => upvoteQuestion(entry)}
                        disabled={entry.myVote}
                        className={cn(
                          "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 transition-colors",
                          entry.myVote
                            ? "bg-accent/10 text-accent"
                            : "hover:bg-muted text-muted-foreground"
                        )}
                      >
                        <ChevronUp className="h-4 w-4" />
                        <span className="text-xs font-bold">{entry.upvotes}</span>
                      </button>
                      <p className="text-sm pt-1 flex-1">{entry.text}</p>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Voting options (for poll/quiz/rating/yes-no types) */}
        {poll.type !== "wordcloud" && poll.type !== "qa" && !voted ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {poll.type === "quiz" ? "Tap your answer:" : "Tap to vote:"}
            </p>
            {voteOptions.map(opt => (
              <button key={opt} onClick={() => vote(opt)} disabled={voting}
                className="w-full text-left p-4 rounded-2xl border-2 border-border/50 hover:border-accent/50 active:scale-[0.98] active:border-accent transition-all disabled:opacity-50">
                <span className="text-base font-medium">{poll.type === "rating" ? `${"★".repeat(Number(opt))}${"☆".repeat(5 - Number(opt))}` : opt}</span>
              </button>
            ))}
          </div>
        ) : poll.type !== "wordcloud" && poll.type !== "qa" ? (
          <div className="space-y-3">
            {poll.type === "quiz" && poll.correct_answer ? (
              voted === poll.correct_answer ? (
                <div className="flex items-center gap-2 mb-1 p-3 rounded-xl bg-green-500/10 border border-green-500/30">
                  <Trophy className="h-5 w-5 text-green-500" />
                  <span className="text-sm text-green-600 font-bold">Correct! Nice one.</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 mb-1 p-3 rounded-xl bg-red-500/10 border border-red-500/30">
                  <X className="h-5 w-5 text-red-500" />
                  <div className="text-sm">
                    <span className="text-red-600 font-bold">Not quite.</span>
                    <span className="text-muted-foreground"> The answer is <span className="font-semibold text-foreground">{poll.correct_answer}</span>.</span>
                  </div>
                </div>
              )
            ) : (
              <div className="flex items-center gap-2 mb-1">
                <Check className="h-4 w-4 text-green-500" />
                <span className="text-sm text-green-500 font-semibold">Vote recorded</span>
              </div>
            )}
            {voteOptions.map(opt => {
              const count = poll.results[opt] || 0;
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
              const isCorrect = poll.type === "quiz" && poll.correct_answer === opt;
              const isYour = voted === opt;
              return (
                <div key={opt} className={cn("p-4 rounded-2xl border-2 relative overflow-hidden transition-all",
                  isCorrect ? "border-green-500/60 bg-green-500/5" :
                  isYour && poll.type === "quiz" ? "border-red-500/60 bg-red-500/5" :
                  isYour ? "border-accent bg-accent/5" : "border-border/30")}>
                  <div className={cn("absolute inset-y-0 left-0 transition-all duration-700",
                    isCorrect ? "bg-green-500/15" : isYour && poll.type === "quiz" ? "bg-red-500/10" : "bg-accent/10")} style={{ width: `${pct}%` }} />
                  <div className="relative flex items-center justify-between gap-2">
                    <span className={cn("text-base font-medium inline-flex items-center gap-2", (isYour || isCorrect) && "font-bold")}>
                      {isCorrect && <Trophy className="h-4 w-4 text-green-500" />}
                      {opt}
                    </span>
                    <span className={cn("text-base font-bold", isCorrect ? "text-green-600" : "text-accent")}>{pct}%</span>
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-muted-foreground text-center pt-2">
              {totalVotes} {poll.type === "quiz" ? "answers" : "votes"} · Results update live
            </p>
          </div>
        ) : null}
      </main>

      {/* Footer */}
      <footer className="border-t border-border/30 bg-card/50 py-4 text-center">
        <p className="text-xs text-muted-foreground">
          Powered by <a href="https://axiva.ai" className="text-accent font-semibold hover:underline">AXIVA</a>
        </p>
      </footer>
    </div>
  );
}
