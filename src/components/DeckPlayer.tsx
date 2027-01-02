/**
 * DeckPlayer – Full presentation player with deck/document modes
 * Mobile: full-screen swipeable carousel with slide indicator + thumbnail strip
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  List,
  Monitor,
  FileText,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeId, DEFAULT_THEME } from "@/lib/themes";
import { computeSlides, type SlideBlock, type ComputedSlide } from "@/lib/slide-engine";
import { resolveBrandStyles, type BrandKit } from "@/lib/brand";
import { VisualBlockRenderer } from "@/components/blocks/VisualBlockRenderer";
import { DeckPlayerOutline } from "@/components/DeckPlayerOutline";
import { SlideQuickActions } from "@/components/SlideQuickActions";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSwipe } from "@/hooks/use-swipe";

interface DeckPlayerProps {
  blocks: SlideBlock[];
  title?: string;
  theme?: ThemeId;
  brandKit?: BrandKit | null;
  animations?: "off" | "subtle" | "full";
  initialSlide?: number;
  onEditSlide?: (blockIds: string[]) => void;
  onQuickAction?: (blockId: string, instruction: string) => Promise<void>;
  /** Set on shared decks: records views as someone who opened this link. */
  share?: { token: string; passcode?: string };
}

type ViewMode = "deck" | "document";

