import { supabase } from "@/integrations/supabase/client";

const VOTER_KEY = "axiva_voter";
let fallbackVoter: string | null = null;

/** Random id for this browser, so the server can count it once per poll. */
function voterId(): string {
  try {
    const saved = localStorage.getItem(VOTER_KEY);
    if (saved) return saved;
    const created = crypto.randomUUID();
    localStorage.setItem(VOTER_KEY, created);
    return created;
  } catch {
    return (fallbackVoter ??= crypto.randomUUID());
  }
}

export interface VoteResult {
  status: "recorded" | "duplicate";
  /** The answer on record: the earlier one when this browser already voted. */
  choice: string;
  results: Record<string, number>;
}

/** Null when the vote was not accepted. */
export async function castPollVote(code: string, choice: string): Promise<VoteResult | null> {
  const { data, error } = await supabase.rpc("cast_poll_vote", {
    poll_code: code,
    choice,
    voter: voterId(),
  });
  if (error || !data) {
    console.error("Vote failed:", error?.message);
    return null;
  }
  return data as unknown as VoteResult;
}
