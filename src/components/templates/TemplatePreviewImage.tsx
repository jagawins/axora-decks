import { type TemplateBlock } from '@/lib/templates';
import { cn } from '@/lib/utils';
import { inferVisualCategory, getCategoryStyle, type TemplateVisualCategory } from './TemplateThumbnail';

interface TemplatePreviewImageProps {
  templateId: string;
  templateVersion?: number;
  themeId?: string;
  previewUrl?: string | null;
  blocks: TemplateBlock[];
  title?: string;
  category?: string;
  tags?: string[];
  className?: string;
}

// Curated background styles for cover slides — diverse, bold, Gamma-competitive
const COVER_STYLES = [
  // Light & bold
  { bg: 'linear-gradient(135deg, #fef2f2 0%, #fce7f3 50%, #fdf2f8 100%)', text: '#1a1a2e', sub: '#be185d' },   // Coral/Rose
  { bg: 'linear-gradient(145deg, #faf5ff 0%, #ede9fe 50%, #e0e7ff 100%)', text: '#1e1b4b', sub: '#7c3aed' },   // Lavender
  { bg: 'linear-gradient(140deg, #ecfdf5 0%, #d1fae5 50%, #dcfce7 100%)', text: '#064e3b', sub: '#059669' },   // Moss/Mint
  { bg: 'linear-gradient(135deg, #fff7ed 0%, #fed7aa 50%, #fef3c7 100%)', text: '#431407', sub: '#d97706' },   // Apricot/Warm
  { bg: 'linear-gradient(130deg, #f0f9ff 0%, #e0f2fe 50%, #cffafe 100%)', text: '#0c4a6e', sub: '#0284c7' },   // Arctic/Sky
  { bg: 'linear-gradient(145deg, #fefce8 0%, #ecfccb 50%, #d9f99d 100%)', text: '#365314', sub: '#65a30d' },   // Citrus
  { bg: 'linear-gradient(135deg, #fdf2f8 0%, #fce7f3 50%, #f5d0fe 100%)', text: '#701a75', sub: '#c026d3' },   // Candy/Pink
  { bg: 'linear-gradient(140deg, #fffbeb 0%, #fef3c7 50%, #fde68a 100%)', text: '#78350f', sub: '#b45309' },   // Sand/Gold
  // Dark & dramatic
  { bg: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)', text: '#e0e7ff', sub: '#818cf8' },   // Midnight/Indigo
  { bg: 'linear-gradient(145deg, #0a0a0a 0%, #171717 50%, #262626 100%)', text: '#fafafa', sub: '#a3a3a3' },   // Ink/Black
  { bg: 'linear-gradient(140deg, #1c1917 0%, #44403c 50%, #57534e 100%)', text: '#fef3c7', sub: '#f59e0b' },   // Terracotta
  { bg: 'linear-gradient(130deg, #0f172a 0%, #1e3a5f 60%, #1d4ed8 100%)', text: '#dbeafe', sub: '#60a5fa' },   // Slate Blue
  { bg: 'linear-gradient(135deg, #0c4a6e 0%, #155e75 50%, #164e63 100%)', text: '#ecfeff', sub: '#22d3ee' },   // Ocean/Teal
  { bg: 'linear-gradient(145deg, #1a0a0a 0%, #4c0519 50%, #831843 100%)', text: '#fce7f3', sub: '#f472b6' },   // Wine/Rose Dark
  { bg: 'linear-gradient(140deg, #052e16 0%, #064e3b 50%, #065f46 100%)', text: '#d1fae5', sub: '#34d399' },   // Forest
  { bg: 'linear-gradient(135deg, #1f2937 0%, #374151 50%, #4b5563 100%)', text: '#f9fafb', sub: '#9ca3af' },   // Graphite
  // Gradient highlights (like Gamma's Sunburst, Standard Deviation)
  { bg: 'linear-gradient(135deg, #f97316 0%, #ef4444 50%, #ec4899 100%)', text: '#ffffff', sub: '#fecdd3' },   // Sunset gradient
  { bg: 'linear-gradient(145deg, #8b5cf6 0%, #6366f1 50%, #3b82f6 100%)', text: '#ffffff', sub: '#c7d2fe' },   // Purple-blue
  { bg: 'linear-gradient(140deg, #10b981 0%, #06b6d4 50%, #3b82f6 100%)', text: '#ffffff', sub: '#d1fae5' },   // Green-blue
  { bg: 'linear-gradient(135deg, #f59e0b 0%, #f97316 50%, #ef4444 100%)', text: '#ffffff', sub: '#fef3c7' },   // Warm gradient
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// ── Category-specific abstract visuals (scale-friendly, no text) ────────────

function StrategyVisual({ accent }: { accent: string }) {
  return (
    <div className="w-full h-full flex flex-col gap-[8%] justify-center px-[12%]">
      {[90, 70, 50, 32].map((w, i) => (
        <div
          key={i}
          className="rounded-sm"
          style={{ width: `${w}%`, height: '14%', backgroundColor: accent, opacity: 0.75 - i * 0.12 }}
        />
      ))}
    </div>
  );
}

function FinancialVisual({ accent }: { accent: string }) {
  const bars = [38, 55, 45, 72, 60, 82];
  return (
    <div className="w-full h-full flex items-end gap-[4%] px-[10%] pb-[12%]">
      {bars.map((h, i) => (
        <div
          key={i}
          className="flex-1 rounded-t-sm"
          style={{ height: `${h}%`, backgroundColor: accent, opacity: 0.3 + (i / bars.length) * 0.6 }}
        />
      ))}
    </div>
  );
}

function BoardVisual({ accent }: { accent: string }) {
  return (
    <div className="w-full h-full grid grid-cols-2 gap-[8%] p-[12%]">
      {[0.7, 0.55, 0.45, 0.65].map((op, i) => (
        <div
          key={i}
          className="rounded-md"
          style={{ backgroundColor: accent, opacity: op, border: `1px solid ${accent}30` }}
        />
      ))}
    </div>
  );
}

function SalesVisual({ accent }: { accent: string }) {
  return (
    <div className="w-full h-full flex flex-col gap-[6%] justify-center items-center px-[8%]">
      {[100, 76, 52, 30].map((w, i) => (
        <div
          key={i}
          className="rounded-sm mx-auto"
          style={{ width: `${w}%`, height: '15%', backgroundColor: accent, opacity: 0.25 + i * 0.18 }}
        />
      ))}
    </div>
  );
}

function MarketingVisual({ accent }: { accent: string }) {
  return (
    <div className="w-full h-full flex items-center justify-center p-[10%]">
      <div className="relative w-full" style={{ paddingBottom: '100%' }}>
        {[90, 62, 34].map((size, i) => (
          <div
            key={i}
            className="absolute rounded-full"
            style={{
              width: `${size}%`, height: `${size}%`,
              top: `${(100 - size) / 2}%`, left: `${(100 - size) / 2}%`,
              border: `2px solid ${accent}`,
              opacity: 0.15 + i * 0.2,
            }}
          />
        ))}
        <div
          className="absolute rounded-full"
          style={{ width: '18%', height: '18%', top: '41%', left: '41%', backgroundColor: accent, opacity: 0.7 }}
        />
      </div>
    </div>
  );
}

function OperationsVisual({ accent }: { accent: string }) {
  return (
    <div className="w-full h-full flex flex-col gap-[10%] justify-center px-[12%]">
      {[85, 60, 92].map((w, i) => (
        <div key={i} className="h-[12%] rounded-full bg-white/5 overflow-hidden">
          <div className="h-full rounded-full" style={{ width: `${w}%`, backgroundColor: accent, opacity: 0.55 + i * 0.1 }} />
        </div>
      ))}
    </div>
  );
}

function ComparisonVisual({ accent }: { accent: string }) {
  return (
    <div className="w-full h-full flex gap-[4%] px-[8%] py-[10%]">
      <div className="flex-1 flex flex-col gap-[8%] justify-center">
        {[70, 55, 85].map((h, i) => (
          <div key={i} className="rounded-sm" style={{ height: `${h / 4}%`, backgroundColor: accent, opacity: 0.6 }} />
        ))}
      </div>
      <div className="w-px self-stretch" style={{ backgroundColor: accent, opacity: 0.2 }} />
      <div className="flex-1 flex flex-col gap-[8%] justify-center">
        {[55, 80, 45].map((h, i) => (
          <div key={i} className="rounded-sm" style={{ height: `${h / 4}%`, backgroundColor: accent, opacity: 0.35 }} />
        ))}
      </div>
    </div>
  );
}

function GeneralVisual({ accent }: { accent: string }) {
  return (
    <div className="w-full h-full grid grid-cols-2 gap-[8%] p-[12%]">
      {[0.2, 0.35, 0.3, 0.15].map((op, i) => (
        <div
          key={i}
          className="rounded-lg"
          style={{ backgroundColor: accent, opacity: op, border: `1px solid ${accent}20` }}
        />
      ))}
    </div>
  );
}

const VISUAL_MAP: Record<TemplateVisualCategory, React.FC<{ accent: string }>> = {
  strategy: StrategyVisual,
  financial: FinancialVisual,
  board: BoardVisual,
  sales: SalesVisual,
  marketing: MarketingVisual,
  operations: OperationsVisual,
  comparison: ComparisonVisual,
  general: GeneralVisual,
};

/**
 * Renders a polished cover card for template thumbnails.
 * Split layout: text left, category visual right.
 */
export function TemplatePreviewImage({
  templateId,
  themeId,
  previewUrl,
  blocks,
  title,
  category,
  tags = [],
  className = '',
}: TemplatePreviewImageProps) {
  if (previewUrl) {
    return (
      <div className={cn("relative aspect-video bg-muted rounded-xl overflow-hidden", className)}>
        <img src={previewUrl} alt="Template preview" className="w-full h-full object-cover" />
      </div>
    );
  }

  const displayTitle = title || extractTitle(blocks) || 'Untitled Template';
  const subtitle = extractSubtitle(blocks, displayTitle);

  const hash = hashString(templateId);
  const styleIndex = hash % COVER_STYLES.length;
  const coverStyle = COVER_STYLES[styleIndex];
  const visualCat = inferVisualCategory(category || '', tags);
  const catStyle = getCategoryStyle(visualCat);
  const Visual = VISUAL_MAP[visualCat];

  return (
    <div
      className={cn("relative aspect-video w-full overflow-hidden select-none", className)}
      style={{ background: coverStyle.bg }}
    >
      {/* Subtle noise texture */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `radial-gradient(${catStyle.accent} 0.5px, transparent 0.5px)`,
        backgroundSize: '12px 12px',
      }} />

      {/* Split layout container */}
      <div className="absolute inset-0 flex z-10">
        {/* Left: Text content — ~58% */}
        <div className="flex-[1.4] flex flex-col justify-center px-[8%] py-[8%] min-w-0">
          {/* Category pill */}
          {category && (
            <div
              className="inline-flex self-start px-2 py-0.5 rounded-md text-[9px] font-bold tracking-wide uppercase mb-2.5"
              style={{
                backgroundColor: catStyle.accent + '22',
                color: catStyle.accent,
                border: `1px solid ${catStyle.accent}35`,
              }}
            >
              {catStyle.label}
            </div>
          )}

          {/* Title */}
          <h3
            className="font-bold leading-[1.12] tracking-tight"
            style={{
              color: coverStyle.text,
              fontSize: displayTitle.length > 35 ? '1.1rem' : displayTitle.length > 22 ? '1.3rem' : '1.5rem',
            }}
          >
            {displayTitle}
          </h3>

          {/* Subtitle */}
          {subtitle && (
            <p
              className="mt-1.5 text-[10px] leading-relaxed line-clamp-2 max-w-[95%]"
              style={{ color: coverStyle.sub }}
            >
              {subtitle}
            </p>
          )}

          {/* Accent bar */}
          <div
            className="mt-3 h-0.5 w-10 rounded-full"
            style={{ backgroundColor: catStyle.accent }}
          />
        </div>

        {/* Right: Visual illustration — ~42% */}
        <div className="flex-1 relative overflow-hidden">
          {/* Glow backdrop */}
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              background: `radial-gradient(ellipse at center, ${catStyle.accent}, transparent 70%)`,
            }}
          />
          {/* Divider line */}
          <div
            className="absolute top-[15%] bottom-[15%] left-0 w-px"
            style={{ backgroundColor: catStyle.accent + '20' }}
          />
          <Visual accent={catStyle.accent} />
        </div>
      </div>
    </div>
  );
}

function extractTitle(blocks: TemplateBlock[]): string | null {
  for (const b of blocks) {
    const payload = b.block_payload || (b.content as any) || {};
    if (b.type === 'heading' && payload.text) return payload.text;
    if (b.type === 'hero_header' && (payload.headline || payload.title)) return payload.headline || payload.title;
    if (b.type === 'exec_summary' && payload.title) return payload.title;
  }
  return null;
}

function extractSubtitle(blocks: TemplateBlock[], titleText: string): string | null {
  for (const b of blocks) {
    const payload = b.block_payload || (b.content as any) || {};
    if (b.type === 'text' && payload.text && payload.text !== titleText) {
      return payload.text.slice(0, 120);
    }
    if (b.type === 'hero_header' && payload.subtitle) return payload.subtitle;
    if (b.type === 'exec_summary' && payload.summary) return payload.summary.slice(0, 120);
    if (b.type === 'heading' && payload.text && payload.text !== titleText) {
      return payload.text;
    }
  }
  return null;
}
