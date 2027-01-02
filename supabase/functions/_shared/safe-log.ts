/**
 * Server logs are readable outside the owner's session, so they never hold
 * email addresses, links that grant access, or customers' own content.
 */
const field = (error: unknown, key: string): string | number | undefined => {
  const value = error && typeof error === "object" ? (error as Record<string, unknown>)[key] : undefined;
  return typeof value === "string" || typeof value === "number" ? value : undefined;
};

/** Identifies an error without its text. Use for email providers, whose text can quote the recipient. */
export const errorCodes = (error: unknown) => ({
  name: field(error, "name") ?? typeof error,
  code: field(error, "code"),
  status: field(error, "status") ?? field(error, "statusCode"),
});

/** An error's text with addresses and links removed, for errors that need their text to be debugged. */
export const redactedMessage = (error: unknown): string =>
  String(field(error, "message") ?? error)
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+/g, "[email]")
    .slice(0, 300);
