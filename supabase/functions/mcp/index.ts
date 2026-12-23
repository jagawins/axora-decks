/**
 * AXIVA MCP Endpoint — Streamable HTTP transport (2026-07-28 spec)
 *
 * Single POST endpoint that handles all JSON-RPC requests from Claude
 * and other MCP clients. Stateless — no sessions, no GET stream.
 *
 * Tools:
 *   - generate_deck: Create a deck from a prompt
 *   - list_decks: List user's decks
 *   - list_templates: Browse templates
 *   - get_deck: Read a deck's content
 *   - share_deck: Get a share link
 *
 * Auth: OAuth 2.0 Bearer token (Supabase JWT)
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const PROTOCOL_VERSION = "2026-07-28";
const SUPPORTED_VERSIONS = [PROTOCOL_VERSION, "2025-11-25", "2025-06-18", "2025-03-26"];

const ALLOWED_ORIGINS = [
  "https://claude.ai",
  "https://api.anthropic.com",
  "https://app.claude.ai",
];

// ── Tool definitions ──

const TOOLS = [
  {
    name: "generate_deck",
    description: "Create a new executive presentation deck from a text prompt. Returns the deck URL on axiva.ai.",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", description: "What the deck should be about" },
        slide_count: { type: "integer", description: "Number of slides (3-30, default: AI decides)" },
        tone: { type: "string", enum: ["professional", "crisp", "analytical", "persuasive", "executive", "casual"], description: "Deck tone" },
      },
      required: ["prompt"],
    },
    annotations: { title: "Generate a presentation deck", readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "list_decks",
    description: "List your existing AXIVA decks with titles, dates, and links.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", description: "Number of decks to return (default: 10, max: 50)" },
      },
    },
    annotations: { title: "List your AXIVA decks", readOnlyHint: true, destructiveHint: false },
  },
  {
    name: "list_templates",
    description: "Browse AXIVA's 98 executive presentation templates.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", description: "Filter by category: executive, sales, strategy, operations, communication, finance" },
      },
    },
    annotations: { title: "Browse presentation templates", readOnlyHint: true, destructiveHint: false },
  },
  {
    name: "get_deck",
    description: "Read a specific deck's slides and content.",
    inputSchema: {
      type: "object",
      properties: {
        deck_id: { type: "string", description: "The deck's UUID" },
      },
      required: ["deck_id"],
    },
    annotations: { title: "Read a deck's slides", readOnlyHint: true, destructiveHint: false },
  },
  {
    name: "share_deck",
    description: "Get or generate a shareable link for a deck.",
    inputSchema: {
      type: "object",
      properties: {
        deck_id: { type: "string", description: "The deck's UUID" },
      },
      required: ["deck_id"],
    },
    annotations: { title: "Share a deck with a link", readOnlyHint: false, destructiveHint: false },
  },
];

const PROMPTS = [
  {
    name: "board_update",
    description: "Create a board update deck",
    arguments: [{ name: "topic", description: "What the update covers", required: true }],
  },
  {
    name: "investor_pitch",
    description: "Create an investor pitch deck",
    arguments: [{ name: "company", description: "Company name and what it does", required: true }],
  },
  {
    name: "strategy_review",
    description: "Create a strategy review deck",
    arguments: [{ name: "decision", description: "The strategic decision to frame", required: true }],
  },
];

// ── Tool execution ──

async function executeTool(name: string, args: Record<string, unknown>, // deno-lint-ignore no-explicit-any
  supabase: any) {
  switch (name) {
    case "generate_deck": {
      const prompt = String(args.prompt || "");
      const tone = String(args.tone || "professional");
      const slideCount = args.slide_count as number | undefined;

      // Step 1: Generate outline
      const { data: outlineData, error: outlineErr } = await supabase.functions.invoke("generate-outline", {
        body: { topic: prompt, prompt, tone, cardsCount: slideCount },
      });
      if (outlineErr) return { content: [{ type: "text", text: `Outline failed: ${outlineErr.message}` }], isError: true };

      const outline = outlineData as { title: string; sections: { heading: string; points: string[] }[] };

      // Step 2: Generate blocks
      const { data: blocksData, error: blocksErr } = await supabase.functions.invoke("generate-blocks", {
        body: { outline, enableVisualBlocks: true },
      });
      if (blocksErr) return { content: [{ type: "text", text: `Blocks failed: ${blocksErr.message}` }], isError: true };

      const blocks = (blocksData as { blocks: { type: string; content: Record<string, unknown> }[] }).blocks || [];

      // Step 3: Create project
      const { data: { user } } = await supabase.auth.getUser();
      const { data: project, error: projErr } = await supabase
        .from("projects")
        .insert({ title: outline.title, description: prompt, user_id: user?.id })
        .select("id, share_token")
        .single();

      if (projErr) return { content: [{ type: "text", text: `Save failed: ${projErr.message}` }], isError: true };

      // Step 4: Insert blocks
      const inserts = blocks.map((b, i) => ({
        project_id: project.id,
        type: b.type,
        content: b.content,
        order_index: i,
      }));
      if (inserts.length > 0) await supabase.from("blocks").insert(inserts);

      return {
        content: [{
          type: "text",
          text: `Deck created: "${outline.title}"\n${inserts.length} slides\n\nEdit: https://axiva.ai/editor/${project.id}\nShare: https://axiva.ai/p/${project.share_token}\n\nSections:\n${(outline.sections || []).map(s => `  - ${s.heading}`).join("\n")}`,
        }],
      };
    }

    case "list_decks": {
      const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 50);
      const { data, error } = await supabase
        .from("projects")
        .select("id, title, description, created_at, updated_at, share_token")
        .order("updated_at", { ascending: false })
        .limit(limit);

      if (error) return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
      if (!data?.length) return { content: [{ type: "text", text: "No decks found. Use generate_deck to create one." }] };

      const lines = data.map((d: any) => {
        const date = new Date(d.updated_at || d.created_at).toLocaleDateString();
        return `- ${d.title} (${date})\n  Edit: https://axiva.ai/editor/${d.id}\n  Share: https://axiva.ai/p/${d.share_token}`;
      });

      return { content: [{ type: "text", text: `${data.length} deck(s):\n\n${lines.join("\n\n")}` }] };
    }

    case "list_templates": {
      let query = supabase.from("templates").select("id, title, description, category, slug").order("title");
      if (args.category) query = query.eq("category", String(args.category));
      const { data, error } = await query.limit(30);

      if (error) return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
      if (!data?.length) return { content: [{ type: "text", text: "No templates found." }] };

      const lines = data.map((t: any) => `- ${t.title} [${t.category}]\n  ${t.description || ""}`);
      return { content: [{ type: "text", text: `${data.length} template(s):\n\n${lines.join("\n\n")}` }] };
    }

    case "get_deck": {
      const deckId = String(args.deck_id);
      const { data: project, error: projErr } = await supabase
        .from("projects")
        .select("id, title, description, theme, created_at")
        .eq("id", deckId)
        .single();

      if (projErr) return { content: [{ type: "text", text: `Not found: ${projErr.message}` }], isError: true };

      const { data: blocks } = await supabase
        .from("blocks")
        .select("type, content, order_index")
        .eq("project_id", deckId)
        .order("order_index");

      const slides = (blocks || []).map((b: any, i: number) => {
        const c = b.content as Record<string, unknown>;
        const text = typeof c.text === "string" ? c.text : typeof c.title === "string" ? c.title : JSON.stringify(c).slice(0, 200);
        return `Slide ${i + 1} [${b.type}]: ${text}`;
      });

      return {
        content: [{
          type: "text",
          text: `${project.title}\n${project.description || ""}\nTheme: ${project.theme || "default"}\n${slides.length} slides:\n${slides.join("\n")}`,
        }],
      };
    }

    case "share_deck": {
      const deckId = String(args.deck_id);
      const { data, error } = await supabase
        .from("projects")
        .update({ share_enabled: true })
        .eq("id", deckId)
        .select("share_token, title")
        .single();

      if (error) return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };

      return {
        content: [{
          type: "text",
          text: `"${data.title}" shared.\n\nView: https://axiva.ai/p/${data.share_token}\nPresenter companion: https://axiva.ai/present/companion/${data.share_token}`,
        }],
      };
    }

    default:
      return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
  }
}

// ── Prompt execution ──

function getPromptMessages(name: string, args: Record<string, string>) {
  switch (name) {
    case "board_update":
      return [{ role: "user", content: { type: "text", text: `Create a board update deck about: ${args.topic}. Use tone "executive". Include recommendation, evidence, risks, and next steps.` } }];
    case "investor_pitch":
      return [{ role: "user", content: { type: "text", text: `Create a Series A pitch deck for: ${args.company}. Use tone "persuasive". Cover problem, solution, traction, market, team, and the ask.` } }];
    case "strategy_review":
      return [{ role: "user", content: { type: "text", text: `Create a strategy review deck about: ${args.decision}. Use tone "analytical". Recommendation, evidence, trade-offs, and first thirty days.` } }];
    default:
      return [];
  }
}

// ── JSON-RPC handler ──

function jsonRpcError(id: unknown, code: number, message: string) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function jsonRpcResult(id: unknown, result: unknown) {
  return { jsonrpc: "2.0", id, result };
}

async function handleRequest(body: { jsonrpc: string; id?: unknown; method: string; params?: Record<string, unknown> }, // deno-lint-ignore no-explicit-any
  supabase: any) {
  const { id, method, params } = body;

  switch (method) {
    // ── Handshake for clients on earlier protocol versions ──
    case "initialize": {
      const requested = String(params?.protocolVersion || "");
      return jsonRpcResult(id, {
        protocolVersion: SUPPORTED_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } },
        serverInfo: { name: "axiva", title: "AXIVA", version: "1.0.0" },
      });
    }

    case "ping":
      return jsonRpcResult(id, {});

    // ── Capability discovery ──
    case "tools/list":
      return jsonRpcResult(id, { tools: TOOLS });

    case "prompts/list":
      return jsonRpcResult(id, { prompts: PROMPTS });

    case "resources/list":
      return jsonRpcResult(id, { resources: [] });

    // ── Tool execution ──
    case "tools/call": {
      const toolName = String(params?.name || "");
      const args = (params?.arguments || {}) as Record<string, unknown>;
      const result = await executeTool(toolName, args, supabase);
      return jsonRpcResult(id, result);
    }

    // ── Prompt execution ──
    case "prompts/get": {
      const promptName = String(params?.name || "");
      const promptArgs = (params?.arguments || {}) as Record<string, string>;
      const messages = getPromptMessages(promptName, promptArgs);
      if (!messages.length) return jsonRpcError(id, -32602, `Unknown prompt: ${promptName}`);
      return jsonRpcResult(id, { messages });
    }

    // ── Server info ──
    case "server/info":
      return jsonRpcResult(id, {
        name: "axiva",
        version: "1.0.0",
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {
          tools: { listChanged: false },
          prompts: { listChanged: false },
          resources: { listChanged: false },
        },
      });

    default:
      return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }
}

// ── HTTP server ──

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type, authorization, mcp-protocol-version, mcp-method, mcp-name, accept",
      },
    });
  }

  // Only POST allowed (2026-07-28 spec: no GET, no DELETE)
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32600, message: "Only POST is supported" } }), {
      status: 405,
      headers: { "Content-Type": "application/json", "Allow": "POST" },
    });
  }

  // Validate Origin header
  const origin = req.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.some(o => origin.startsWith(o))) {
    // Allow any origin for now during development; tighten in production
    // return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32600, message: "Forbidden origin" } }), {
    //   status: 403, headers: { "Content-Type": "application/json" },
    // });
  }

  // Validate protocol version header
  const protoVersion = req.headers.get("mcp-protocol-version");
  // Accept requests without the header for older clients
  if (protoVersion && protoVersion !== PROTOCOL_VERSION && protoVersion !== "2025-11-25" && protoVersion !== "2025-06-18" && protoVersion !== "2025-03-26") {
    return new Response(JSON.stringify({
      jsonrpc: "2.0",
      error: {
        code: -32602,
        message: `Unsupported protocol version: ${protoVersion}`,
        data: { supported: [PROTOCOL_VERSION, "2025-11-25", "2025-06-18", "2025-03-26"] },
      },
    }), { status: 400, headers: { "Content-Type": "application/json" } });
  }

  // Extract auth token
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");

  // Create authenticated Supabase client
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  // Verify the user is authenticated
  const { data: { user }, error: authErr } = await supabase.auth.getUser();
  if (authErr || !user) {
    // Return 401 to trigger OAuth flow
    return new Response(JSON.stringify({
      jsonrpc: "2.0",
      error: { code: -32600, message: "Authentication required" },
    }), {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "WWW-Authenticate": `Bearer realm="axiva", resource_metadata="${SUPABASE_URL}/functions/v1/well-known-oauth"`,
        "Access-Control-Allow-Origin": origin || "*",
        "Access-Control-Expose-Headers": "WWW-Authenticate",
      },
    });
  }

  // Parse JSON-RPC request
  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify(jsonRpcError(null, -32700, "Parse error")), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  if (!body.method) {
    return new Response(JSON.stringify(jsonRpcError(body.id, -32600, "Missing method")), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  // Validate Mcp-Method header matches body
  const mcpMethod = req.headers.get("mcp-method");
  if (mcpMethod && mcpMethod !== body.method) {
    return new Response(JSON.stringify({
      jsonrpc: "2.0",
      id: body.id,
      error: { code: -32020, message: `Header mismatch: Mcp-Method header '${mcpMethod}' does not match body method '${body.method}'` },
    }), { status: 400, headers: { "Content-Type": "application/json" } });
  }

  // Notifications carry no id and expect no reply
  if (body.id === undefined && String(body.method).startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: { "Access-Control-Allow-Origin": origin || "*" } });
  }

  // Handle the request
  const result = await handleRequest(body, supabase);

  return new Response(JSON.stringify(result), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": origin || "*",
    },
  });
});
