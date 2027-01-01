/**
 * Proof that the signed-in person controls the email on their account.
 *
 * `email_confirmed_at` alone is not proof: accounts created while sign-up
 * auto-confirmation is on get it without anyone opening the inbox. Anything
 * that trusts an email address (billing customer lookup, admin allow-list)
 * must call `hasProvenEmail` first.
 *
 * Only pass a token that `auth.getUser(token)` has already verified.
 */

export const ADMIN_EMAILS = ["jag@axiva.ai", "jag@verityaxis.com"];

/** Accounts that always get Pro, on top of the admins. */
export const PRO_OVERRIDE_EMAILS = [...ADMIN_EMAILS, "jagawins@gmail.com"];

export const EMAIL_PROOF_MESSAGE =
  "For your security, please confirm this email is yours first: sign out, then sign in with Google, Apple or an email link for the same address.";

export interface ProofUser {
  email?: string | null;
  email_confirmed_at?: string | null;
  confirmation_sent_at?: string | null;
  identities?: Array<{
    provider?: string;
    identity_data?: Record<string, unknown> | null;
  }> | null;
}

/** Sign-in methods that require opening the inbox. */
const INBOX_METHODS = new Set(["otp", "magiclink", "recovery"]);

function sessionMethods(token: string): string[] {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")));
    if (!Array.isArray(claims.amr)) return [];
    return claims.amr.map((m: unknown) =>
      typeof m === "string" ? m : String((m as { method?: unknown })?.method ?? "")
    );
  } catch {
    return [];
  }
}

export function hasProvenEmail(user: ProofUser, token: string): boolean {
  const email = user.email?.toLowerCase();
  if (!email) return false;

  // A confirmation email was sent and then opened.
  if (
    user.confirmation_sent_at &&
    user.email_confirmed_at &&
    Date.parse(user.email_confirmed_at) >= Date.parse(user.confirmation_sent_at)
  ) {
    return true;
  }

  // Otherwise this very session must prove it. A linked Google account is not
  // enough for a password session: someone else may have set that password.
  const methods = sessionMethods(token);
  if (methods.some((m) => INBOX_METHODS.has(m))) return true;
  return (
    methods.includes("oauth") &&
    (user.identities ?? []).some(
      (i) =>
        i.provider !== "email" &&
        i.identity_data?.email_verified === true &&
        String(i.identity_data?.email ?? "").toLowerCase() === email
    )
  );
}

export function isProvenAdmin(user: ProofUser, token: string): boolean {
  return ADMIN_EMAILS.includes(user.email?.toLowerCase() ?? "") && hasProvenEmail(user, token);
}

export function hasProOverride(user: ProofUser, token: string): boolean {
  return PRO_OVERRIDE_EMAILS.includes(user.email?.toLowerCase() ?? "") && hasProvenEmail(user, token);
}
