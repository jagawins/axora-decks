/**
 * IntegrationsClaude — Public docs page for the AXIVA + Claude integration.
 * Required for the Anthropic directory submission.
 */

import { Link } from "react-router-dom";
import SeoHead from "@/components/SeoHead";
import Navbar from "@/components/landing/Navbar";
import MarketingFooter from "@/components/MarketingFooter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles, Mic, FileText, Share2, LayoutTemplate,
  ArrowRight, ExternalLink, Key, Zap, CheckCircle2,
} from "lucide-react";

const TOOLS = [
  { name: "generate_deck", desc: "Create a new deck from a text prompt", readOnly: false, icon: Sparkles },
  { name: "list_decks", desc: "List your existing decks with links", readOnly: true, icon: FileText },
  { name: "list_templates", desc: "Browse 98 executive templates", readOnly: true, icon: LayoutTemplate },
  { name: "get_deck", desc: "Read a deck's slides and content", readOnly: true, icon: FileText },
  { name: "share_deck", desc: "Get a shareable link + presenter companion", readOnly: false, icon: Share2 },
];

const EXAMPLES = [
  "Make me a board update deck covering Q4 revenue, the enterprise pivot, and next year's budget ask.",
  "List my AXIVA decks and share the most recent one.",
  "Browse AXIVA's executive templates and create a strategy review about whether to expand into APAC.",
  "Get the slides from my latest deck and tell me what's missing.",
];

export default function IntegrationsClaude() {
  return (
    <div className="min-h-screen bg-background">
      <SeoHead
        title="AXIVA + Claude Integration"
        description="Create executive presentations directly from Claude. Say 'make a deck' in any Claude conversation and get a fully structured presentation on axiva.ai."
        canonicalPath="/integrations/claude"
      />
      <Navbar />

      <main className="container-wide py-16 sm:py-24 space-y-16">
        {/* Hero */}
        <div className="max-w-3xl">
          <Badge variant="secondary" className="mb-4 text-xs">MCP Integration</Badge>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
            Create presentations from Claude
          </h1>
          <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
            Connect AXIVA to Claude and say "make a deck about Q4 results" in any conversation.
            AI builds the full presentation on axiva.ai in seconds. No copy-pasting, no switching apps.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="hero" size="lg" asChild>
              <Link to="/auth?mode=signup" className="gap-2">
                Get started free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/settings?tab=api" className="gap-2">
                <Key className="h-4 w-4" /> Get API key
              </Link>
            </Button>
          </div>
        </div>

        {/* How it works */}
        <section className="space-y-8">
          <h2 className="text-2xl font-bold">How it works</h2>
          <div className="grid sm:grid-cols-3 gap-6">
            {[
              { step: "1", title: "Connect", desc: "Add AXIVA in Claude's connector directory. Sign in with your AXIVA account." },
              { step: "2", title: "Ask", desc: 'Say "make a deck about Q4 results" in any Claude conversation.' },
              { step: "3", title: "Present", desc: "Get an edit link and a share link. Open the deck, present, or export to PowerPoint." },
            ].map(({ step, title, desc }) => (
              <div key={step} className="rounded-xl border border-border p-6 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/10 text-accent text-sm font-bold">
                    {step}
                  </span>
                  <h3 className="font-semibold">{title}</h3>
                </div>
                <p className="text-sm text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Tools */}
        <section className="space-y-6">
          <h2 className="text-2xl font-bold">Available tools</h2>
          <p className="text-muted-foreground">Claude can use these tools when AXIVA is connected:</p>
          <div className="space-y-3">
            {TOOLS.map(({ name, desc, readOnly, icon: Icon }) => (
              <div key={name} className="flex items-center gap-4 rounded-lg border border-border px-5 py-4">
                <Icon className="h-5 w-5 text-accent shrink-0" />
                <div className="flex-1 min-w-0">
                  <code className="text-sm font-semibold">{name}</code>
                  <p className="text-sm text-muted-foreground">{desc}</p>
                </div>
                <Badge variant={readOnly ? "secondary" : "default"} className="text-[10px] shrink-0">
                  {readOnly ? "Read" : "Read + Write"}
                </Badge>
              </div>
            ))}
          </div>
        </section>

        {/* Example prompts */}
        <section className="space-y-6">
          <h2 className="text-2xl font-bold">Example prompts</h2>
          <p className="text-muted-foreground">Try these in Claude once AXIVA is connected:</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {EXAMPLES.map((ex, i) => (
              <div key={i} className="rounded-lg border border-border bg-muted/20 p-4">
                <p className="text-sm italic">"{ex}"</p>
              </div>
            ))}
          </div>
        </section>

        {/* Setup for Claude Desktop */}
        <section className="space-y-6">
          <h2 className="text-2xl font-bold">Claude Desktop setup</h2>
          <p className="text-muted-foreground">
            You can also install AXIVA directly in Claude Desktop using the npm package:
          </p>
          <div className="rounded-xl bg-card border border-border p-6 space-y-4">
            <p className="text-sm font-medium">
              Add to <code className="text-accent">claude_desktop_config.json</code>:
            </p>
            <pre className="rounded-lg bg-background border border-border p-4 text-sm font-mono overflow-x-auto whitespace-pre">
{`{
  "mcpServers": {
    "axiva": {
      "command": "npx",
      "args": ["-y", "@axiva/mcp-server"],
      "env": {
        "AXIVA_API_KEY": "your-key-from-settings"
      }
    }
  }
}`}
            </pre>
            <p className="text-xs text-muted-foreground">
              Get your API key from{" "}
              <Link to="/settings?tab=api" className="text-accent hover:underline">
                Settings &gt; API Keys
              </Link>
            </p>
          </div>
        </section>

        {/* What is AXIVA */}
        <section className="rounded-xl border border-accent/20 bg-accent/5 p-8 space-y-4">
          <h2 className="text-xl font-bold">What is AXIVA?</h2>
          <p className="text-muted-foreground leading-relaxed">
            AXIVA is an AI presentation platform for executives. Describe your deck in one sentence and get
            consulting-grade slides with answer-first structure, evidence slides, and action titles. Features
            include voice input, live audience polls, meeting transcription, delivery coaching, and 98 executive templates.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {["Voice input", "Live polls", "Meeting notes", "98 templates", "PPTX export", "Speech coaching"].map(f => (
              <span key={f} className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
                <CheckCircle2 className="h-3 w-3" /> {f}
              </span>
            ))}
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
