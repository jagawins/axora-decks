/**
 * ImportDecks — Import existing .pptx files into AXIVA.
 * Phase 1: Upload .pptx files directly (drag & drop or click).
 * Phase 2 (future): Connect Google Drive / OneDrive for auto-import.
 *
 * Uploads to the private deck-imports bucket, uses the parse-pptx edge function to
 * extract slide text, then creates a new AXIVA project with the extracted blocks.
 * Only text and tables are imported; images, charts and styling are not.
 */

import { useState, useCallback, useRef } from "react";
import {
  Upload,
  FileUp,
  Cloud,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { invokeFunction } from "@/lib/supabase-function-client";

type ImportStatus = "idle" | "uploading" | "parsing" | "creating" | "done" | "error";

const IMPORT_BUCKET = "deck-imports";
const PPTX_MIME = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

interface ParsedDeck {
  title: string;
  slides: Array<{ title: string; blocks: Array<{ type: string; content: Record<string, unknown> }> }>;
  slideCount: number;
  skippedSlides?: number;
}

interface ImportState {
  id: string;
  fileName: string;
  skippedSlides?: number;
  status: ImportStatus;
  error?: string;
  projectId?: string;
  slideCount?: number;
}

export default function ImportDecks({ onImported }: { onImported?: () => void }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [showPanel, setShowPanel] = useState(false);
  const [imports, setImports] = useState<ImportState[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    async (file: File) => {
      if (!user) return;

      const id = crypto.randomUUID();
      setImports((prev) => [...prev, { id, fileName: file.name, status: "uploading" }]);

      const update = (patch: Partial<ImportState>) =>
        setImports((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));

      // Private per-user folder; the file is removed once it has been read.
      const path = `${user.id}/${id}.pptx`;
      let uploaded = false;
      let projectId: string | null = null;

      try {
        if (file.size > MAX_IMPORT_BYTES) {
          throw new Error("This file is larger than the 50 MB import limit.");
        }

        const { error: uploadErr } = await supabase.storage
          .from(IMPORT_BUCKET)
          .upload(path, file, { contentType: PPTX_MIME });
        if (uploadErr) throw new Error(`Upload failed: ${uploadErr.message}`);
        uploaded = true;

        update({ status: "parsing" });
        const parsed = await invokeFunction<ParsedDeck>("parse-pptx", {
          storagePath: path,
          fileName: file.name,
        });
        // The function removes the upload itself whenever it is reached.
        if (parsed.status !== 0 && parsed.status !== 503) uploaded = false;
        if (parsed.error || !parsed.data) {
          throw new Error(parsed.error || "The PowerPoint file could not be read.");
        }

        const slides = parsed.data.slides ?? [];
        const blocks = slides.flatMap((slide) => slide.blocks ?? []);
        if (blocks.length === 0) {
          throw new Error("No text was found on any slide. Images and charts are not imported.");
        }

        update({ status: "creating" });
        const title = parsed.data.title || file.name.replace(/\.pptx$/i, "");
        const { data: project, error: projErr } = await supabase
          .from("projects")
          .insert({
            user_id: user.id,
            title: `Imported: ${title}`,
            description: `Imported from ${file.name} (${slides.length} slide${slides.length !== 1 ? "s" : ""})`,
          })
          .select()
          .single();
        if (projErr) throw new Error(`Deck could not be created: ${projErr.message}`);
        projectId = project.id;

        const { error: blocksErr } = await supabase.from("blocks").insert(
          blocks.map((block, i) => ({
            project_id: project.id,
            type: block.type as any,
            content: block.content as any,
            order_index: i,
          }))
        );
        if (blocksErr) {
          // Don't leave an empty deck behind when its slides failed to save.
          await supabase.from("projects").delete().eq("id", project.id);
          projectId = null;
          throw new Error(`Slides could not be saved: ${blocksErr.message}`);
        }

        const skipped = parsed.data.skippedSlides ?? 0;
        update({ status: "done", projectId: project.id, slideCount: slides.length, skippedSlides: skipped });
        toast({
          title: "Deck imported",
          description:
            `"${title}" with ${slides.length} slide${slides.length !== 1 ? "s" : ""}` +
            (skipped > 0 ? `. ${skipped} without text ${skipped === 1 ? "was" : "were"} skipped.` : ""),
        });
        onImported?.();
      } catch (err: any) {
        if (uploaded) await supabase.storage.from(IMPORT_BUCKET).remove([path]);
        const message = err?.message || "Import failed";
        update({ status: "error", error: message });
        toast({ title: "Import failed", description: message, variant: "destructive" });
      }
    },
    [user, toast, onImported]
  );

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (/\.pptx$/i.test(file.name)) {
        processFile(file);
      } else {
        toast({
          title: "Unsupported file",
          description: /\.ppt$/i.test(file.name)
            ? `"${file.name}" is an older .ppt file. Save it as .pptx in PowerPoint, then import it.`
            : `"${file.name}" is not a PowerPoint file. Upload .pptx files.`,
          variant: "destructive",
        });
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  if (!showPanel) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="gap-2"
        onClick={() => setShowPanel(true)}
      >
        <Upload className="h-4 w-4" />
        Import
      </Button>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card shadow-lg p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Import Presentations</h3>
          <p className="text-xs text-muted-foreground">
            Upload .pptx files to bring the text and tables of your existing decks into AXIVA
          </p>
        </div>
        <button
          onClick={() => setShowPanel(false)}
          aria-label="Close import panel"
          className="rounded p-1 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors",
          dragging
            ? "border-accent bg-accent/5"
            : "border-border/60 hover:border-accent/40 hover:bg-muted/20"
        )}
      >
        <FileUp
          className={cn(
            "h-8 w-8",
            dragging ? "text-accent" : "text-muted-foreground/40"
          )}
        />
        <p className="text-sm font-medium text-foreground">
          {dragging ? "Drop to import" : "Drop .pptx files here"}
        </p>
        <p className="text-xs text-muted-foreground">or click to browse</p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pptx"
          aria-label="Choose PowerPoint files to import"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {/* Coming soon: cloud connectors */}
      <div className="flex items-center gap-3 rounded-lg bg-muted/30 px-3 py-2">
        <Cloud className="h-4 w-4 text-muted-foreground/60" />
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            Google Drive & OneDrive import coming soon
          </p>
          <p className="text-[10px] text-muted-foreground/60">
            Connect your cloud storage to auto-import existing presentations
          </p>
        </div>
      </div>

      {/* Import progress */}
      {imports.length > 0 && (
        <div className="space-y-2">
          {imports.map((imp) => (
            <div
              key={imp.id}
              className="flex items-center gap-3 rounded-lg border border-border/30 bg-muted/10 px-3 py-2"
            >
              {imp.status === "done" ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" />
              ) : imp.status === "error" ? (
                <AlertCircle className="h-4 w-4 text-destructive" />
              ) : (
                <Loader2 className="h-4 w-4 animate-spin text-accent" />
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{imp.fileName}</p>
                <p className="text-xs text-muted-foreground" role="status">
                  {imp.status === "uploading" && "Uploading..."}
                  {imp.status === "parsing" && "Extracting slides..."}
                  {imp.status === "creating" && "Creating deck..."}
                  {imp.status === "done" &&
                    `Imported ${imp.slideCount} slide${imp.slideCount !== 1 ? "s" : ""}` +
                      (imp.skippedSlides ? ` · ${imp.skippedSlides} without text skipped` : "")}
                  {imp.status === "error" && (imp.error || "Failed")}
                </p>
              </div>

              {imp.status === "done" && imp.projectId && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => navigate(`/editor/${imp.projectId}`)}
                >
                  Open
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
