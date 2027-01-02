import { z } from "npm:zod@3";

export const ViewBody = z.object({
  share_token: z.string().uuid(),
  passcode: z.string().max(200).optional(),
  slide_index: z.number().int().min(0).max(1000).optional(),
  duration_seconds: z.number().int().min(0).max(86_400).optional(),
  viewer_hash: z.string().max(64).optional(),
});

export interface SharedProject {
  share_enabled: boolean;
  share_passcode: string | null;
}

/** Same rule as opening the deck: sharing is on and the passcode, if any, matches. */
export async function viewerMayRecord(project: SharedProject | null, passcode?: string): Promise<boolean> {
  if (project?.share_enabled !== true) return false;
  const stored = project.share_passcode?.trim();
  if (!stored) return true;
  if (!passcode) return false;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(passcode));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("") === stored;
}
