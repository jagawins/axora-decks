import { describe, expect, it, vi } from "vitest";
import { hasProvenEmail, hasProOverride, isProvenAdmin } from "../../supabase/functions/_shared/email-proof";
import { periodKey, reserve } from "../../supabase/functions/_shared/ai-allowance";

const token = (method: string) =>
  `h.${btoa(JSON.stringify({ amr: [{ method, timestamp: 1 }] })).replace(/=+$/, "")}.s`;
const claimed = {
  email: "jag@axiva.ai",
  email_confirmed_at: "2026-12-23T22:21:26Z",
  confirmation_sent_at: null,
  identities: [{ provider: "email", identity_data: { email: "jag@axiva.ai", email_verified: false } }],
};
const google = (email: string, verified = true) => ({
  provider: "google",
  identity_data: { email, email_verified: verified },
});

describe("billing and admin access need a proven email", () => {
  it("refuses an auto-confirmed account that only claimed the address", () => {
    expect(hasProvenEmail(claimed, token("password"))).toBe(false);
    expect(isProvenAdmin(claimed, token("password"))).toBe(false);
    expect(hasProOverride(claimed, token("password"))).toBe(false);
  });
  it("accepts an opened email link, or a confirmation that was sent and opened", () => {
    expect(isProvenAdmin(claimed, token("magiclink"))).toBe(true);
    expect(hasProvenEmail({ ...claimed, confirmation_sent_at: "2026-12-23T22:20:00Z" }, token("password"))).toBe(true);
  });
  it("accepts Google only for the same verified address and only in a Google session", () => {
    const linked = { ...claimed, identities: [...claimed.identities, google("JAG@axiva.ai")] };
    expect(hasProvenEmail(linked, token("oauth"))).toBe(true);
    expect(hasProvenEmail(linked, token("password"))).toBe(false);
    expect(hasProvenEmail({ ...claimed, identities: [google("other@x.com")] }, token("oauth"))).toBe(false);
    expect(hasProvenEmail({ ...claimed, identities: [google("jag@axiva.ai", false)] }, token("oauth"))).toBe(false);
  });
  it("does not make every proven user an admin", () => {
    expect(isProvenAdmin({ ...claimed, email: "customer@x.com" }, token("magiclink"))).toBe(false);
  });
  it("refuses malformed tokens", () => {
    expect(hasProvenEmail(claimed, "nonsense")).toBe(false);
  });
});

describe("free-plan AI allowance", () => {
  it("asks for 10 decks a month and 1 image a day", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await reserve({ rpc }, "u1", "deck");
    await reserve({ rpc }, "u1", "image");
    expect(rpc.mock.calls[0][1]).toMatchObject({ _kind: "deck", _limit: 10 });
    expect(rpc.mock.calls[1][1]).toMatchObject({ _kind: "image", _limit: 1 });
    const d = new Date("2027-01-31T23:59:00Z");
    expect(periodKey("deck", d)).toBe("2027-01");
    expect(periodKey("image", d)).toBe("2027-01-31");
  });
  it("refuses when the limit is reached, without refunding, and fails closed on errors", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    const r = await reserve({ rpc }, "u1", "deck");
    expect(r.allowed).toBe(false);
    await r.release();
    expect(rpc).toHaveBeenCalledTimes(1);
    await expect(
      reserve({ rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "down" } }) }, "u1", "deck")
    ).rejects.toThrow();
  });
});
