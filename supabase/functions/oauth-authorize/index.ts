/**
 * OAuth Authorize Endpoint for AXIVA MCP
 *
 * Handles the OAuth 2.0 Authorization Code + PKCE flow.
 * When Claude connects to AXIVA, it redirects the user here.
 * We show the Supabase login UI, and on success redirect back
 * to Claude's callback with an authorization code.
 *
 * Flow:
 * 1. Claude redirects user to this endpoint with client_id, redirect_uri,
 *    code_challenge, state
 * 2. We redirect to Supabase auth (or show inline login)
 * 3. On successful login, we generate an auth code and redirect back
 *    to Claude's redirect_uri with the code
 * 4. Claude exchanges the code for a token at /oauth-token
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const OAUTH_SECRET = Deno.env.get("OAUTH_SECRET") || "axiva-mcp-oauth-2026";
const AXIVA_URL = "https://axiva.ai";

// Encrypt the Supabase token into an authorization code
// (Stateless — no in-memory store needed)
async function encodeToken(token: string): Promise<string> {
  const payload = JSON.stringify({ t: token, exp: Date.now() + 5 * 60 * 1000 });
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(OAUTH_SECRET.padEnd(32, "0").slice(0, 32)),
    { name: "AES-GCM" }, false, ["encrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(payload));
  const combined = new Uint8Array(12 + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), 12);
  return btoa(String.fromCharCode(...combined));
}

serve(async (req) => {
  const url = new URL(req.url);

  // ── GET: Show login page ──
  if (req.method === "GET") {
    const clientId = url.searchParams.get("client_id") || "";
    const redirectUri = url.searchParams.get("redirect_uri") || "";
    const codeChallenge = url.searchParams.get("code_challenge") || "";
    const codeChallengeMethod = url.searchParams.get("code_challenge_method") || "S256";
    const state = url.searchParams.get("state") || "";
    const responseType = url.searchParams.get("response_type") || "code";

    if (responseType !== "code") {
      return new Response("Unsupported response_type", { status: 400 });
    }

    // Render a simple login page that uses Supabase auth
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Connect AXIVA to Claude</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; background: #0a0a0f; color: #e4e4e7; min-height: 100vh; display: flex; align-items: center; justify-content: center; }
    .container { width: 100%; max-width: 400px; padding: 2rem; }
    .logo { text-align: center; margin-bottom: 2rem; }
    .logo h1 { font-size: 2rem; font-weight: 800; letter-spacing: -0.02em; }
    .logo p { color: #71717a; font-size: 0.875rem; margin-top: 0.5rem; }
    .card { background: #18181b; border: 1px solid #27272a; border-radius: 1rem; padding: 2rem; }
    .field { margin-bottom: 1.25rem; }
    .field label { display: block; font-size: 0.875rem; font-weight: 500; margin-bottom: 0.5rem; color: #a1a1aa; }
    .field input { width: 100%; padding: 0.75rem 1rem; background: #09090b; border: 1px solid #27272a; border-radius: 0.5rem; color: #e4e4e7; font-size: 1rem; outline: none; }
    .field input:focus { border-color: #7c3aed; }
    .btn { width: 100%; padding: 0.875rem; background: #7c3aed; color: white; border: none; border-radius: 0.5rem; font-size: 1rem; font-weight: 600; cursor: pointer; }
    .btn:hover { background: #6d28d9; }
    .btn:disabled { opacity: 0.5; cursor: wait; }
    .error { color: #ef4444; font-size: 0.875rem; margin-top: 0.75rem; display: none; }
    .info { text-align: center; margin-top: 1.5rem; font-size: 0.75rem; color: #52525b; }
    .info a { color: #7c3aed; text-decoration: none; }
    .spinner { display: none; width: 1.25rem; height: 1.25rem; border: 2px solid rgba(255,255,255,0.3); border-top-color: white; border-radius: 50%; animation: spin 0.6s linear infinite; margin: 0 auto; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">
      <h1>AXIVA</h1>
      <p>Connect your AXIVA account to Claude</p>
    </div>
    <div class="card">
      <form id="login-form">
        <div class="field">
          <label for="email">Email</label>
          <input type="email" id="email" required autofocus placeholder="you@company.com" />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input type="password" id="password" required placeholder="Your AXIVA password" />
        </div>
        <button type="submit" class="btn" id="submit-btn">
          <span id="btn-text">Connect to Claude</span>
          <div class="spinner" id="spinner"></div>
        </button>
        <p class="error" id="error"></p>
      </form>
    </div>
    <p class="info">
      Don't have an account? <a href="${AXIVA_URL}/auth?mode=signup" target="_blank">Sign up at axiva.ai</a>
    </p>
  </div>
  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
  <script>
    const supabase = window.supabase.createClient('${SUPABASE_URL}', '${SUPABASE_ANON_KEY}');
    const form = document.getElementById('login-form');
    const errorEl = document.getElementById('error');
    const btnText = document.getElementById('btn-text');
    const spinner = document.getElementById('spinner');
    const submitBtn = document.getElementById('submit-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorEl.style.display = 'none';
      btnText.style.display = 'none';
      spinner.style.display = 'block';
      submitBtn.disabled = true;

      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;

      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;

        // Send the access token to the server to get an auth code
        const resp = await fetch(window.location.pathname, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            access_token: data.session.access_token,
            code_challenge: '${codeChallenge}',
            code_challenge_method: '${codeChallengeMethod}',
            redirect_uri: '${redirectUri}',
            state: '${state}',
          }),
        });

        const result = await resp.json();
        if (result.redirect_url) {
          window.location.href = result.redirect_url;
        } else {
          throw new Error(result.error || 'Failed to generate authorization code');
        }
      } catch (err) {
        errorEl.textContent = err.message || 'Login failed';
        errorEl.style.display = 'block';
        btnText.style.display = 'block';
        spinner.style.display = 'none';
        submitBtn.disabled = false;
      }
    });
  </script>
</body>
</html>`;

    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  // ── POST: Exchange Supabase token for OAuth code ──
  if (req.method === "POST") {
    try {
      const body = await req.json();
      const { access_token, code_challenge, code_challenge_method, redirect_uri, state } = body;

      if (!access_token || !redirect_uri) {
        return new Response(JSON.stringify({ error: "Missing required fields" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      // Verify the access token is valid
      const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: `Bearer ${access_token}` } },
      });
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) {
        return new Response(JSON.stringify({ error: "Invalid token" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        });
      }

      // Generate authorization code (encrypted Supabase token)
      const code = await encodeToken(access_token);

      // Build redirect URL
      const redirectUrl = new URL(redirect_uri);
      redirectUrl.searchParams.set("code", code);
      if (state) redirectUrl.searchParams.set("state", state);

      return new Response(JSON.stringify({ redirect_url: redirectUrl.toString() }), {
        headers: { "Content-Type": "application/json" },
      });
    } catch {
      return new Response(JSON.stringify({ error: "Internal error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  return new Response("Method not allowed", { status: 405 });
});
