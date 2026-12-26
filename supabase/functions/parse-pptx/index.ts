/**
 * parse-pptx — Extract slide content from an uploaded .pptx file.
 *
 * Takes a storagePath to a .pptx file in Supabase storage,
 * unzips it, parses the XML slide content, and returns structured
 * blocks that can be inserted into an AXIVA project.
 *
 * PPTX files are ZIP archives containing XML files:
 * - ppt/slides/slide1.xml, slide2.xml, etc.
 * - Each slide has shape trees with text runs
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { JSZip } from "https://esm.sh/jszip@3.10.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { storagePath, fileName } = await req.json();

    if (!storagePath) {
      return new Response(
        JSON.stringify({ error: "storagePath is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Download the file from storage
    const { data: fileData, error: downloadErr } = await supabase.storage
      .from("brand-logos")
      .download(storagePath);

    if (downloadErr || !fileData) {
      return new Response(
        JSON.stringify({ error: `Download failed: ${downloadErr?.message}` }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Parse the PPTX (ZIP) file
    const zip = new JSZip();
    const contents = await zip.loadAsync(await fileData.arrayBuffer());

    // Find slide files
    const slideFiles: string[] = [];
    contents.forEach((relativePath: string) => {
      if (
        relativePath.startsWith("ppt/slides/slide") &&
        relativePath.endsWith(".xml")
      ) {
        slideFiles.push(relativePath);
      }
    });

    // Sort by slide number
    slideFiles.sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)/)?.[1] || "0");
      const numB = parseInt(b.match(/slide(\d+)/)?.[1] || "0");
      return numA - numB;
    });

    // Extract text from each slide's XML
    const slides: Array<{
      type: string;
      content: Record<string, any>;
      text: string;
    }> = [];

    for (const slidePath of slideFiles) {
      const file = contents.file(slidePath);
      if (!file) continue;

      const xml = await file.async("string");

      // Extract all text runs from the slide XML
      // PPTX uses <a:t> tags for text content
      const textRuns: string[] = [];
      const textRegex = /<a:t[^>]*>([^<]*)<\/a:t>/g;
      let match;
      while ((match = textRegex.exec(xml)) !== null) {
        if (match[1].trim()) {
          textRuns.push(match[1].trim());
        }
      }

      if (textRuns.length === 0) {
        // Empty slide — still include it
        slides.push({
          type: "text",
          content: { text: "" },
          text: "",
        });
        continue;
      }

      // Heuristic: first text run is likely the title
      const title = textRuns[0];
      const body = textRuns.slice(1).join("\n");

      // Decide block type based on content
      if (textRuns.length === 1) {
        slides.push({
          type: "heading",
          content: { title, subtitle: "" },
          text: title,
        });
      } else if (textRuns.length <= 3) {
        slides.push({
          type: "heading",
          content: { title, subtitle: textRuns.slice(1).join(" ") },
          text: textRuns.join(" "),
        });
      } else {
        // Multiple text runs → list or text block
        const hasShortItems = textRuns.slice(1).every((t) => t.length < 100);
        if (hasShortItems && textRuns.length > 3) {
          slides.push({
            type: "list",
            content: {
              heading: title,
              items: textRuns.slice(1).map((t) => ({ text: t })),
            },
            text: textRuns.join(" "),
          });
        } else {
          slides.push({
            type: "text",
            content: {
              title,
              text: body,
            },
            text: textRuns.join(" "),
          });
        }
      }
    }

    // Try to get deck title from core.xml
    let deckTitle =
      fileName?.replace(/\.pptx?$/i, "").replace(/[-_]/g, " ") || "Imported Deck";
    const coreFile = contents.file("docProps/core.xml");
    if (coreFile) {
      const coreXml = await coreFile.async("string");
      const titleMatch = coreXml.match(
        /<dc:title[^>]*>([^<]+)<\/dc:title>/
      );
      if (titleMatch?.[1]?.trim()) {
        deckTitle = titleMatch[1].trim();
      }
    }

    // Clean up the uploaded file
    await supabase.storage.from("brand-logos").remove([storagePath]);

    return new Response(
      JSON.stringify({
        title: deckTitle,
        slides,
        slideCount: slides.length,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err: any) {
    console.error("parse-pptx error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
