/**
 * SlideLibrary — Search across all user's past decks by content.
 * Full-text search over block content (titles, text, lists, callouts).
 * Shows matching slides with preview and "Reuse in new deck" action.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X, Layers, ArrowRight, Copy, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface SlideResult {
  block_id: string;
  block_type: string;
  content: any;
  order_index: number;
  project_id: string;
  project_title: string;
  project_updated_at: string;
}

export default function SlideLibrary() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SlideResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const search = useCallback(
    async (q: string) => {
      if (!user || q.trim().length < 2) {
        setResults([]);
        setHasSearched(false);
        return;
      }
      setSearching(true);
      setHasSearched(true);
      try {
        // Search blocks content joined with projects
        const searchTerms = q
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 5);

        // Query blocks with their project info
        const { data, error } = await supabase
          .from("blocks")
          .select(
            `
            id,
            type,
            content,
            order_index,
            project_id,
            projects!inner (
              title,
              updated_at,
              user_id
            )
          `
          )
          .eq("projects.user_id", user.id)
          .order("order_index", { ascending: true })
          .limit(100);

        if (error) throw error;

        // Client-side content search (Supabase doesn't support JSONB full-text easily)
        const matches: SlideResult[] = [];
        for (const block of data || []) {
          const contentStr = JSON.stringify(block.content || {}).toLowerCase();
          const matchesAll = searchTerms.every((term) =>
            contentStr.includes(term)
          );
          if (matchesAll) {
            const proj = (block as any).projects;
            matches.push({
              block_id: block.id,
              block_type: block.type,
              content: block.content,
              order_index: block.order_index,
              project_id: block.project_id,
              project_title: proj?.title || "Untitled",
              project_updated_at: proj?.updated_at || "",
            });
          }
        }

        // Deduplicate by project, keep first 3 blocks per project
        const byProject = new Map<string, SlideResult[]>();
        for (const m of matches) {
          const arr = byProject.get(m.project_id) || [];
          if (arr.length < 3) arr.push(m);
          byProject.set(m.project_id, arr);
        }

        setResults(Array.from(byProject.values()).flat().slice(0, 20));
      } catch (err) {
        console.error("Slide library search error:", err);
      } finally {
        setSearching(false);
      }
    },
    [user]
  );

  const handleInputChange = (value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(value), 400);
  };

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  // Extract display text from block content
  const getBlockPreview = (block: SlideResult): string => {
    const c = block.content;
    if (!c) return "";
    if (typeof c === "string") return c;
    // Handle common block content shapes
    const parts: string[] = [];
    if (c.title) parts.push(c.title);
    if (c.subtitle) parts.push(c.subtitle);
    if (c.text) parts.push(c.text);
    if (c.body) parts.push(c.body);
    if (c.heading) parts.push(c.heading);
    if (c.items && Array.isArray(c.items)) {
      parts.push(c.items.map((i: any) => (typeof i === "string" ? i : i.text || i.label || "")).join(", "));
    }
    if (c.left?.text) parts.push(c.left.text);
    if (c.right?.text) parts.push(c.right.text);
    if (c.rows && Array.isArray(c.rows)) {
      parts.push(
        c.rows
          .slice(0, 2)
          .map((r: any) => (Array.isArray(r) ? r.join(" | ") : ""))
          .join("; ")
      );
    }
    return parts.filter(Boolean).join(" — ").slice(0, 200);
  };

  const handleReuse = async (result: SlideResult) => {
    // Navigate to the source deck
    navigate(`/editor/${result.project_id}`);
    toast({
      title: "Opened source deck",
      description: `Slide ${result.order_index + 1} in "${result.project_title}"`,
    });
  };

  const handleDuplicate = async (result: SlideResult) => {
    if (!user) return;
    try {
      // Create a new project with the content from this slide
      const { data: newProject, error: projErr } = await supabase
        .from("projects")
        .insert({
          user_id: user.id,
          title: `From: ${result.project_title}`,
          description: `Reused slide from "${result.project_title}"`,
        })
        .select()
        .single();

      if (projErr) throw projErr;

      // Copy the block to the new project
      const { error: blockErr } = await supabase.from("blocks").insert({
        project_id: newProject.id,
        type: result.block_type as any,
        content: result.content,
        order_index: 0,
      });

      if (blockErr) throw blockErr;

      toast({ title: "Slide copied to new deck" });
      navigate(`/editor/${newProject.id}`);
    } catch (err) {
      toast({
        title: "Failed to copy slide",
        variant: "destructive",
      });
    }
  };

  const blockTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      text: "Text",
      heading: "Title",
      image: "Image",
      two_col: "Two Column",
      table: "Table",
      list: "List",
      callout: "Callout",
    };
    return labels[type] || type;
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-4 py-2.5 text-sm text-muted-foreground transition-colors hover:border-accent/40 hover:text-foreground"
      >
        <Layers className="h-4 w-4" />
        <span>Search my slides</span>
        <kbd className="ml-2 hidden rounded border border-border/60 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground/60 sm:inline">
          /
        </kbd>
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card shadow-lg">
      {/* Search header */}
      <div className="flex items-center gap-2 border-b border-border/50 px-4 py-3">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Search across all your decks — titles, text, notes..."
          className="border-0 bg-transparent p-0 text-sm shadow-none focus-visible:ring-0"
        />
        {searching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        <button
          onClick={() => {
            setOpen(false);
            setQuery("");
            setResults([]);
            setHasSearched(false);
          }}
          className="rounded p-1 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Results */}
      <div className="max-h-[400px] overflow-y-auto">
        {hasSearched && results.length === 0 && !searching && (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            No slides match "{query}". Try different keywords.
          </div>
        )}

        {results.length > 0 && (
          <div className="divide-y divide-border/30">
            {results.map((r) => (
              <div
                key={r.block_id}
                className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/30"
              >
                {/* Type badge */}
                <div className="mt-0.5 flex h-7 min-w-[56px] items-center justify-center rounded-md bg-accent/10 text-[10px] font-semibold uppercase tracking-wider text-accent">
                  {blockTypeLabel(r.block_type)}
                </div>

                {/* Content preview */}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground leading-snug line-clamp-2">
                    {getBlockPreview(r) || "Empty slide"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Slide {r.order_index + 1} in{" "}
                    <span className="font-medium">{r.project_title}</span>
                  </p>
                </div>

                {/* Actions */}
                <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => handleReuse(r)}
                  >
                    <ArrowRight className="h-3 w-3" />
                    Open
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1 px-2 text-xs"
                    onClick={() => handleDuplicate(r)}
                  >
                    <Copy className="h-3 w-3" />
                    Reuse
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {!hasSearched && (
          <div className="px-4 py-6 text-center">
            <Layers className="mx-auto mb-2 h-8 w-8 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              Search across all your decks by content, titles, and notes
            </p>
            <p className="mt-1 text-xs text-muted-foreground/60">
              Find and reuse your best slides instantly
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
