/**
 * UseAxivaAnywhere — Gamma-style integration banner
 *
 * Shows once per session on the dashboard to highlight that AXIVA
 * works from Claude, Slack, ChatGPT, and mobile. Each card links
 * to setup instructions or the relevant integration.
 *
 * Dismisses on close and remembers via localStorage.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { X, ExternalLink, Mic, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "axiva_integrations_dismissed";
const CURRENT_VERSION = "1";

// Brand-accurate SVG logos (inline, no external deps)
const ClaudeLogo = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M16.1 11.2c.2-.6.3-1.2.3-1.9 0-3.3-2.7-6-6-6s-6 2.7-6 6c0 1.8.8 3.4 2 4.5L4 19.3c-.2.5.2 1 .7 1h5.6c.4 0 .7-.2.8-.5l1.3-3.5c.5.1 1 .2 1.6.2 3.3 0 6-2.7 6-6 0-1.3-.4-2.5-1.1-3.5l-2.8 4.2z"/>
  </svg>
);

const SlackLogo = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zm1.271 0a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zm0 1.271a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zm-1.271 0a2.528 2.528 0 0 1-2.521 2.521 2.528 2.528 0 0 1-2.521-2.521V2.522A2.528 2.528 0 0 1 15.164 0a2.528 2.528 0 0 1 2.521 2.522v6.312zM15.164 18.956a2.528 2.528 0 0 1 2.521 2.522A2.528 2.528 0 0 1 15.164 24a2.528 2.528 0 0 1-2.521-2.522v-2.522h2.521zm0-1.271a2.528 2.528 0 0 1-2.521-2.521 2.528 2.528 0 0 1 2.521-2.521h6.314A2.528 2.528 0 0 1 24 15.164a2.528 2.528 0 0 1-2.522 2.521h-6.314z"/>
  </svg>
);

interface IntegrationCard {
  id: string;
  title: string;
  color: string;
  bgGradient: string;
  icon: React.ReactNode;
  cta: string;
  ctaIcon?: React.ReactNode;
  href?: string;
  onClick?: () => void;
}

export default function UseAxivaAnywhere() {
  const [visible, setVisible] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem(STORAGE_KEY);
      if (dismissed !== CURRENT_VERSION) {
        const timer = setTimeout(() => setVisible(true), 2000);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, []);

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(STORAGE_KEY, CURRENT_VERSION);
    } catch {}
  };

  if (!visible) return null;

  const cards: IntegrationCard[] = [
    {
      id: "claude",
      title: "Claude",
      color: "#D97706",
      bgGradient: "from-amber-500/20 to-orange-500/10",
      icon: <ClaudeLogo className="h-6 w-6 text-amber-600" />,
      cta: "Make a deck",
      href: "/settings?tab=api",
    },
    {
      id: "slack",
      title: "Slack",
      color: "#611F69",
      bgGradient: "from-purple-500/20 to-fuchsia-500/10",
      icon: <SlackLogo className="h-5 w-5 text-purple-600" />,
      cta: "Recap this thread",
      ctaIcon: <ExternalLink className="h-3 w-3" />,
      href: "/integrations",
    },
    {
      id: "voice",
      title: "Voice",
      color: "#EF4444",
      bgGradient: "from-red-500/20 to-rose-500/10",
      icon: <Mic className="h-5 w-5 text-red-500" />,
      cta: "Speak your deck",
      onClick: () => { dismiss(); navigate("/create"); },
    },
    {
      id: "mobile",
      title: "Mobile",
      color: "#3B82F6",
      bgGradient: "from-blue-500/20 to-indigo-500/10",
      icon: (
        <svg className="h-5 w-5 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
          <line x1="12" y1="18" x2="12.01" y2="18" />
        </svg>
      ),
      cta: "Presenter companion",
      onClick: () => { dismiss(); navigate("/features"); },
    },
  ];

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 animate-in fade-in duration-300">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={dismiss} />

      {/* Modal */}
      <div className="relative w-full max-w-[520px] rounded-2xl border border-border/40 bg-card shadow-2xl animate-in zoom-in-95 slide-in-from-bottom-4 duration-300 overflow-hidden">
        {/* Close */}
        <button
          onClick={dismiss}
          className="absolute top-4 right-4 z-10 p-1.5 rounded-full bg-muted/50 hover:bg-muted transition-colors"
        >
          <X className="h-4 w-4 text-muted-foreground" />
        </button>

        <div className="p-6 sm:p-8">
          {/* Header */}
          <div className="mb-6">
            <h2 className="text-xl font-bold tracking-tight">
              Use AXIVA anywhere
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              Create from your AI chats, your voice, or your phone.
            </p>
          </div>

          {/* Cards grid */}
          <div className="grid grid-cols-2 gap-3">
            {cards.map((card) => (
              <button
                key={card.id}
                onClick={() => {
                  if (card.onClick) {
                    card.onClick();
                  } else if (card.href) {
                    dismiss();
                    navigate(card.href);
                  }
                }}
                className={cn(
                  "group relative rounded-xl p-4 text-left transition-all hover:scale-[1.02] hover:shadow-lg",
                  "bg-gradient-to-br border border-border/30",
                  card.bgGradient,
                )}
              >
                {/* Title */}
                <p className="text-sm font-bold" style={{ color: card.color }}>
                  {card.title}
                </p>

                {/* Icon */}
                <div className="mt-6 mb-3">
                  {card.icon}
                </div>

                {/* CTA pill */}
                <div className="inline-flex items-center gap-1.5 rounded-full bg-background/80 border border-border/50 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm group-hover:bg-background transition-colors">
                  <div className="h-4 w-4 rounded-full bg-accent/20 flex items-center justify-center">
                    <svg className="h-2.5 w-2.5 text-accent" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/>
                    </svg>
                  </div>
                  {card.cta}
                  {card.ctaIcon || (
                    <svg className="h-3 w-3 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Footer link */}
          <div className="mt-5 text-center">
            <button
              onClick={() => { dismiss(); navigate("/integrations"); }}
              className="text-sm text-accent font-medium hover:underline inline-flex items-center gap-1"
            >
              See all integrations
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
