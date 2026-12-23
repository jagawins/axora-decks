/**
 * OAuth token endpoint for the AXIVA MCP connection.
 *
 * Exchanges an authorization code for the access token. The code is an
 * encrypted, 5-minute wrapper issued by oauth-authorize; it is only honoured
 * when the PKCE code_verifier matches the challenge and the redirect_uri
 * matches the one the code was issued for.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { openCode, pkceMatches } from "../_shared/oauth-code.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const BodySchema = z.object({
  grant_type: z.string(),
  code: z.string().min(1).max(8192),
  code_verifier: z.string().min(43).max(128),
  redirect_uri: z.string().min(1).max(512),
  client_id: z.string().max(128).optional(),
});

function secondsLeft(jwt: string): number {
  try {
    const part = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const exp = Number(JSON.parse(atob(part)).exp);
    return Math.max(0, Math.floor(exp - Date.now() / 1000));
  } catch {
    return 0;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const contentType = req.headers.get("content-type") || "";
    const raw: unknown = contentType.includes("application/x-www-form-urlencoded")
      ? Object.fromEntries(new URLSearchParams(await req.text()))
      : await req.json().catch(() => null);

    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return json({ error: "invalid_request", error_description: "Missing or malformed parameters" }, 400);
    }
    const { grant_type, code, code_verifier, redirect_uri } = parsed.data;
    if (grant_type !== "authorization_code") return json({ error: "unsupported_grant_type" }, 400);

    const payload = await openCode(code, Deno.env.get("OAUTH_SECRET"));
    if (!payload) return json({ error: "invalid_grant", error_description: "Code expired or invalid" }, 400);
    if (payload.ru !== redirect_uri) {
      return json({ error: "invalid_grant", error_description: "redirect_uri mismatch" }, 400);
    }
    if (!(await pkceMatches(code_verifier, payload.cc))) {
      return json({ error: "invalid_grant", error_description: "PKCE verification failed" }, 400);
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: { user }, error } = await supabase.auth.getUser(payload.t);
    if (error || !user) {
      return json({ error: "invalid_grant", error_description: "Token no longer valid" }, 400);
    }

    return json({
      access_token: payload.t,
      token_type: "Bearer",
      expires_in: secondsLeft(payload.t),
      scope: "read write",
    });
  } catch (err) {
    console.error("Token exchange error:", err instanceof Error ? err.message : err);
    return json({ error: "server_error" }, 500);
  }
});
