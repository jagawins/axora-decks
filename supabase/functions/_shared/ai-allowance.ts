/**
 * Free-plan AI allowances, enforced on the server.
 * Keep in step with src/lib/subscription.ts (decks) and src/lib/usage-gates.ts (images).
 */

export const FREE_ALLOWANCES = {
  /** Refunded when a generation fails. */
  deck: { limit: 10, period: "month" },
  /** Never refunded, so forced failures cannot run up unlimited AI cost. */
  deck_attempt: { limit: 30, period: "month" },
  /** One per deck attempt. Never refunded. */
  deck_outline: { limit: 30, period: "month" },
  image: { limit: 1, period: "day" },
} as const;

export type AllowanceKind = keyof typeof FREE_ALLOWANCES;

/** UTC period key: 2027-01 for months, 2027-01-31 for days. */
export function periodKey(kind: AllowanceKind, now = new Date()): string {
  return now.toISOString().slice(0, FREE_ALLOWANCES[kind].period === "month" ? 7 : 10);
}

// deno-lint-ignore no-explicit-any
type AdminClient = { rpc: (fn: string, args: Record<string, unknown>) => any };

export interface Reservation {
  allowed: boolean;
  release: () => Promise<void>;
}

/** Atomically take one unit of a free user's allowance. Throws if it cannot be checked. */
export async function reserve(
  admin: AdminClient,
  userId: string,
  kind: AllowanceKind
): Promise<Reservation> {
  const period = periodKey(kind);
  const { data, error } = await admin.rpc("reserve_ai_usage", {
    _user_id: userId,
    _kind: kind,
    _period: period,
    _limit: FREE_ALLOWANCES[kind].limit,
  });
  if (error) throw new Error(`Allowance check failed: ${error.message}`);
  return {
    allowed: data === true,
    release: async () => {
      if (data !== true) return;
      const { error: releaseError } = await admin.rpc("release_ai_usage", {
        _user_id: userId,
        _kind: kind,
        _period: period,
      });
      if (releaseError) console.error("Allowance release failed:", releaseError.message);
    },
  };
}