export default function DeckPlayer({
  blocks,
  title,
  theme = DEFAULT_THEME,
  brandKit,
  animations = "subtle",
  initialSlide = 0,
  onEditSlide,
  onQuickAction,
  share,
}: DeckPlayerProps) {
  const slides = useMemo(() => computeSlides(blocks), [blocks]);
  const [currentSlide, setCurrentSlide] = useState(
    Math.min(initialSlide, Math.max(0, slides.length - 1))
  );
  const [viewMode, setViewMode] = useState<ViewMode>("deck");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [slideKey, setSlideKey] = useState(0);
  const [thumbnailStripOpen, setThumbnailStripOpen] = useState(false);
  const isMobile = useIsMobile();

  const totalSlides = slides.length;
  const brandStyles = useMemo(() => resolveBrandStyles(brandKit), [brandKit]);

  // View tracking
  const slideEnteredAt = useRef(Date.now());
  const viewerHash = useRef<string>("");

  useEffect(() => {
    let hash = sessionStorage.getItem("axiva_vh");
    if (!hash) {
      hash = crypto.randomUUID().slice(0, 8);
      sessionStorage.setItem("axiva_vh", hash);
    }
    viewerHash.current = hash;
  }, []);

  const sendViewBeacon = useCallback(
    (slideIndex: number, durationMs: number) => {
      if (!share) return;
      const durationSeconds = Math.round(durationMs / 1000);
      if (durationSeconds < 1) return;

      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/record-view`;
      const body = JSON.stringify({
        share_token: share.token,
        passcode: share.passcode,
        slide_index: slideIndex,
        duration_seconds: durationSeconds,
        viewer_hash: viewerHash.current,
      });
      // Not sendBeacon: it always sends credentials, which this endpoint's CORS rules refuse.
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        body,
        keepalive: true,
      }).catch(() => {});
    },
    [share?.token, share?.passcode]
  );

  // Navigation
  const goTo = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(idx, totalSlides - 1));
      const elapsed = Date.now() - slideEnteredAt.current;
      sendViewBeacon(currentSlide, elapsed);
      slideEnteredAt.current = Date.now();
      setCurrentSlide(clamped);
      setSlideKey((k) => k + 1);
    },
    [totalSlides, currentSlide, sendViewBeacon]
  );

  const next = useCallback(() => goTo(currentSlide + 1), [currentSlide, goTo]);
  const prev = useCallback(() => goTo(currentSlide - 1), [currentSlide, goTo]);

  // Swipe handlers for mobile
  const swipeHandlers = useSwipe(next, prev);

  useEffect(() => {
    return () => {
      const elapsed = Date.now() - slideEnteredAt.current;
      sendViewBeacon(currentSlide, elapsed);
    };
  }, []);

  // Fullscreen
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Keyboard
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (viewMode !== "deck") return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      } else if (e.key === "Escape" && isFullscreen) {
        document.exitFullscreen();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [next, prev, isFullscreen, viewMode]);

  // Deep link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get("slide");
    if (s) {
      const idx = parseInt(s, 10) - 1;
      if (!isNaN(idx)) goTo(idx);
    }
  }, [goTo]);

  const handleSlideLink = useCallback(
    (targetIndex: number) => goTo(targetIndex),
    [goTo]
  );

  if (!slides.length) {
    return (
      <div className="flex items-center justify-center h-full text-[var(--deck-muted)]">
        <p>No slides to display</p>
      </div>
    );
  }

  const animClass =
    animations === "off"
      ? ""
      : animations === "full"
      ? "deck-slide-enter-full"
      : "deck-slide-enter";

  // ── Mobile full-screen carousel ────────────────────────────
  if (isMobile && viewMode === "deck") {
    return (
      <div
        className={`flex flex-col h-full theme-${theme}`}
        style={brandStyles}
        {...swipeHandlers}
      >
        {/* Slide canvas — full screen */}
        <div className="flex-1 flex items-center justify-center p-3 overflow-hidden bg-[var(--deck-bg)]" style={{ touchAction: 'pan-y pinch-zoom' }}>
          <div
            key={slideKey}
            className={`w-full h-full bg-[var(--deck-bg)] text-[var(--deck-fg)] rounded-xl p-5 flex items-center justify-center overflow-auto ${animClass}`}
            style={brandKit?.typography?.bodyFont ? { fontFamily: `'${brandKit.typography.bodyFont}', sans-serif` } : undefined}
          >
            <div className="w-full">
              {slides[currentSlide].blocks.map((block) => (
                <SlideBlockRenderer
                  key={block.id}
                  block={block}
                  onNavigateSlide={handleSlideLink}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Slide indicator at bottom */}
        <div className="bg-[var(--deck-bg)] border-t border-[var(--deck-border)]" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <button
            className="w-full flex items-center justify-center gap-2 py-3 touch-target"
            onClick={() => setThumbnailStripOpen(!thumbnailStripOpen)}
          >
            <span className="text-sm font-medium text-[var(--deck-fg)]">
              {currentSlide + 1} / {totalSlides}
            </span>
            <ChevronLeft className={`h-3.5 w-3.5 text-[var(--deck-muted)] transition-transform ${thumbnailStripOpen ? "rotate-90" : "-rotate-90"}`} />
          </button>

          {/* Thumbnail strip */}
          {thumbnailStripOpen && (
            <div
              className="overflow-x-auto flex gap-2 px-3 pb-3 snap-x snap-mandatory"
              onTouchStart={e => e.stopPropagation()}
              onTouchEnd={e => e.stopPropagation()}
            >
              {slides.map((slide, i) => (
                <button
                  key={i}
                  onClick={() => {
                    goTo(i);
                    setThumbnailStripOpen(false);
                  }}
                  className={`flex-shrink-0 w-24 h-14 rounded-lg border-2 transition-colors snap-start flex items-center justify-center text-[10px] overflow-hidden ${
                    i === currentSlide
                      ? "border-[var(--deck-accent)] bg-[var(--deck-accent)]/10"
                      : "border-[var(--deck-border)] bg-[var(--deck-bg)]"
                  }`}
                >
                  <span className="text-[var(--deck-fg)] truncate px-1">
                    {i + 1}. {slide.title || "Slide"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Progress bar */}
        {totalSlides > 1 && (
          <div className="h-0.5 bg-[var(--deck-border)]">
            <div
              className="h-full bg-[var(--deck-accent)] transition-all duration-300"
              style={{ width: `${((currentSlide + 1) / totalSlides) * 100}%` }}
            />
          </div>
        )}
      </div>
    );
  }

  // ── Desktop layout ─────────────────────────────────────────
  return (
    <div
      className={`flex flex-col h-full theme-${theme}`}
      style={brandStyles}
    >
      {/* Top bar */}
      <div className="deck-player-controls flex items-center justify-between px-4 py-2 border-b border-[var(--deck-border)] bg-[var(--deck-bg)]/80 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setOutlineOpen(!outlineOpen)}
            title="Toggle outline"
          >
            <List className="h-4 w-4" />
          </Button>
          <span className="text-sm text-[var(--deck-muted)]">
            {viewMode === "deck"
              ? `${currentSlide + 1} / ${totalSlides}`
              : `${totalSlides} slides`}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant={viewMode === "deck" ? "secondary" : "ghost"}
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setViewMode("deck")}
          >
            <Monitor className="h-3.5 w-3.5" />
            Deck
          </Button>
          <Button
            variant={viewMode === "document" ? "secondary" : "ghost"}
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setViewMode("document")}
          >
            <FileText className="h-3.5 w-3.5" />
            Document
          </Button>

          <div className="w-px h-5 bg-[var(--deck-border)] mx-1" />

          {viewMode === "deck" && (
            <>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={prev} disabled={currentSlide === 0}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={next} disabled={currentSlide === totalSlides - 1}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          )}

          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={toggleFullscreen}>
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Main area */}
      <div className="flex-1 flex overflow-hidden bg-[var(--deck-bg)]">
        <DeckPlayerOutline
          slides={slides}
          currentSlide={currentSlide}
          onSlideSelect={goTo}
          open={outlineOpen}
          onToggle={() => setOutlineOpen(false)}
        />

        {viewMode === "deck" ? (
          <div className="relative flex-1 flex items-center justify-center">
            <DeckView
              slide={slides[currentSlide]}
              slideKey={slideKey}
              animClass={animClass}
              brandKit={brandKit}
              onNavigateSlide={handleSlideLink}
              onEditSlide={onEditSlide}
              onQuickAction={onQuickAction}
            />

            {/* Prominent prev/next side arrows */}
            {totalSlides > 1 && currentSlide > 0 && (
              <button onClick={prev}
                className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-sm border border-white/10 shadow-xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 group"
                aria-label="Previous slide">
                <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6 text-white/80 group-hover:text-white" />
              </button>
            )}
            {totalSlides > 1 && currentSlide < totalSlides - 1 && (
              <button onClick={next}
                className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-sm border border-white/10 shadow-xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 group"
                aria-label="Next slide">
                <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 text-white/80 group-hover:text-white" />
              </button>
            )}

            {/* Slide counter overlay */}
            {totalSlides > 1 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-sm border border-white/10 text-white/70 text-xs font-medium">
                {currentSlide + 1} / {totalSlides}
              </div>
            )}
          </div>
        ) : (
          <DocumentView
            slides={slides}
            brandKit={brandKit}
            onNavigateSlide={handleSlideLink}
          />
        )}
      </div>

      {/* Progress bar (deck mode only) */}
      {viewMode === "deck" && totalSlides > 1 && (
        <div className="h-1 bg-[var(--deck-border)]">
          <div
            className="h-full bg-[var(--deck-accent)] transition-all duration-300"
            style={{ width: `${((currentSlide + 1) / totalSlides) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

/* ============================================================
   Deck View – single slide at a time, 16:9 scaled (desktop)
   ============================================================ */

function DeckView({
  slide,
  slideKey,
  animClass,
  brandKit,
  onNavigateSlide,
  onEditSlide,
  onQuickAction,
}: {
  slide: ComputedSlide;
  slideKey: number;
  animClass: string;
  brandKit?: BrandKit | null;
  onNavigateSlide?: (index: number) => void;
  onEditSlide?: (blockIds: string[]) => void;
  onQuickAction?: (blockId: string, instruction: string) => Promise<void>;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div className="flex-1 flex items-center justify-center p-6 overflow-hidden relative">
      <div
        key={slideKey}
        className={`w-full max-w-5xl aspect-[16/9] bg-[var(--deck-bg)] text-[var(--deck-fg)] border border-[var(--deck-border)] rounded-xl shadow-2xl p-10 flex items-center justify-center overflow-auto ${animClass}`}
        style={brandKit?.typography?.bodyFont ? { fontFamily: `'${brandKit.typography.bodyFont}', sans-serif` } : undefined}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div className="w-full">
          {slide.blocks.map((block) => (
            <SlideBlockRenderer
              key={block.id}
              block={block}
              onNavigateSlide={onNavigateSlide}
            />
          ))}
        </div>

        {onEditSlide && hovered && (
          <button
            className="absolute top-4 right-4 p-2 rounded-lg bg-[var(--deck-bg)]/80 border border-[var(--deck-border)] backdrop-blur-sm opacity-70 hover:opacity-100 transition-opacity"
            onClick={() => onEditSlide(slide.blocks.map((b) => b.id))}
            title="Edit this slide"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}

        {onQuickAction && hovered && slide.blocks.length > 0 && (
          <div className="absolute bottom-4 right-4">
            <SlideQuickActions
              blockId={slide.blocks[0].id}
              onAction={onQuickAction}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   Document View – all slides stacked vertically
   ============================================================ */

function DocumentView({
  slides,
  brandKit,
  onNavigateSlide,
}: {
  slides: ComputedSlide[];
  brandKit?: BrandKit | null;
  onNavigateSlide?: (index: number) => void;
}) {
  return (
    <div
      className="flex-1 overflow-y-auto"
      style={brandKit?.typography?.bodyFont ? { fontFamily: `'${brandKit.typography.bodyFont}', sans-serif` } : undefined}
    >
      <div className="max-w-4xl mx-auto py-8 px-4 space-y-8">
        {slides.map((slide, i) => (
          <section key={i} id={`slide-${i + 1}`}>
            <div className="bg-[var(--deck-bg)] text-[var(--deck-fg)] border border-[var(--deck-border)] rounded-xl p-8 shadow-lg">
              {slide.blocks.map((block) => (
                <SlideBlockRenderer
                  key={block.id}
                  block={block}
                  onNavigateSlide={onNavigateSlide}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   Shared block renderer with slide link interception
   ============================================================ */

function SlideBlockRenderer({
  block,
  onNavigateSlide,
}: {
  block: SlideBlock;
  onNavigateSlide?: (index: number) => void;
}) {
  const isBasic = ["heading", "text", "list", "callout", "two_col", "table", "image"].includes(block.type);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      const target = e.target as HTMLElement;
      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute("href") || "";
      const match = href.match(/^#slide-(\d+)$/);
      if (match && onNavigateSlide) {
        e.preventDefault();
        onNavigateSlide(parseInt(match[1], 10) - 1);
      }
    },
    [onNavigateSlide]
  );

  const content = block.content || {};
  const slideLink = content.slideLink as number | undefined;

  if (!isBasic) {
    return (
      <div className="w-full" onClick={handleClick}>
        <VisualBlockRenderer
          block={{ type: block.type as any, content: block.content as any } as any}
          readOnly
        />
        {slideLink != null && onNavigateSlide && (
          <button
            className="mt-2 text-sm text-[var(--deck-accent)] hover:underline"
            onClick={() => onNavigateSlide(slideLink - 1)}
          >
            → Go to slide {slideLink}
          </button>
        )}
      </div>
    );
  }

  const c = content;

  switch (block.type) {
    case "heading": {
      const level = Number(c.level || 2);
      const sizeClass =
        level === 1 ? "text-3xl md:text-6xl" : level === 2 ? "text-2xl md:text-5xl" : "text-xl md:text-4xl";
      return <div className={`font-bold text-center ${sizeClass}`}>{String(c.text || "")}</div>;
    }
    case "text":
      return <p className="text-base md:text-2xl text-center leading-relaxed">{String(c.text || "")}</p>;
    case "list": {
      const items = Array.isArray(c.items) ? (c.items as string[]) : [];
      const ordered = !!c.ordered;
      const Tag = ordered ? "ol" : "ul";
      return (
        <Tag className={`text-base md:text-xl space-y-2 md:space-y-3 ${ordered ? "list-decimal" : "list-disc"} list-inside`}>
          {items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </Tag>
      );
    }
    case "callout":
      return (
        <div className="p-4 md:p-8 rounded-xl border-2 text-center border-[var(--deck-accent)]/50 bg-[var(--deck-accent)]/10">
          <p className="text-base md:text-2xl">{String(c.text || "")}</p>
        </div>
      );
    case "two_col":
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-12 w-full">
          <div className="text-sm md:text-lg">{String(c.left || "")}</div>
          <div className="text-sm md:text-lg">{String(c.right || "")}</div>
        </div>
      );
    case "table": {
      const headers = Array.isArray(c.headers) ? (c.headers as string[]) : [];
      const rows = Array.isArray(c.rows) ? (c.rows as string[][]) : [];
      return (
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-sm md:text-base">
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th key={i} className="border border-[var(--deck-border)] p-2 md:p-3 bg-[var(--deck-muted)]/20 text-left font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {(Array.isArray(row) ? row : []).map((cell, ci) => (
                    <td key={ci} className="border border-[var(--deck-border)] p-2 md:p-3">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case "image": {
      const src = String(c.src || "");
      const alt = String(c.alt || "");
      return (
        <div className="text-center">
          {src ? (
            <img src={src} alt={alt} className="max-h-[50vh] md:max-h-[60vh] mx-auto rounded-lg" />
          ) : (
            <div className="w-full h-32 md:h-48 bg-[var(--deck-muted)]/20 rounded-lg flex items-center justify-center text-[var(--deck-muted)]">
              No image
            </div>
          )}
        </div>
      );
    }
    default:
      return <p className="text-[var(--deck-muted)]">Unknown block</p>;
  }
}
