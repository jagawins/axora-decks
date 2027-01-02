/** Server-side answer to "does this signed-in user have a paid plan?" */
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hasProOverride, hasProvenEmail, type ProofUser } from "./email-proof.ts";

// deno-lint-ignore no-explicit-any
export async function isPaidUser(admin: any, user: ProofUser & { id: string }, token: string): Promise<boolean> {
  if (hasProOverride(user, token)) return true;

  // Keyed by user id and writable only by the server.
  const { data: row, error } = await admin
    .from("subscriptions")
    .select("subscribed, tier, subscription_end")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Plan lookup failed: ${error.message}`);
  if (
    row?.subscribed &&
    row.tier !== "free" &&
    (!row.subscription_end || Date.parse(row.subscription_end) > Date.now())
  ) {
    return true;
  }

  // Stripe customers are matched by email, so the email must be proven.
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  if (!stripeKey || !user.email || !hasProvenEmail(user, token)) return false;
  const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
  const customers = await stripe.customers.list({ email: user.email, limit: 1 });
  const customer = customers.data[0]?.id;
  if (!customer) return false;
  for (const status of ["active", "trialing"] as const) {
    const subs = await stripe.subscriptions.list({ customer, status, limit: 1 });
    if (subs.data.length > 0) return true;
  }
  return false;
}

/** `isPaidUser` for functions that have no server client of their own. */
export const hasPaidPlan = (user: ProofUser & { id: string }, token: string): Promise<boolean> =>
  isPaidUser(
    createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } }),
    user,
    token,
  );
