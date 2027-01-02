/**
 * AI extras are part of the paid plans. Free accounts keep their monthly deck
 * generations, including the outline each deck needs.
 */

/** Returns the refusal to send, or null when the account may go on. */
export async function refuseUnlessPaid(
  isPaid: () => Promise<boolean>,
  feature: string,
  headers: Record<string, string>,
): Promise<Response | null> {
  const json = { ...headers, "Content-Type": "application/json" };
  try {
    if (await isPaid()) return null;
  } catch (error) {
    console.error("Plan check failed:", error instanceof Error ? error.name : "unknown error");
    return new Response(JSON.stringify({ error: "We couldn't check your plan. Please try again." }), { status: 503, headers: json });
  }
  return new Response(
    JSON.stringify({
      error: `Part of Pro: ${feature}. Upgrade to use it. Already on Pro? Sign in with Google, Apple or an email link.`,
      code: "pro_required",
      feature,
    }),
    { status: 402, headers: json },
  );
}

const OUTLINE_EXTRAS: Record<string, string> = {
  speech: "AI speech writing",
  social: "AI social posts",
  research: "Deep research",
  live: "Adaptive slides",
};

export const outlineExtra = (purpose: unknown): string => OUTLINE_EXTRAS[String(purpose)] ?? "AI writing";

/**
 * Outlines for a deck are on every plan. Anything else the outline service
 * writes (speeches, social posts, research outlines, live slides) names its
 * purpose and is an extra. An undeclared one counts as a deck outline, which
 * free accounts have a fixed number of.
 */
export const isDeckOutline = (purpose: unknown): boolean => purpose === undefined || purpose === "deck";
