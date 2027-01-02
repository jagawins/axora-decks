/** Opens the upgrade prompt from anywhere, including code outside React. */
const EVENT = "axiva:pro-required";

/** Names match the server's refusals and the prompt's own wording. */
export type ProFeature =
  | "AI rewriting"
  | "AI block writing"
  | "AI deck analysis"
  | "Deep research"
  | "Document reading"
  | "AI transcription"
  | "Meeting summaries"
  | "AI speech writing"
  | "AI social posts"
  | "Adaptive slides"
  | "AI charts and timelines";

export const askToUpgrade = (feature: string) =>
  window.dispatchEvent(new CustomEvent(EVENT, { detail: feature }));

export function onUpgradeAsked(listener: (feature: string) => void): () => void {
  const handle = (event: Event) => listener((event as CustomEvent<string>).detail);
  window.addEventListener(EVENT, handle);
  return () => window.removeEventListener(EVENT, handle);
}
