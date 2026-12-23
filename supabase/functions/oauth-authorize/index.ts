/**
 * OAuth authorize endpoint for the AXIVA MCP connection (Authorization Code + PKCE).
 *
 * GET  — validates the request and sends the browser to the approval page in
 *        the app (https://axiva.ai/oauth/authorize), where the user signs in.
 * POST — called by that page with the signed-in user's token; returns the
 *        redirect back to the client with a short-lived, encrypted code that
 *        is bound to the PKCE challenge and the redirect URI.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { isAllowedRedirectUri, isValidCodeChallenge, sealCode } from "../_shared/oauth-code.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const APP_URL = "https://axiva.ai";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const RequestSchema = z.object({
  client_id: z.string().max(128).optional().default(""),
  redirect_uri: z.string().refine(isAllowedRedirectUri, "redirect_uri is not allowed"),
  code_challenge: z.string().refine(isValidCodeChallenge, "code_challenge must be an S256 challenge"),
  code_challenge_method: z.literal("S256"),
  state: z.string().max(1024).optional().default(""),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  if (req.method === "GET") {
    const q = new URL(req.url).searchParams;
    if ((q.get("response_type") ?? "code") !== "code") {
      return json({ error: "unsupported_response_type" }, 400);
    }
    const parsed = RequestSchema.safeParse({
      client_id: q.get("client_id") ?? "",
      redirect_uri: q.get("redirect_uri") ?? "",
      code_challenge: q.get("code_challenge") ?? "",
      code_challenge_method: q.get("code_challenge_method") ?? "S256",
      state: q.get("state") ?? "",
    });
    if (!parsed.success) {
      return json({ error: "invalid_request", details: parsed.error.flatten().fieldErrors }, 400);
    }
    const target = new URL("/oauth/authorize", APP_URL);
    target.searchParams.set("redirect_uri", parsed.data.redirect_uri);
    target.searchParams.set("code_challenge", parsed.data.code_challenge);
    target.searchParams.set("code_challenge_method", "S256");
    if (parsed.data.state) target.searchParams.set("state", parsed.data.state);
    return new Response(null, { status: 302, headers: { ...corsHeaders, Location: target.toString() } });
  }

  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const body = await req.json().catch(() => null);
    const parsed = RequestSchema.extend({ access_token: z.string().min(20).max(4096) }).safeParse(body);
    if (!parsed.success) {
      return json({ error: "invalid_request", details: parsed.error.flatten().fieldErrors }, 400);
    }
    const { access_token, redirect_uri, code_challenge, state } = parsed.data;

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const { data: { user }, error } = await supabase.auth.getUser(access_token);
    if (error || !user) return json({ error: "Invalid token" }, 401);

    const code = await sealCode(
      { t: access_token, cc: code_challenge, ru: redirect_uri, exp: Date.now() + 5 * 60 * 1000 },
      Deno.env.get("OAUTH_SECRET"),
    );

    const redirectUrl = new URL(redirect_uri);
    redirectUrl.searchParams.set("code", code);
    if (state) redirectUrl.searchParams.set("state", state);
    return json({ redirect_url: redirectUrl.toString() });
  } catch (err) {
    console.error("oauth-authorize error:", err instanceof Error ? err.message : err);
    return json({ error: "server_error" }, 500);
  }
});
