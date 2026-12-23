export type ThemeId =
  | "classic" | "midnight" | "sand" | "graphite"
  | "ocean" | "rose" | "forest" | "sunset"
  | "coral" | "lavender" | "neon" | "terracotta"
  | "arctic" | "wine" | "citrus" | "slate_blue"
  | "candy" | "moss" | "ink" | "apricot";

export const THEMES: Record<ThemeId, { label: string; preview: string }> = {
  // ── Original themes ──
  classic:    { label: "Classic",     preview: "from-white to-slate-50" },
  midnight:   { label: "Midnight",    preview: "from-indigo-950 to-violet-950" },
  sand:       { label: "Sand",        preview: "from-amber-50 to-orange-50" },
  graphite:   { label: "Graphite",    preview: "from-zinc-100 to-neutral-200" },
  ocean:      { label: "Ocean",       preview: "from-cyan-800 to-teal-900" },
  rose:       { label: "Rose",        preview: "from-rose-50 to-pink-100" },
  forest:     { label: "Forest",      preview: "from-emerald-900 to-green-950" },
  sunset:     { label: "Sunset",      preview: "from-orange-400 to-purple-600" },
  // ── Bold new themes (Gamma-competitive) ──
  coral:      { label: "Coral",       preview: "from-rose-400 to-orange-300" },
  lavender:   { label: "Lavender",    preview: "from-violet-200 to-indigo-100" },
  neon:       { label: "Neon",        preview: "from-lime-400 to-emerald-500" },
  terracotta: { label: "Terracotta",  preview: "from-orange-700 to-amber-800" },
  arctic:     { label: "Arctic",      preview: "from-sky-100 to-cyan-50" },
  wine:       { label: "Wine",        preview: "from-rose-900 to-red-950" },
  citrus:     { label: "Citrus",      preview: "from-yellow-300 to-lime-400" },
  slate_blue: { label: "Slate Blue",  preview: "from-slate-700 to-blue-900" },
  candy:      { label: "Candy",       preview: "from-pink-400 to-fuchsia-500" },
  moss:       { label: "Moss",        preview: "from-lime-100 to-green-200" },
  ink:        { label: "Ink",         preview: "from-gray-950 to-zinc-900" },
  apricot:    { label: "Apricot",     preview: "from-orange-200 to-amber-100" },
};

export const DEFAULT_THEME: ThemeId = "classic";

// Layout presets – CSS-only density switching, no content regeneration
export type LayoutPresetId = "minimal" | "corporate" | "bold" | "data_focused";

export interface LayoutPreset {
  label: string;
  canvas: string;
  block: string;
}

export const LAYOUT_PRESETS: Record<LayoutPresetId, LayoutPreset> = {
  minimal: {
    label: "Minimal",
    canvas: "max-w-2xl mx-auto space-y-10 text-lg",
    block: "p-8 text-center",
  },
  corporate: {
    label: "Corporate",
    canvas: "max-w-3xl mx-auto space-y-4",
    block: "p-5 text-left",
  },
  bold: {
    label: "Bold",
    canvas: "max-w-3xl mx-auto space-y-6",
    block: "p-6 border-2 border-accent/20 bg-accent/5",
  },
  data_focused: {
    label: "Data-Focused",
    canvas: "max-w-4xl mx-auto space-y-3 text-sm",
    block: "p-3",
  },
};

export const DEFAULT_LAYOUT: LayoutPresetId = "corporate";
