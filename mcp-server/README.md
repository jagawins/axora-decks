# AXIVA MCP Server

Create executive presentations from Claude, Cursor, or any MCP-compatible AI client.

Say "make a deck about Q4 results" in Claude and get a fully structured presentation on [axiva.ai](https://axiva.ai) in seconds.

## Quick Start

### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "axiva": {
      "command": "npx",
      "args": ["-y", "@axiva/mcp-server"],
      "env": {
        "AXIVA_API_KEY": "your-api-key-from-axiva.ai/settings"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add axiva -- npx -y @axiva/mcp-server
```

Then set your API key:
```bash
export AXIVA_API_KEY="your-api-key"
```

## Tools

| Tool | What it does |
|------|-------------|
| `generate_deck` | Create a new deck from a text prompt |
| `list_decks` | List your existing decks |
| `list_templates` | Browse 98 executive templates |
| `get_deck` | Read a deck's slides and content |
| `share_deck` | Get a shareable link + presenter companion |

## Prompts

| Prompt | Use for |
|--------|---------|
| `board_update` | Board meeting updates |
| `investor_pitch` | Fundraising decks |
| `strategy_review` | Strategic decision framing |

## Examples

**In Claude:**
> "Make me a board update deck covering Q4 revenue, the enterprise pivot, and next year's budget ask."

> "List my AXIVA decks"

> "Share the Q4 deck so I can send it to the board"

## Get Your API Key

1. Sign up at [axiva.ai](https://axiva.ai)
2. Go to Settings
3. Copy your API key
4. Set it as `AXIVA_API_KEY`

## What is AXIVA?

AXIVA is an AI presentation platform for executives. It generates consulting-grade decks with answer-first structure, voice input, live audience polls, meeting notes, and delivery coaching. [Learn more](https://axiva.ai)
