/**
 * ImportDecks — Import existing .pptx files into AXIVA.
 * Phase 1: Upload .pptx files directly (drag & drop or click).
 * Phase 2 (future): Connect Google Drive / OneDrive for auto-import.
 *
 * Uses the parse-pptx edge function to extract slide content,
 * then creates a new AXIVA project with the extracted blocks.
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

type ImportStatus = "idle" | "uploading" | "parsing" | "creating" | "done" | "error";

interface ImportState {
  fileName: string;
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

      const idx = imports.length;
      const state: ImportState = {
        fileName: file.name,
        status: "uploading",
      };
      setImports((prev) => [...prev, state]);

      const update = (patch: Partial<ImportState>) =>
        setImports((prev) =>
          prev.map((s, i) => (i === idx ? { ...s, ...patch } : s))
        );

      try {
        // Step 1: Upload .pptx to Supabase storage
        update({ status: "uploading" });
        const path = `imports/${user.id}/${Date.now()}-${file.name}`;
        const { error: uploadErr } = await supabase.storage
          .from("brand-logos") // reusing existing bucket
          .upload(path, file);

        if (uploadErr) throw new Error(`Upload failed: ${uploadErr.message}`);

        // Step 2: Call edge function to parse PPTX
        update({ status: "parsing" });
        const { data: parseResult, error: parseErr } = await supabase.functions.invoke(
          "parse-pptx",
          {
            body: { storagePath: path, fileName: file.name },
          }
        );

        if (parseErr) {
          // If the parse function doesn't exist yet, create a basic project from the filename
          console.warn("parse-pptx function not available, creating basic project");

          const title = file.name.replace(/\.pptx?$/i, "").replace(/[-_]/g, " ");

          update({ status: "creating" });
          const { data: project, error: projErr } = await supabase
            .from("projects")
            .insert({
              user_id: user.id,
              title: `Imported: ${title}`,
              description: `Imported from ${file.name}`,
            })
            .select()
            .single();

          if (projErr) throw new Error(`Project creation failed: ${projErr.message}`);

          // Create a placeholder slide
          await supabase.from("blocks").insert({
            project_id: project.id,
            type: "heading" as any,
            content: {
              title: title,
              subtitle: `Imported from ${file.name}. Edit this deck to add your content.`,
            },
            order_index: 0,
          });

          update({
            status: "done",
            projectId: project.id,
            slideCount: 1,
          });

          toast({
            title: "Deck imported",
            description: `"${title}" created. The PPTX parser will extract full slide content in a future update.`,
          });

          onImported?.();
          return;
        }

        // Step 3: Create project from parsed content
        update({ status: "creating" });
        const slides = parseResult?.slides || [];
        const title =
          parseResult?.title ||
          file.name.replace(/\.pptx?$/i, "").replace(/[-_]/g, " ");

        const { data: project, error: projErr } = await supabase
          .from("projects")
          .insert({
            user_id: user.id,
            title: `Imported: ${title}`,
            description: `Imported from ${file.name} (${slides.length} slides)`,
          })
          .select()
          .single();

        if (projErr)
          throw new Error(`Project creation failed: ${projErr.message}`);

        // Insert blocks
        if (slides.length > 0) {
          const blocks = slides.map((slide: any, i: number) => ({
            project_id: project.id,
            type: (slide.type || "text") as any,
            content: slide.content || { text: slide.text || "" },
            order_index: i,
          }));

          const { error: blocksErr } = await supabase
            .from("blocks")
            .insert(blocks);
          if (blocksErr) console.error("Block insert error:", blocksErr);
        }

        update({
          status: "done",
          projectId: project.id,
          slideCount: slides.length || 1,
        });

        toast({
          title: "Deck imported",
          description: `"${title}" with ${slides.length} slides`,
        });

        onImported?.();
      } catch (err: any) {
        update({
          status: "error",
          error: err.message || "Import failed",
        });
        toast({
          title: "Import failed",
          description: err.message,
          variant: "destructive",
        });
      }
    },
    [user, imports.length, toast, navigate, onImported]
  );

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (
        file.name.endsWith(".pptx") ||
        file.name.endsWith(".ppt") ||
        file.type ===
          "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      ) {
        processFile(file);
      } else {
        toast({
          title: "Unsupported file",
          description: `"${file.name}" is not a PowerPoint file. Upload .pptx files.`,
          variant: "destructive",
        });
      }
    }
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
            Upload .pptx files to bring your existing decks into AXIVA
          </p>
        </div>
        <button
          onClick={() => setShowPanel(false)}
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
          accept=".pptx,.ppt"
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
          {imports.map((imp, i) => (
            <div
              key={i}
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
                <p className="text-xs text-muted-foreground">
                  {imp.status === "uploading" && "Uploading..."}
                  {imp.status === "parsing" && "Extracting slides..."}
                  {imp.status === "creating" && "Creating deck..."}
                  {imp.status === "done" &&
                    `Imported ${imp.slideCount} slide${imp.slideCount !== 1 ? "s" : ""}`}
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
