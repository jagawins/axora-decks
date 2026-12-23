/**
 * Approval page for connecting AXIVA to Claude (or another MCP client).
 * The oauth-authorize backend function sends the browser here; after the
 * user signs in and approves, we ask that function for the return address.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { invokeSignedIn } from "@/lib/supabase-function-client";

type OAuthRequest = {
  redirect_uri: string;
  code_challenge: string;
  code_challenge_method: string;
  state: string;
  savedAt: number;
};

const STORAGE_KEY = "axiva-oauth-request";
const MAX_AGE_MS = 10 * 60 * 1000;

function readStoredRequest(): OAuthRequest | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OAuthRequest;
    if (!parsed?.redirect_uri || !parsed?.code_challenge) return null;
    if (Date.now() - Number(parsed.savedAt) > MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function hostOf(uri: string): string {
  try {
    return new URL(uri).host;
  } catch {
    return "";
  }
}

export default function OAuthAuthorize() {
  const [searchParams] = useSearchParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);

  // The request arrives in the URL; it is kept for this tab so it survives sign-in.
  const request = useMemo<OAuthRequest | null>(() => {
    const redirect_uri = searchParams.get("redirect_uri");
    const code_challenge = searchParams.get("code_challenge");
    if (redirect_uri && code_challenge) {
      const fresh: OAuthRequest = {
        redirect_uri,
        code_challenge,
        code_challenge_method: searchParams.get("code_challenge_method") || "S256",
        state: searchParams.get("state") || "",
        savedAt: Date.now(),
      };
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      } catch {
        /* storage unavailable: the request still works without a sign-in detour */
      }
      return fresh;
    }
    return readStoredRequest();
  }, [searchParams]);

  useEffect(() => {
    if (!loading && !user && request) {
      navigate("/auth?next=%2Foauth%2Fauthorize", { replace: true });
    }
  }, [loading, user, request, navigate]);

  const approve = async () => {
    if (!request) return;
    setBusy(true);
    setError(null);
    try {
      // A fresh session gives the connection its full lifetime.
      const { supabase } = await import("@/integrations/supabase/client");
      const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
      const accessToken = refreshed?.session?.access_token;
      if (refreshError || !accessToken) throw new Error("Your sign-in has expired. Please sign in again.");

      const { data, error: fnError } = await invokeSignedIn<{ redirect_url?: string }>("oauth-authorize", {
        body: {
          access_token: accessToken,
          redirect_uri: request.redirect_uri,
          code_challenge: request.code_challenge,
          code_challenge_method: request.code_challenge_method,
          state: request.state,
        },
      });
      if (fnError) throw fnError;
      if (!data?.redirect_url) throw new Error("The connection could not be completed.");
      sessionStorage.removeItem(STORAGE_KEY);
      window.location.assign(data.redirect_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The connection could not be completed.");
      setBusy(false);
    }
  };

  const cancel = () => {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* nothing to clear */
    }
    setCancelled(true);
  };

  const host = request ? hostOf(request.redirect_uri) : "";

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-12">
      <Helmet>
        <title>Connect AXIVA</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <main className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-card-foreground">
        <p className="text-sm font-semibold tracking-widest text-muted-foreground">AXIVA</p>

        {cancelled ? (
          <>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">Connection cancelled</h1>
            <p className="mt-3 text-sm text-muted-foreground">Nothing was shared. You can close this tab.</p>
          </>
        ) : !request ? (
          <>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">This connection request has expired</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Start again from the app you were connecting, such as Claude.
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/integrations/claude">How the Claude connection works</Link>
            </Button>
          </>
        ) : loading || !user ? (
          <p className="mt-3 text-sm text-muted-foreground" role="status">Checking your sign-in…</p>
        ) : (
          <>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">Connect your AXIVA account</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Signed in as <span className="font-medium text-foreground">{user.email}</span>. After you
              approve, you return to <span className="font-medium text-foreground">{host}</span>.
            </p>
            <h2 className="mt-6 text-sm font-semibold">The connected app will be able to</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Create decks in your account</li>
              <li>Read your decks and their slides</li>
              <li>Turn on share links for your decks</li>
              <li>Browse AXIVA templates</li>
            </ul>
            {error && (
              <p className="mt-4 text-sm text-destructive" role="alert">{error}</p>
            )}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button onClick={approve} disabled={busy} className="min-h-11 flex-1">
                {busy ? "Connecting…" : "Allow access"}
              </Button>
              <Button onClick={cancel} disabled={busy} variant="outline" className="min-h-11 flex-1">
                Cancel
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
