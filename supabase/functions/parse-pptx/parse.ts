/**
 * Pure PowerPoint (.pptx) text extraction — no network, storage or Deno APIs,
 * so it can be tested outside the function.
 *
 * A .pptx is a ZIP of XML files. Slide order comes from ppt/presentation.xml
 * (not the slide file numbers), titles from title placeholders, and body text
 * is grouped per paragraph so formatted runs are not split into separate items.
 */

export interface PptxArchive {
  paths: string[];
  read(path: string): Promise<string | null>;
}

export interface ImportedBlock {
  type: "hero_header" | "heading" | "text" | "list" | "table";
  content: Record<string, unknown>;
}

export interface ImportedSlide {
  title: string;
  blocks: ImportedBlock[];
}

export interface ParsedPptx {
  title: string;
  slides: ImportedSlide[];
  slideCount: number;
  /** Slides in the file that had no text (image-only or blank) and were left out. */
  skippedSlides: number;
}

export class PptxParseError extends Error {}

export const MAX_SLIDES = 200;
const LONG_PARAGRAPH = 180;

export function decodeXmlText(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function attr(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`));
  return match ? decodeXmlText(match[1]) : null;
}

/** Text of each paragraph in an XML fragment; runs inside one paragraph are joined. */
function paragraphs(xml: string): string[] {
  const out: string[] = [];
  const withBreaks = xml.replace(/<a:br\b[^>]*\/>/g, "<a:t> </a:t>");
  const paragraphRegex = /<a:p(?:\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/a:p>)/g;
  let p: RegExpExecArray | null;
  while ((p = paragraphRegex.exec(withBreaks)) !== null) {
    const inner = p[1] ?? "";
    let text = "";
    const runRegex = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g;
    let run: RegExpExecArray | null;
    while ((run = runRegex.exec(inner)) !== null) text += run[1];
    text = decodeXmlText(text).replace(/\s+/g, " ").trim();
    if (text) out.push(text);
  }
  return out;
}

function tables(xml: string): string[][][] {
  const out: string[][][] = [];
  for (const tbl of xml.match(/<a:tbl\b[\s\S]*?<\/a:tbl>/g) ?? []) {
    const rows = (tbl.match(/<a:tr\b[\s\S]*?<\/a:tr>/g) ?? []).map((tr) =>
      (tr.match(/<a:tc\b[\s\S]*?<\/a:tc>/g) ?? []).map((tc) => paragraphs(tc).join(" "))
    );
    if (rows.some((row) => row.some(Boolean))) out.push(rows);
  }
  return out;
}

/** Slide file paths in presentation order, falling back to file-number order. */
export async function orderedSlidePaths(archive: PptxArchive): Promise<string[]> {
  const slideFiles = archive.paths.filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p));
  const byNumber = [...slideFiles].sort(
    (a, b) => Number(a.match(/(\d+)\.xml$/)![1]) - Number(b.match(/(\d+)\.xml$/)![1])
  );

  const presentation = await archive.read("ppt/presentation.xml");
  const rels = await archive.read("ppt/_rels/presentation.xml.rels");
  if (!presentation || !rels) return byNumber;

  const targets = new Map<string, string>();
  for (const tag of rels.match(/<Relationship\b[^>]*>/g) ?? []) {
    const id = attr(tag, "Id");
    const target = attr(tag, "Target");
    if (!id || !target) continue;
    targets.set(id, target.startsWith("/") ? target.slice(1) : `ppt/${target.replace(/^\.\//, "")}`);
  }

  const ordered: string[] = [];
  for (const tag of presentation.match(/<p:sldId\b[^>]*>/g) ?? []) {
    const path = targets.get(attr(tag, "r:id") ?? "");
    if (path && slideFiles.includes(path) && !ordered.includes(path)) ordered.push(path);
  }
  return ordered.length > 0 ? ordered : byNumber;
}

const IGNORED_PLACEHOLDERS = new Set(["sldNum", "dt", "ftr", "hdr"]);

export function parseSlideXml(xml: string): {
  title: string;
  isTitleSlide: boolean;
  body: string[];
  tables: string[][][];
} {
  const slideTables = tables(xml);
  const withoutTables = xml.replace(/<a:tbl\b[\s\S]*?<\/a:tbl>/g, "");

  let title = "";
  let isTitleSlide = false;
  const body: string[] = [];

  for (const shape of withoutTables.match(/<p:sp\b[\s\S]*?<\/p:sp>/g) ?? []) {
    const placeholder = shape.match(/<p:ph\b[^>]*>/)?.[0];
    const kind = placeholder ? attr(placeholder, "type") : null;
    if (kind && IGNORED_PLACEHOLDERS.has(kind)) continue;

    const text = paragraphs(shape);
    if (text.length === 0) continue;

    if (!title && (kind === "title" || kind === "ctrTitle")) {
      title = text.join(" ");
      isTitleSlide = kind === "ctrTitle";
    } else {
      body.push(...text);
    }
  }

  // No title placeholder: use a short first line as the title.
  if (!title && body.length > 0 && body[0].length <= 120) {
    title = body.shift()!;
  }

  return { title, isTitleSlide, body, tables: slideTables };
}

function slideBlocks(
  parsed: ReturnType<typeof parseSlideXml>,
  sectionIndex: number,
  fallbackTitle: string
): ImportedSlide {
  const title = parsed.title || fallbackTitle;
  const blocks: ImportedBlock[] = [];

  const coverSlide =
    parsed.tables.length === 0 &&
    parsed.body.length <= 2 &&
    (parsed.isTitleSlide || sectionIndex === 0) &&
    parsed.body.every((line) => line.length <= LONG_PARAGRAPH);

  if (coverSlide) {
    blocks.push({
      type: "hero_header",
      content: { heading: title, subheading: parsed.body.join(" "), sectionIndex },
    });
    return { title, blocks };
  }

  blocks.push({ type: "heading", content: { level: 2, text: title, sectionIndex } });

  if (parsed.body.length > 0) {
    const prose = parsed.body.length === 1 || parsed.body.some((line) => line.length > LONG_PARAGRAPH);
    blocks.push(
      prose
        ? { type: "text", content: { text: parsed.body.join("\n\n"), sectionIndex } }
        : { type: "list", content: { items: parsed.body, ordered: false, sectionIndex } }
    );
  }

  for (const rows of parsed.tables) {
    const width = Math.max(...rows.map((row) => row.length));
    const pad = (row: string[]) => Array.from({ length: width }, (_, i) => row[i] ?? "");
    blocks.push({
      type: "table",
      content: { headers: pad(rows[0]), rows: rows.slice(1).map(pad), sectionIndex },
    });
  }

  return { title, blocks };
}

export function titleFromFileName(fileName: string | undefined | null): string {
  const cleaned = (fileName ?? "")
    .replace(/\.pptx$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Imported Deck";
}

export async function parsePptx(archive: PptxArchive, fileName?: string | null): Promise<ParsedPptx> {
  const slidePaths = await orderedSlidePaths(archive);
  if (slidePaths.length === 0) {
    throw new PptxParseError("This file has no slides. Upload a PowerPoint .pptx file.");
  }
  if (slidePaths.length > MAX_SLIDES) {
    throw new PptxParseError(`This deck has ${slidePaths.length} slides; the import limit is ${MAX_SLIDES}.`);
  }

  const slides: ImportedSlide[] = [];
  let skippedSlides = 0;

  for (let i = 0; i < slidePaths.length; i++) {
    const xml = await archive.read(slidePaths[i]);
    const parsed = xml ? parseSlideXml(xml) : null;
    if (!parsed || (!parsed.title && parsed.body.length === 0 && parsed.tables.length === 0)) {
      skippedSlides++;
      continue;
    }
    slides.push(slideBlocks(parsed, slides.length, `Slide ${i + 1}`));
  }

  if (slides.length === 0) {
    throw new PptxParseError("No text was found on any slide. Images and charts are not imported.");
  }

  let title = titleFromFileName(fileName);
  const core = await archive.read("docProps/core.xml");
  const coreTitle = core?.match(/<dc:title[^>]*>([^<]+)<\/dc:title>/)?.[1];
  const decoded = coreTitle ? decodeXmlText(coreTitle).trim() : "";
  // Authoring tools leave placeholder titles such as "PowerPoint Presentation".
  if (decoded && !/^(powerpoint presentation|presentation\d*|slide \d+)$/i.test(decoded)) {
    title = decoded;
  }

  return { title: title.slice(0, 200), slides, slideCount: slides.length, skippedSlides };
}
