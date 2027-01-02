import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import sanitizeHtml from "npm:sanitize-html@2.17.0";
import { z } from "npm:zod@3";
import { isProvenAdmin } from "../_shared/email-proof.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/**
 * Newsletter Broadcast
 * 
 * Sends an email to all active subscribers.
 * Requires an admin whose email address is proven, not just claimed.
 * Uses Resend API for delivery.
 */

const BodySchema = z.object({
  subject: z.string().trim().max(200).optional(),
  bodyHtml: z.string().max(200_000).optional(),
  preview: z.boolean().optional(),
  action: z.literal("list").optional(),
});

/** Keep normal email formatting; drop scripts, forms, frames and event handlers. */
const cleanHtml = (html: string) =>
  sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "center"],
    allowedAttributes: {
      "*": ["style", "align", "width", "height", "bgcolor", "valign"],
      a: ["href", "target", "rel"],
      img: ["src", "alt", "width", "height"],
      table: ["cellpadding", "cellspacing", "border", "role"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
    },
    allowedSchemes: ["https", "http", "mailto"],
  });

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
      status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user || !isProvenAdmin(user, token)) {
      return new Response(JSON.stringify({ error: "Forbidden — admin only" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { subject, preview, action } = parsed.data;
    const bodyHtml = parsed.data.bodyHtml ? cleanHtml(parsed.data.bodyHtml) : "";

    // List past broadcasts (admin only — auth already checked above)
    if (action === "list") {
      const { data, error: listErr } = await supabase
        .from("newsletter_broadcasts")
        .select("id, subject, recipient_count, sent_at")
        .order("sent_at", { ascending: false })
        .limit(10);
      if (listErr) throw listErr;
      return new Response(JSON.stringify({ broadcasts: data || [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!subject || !bodyHtml) {
      return new Response(JSON.stringify({ error: "subject and bodyHtml are required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get all active subscribers
    const { data: subscribers, error: subError } = await supabase
      .from("newsletter_subscribers")
      .select("email, name")
      .eq("subscribed", true);

    if (subError) throw subError;

    if (!subscribers || subscribers.length === 0) {
      return new Response(JSON.stringify({ error: "No active subscribers", count: 0 }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Preview mode — return count without sending
    if (preview) {
      return new Response(JSON.stringify({
        preview: true,
        subscriberCount: subscribers.length,
        subject,
        sampleEmails: subscribers.slice(0, 5).map(s => s.email),
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build full HTML email
    const fullHtml = `
      <!DOCTYPE html>
      <html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
      <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#333;background:#fff;">
        <div style="text-align:center;margin-bottom:24px;">
          <span style="font-size:22px;font-weight:800;letter-spacing:2px;color:#111;">AXIVA</span>
        </div>
        ${bodyHtml}
        <hr style="margin-top:32px;border:none;border-top:1px solid #eee"/>
        <p style="font-size:11px;color:#aaa;text-align:center;margin-top:16px;">
          Axiva — AI Executive Deck Generator<br/>
          <a href="https://axiva.ai" style="color:#aaa;">axiva.ai</a><br/><br/>
          <a href="https://axiva.ai/newsletter/unsubscribe?email={{email}}" style="color:#aaa;text-decoration:underline;">Unsubscribe</a>
        </p>
      </body></html>
    `;

    // Send to each subscriber via Resend (batch)
    let sentCount = 0;
    const batchSize = 50; // Resend rate limit friendly
    
    for (let i = 0; i < subscribers.length; i += batchSize) {
      const batch = subscribers.slice(i, i + batchSize);
      
      const promises = batch.map(async (sub) => {
        try {
          const personalizedHtml = fullHtml.replace("{{email}}", encodeURIComponent(sub.email));
          
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: "AXIVA <jag@axiva.ai>",
              to: [sub.email],
              subject,
              html: personalizedHtml,
            }),
          });

          if (res.ok) {
            sentCount++;
          } else {
            await res.body?.cancel();
            console.error(`[BROADCAST] Send failed: status ${res.status}`);
          }
        } catch (e) {
          console.error(`[BROADCAST] Send failed: ${e instanceof Error ? e.name : "unknown error"}`);
        }
      });

      await Promise.all(promises);
    }

    // Log the broadcast
    await supabase.from("newsletter_broadcasts").insert({
      subject,
      body_html: bodyHtml,
      sent_by: user.id,
      recipient_count: sentCount,
    });

    console.log(`[BROADCAST] Sent "${subject}" to ${sentCount}/${subscribers.length} subscribers`);

    return new Response(JSON.stringify({
      success: true,
      sentCount,
      totalSubscribers: subscribers.length,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[BROADCAST] Error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
