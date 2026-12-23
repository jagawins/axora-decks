// Shared helpers for the Claude connection sign-in (authorization code + PKCE).
// No Deno or npm imports here so the rules can be unit-tested from src/test.

export type CodePayload = {
  t: string; // the user's access token
  cc: string; // PKCE code challenge (S256)
  ru: string; // redirect URI the code was issued for
  exp: number; // expiry, ms since epoch
};

const CLAUDE_CALLBACKS = [
  "https://claude.ai/api/mcp/auth_callback",
  "https://claude.com/api/mcp/auth_callback",
];

/** Only Claude's own callbacks, or a loopback address on the user's own machine. */
export function isAllowedRedirectUri(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length > 512) return false;
  if (CLAUDE_CALLBACKS.includes(raw)) return true;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
    !url.username &&
    !url.password &&
    !url.hash
  );
}

export function isValidCodeChallenge(raw: unknown): raw is string {
  return typeof raw === "string" && /^[A-Za-z0-9_-]{43}$/.test(raw);
}

function toBase64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const b64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** PKCE S256: BASE64URL(SHA-256(verifier)) must equal the stored challenge. */
export async function pkceMatches(verifier: unknown, challenge: string): Promise<boolean> {
  if (typeof verifier !== "string" || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return toBase64Url(new Uint8Array(hash)) === challenge;
}

async function keyFrom(secret: string | undefined): Promise<CryptoKey> {
  if (!secret || secret.length < 32) throw new Error("OAUTH_SECRET is missing or too short");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function sealCode(payload: CodePayload, secret: string | undefined): Promise<string> {
  const key = await keyFrom(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new TextEncoder().encode(JSON.stringify(payload));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data));
  const combined = new Uint8Array(12 + encrypted.length);
  combined.set(iv);
  combined.set(encrypted, 12);
  return toBase64Url(combined);
}

/** Returns the payload, or null when the code is forged, malformed or expired. */
export async function openCode(code: unknown, secret: string | undefined): Promise<CodePayload | null> {
  const key = await keyFrom(secret);
  if (typeof code !== "string" || code.length > 8192) return null;
  try {
    const combined = fromBase64Url(code);
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: combined.slice(0, 12) },
      key,
      combined.slice(12),
    );
    const p = JSON.parse(new TextDecoder().decode(decrypted)) as CodePayload;
    if (typeof p.t !== "string" || typeof p.cc !== "string" || typeof p.ru !== "string") return null;
    if (typeof p.exp !== "number" || p.exp < Date.now()) return null;
    return p;
  } catch {
    return null;
  }
}
