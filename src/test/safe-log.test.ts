import { describe, expect, it } from "vitest";
import { errorCodes, redactedMessage } from "../../supabase/functions/_shared/safe-log";

describe("server logs hold no private details", () => {
  it("removes addresses and private links from an error's text", () => {
    const text = redactedMessage(new Error('No customer "jo.doe+x@example.co.uk", see https://billing.stripe.com/p/session/secret'));
    expect(text).toBe('No customer "[email]", see [link]');
  });

  it("identifies an email provider error without its text", () => {
    const error = Object.assign(new Error("Rejected jo@example.com"), { status: 422 });
    expect(JSON.stringify(errorCodes(error))).not.toContain("jo@example.com");
    expect(errorCodes(error)).toMatchObject({ name: "Error", status: 422 });
  });
});
