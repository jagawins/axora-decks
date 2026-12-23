/**
 * OAuth Protected Resource Metadata (RFC 9728)
 *
 * Returns the OAuth server metadata that MCP clients need
 * for discovery. Claude uses this to find the authorize and
 * token endpoints.
 *
 * Served at: /.well-known/oauth-protected-resource
 * (Proxied via Supabase Edge Function since we can't serve
 *  .well-known directly; configure a redirect in your CDN/proxy)
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "https://isxdedybwhlxzeuymxcq.supabase.co";

// The issuer is this function's own URL: clients that follow the MCP discovery
// order reach `<issuer>/.well-known/openid-configuration`, which this function
// serves. The backend domain's root /.well-known path cannot be configured.
const ISSUER = `${SUPABASE_URL}/functions/v1/well-known-oauth`;

const metadata = {
  resource: `${SUPABASE_URL}/functions/v1/mcp`,
  authorization_servers: [ISSUER],
  bearer_methods_supported: ["header"],
  resource_documentation: "https://axiva.ai/integrations/claude",
};

const authServerMetadata = {
  issuer: ISSUER,
  authorization_endpoint: `${SUPABASE_URL}/functions/v1/oauth-authorize`,
  token_endpoint: `${SUPABASE_URL}/functions/v1/oauth-token`,
  registration_endpoint: `${SUPABASE_URL}/functions/v1/oauth-register`,
  response_types_supported: ["code"],
  grant_types_supported: ["authorization_code"],
  code_challenge_methods_supported: ["S256"],
  token_endpoint_auth_methods_supported: ["none"],
};

serve(async (req) => {
  const url = new URL(req.url);
  const path = url.pathname;

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
  };

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Serve both discovery documents from this single function
  // The CDN/proxy routes:
  //   /.well-known/oauth-protected-resource → this function
  //   /.well-known/oauth-authorization-server → this function

  if (path.includes("authorization-server") || path.includes("openid-configuration") || url.searchParams.get("type") === "auth-server") {
    return new Response(JSON.stringify(authServerMetadata), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" },
    });
  }

  // Default: protected resource metadata
  return new Response(JSON.stringify(metadata), {
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" },
  });
});
