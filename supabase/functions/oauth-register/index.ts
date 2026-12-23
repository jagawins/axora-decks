/**
 * OAuth Dynamic Client Registration (RFC 7591)
 *
 * Claude calls this endpoint to register itself as an OAuth client
 * before starting the authorization flow. No authentication is
 * required on this endpoint (it's public by spec).
 *
 * Returns a client_id that the authorize and token endpoints accept.
 * We use a deterministic client_id derived from the redirect_uris
 * so the same client always gets the same ID (idempotent).
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { isAllowedRedirectUri } from "../_shared/oauth-code.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const redirectUris: unknown[] = body.redirect_uris || [];
    const clientName: string = body.client_name || "MCP Client";

    // Validate redirect URIs
    if (!Array.isArray(redirectUris) || redirectUris.length === 0) {
      return new Response(JSON.stringify({
        error: "invalid_client_metadata",
        error_description: "At least one redirect_uri is required",
      }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    for (const uri of redirectUris) {
      if (!isAllowedRedirectUri(uri)) {
        return new Response(JSON.stringify({
          error: "invalid_redirect_uri",
          error_description: `Redirect URI not allowed: ${uri}`,
        }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Generate a deterministic client_id from the redirect URIs
    // This makes registration idempotent — same URIs always get the same ID
    const sortedUris = [...redirectUris].sort().join(",");
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(sortedUris),
    );
    const hashHex = Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const clientId = `axiva_${hashHex.slice(0, 24)}`;

    // Return the registration response (RFC 7591 Section 3.2.1)
    return new Response(JSON.stringify({
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code"],
      response_types: ["code"],
      client_id_issued_at: Math.floor(Date.now() / 1000),
    }), {
      status: 201,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Registration error:", err);
    return new Response(JSON.stringify({
      error: "server_error",
      error_description: "Internal error during registration",
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
