/**
 * PresenterCompanion — mobile-first presenter view accessed via QR code.
 *
 * Opens from a share token (no login needed). Shows:
 * - Current slide number and title
 * - Speaker notes for the current slide
 * - Next-slide preview
 * - Presentation timer
 * - Swipe or tap navigation
 *
 * The QR code is printed on the first slide of exported PPTX files,
 * so the speaker scans it with their phone before presenting.
 */

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams } from "react-router-dom";
import { invokeFunction } from "@/lib/supabase-function-client";
import { computeSlides, type SlideBlock } from "@/lib/slide-engine";
import { VisualBlockRenderer } from "@/components/blocks/VisualBlockRenderer";
import { cn } from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  AlertCircle,
  FileText,
  Eye,
  Smartphone,
} from "lucide-react";
import { ThemeId, DEFAULT_THEME } from "@/lib/themes";
import type { BlockType } from "@/lib/blocks";

interface Block {
  id: string;
  type: BlockType;
  content: Record<string, unknown>;
  order_index: number;
}

function Timer() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const m = Math.floor(elapsed / 60);
  const s = elapsed % 60;
  return (
    <span className="font-mono text-lg tabular-nums">
      {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
    </span>
  );
}

export default function PresenterCompanion() {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("Untitled");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [currentSlide, setCurrentSlide] = useState(0);
  const [tab, setTab] = useState<"notes" | "preview">("notes");

  // Touch handling for swipe navigation
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    const run = async () => {
      if (!token) {
        setError("No share token");
        setLoading(false);
        return;
      }

      try {
        const response = await invokeFunction<{
          project?: { id: string; title: string; theme: ThemeId; notes?: Record<string, string> };
          blocks?: Block[];
          error?: string;
        }>("get-shared-project", { token });

        if (response.error) {
          setError(response.error);
          setLoading(false);
          return;
        }
        const payload = response.data;
        if (!payload?.project) {
          setError("Deck not found");
          setLoading(false);
          return;
        }

        setTitle(payload.project.title || "Untitled");
        setNotes((payload.project.notes as Record<string, string>) || {});
        setBlocks(
          (payload.blocks || []).map((b) => ({
            id: b.id,
            type: b.type as BlockType,
            content: (b.content || {}) as Record<string, unknown>,
            order_index: b.order_index,
          }))
        );
      } catch {
        setError("Could not load deck");
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [token]);

  const slides = useMemo(() => computeSlides(blocks), [blocks]);
  const totalSlides = slides.length;

  const goTo = useCallback(
    (idx: number) => setCurrentSlide(Math.max(0, Math.min(idx, totalSlides - 1))),
    [totalSlides],
  );

  // Keyboard nav
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        goTo(currentSlide + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(currentSlide - 1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [currentSlide, goTo]);

  // Touch swipe
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 60) {
      if (diff < 0) goTo(currentSlide + 1);
      else goTo(currentSlide - 1);
    }
    setTouchStartX(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
        <p className="text-sm text-muted-foreground">Loading presenter view...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4 px-6">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <p className="text-lg font-semibold">{error}</p>
        <p className="text-sm text-muted-foreground text-center">
          This link may have expired or the deck may not be shared.
        </p>
      </div>
    );
  }

  const current = slides[currentSlide];
  const nextSlideData = slides[currentSlide + 1] || null;
  const slideNotes = notes[String(currentSlide)] || "";

  return (
    <div
      className="min-h-screen flex flex-col bg-background select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/50 safe-top">
        <div className="flex items-center gap-2 min-w-0">
          <Smartphone className="h-4 w-4 text-accent shrink-0" />
          <h1 className="text-sm font-semibold truncate">{title}</h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <Timer />
          </div>
        </div>
      </header>

      {/* Slide counter + nav */}
      <div className="flex items-center justify-between px-4 py-2 bg-muted/30 border-b border-border">
        <button
          onClick={() => goTo(currentSlide - 1)}
          disabled={currentSlide === 0}
          className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-30 hover:bg-muted active:bg-muted"
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </button>

        <div className="text-center">
          <span className="text-2xl font-bold tabular-nums">{currentSlide + 1}</span>
          <span className="text-muted-foreground text-sm"> / {totalSlides}</span>
        </div>

        <button
          onClick={() => goTo(currentSlide + 1)}
          disabled={currentSlide === totalSlides - 1}
          className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-30 hover:bg-muted active:bg-muted"
        >
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Tab switcher */}
      <div className="flex border-b border-border">
        <button
          className={cn(
            "flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors",
            tab === "notes"
              ? "border-b-2 border-accent text-accent"
              : "text-muted-foreground",
          )}
          onClick={() => setTab("notes")}
        >
          <FileText className="h-4 w-4" /> Notes
        </button>
        <button
          className={cn(
            "flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors",
            tab === "preview"
              ? "border-b-2 border-accent text-accent"
              : "text-muted-foreground",
          )}
          onClick={() => setTab("preview")}
        >
          <Eye className="h-4 w-4" /> Next Slide
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {tab === "notes" ? (
          <div className="space-y-4">
            {/* Current slide title */}
            {current && (
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Current Slide
                </p>
                <div className="text-sm">
                  {current.blocks.map((block) => {
                    const c = block.content || {};
                    if (block.type === "heading") {
                      return (
                        <p key={block.id} className="text-lg font-bold">
                          {String(c.text || "")}
                        </p>
                      );
                    }
                    if (block.type === "text") {
                      return (
                        <p key={block.id} className="text-muted-foreground mt-1">
                          {String(c.text || "").slice(0, 150)}
                          {String(c.text || "").length > 150 ? "..." : ""}
                        </p>
                      );
                    }
                    return null;
                  })}
                </div>
              </div>
            )}

            {/* Speaker notes */}
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                Speaker Notes
              </p>
              {slideNotes ? (
                <p className="text-base leading-relaxed whitespace-pre-wrap">
                  {slideNotes}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No notes for this slide. Add notes in the editor to see them here.
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Next slide preview */}
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="px-4 py-2 border-b border-border">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {nextSlideData ? `Slide ${currentSlide + 2}` : "End of deck"}
                </p>
              </div>
              <div className="aspect-[16/9] p-4 flex items-center justify-center bg-muted/20">
                {nextSlideData ? (
                  <div className="w-full transform scale-[0.85] origin-center">
                    {nextSlideData.blocks.map((block) => {
                      const c = block.content || {};
                      if (block.type === "heading") {
                        return (
                          <p key={block.id} className="text-xl font-bold text-center">
                            {String(c.text || "")}
                          </p>
                        );
                      }
                      if (block.type === "text") {
                        return (
                          <p key={block.id} className="text-sm text-muted-foreground text-center mt-1">
                            {String(c.text || "").slice(0, 200)}
                          </p>
                        );
                      }
                      return (
                        <p key={block.id} className="text-xs text-muted-foreground text-center">
                          [{block.type}]
                        </p>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center space-y-2">
                    <p className="text-muted-foreground text-sm">Last slide</p>
                    <p className="text-xs text-muted-foreground">You're at the end of the deck</p>
                  </div>
                )}
              </div>
            </div>

            {/* Quick notes peek */}
            {slideNotes && (
              <div className="rounded-xl border border-border bg-card p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Notes
                </p>
                <p className="text-xs text-muted-foreground line-clamp-3">{slideNotes}</p>
                <button
                  className="text-xs text-accent mt-1 font-medium"
                  onClick={() => setTab("notes")}
                >
                  See full notes
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="px-4 py-3 border-t border-border bg-card/50 text-center safe-bottom">
        <p className="text-[10px] text-muted-foreground">
          Swipe left/right to navigate. Powered by{" "}
          <a href="https://axiva.ai" className="text-accent hover:underline" target="_blank" rel="noopener noreferrer">
            AXIVA
          </a>
        </p>
      </footer>
    </div>
  );
}
