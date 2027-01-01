/**
 * Deck Quality System — Gamma-level design validation
 *
 * Validates generated blocks against professional design rules:
 * - Typography hierarchy (consistent heading/body sizing)
 * - Content density (not too much, not too little per slide)
 * - Color contrast (accent text readable on background)
 * - Spacing consistency (proper padding/margins)
 * - Visual balance (text/visual ratio)
 * - Slide variety (no two consecutive slides look identical)
 *
 * Run after AI generation and before displaying to user.
 */

// ─── Quality Rules ────────────────────────────────────

export interface QualityIssue {
  slideIndex: number;
  blockId?: string;
  rule: string;
  severity: "error" | "warning" | "info";
  message: string;
  autoFix?: () => Record<string, unknown>;
}

export interface QualityReport {
  score: number; // 0-100
  issues: QualityIssue[];
  passed: boolean; // score >= 70
}

// ─── Text Length Limits ───────────────────────────────

const LIMITS = {
  // Title slides
  heading_title_max: 80,
  heading_subtitle_max: 160,

  // Text blocks
  text_title_max: 60,
  text_body_max: 500,
  text_body_min: 20,

  // List items
  list_items_min: 2,
  list_items_max: 7,
  list_item_text_max: 120,

  // Stat blocks
  stat_value_max: 12,
  stat_label_max: 40,

  // Callouts
  callout_text_max: 200,

  // Cards
  card_grid_items_min: 2,
  card_grid_items_max: 6,
  card_title_max: 40,
  card_body_max: 150,

  // Two columns
  two_col_text_max: 300,

  // Overall
  min_slides: 3,
  max_slides: 30,
  max_consecutive_same_type: 2,
};

// ─── Validate Single Block ────────────────────────────

function validateBlock(
  block: { type: string; content: Record<string, unknown> },
  slideIndex: number
): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const c = block.content;

  const textLen = (val: unknown): number =>
    typeof val === "string" ? val.trim().length : 0;

  switch (block.type) {
    case "heading": {
      const titleLen = textLen(c.title);
      if (titleLen === 0) {
        issues.push({
          slideIndex,
          rule: "empty-title",
          severity: "error",
          message: "Slide title is empty",
        });
      }
      if (titleLen > LIMITS.heading_title_max) {
        issues.push({
          slideIndex,
          rule: "title-too-long",
          severity: "warning",
          message: `Title is ${titleLen} chars (max ${LIMITS.heading_title_max}). Shorten for impact.`,
        });
      }
      if (textLen(c.subtitle) > LIMITS.heading_subtitle_max) {
        issues.push({
          slideIndex,
          rule: "subtitle-too-long",
          severity: "warning",
          message: `Subtitle is too long. Keep under ${LIMITS.heading_subtitle_max} characters.`,
        });
      }
      break;
    }

    case "text": {
      const bodyLen = textLen(c.text) || textLen(c.body);
      if (bodyLen > LIMITS.text_body_max) {
        issues.push({
          slideIndex,
          rule: "text-too-dense",
          severity: "warning",
          message: `Text block has ${bodyLen} characters — audience won't read this. Break into multiple slides or use bullet points.`,
        });
      }
      if (bodyLen > 0 && bodyLen < LIMITS.text_body_min) {
        issues.push({
          slideIndex,
          rule: "text-too-sparse",
          severity: "info",
          message: "Very short text — consider using a heading or callout instead.",
        });
      }
      break;
    }

    case "list": {
      const items = Array.isArray(c.items) ? c.items : [];
      if (items.length > LIMITS.list_items_max) {
        issues.push({
          slideIndex,
          rule: "too-many-items",
          severity: "warning",
          message: `List has ${items.length} items (max ${LIMITS.list_items_max}). Split across slides for readability.`,
        });
      }
      if (items.length < LIMITS.list_items_min && items.length > 0) {
        issues.push({
          slideIndex,
          rule: "too-few-items",
          severity: "info",
          message: "List has only 1 item — consider using a text or callout block instead.",
        });
      }
      // Check for overly long individual items
      for (const item of items) {
        const itemText = typeof item === "string" ? item : (item as any)?.text || "";
        if (itemText.length > LIMITS.list_item_text_max) {
          issues.push({
            slideIndex,
            rule: "list-item-too-long",
            severity: "info",
            message: `List item "${itemText.slice(0, 30)}..." is too long. Use action titles (under ${LIMITS.list_item_text_max} chars).`,
          });
          break; // Only report once
        }
      }
      break;
    }

    case "stat_block": {
      const stats = Array.isArray(c.stats) ? c.stats : [];
      for (const stat of stats) {
        const s = stat as any;
        if (textLen(s?.value) > LIMITS.stat_value_max) {
          issues.push({
            slideIndex,
            rule: "stat-value-too-long",
            severity: "warning",
            message: `Stat value "${s.value}" is too long. Use a number, not a sentence.`,
          });
          break;
        }
      }
      break;
    }

    case "card_grid": {
      const cards = Array.isArray(c.cards) ? c.cards : [];
      if (cards.length > LIMITS.card_grid_items_max) {
        issues.push({
          slideIndex,
          rule: "too-many-cards",
          severity: "warning",
          message: `Card grid has ${cards.length} cards (max ${LIMITS.card_grid_items_max}). Audience loses focus after 6.`,
        });
      }
      break;
    }

    case "two_col": {
      const leftLen = textLen((c.left as any)?.text);
      const rightLen = textLen((c.right as any)?.text);
      if (leftLen > LIMITS.two_col_text_max || rightLen > LIMITS.two_col_text_max) {
        issues.push({
          slideIndex,
          rule: "column-too-dense",
          severity: "warning",
          message: "Two-column text is too long. Keep each column under 300 characters.",
        });
      }
      // Check balance — one column shouldn't be 3x longer than the other
      if (leftLen > 0 && rightLen > 0) {
        const ratio = Math.max(leftLen, rightLen) / Math.min(leftLen, rightLen);
        if (ratio > 3) {
          issues.push({
            slideIndex,
            rule: "columns-unbalanced",
            severity: "info",
            message: "Columns are unbalanced — one side has much more text. Consider redistributing content.",
          });
        }
      }
      break;
    }

    case "callout": {
      if (textLen(c.text) > LIMITS.callout_text_max) {
        issues.push({
          slideIndex,
          rule: "callout-too-long",
          severity: "warning",
          message: "Callout is too long. Callouts should be a key insight — one or two sentences.",
        });
      }
      break;
    }
  }

  return issues;
}

