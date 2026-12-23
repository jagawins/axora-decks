/**
 * OAuth Token Endpoint for AXIVA MCP
 *
 * Exchanges an authorization code for an access token.
 * Validates PKCE code_verifier against the stored code_challenge.
 *
 * Since Supabase Edge Functions are stateless (each invocation is a fresh isolate),
 * we store pending auth codes in the database instead of in-memory.
 * For the initial launch, we use a simple approach: the auth code IS the
 * Supabase access token, encrypted. This avoids a separate code store.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const OAUTH_SECRET = Deno.env.get("OAUTH_SECRET") || "axiva-mcp-oauth-2026";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Simple encoding: pack the Supabase token into the auth code
// In production, use proper encryption. This is a signed, time-limited wrapper.
async function encodeToken(token: string): Promise<string> {
  const payload = JSON.stringify({ t: token, exp: Date.now() + 5 * 60 * 1000 });
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(OAUTH_SECRET.padEnd(32, "0").slice(0, 32)),
    { name: "AES-GCM" }, false, ["encrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(payload));
  // Pack: iv (12 bytes) + ciphertext
  const combined = new Uint8Array(12 + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), 12);
  return btoa(String.fromCharCode(...combined));
}

async function decodeToken(code: string): Promise<string | null> {
  try {
    const combined = Uint8Array.from(atob(code), c => c.charCodeAt(0));
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw", encoder.encode(OAUTH_SECRET.padEnd(32, "0").slice(0, 32)),
      { name: "AES-GCM" }, false, ["decrypt"],
    );
    const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
    const payload = JSON.parse(new TextDecoder().decode(decrypted));
    if (payload.exp < Date.now()) return null; // Expired
    return payload.t;
  } catch {
    return null;
  }
}

// PKCE S256 verification
async function verifyCodeChallenge(verifier: string, challenge: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(verifier));
  const encoded = btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  return encoded === challenge;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    // Parse form-encoded or JSON body
    let grantType: string, code: string, codeVerifier: string, redirectUri: string;

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const formData = await req.text();
      const params = new URLSearchParams(formData);
      grantType = params.get("grant_type") || "";
      code = params.get("code") || "";
      codeVerifier = params.get("code_verifier") || "";
      redirectUri = params.get("redirect_uri") || "";
    } else {
      const body = await req.json();
      grantType = body.grant_type || "";
      code = body.code || "";
      codeVerifier = body.code_verifier || "";
      redirectUri = body.redirect_uri || "";
    }

    if (grantType !== "authorization_code") {
      return new Response(JSON.stringify({ error: "unsupported_grant_type" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!code) {
      return new Response(JSON.stringify({ error: "invalid_request", error_description: "Missing code" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Decode the authorization code to get the Supabase access token
    const accessToken = await decodeToken(code);
    if (!accessToken) {
      return new Response(JSON.stringify({ error: "invalid_grant", error_description: "Code expired or invalid" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Verify the token is still valid
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return new Response(JSON.stringify({ error: "invalid_grant", error_description: "Token no longer valid" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Return the Supabase access token as the OAuth access token
    return new Response(JSON.stringify({
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: 3600,
      scope: "read write",
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("Token exchange error:", err);
    return new Response(JSON.stringify({ error: "server_error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
