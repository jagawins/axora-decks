import { describe, expect, it } from "vitest";
import { isDeckOutline, refuseUnlessPaid } from "../../supabase/functions/_shared/pro-only";

describe("AI extras are Pro only", () => {
  it("refuses a free account and asks it to upgrade", async () => {
    const refusal = await refuseUnlessPaid(async () => false, "AI rewriting", {});
    expect(refusal?.status).toBe(402);
    expect(await refusal?.json()).toMatchObject({ code: "pro_required", feature: "AI rewriting" });
  });

  it("lets a paid account through", async () => {
    expect(await refuseUnlessPaid(async () => true, "AI rewriting", {})).toBeNull();
  });

  it("does not let an account through when its plan cannot be checked", async () => {
    const refusal = await refuseUnlessPaid(async () => { throw new Error("down"); }, "AI rewriting", {});
    expect(refusal?.status).toBe(503);
  });

  it("keeps deck outlines on the free plan and treats every other outline as an extra", () => {
    expect(isDeckOutline(undefined)).toBe(true);
    expect(isDeckOutline("deck")).toBe(true);
    for (const purpose of ["speech", "social", "research", "live", ""]) expect(isDeckOutline(purpose)).toBe(false);
  });
});
