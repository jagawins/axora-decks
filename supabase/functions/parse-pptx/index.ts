/**
 * parse-pptx — Extract slide text from a .pptx the signed-in user uploaded
 * to their own folder in the private `deck-imports` bucket.
 *
 * Body: { storagePath: "<user id>/<file>.pptx", fileName?: string }
 * Returns: { title, slides: [{ title, blocks }], slideCount, skippedSlides }
 *
 * The upload is always removed afterwards, whether parsing succeeds or fails.
 */

import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import JSZip from "npm:jszip@3.10.1";
import { z } from "npm:zod@3";
import { parsePptx, PptxParseError } from "./parse.ts";

const MAX_FILE_BYTES = 50 * 1024 * 1024;

const BodySchema = z.object({
  storagePath: z.string().min(1).max(300),
  fileName: z.string().max(255).optional(),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return json({ error: "Unauthorized" }, 401);

  // Acts as the signed-in user, so storage rules limit it to that user's files.
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: `Bearer ${token}` } } }
  );

  const { data: userData, error: userErr } = await supabase.auth.getUser(token);
  const userId = userData?.user?.id;
  if (userErr || !userId) return json({ error: "Unauthorized" }, 401);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "Request body must be JSON" }, 400);
  }
  const parsedBody = BodySchema.safeParse(raw);
  if (!parsedBody.success) {
    return json({ error: "Invalid request", fields: parsedBody.error.flatten().fieldErrors }, 400);
  }
  const { storagePath, fileName } = parsedBody.data;

  if (!new RegExp(`^${userId}/[A-Za-z0-9._-]+\\.pptx$`).test(storagePath)) {
    return json({ error: "storagePath must be a .pptx file in your own import folder" }, 400);
  }

  try {
    const { data: fileData, error: downloadErr } = await supabase.storage
      .from("deck-imports")
      .download(storagePath);
    if (downloadErr || !fileData) {
      return json({ error: "The uploaded file could not be found. Please upload it again." }, 404);
    }
    if (fileData.size > MAX_FILE_BYTES) {
      return json({ error: "This file is larger than the 50 MB import limit." }, 413);
    }

    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(await fileData.arrayBuffer());
    } catch {
      return json({ error: "This file is not a valid PowerPoint .pptx file." }, 400);
    }

    try {
      const result = await parsePptx(
        {
          paths: Object.keys(zip.files),
          read: (path) => zip.file(path)?.async("string") ?? Promise.resolve(null),
        },
        fileName
      );
      return json(result);
    } catch (err) {
      if (err instanceof PptxParseError) return json({ error: err.message }, 400);
      throw err;
    }
  } catch (err) {
    console.error("parse-pptx error:", err);
    return json({ error: "The PowerPoint file could not be read. Please try again." }, 500);
  } finally {
    const { error: removeErr } = await supabase.storage.from("deck-imports").remove([storagePath]);
    if (removeErr) console.error("parse-pptx cleanup failed:", removeErr.message);
  }
});
