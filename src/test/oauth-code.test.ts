import { describe, expect, it } from 'vitest';
import {
  isAllowedRedirectUri,
  openCode,
  pkceMatches,
  sealCode,
} from '../../supabase/functions/_shared/oauth-code';

const SECRET = 'x'.repeat(40);
// RFC 7636 appendix B example pair
const VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

describe('Claude connection sign-in rules', () => {
  it('only returns to Claude callbacks or the user\'s own machine', () => {
    expect(isAllowedRedirectUri('https://claude.ai/api/mcp/auth_callback')).toBe(true);
    expect(isAllowedRedirectUri('https://claude.com/api/mcp/auth_callback')).toBe(true);
    expect(isAllowedRedirectUri('http://localhost:6274/oauth/callback')).toBe(true);
    expect(isAllowedRedirectUri('https://evil.example/cb')).toBe(false);
    expect(isAllowedRedirectUri('https://claude.ai.evil.example/api/mcp/auth_callback')).toBe(false);
    expect(isAllowedRedirectUri('https://claude.ai/api/mcp/auth_callback/../x')).toBe(false);
    expect(isAllowedRedirectUri('https://localhost/cb')).toBe(false);
    expect(isAllowedRedirectUri('http://localhost@evil.example/cb')).toBe(false);
    expect(isAllowedRedirectUri('javascript:alert(1)')).toBe(false);
  });

  it('requires the PKCE verifier that matches the challenge', async () => {
    expect(await pkceMatches(VERIFIER, CHALLENGE)).toBe(true);
    expect(await pkceMatches(VERIFIER.replace('d', 'e'), CHALLENGE)).toBe(false);
    expect(await pkceMatches('', CHALLENGE)).toBe(false);
    expect(await pkceMatches(undefined, CHALLENGE)).toBe(false);
  });

  it('rejects expired, tampered and wrong-key codes', async () => {
    const payload = { t: 'token', cc: CHALLENGE, ru: 'https://claude.ai/api/mcp/auth_callback', exp: Date.now() + 60_000 };
    const code = await sealCode(payload, SECRET);
    expect(await openCode(code, SECRET)).toEqual(payload);
    expect(await openCode(code, 'y'.repeat(40))).toBeNull();
    expect(await openCode(code.slice(0, -2) + 'AA', SECRET)).toBeNull();
    const expired = await sealCode({ ...payload, exp: Date.now() - 1 }, SECRET);
    expect(await openCode(expired, SECRET)).toBeNull();
  });

  it('refuses to work without a real secret', async () => {
    await expect(sealCode({ t: 't', cc: CHALLENGE, ru: 'x', exp: 1 }, undefined)).rejects.toThrow();
    await expect(sealCode({ t: 't', cc: CHALLENGE, ru: 'x', exp: 1 }, 'axiva-mcp-oauth-2026')).rejects.toThrow();
  });
});