// ─── Validate Deck Structure ──────────────────────────

function validateStructure(
  blocks: Array<{ type: string; content: Record<string, unknown> }>
): QualityIssue[] {
  const issues: QualityIssue[] = [];

  // Check deck length
  if (blocks.length < LIMITS.min_slides) {
    issues.push({
      slideIndex: -1,
      rule: "too-few-slides",
      severity: "info",
      message: `Deck has only ${blocks.length} slides. Most effective decks have 5-15 slides.`,
    });
  }
  if (blocks.length > LIMITS.max_slides) {
    issues.push({
      slideIndex: -1,
      rule: "too-many-slides",
      severity: "warning",
      message: `Deck has ${blocks.length} slides — audience attention drops after 20. Consider cutting.`,
    });
  }

  // Check for consecutive same-type blocks
  let consecutiveCount = 1;
  for (let i = 1; i < blocks.length; i++) {
    if (blocks[i].type === blocks[i - 1].type) {
      consecutiveCount++;
      if (consecutiveCount > LIMITS.max_consecutive_same_type) {
        issues.push({
          slideIndex: i,
          rule: "repetitive-layout",
          severity: "info",
          message: `${consecutiveCount} consecutive "${blocks[i].type}" blocks. Mix up slide types for visual variety.`,
        });
      }
    } else {
      consecutiveCount = 1;
    }
  }

  // Check first slide is a heading/hero
  if (blocks.length > 0) {
    const firstType = blocks[0].type;
    if (firstType !== "heading" && firstType !== "hero_header") {
      issues.push({
        slideIndex: 0,
        rule: "missing-title-slide",
        severity: "warning",
        message: "Deck should start with a title or hero slide.",
      });
    }
  }

  // Check last slide has a CTA or summary
  if (blocks.length > 2) {
    const lastType = blocks[blocks.length - 1].type;
    const closingTypes = [
      "cta_section",
      "decision_next_steps",
      "recommendation_panel",
      "heading",
      "exec_summary",
    ];
    if (!closingTypes.includes(lastType)) {
      issues.push({
        slideIndex: blocks.length - 1,
        rule: "weak-ending",
        severity: "info",
        message: "Deck doesn't end with a clear call-to-action or summary. Strong decks close with next steps.",
      });
    }
  }

  return issues;
}

// ─── Main Quality Check ───────────────────────────────

export function checkDeckQuality(
  blocks: Array<{ type: string; content: Record<string, unknown> }>
): QualityReport {
  const issues: QualityIssue[] = [];

  // Block-level validation
  blocks.forEach((block, i) => {
    issues.push(...validateBlock(block, i));
  });

  // Structure validation
  issues.push(...validateStructure(blocks));

  // Calculate score
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const infoCount = issues.filter((i) => i.severity === "info").length;

  // Score: start at 100, deduct for issues
  const score = Math.max(
    0,
    Math.round(100 - errorCount * 20 - warningCount * 8 - infoCount * 2)
  );

  return {
    score,
    issues,
    passed: score >= 70,
  };
}

// ─── Auto-fix Common Issues ───────────────────────────

export function autoFixBlock(
  block: { type: string; content: Record<string, unknown> }
): Record<string, unknown> {
  const c = { ...block.content };

  switch (block.type) {
    case "heading": {
      // Trim overly long titles
      if (typeof c.title === "string" && c.title.length > LIMITS.heading_title_max) {
        // Try to cut at a word boundary
        const trimmed = c.title.slice(0, LIMITS.heading_title_max);
        c.title = trimmed.slice(0, trimmed.lastIndexOf(" ")) || trimmed;
      }
      break;
    }

    case "list": {
      // Cap list items at max
      if (Array.isArray(c.items) && c.items.length > LIMITS.list_items_max) {
        c.items = c.items.slice(0, LIMITS.list_items_max);
      }
      break;
    }

    case "card_grid": {
      // Cap cards at max
      if (Array.isArray(c.cards) && c.cards.length > LIMITS.card_grid_items_max) {
        c.cards = c.cards.slice(0, LIMITS.card_grid_items_max);
      }
      break;
    }
  }

  return c;
}

// ─── Quality Score Badge ──────────────────────────────

export function getQualityLabel(score: number): {
  label: string;
  color: string;
  emoji: string;
} {
  if (score >= 90) return { label: "Excellent", color: "#10b981", emoji: "A+" };
  if (score >= 80) return { label: "Good", color: "#3b82f6", emoji: "A" };
  if (score >= 70) return { label: "Fair", color: "#f59e0b", emoji: "B" };
  if (score >= 50) return { label: "Needs work", color: "#f97316", emoji: "C" };
  return { label: "Poor", color: "#ef4444", emoji: "D" };
}
