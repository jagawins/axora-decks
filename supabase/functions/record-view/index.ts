import { createClient } from "npm:@supabase/supabase-js@2";
import { ViewBody, viewerMayRecord } from "./access.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json(503, { error: "Service not configured" });

    const parsed = ViewBody.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json(400, { error: "Invalid view", details: parsed.error.flatten() });
    const view = parsed.data;

    // Only someone who can open the shared deck may add to its history, so the
    // project comes from the share link rather than from the request.
    const admin = createClient(url, serviceKey);
    const { data: project, error } = await admin
      .from("projects")
      .select("id, share_enabled, share_passcode")
      .eq("share_token", view.share_token)
      .maybeSingle();
    if (error) return json(502, { error: "Failed to record view" });
    if (!(await viewerMayRecord(project, view.passcode))) return json(403, { error: "Forbidden" });

    const { error: insertError } = await admin.from("deck_views").insert({
      project_id: project!.id,
      slide_index: view.slide_index ?? null,
      duration_seconds: view.duration_seconds ?? null,
      viewer_hash: view.viewer_hash ?? null,
    });
    if (insertError) {
      console.error("Failed to insert view:", insertError.code);
      return json(502, { error: "Failed to record view" });
    }
    return json(200, { ok: true });
  } catch (e) {
    console.error("Unexpected error:", e);
    return json(500, { error: "Internal server error" });
  }
});
