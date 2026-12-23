#!/usr/bin/env node

/**
 * AXIVA MCP Server
 *
 * Gives Claude (and any MCP client) the ability to create, list, and manage
 * executive presentations on axiva.ai.
 *
 * Tools:
 *   - generate_deck: Create a new deck from a text prompt
 *   - list_decks: List the user's existing decks
 *   - list_templates: Browse available templates
 *   - get_deck: Read a specific deck's content
 *   - export_deck: Get a shareable link for a deck
 *
 * Setup:
 *   Users provide their AXIVA API key (from axiva.ai/settings) as
 *   the AXIVA_API_KEY environment variable.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

// ── Config ──

const SUPABASE_URL = "https://isxdedybwhlxzeuymxcq.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlzeGRlZHlid2hseHpldXlteGNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzcxNzg1MzgsImV4cCI6MjA1Mjc1NDUzOH0.p8-Nh8VgDlzKnBvU5-4FVT9B6tqCYXMgERfGxBJD1J4";

function getSupabase(): SupabaseClient {
  const apiKey = process.env.AXIVA_API_KEY;
  if (!apiKey) {
    throw new Error(
      "AXIVA_API_KEY not set. Get your API key from axiva.ai/settings and set it as an environment variable.",
    );
  }

  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      headers: { Authorization: `Bearer ${apiKey}` },
    },
  });
}

// ── Helper: call edge function ──

async function invokeEdgeFunction(
  name: string,
  body: Record<string, unknown>,
): Promise<{ data: unknown; error: string | null }> {
  const supabase = getSupabase();
  const { data, error } = await supabase.functions.invoke(name, { body });
  return { data, error: error?.message || null };
}

// ── Server ──

const server = new McpServer({
  name: "axiva",
  version: "1.0.0",
});

// ── Tool: generate_deck ──

server.tool(
  "generate_deck",
  "Create a new executive presentation deck from a text prompt. Returns the deck URL on axiva.ai. Use this when someone asks to make a deck, presentation, or slides.",
  {
    prompt: z
      .string()
      .describe(
        "What the deck should be about. Can be a brief sentence or a detailed outline. Example: 'Q4 board update covering revenue, key wins, and next quarter priorities'",
      ),
    slide_count: z
      .number()
      .int()
      .min(3)
      .max(30)
      .optional()
      .describe("Number of slides (default: AI decides based on content, usually 8-12)"),
    tone: z
      .enum(["professional", "crisp", "analytical", "persuasive", "executive", "casual"])
      .optional()
      .describe("Tone of the deck (default: professional)"),
    template: z
      .string()
      .optional()
      .describe("Template name to use, e.g. 'board-update', 'investor-pitch', 'strategy-review'. Use list_templates to see options."),
  },
  async ({ prompt, slide_count, tone, template }) => {
    try {
      // Step 1: Generate outline
      const outlineResult = await invokeEdgeFunction("generate-outline", {
        topic: prompt,
        prompt,
        tone: tone || "professional",
        cardsCount: slide_count,
      });

      if (outlineResult.error) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Failed to generate outline: ${outlineResult.error}`,
            },
          ],
        };
      }

      const outline = outlineResult.data as {
        title: string;
        sections: { heading: string; points: string[] }[];
      };

      // Step 2: Generate blocks from outline
      const blocksResult = await invokeEdgeFunction("generate-blocks", {
        outline,
        enableVisualBlocks: true,
      });

      if (blocksResult.error) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Outline generated ("${outline.title}") but block generation failed: ${blocksResult.error}`,
            },
          ],
        };
      }

      const blocks = blocksResult.data as {
        blocks: { type: string; content: Record<string, unknown> }[];
      };

      // Step 3: Create project in database
      const supabase = getSupabase();
      const { data: project, error: projError } = await supabase
        .from("projects")
        .insert({
          title: outline.title,
          description: prompt,
        })
        .select("id, share_token")
        .single();

      if (projError || !project) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Deck content generated but failed to save: ${projError?.message || "Unknown error"}. The outline was: ${outline.title}`,
            },
          ],
        };
      }

      // Step 4: Insert blocks
      const blockInserts = (blocks.blocks || []).map(
        (b: { type: string; content: Record<string, unknown> }, i: number) => ({
          project_id: project.id,
          type: b.type,
          content: b.content,
          order_index: i,
        }),
      );

      if (blockInserts.length > 0) {
        await supabase.from("blocks").insert(blockInserts);
      }

      const deckUrl = `https://axiva.ai/editor/${project.id}`;
      const shareUrl = `https://axiva.ai/p/${project.share_token}`;

      return {
        content: [
          {
            type: "text" as const,
            text: [
              `Deck created: "${outline.title}"`,
              `${blockInserts.length} slides generated`,
              "",
              `Edit: ${deckUrl}`,
              `Share: ${shareUrl}`,
              "",
              "Sections:",
              ...(outline.sections || []).map(
                (s: { heading: string }) => `  - ${s.heading}`,
              ),
            ].join("\n"),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${err instanceof Error ? err.message : "Unknown error"}`,
          },
        ],
      };
    }
  },
);

// ── Tool: list_decks ──

server.tool(
  "list_decks",
  "List the user's existing AXIVA decks. Returns titles, dates, and links.",
  {
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("Number of decks to return (default: 10)"),
  },
  async ({ limit }) => {
    try {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from("projects")
        .select("id, title, description, created_at, updated_at, share_token")
        .order("updated_at", { ascending: false })
        .limit(limit || 10);

      if (error) {
        return {
          content: [
            { type: "text" as const, text: `Failed to list decks: ${error.message}` },
          ],
        };
      }

      if (!data || data.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: "No decks found. Use generate_deck to create one.",
            },
          ],
        };
      }

      const lines = data.map((d) => {
        const date = new Date(d.updated_at || d.created_at).toLocaleDateString();
        return `- **${d.title}** (${date})\n  Edit: https://axiva.ai/editor/${d.id}\n  Share: https://axiva.ai/p/${d.share_token}`;
      });

      return {
        content: [
          {
            type: "text" as const,
            text: `${data.length} deck(s):\n\n${lines.join("\n\n")}`,
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${err instanceof Error ? err.message : "Unknown error"}`,
          },
        ],
      };
    }
  },
);

// ── Tool: list_templates ──

server.tool(
  "list_templates",
  "Browse AXIVA's template library. Returns template names, categories, and descriptions.",
  {
    category: z
      .string()
      .optional()
      .describe(
        "Filter by category: 'executive', 'sales', 'strategy', 'operations', 'communication', 'finance'",
      ),
  },
  async ({ category }) => {
    try {
      const supabase = getSupabase();
      let query = supabase
        .from("templates")
        .select("id, title, description, category, slug")
        .order("title");

      if (category) {
        query = query.eq("category", category);
      }

      const { data, error } = await query.limit(30);

      if (error) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Failed to list templates: ${error.message}`,
            },
          ],
        };
      }

      if (!data || data.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: category
                ? `No templates in category "${category}". Try without a filter.`
                : "No templates found.",
            },
          ],
        };
      }

      const lines = data.map(
        (t) =>
          `- **${t.title}** [${t.category}]\n  ${t.description || ""}${t.slug ? `\n  Use: generate_deck with template="${t.slug}"` : ""}`,
      );

      return {
        content: [
          {
            type: "text" as const,
            text: `${data.length} template(s):\n\n${lines.join("\n\n")}`,
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${err instanceof Error ? err.message : "Unknown error"}`,
          },
        ],
      };
    }
  },
);

// ── Tool: get_deck ──

server.tool(
  "get_deck",
  "Read a specific deck's slides and content. Use after list_decks to inspect a deck.",
  {
    deck_id: z.string().uuid().describe("The deck's ID (from list_decks)"),
  },
  async ({ deck_id }) => {
    try {
      const supabase = getSupabase();

      const { data: project, error: projErr } = await supabase
        .from("projects")
        .select("id, title, description, theme, created_at")
        .eq("id", deck_id)
        .single();

      if (projErr || !project) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Deck not found: ${projErr?.message || "No deck with that ID"}`,
            },
          ],
        };
      }

      const { data: blocks } = await supabase
        .from("blocks")
        .select("type, content, order_index")
        .eq("project_id", deck_id)
        .order("order_index");

      const slideLines = (blocks || []).map((b, i) => {
        const c = b.content as Record<string, unknown>;
        const text =
          typeof c.text === "string"
            ? c.text
            : typeof c.title === "string"
              ? c.title
              : JSON.stringify(c).slice(0, 200);
        return `Slide ${i + 1} [${b.type}]: ${text}`;
      });

      return {
        content: [
          {
            type: "text" as const,
            text: [
              `**${project.title}**`,
              project.description || "",
              `Theme: ${project.theme || "default"}`,
              `Created: ${new Date(project.created_at).toLocaleDateString()}`,
              "",
              `${slideLines.length} slides:`,
              ...slideLines,
            ].join("\n"),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${err instanceof Error ? err.message : "Unknown error"}`,
          },
        ],
      };
    }
  },
);

// ── Tool: share_deck ──

server.tool(
  "share_deck",
  "Get or generate a shareable link for a deck. The link lets anyone view the deck without logging in.",
  {
    deck_id: z.string().uuid().describe("The deck's ID"),
  },
  async ({ deck_id }) => {
    try {
      const supabase = getSupabase();

      // Enable sharing and get token
      const { data, error } = await supabase
        .from("projects")
        .update({ share_enabled: true })
        .eq("id", deck_id)
        .select("share_token, title")
        .single();

      if (error || !data) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Failed to share deck: ${error?.message || "Deck not found"}`,
            },
          ],
        };
      }

      const shareUrl = `https://axiva.ai/p/${data.share_token}`;
      const companionUrl = `https://axiva.ai/present/companion/${data.share_token}`;

      return {
        content: [
          {
            type: "text" as const,
            text: [
              `"${data.title}" is now shared.`,
              "",
              `View link: ${shareUrl}`,
              `Presenter companion (phone): ${companionUrl}`,
              "",
              "Anyone with the link can view the deck.",
            ].join("\n"),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${err instanceof Error ? err.message : "Unknown error"}`,
          },
        ],
      };
    }
  },
);

// ── Prompts ──

server.prompt(
  "board_update",
  "Create a board update deck",
  { topic: z.string().describe("What the update covers") },
  ({ topic }) => ({
    messages: [
      {
        role: "user" as const,
        content: {
          type: "text" as const,
          text: `Create a board update deck about: ${topic}. Use AXIVA's generate_deck tool with tone "executive". Include the recommendation, evidence, risks, and next steps.`,
        },
      },
    ],
  }),
);

server.prompt(
  "investor_pitch",
  "Create an investor pitch deck",
  { company: z.string().describe("Company name and what it does") },
  ({ company }) => ({
    messages: [
      {
        role: "user" as const,
        content: {
          type: "text" as const,
          text: `Create a Series A pitch deck for: ${company}. Use AXIVA's generate_deck tool with tone "persuasive". Cover the problem, solution, traction, market, team, and the ask.`,
        },
      },
    ],
  }),
);

server.prompt(
  "strategy_review",
  "Create a strategy review deck",
  { decision: z.string().describe("The strategic decision to frame") },
  ({ decision }) => ({
    messages: [
      {
        role: "user" as const,
        content: {
          type: "text" as const,
          text: `Create a strategy review deck about: ${decision}. Use AXIVA's generate_deck tool with tone "analytical". Give a clear recommendation, the evidence for it, what we give up, and the first thirty days.`,
        },
      },
    ],
  }),
);

// ── Start ──

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("AXIVA MCP server failed to start:", err);
  process.exit(1);
});
