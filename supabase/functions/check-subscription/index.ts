import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { hasProOverride, hasProvenEmail } from "../_shared/email-proof.ts";
import { redactedMessage } from "../_shared/safe-log.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: Record<string, unknown>) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[CHECK-SUBSCRIPTION] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");
    logStep("Stripe key verified");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header provided");
    logStep("Authorization header found");

    const token = authHeader.replace("Bearer ", "");
    logStep("Authenticating user with token");

    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Authentication error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");
    logStep("User authenticated", { userId: user.id });

    // Admin override — founder always gets Pro, once the email is proven
    if (hasProOverride(user, token)) {
      logStep("Admin override — granting Pro tier", { userId: user.id });
      return new Response(JSON.stringify({
        subscribed: true,
        product_id: "admin_override",
        subscription_end: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        tier: "pro"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    // Stripe customers are found by email, so an unproven email must not reach them.
    const customers = hasProvenEmail(user, token)
      ? await stripe.customers.list({ email: user.email, limit: 1 })
      : { data: [] };

    if (customers.data.length === 0) {
      logStep("No Stripe customer found, checking subscriptions table fallback");
      // Fallback: check the subscriptions table for manually granted access
      const { data: dbSub } = await supabaseClient
        .from("subscriptions")
        .select("subscribed, tier, subscription_end")
        .eq("user_id", user.id)
        .maybeSingle();

      if (dbSub?.subscribed) {
        logStep("Found active subscription in DB", { tier: dbSub.tier });
        return new Response(JSON.stringify({
          subscribed: true,
          product_id: null,
          subscription_end: dbSub.subscription_end,
          tier: dbSub.tier || "pro"
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 200,
        });
      }

      return new Response(JSON.stringify({ 
        subscribed: false,
        product_id: null,
        subscription_end: null,
        tier: "free"
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const customerId = customers.data[0].id;
    logStep("Found Stripe customer", { customerId });

    // Check for active OR trialing subscriptions (trial period = 14 days)
    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      status: "active",
      limit: 1,
    });

    // Also check trialing if no active found
    let trialingSubs = { data: [] as any[] };
    if (subscriptions.data.length === 0) {
      trialingSubs = await stripe.subscriptions.list({
        customer: customerId,
        status: "trialing",
        limit: 1,
      });
    }

    const allSubs = [...subscriptions.data, ...trialingSubs.data];
    const hasActiveSub = allSubs.length > 0;
    let productId = null;
    let subscriptionEnd = null;
    let tier = "free";

    if (hasActiveSub) {
      const subscription = allSubs[0];
      subscriptionEnd = new Date(subscription.current_period_end * 1000).toISOString();
      productId = subscription.items.data[0].price.product as string;
      logStep("Active subscription found", { subscriptionId: subscription.id, productId, endDate: subscriptionEnd });

      // Determine tier based on product ID
      // Product IDs from Stripe dashboard (must match src/lib/subscription.ts)
      const PRO_PRODUCT_IDS = ["prod_Tom3u0hOZl3W1x", "prod_Tom3PNmumxhLNa", "prod_Toi3RAGTB6H3C3"];
      const TEAM_PRODUCT_IDS = ["prod_Tom4q2CWLmIvbK", "prod_Tom5ILmCmZ2mAh", "prod_Toi4DgsyndvaAa"];

      if (PRO_PRODUCT_IDS.includes(productId)) {
        tier = "pro";
      } else if (TEAM_PRODUCT_IDS.includes(productId)) {
        tier = "team";
      } else {
        // Unknown product — still treat as pro if they have an active subscription
        tier = "pro";
        logStep("Unknown product ID, defaulting to pro", { productId });
      }
      logStep("Determined subscription tier", { tier });
    } else {
      logStep("No active Stripe subscription, checking DB fallback");
      const { data: dbSub } = await supabaseClient
        .from("subscriptions")
        .select("subscribed, tier, subscription_end")
        .eq("user_id", user.id)
        .maybeSingle();

      if (dbSub?.subscribed) {
        logStep("Found active subscription in DB fallback", { tier: dbSub.tier });
        tier = dbSub.tier || "pro";
        subscriptionEnd = dbSub.subscription_end;
      } else {
        logStep("No active subscription found anywhere");
      }
    }

    const isSubscribed = hasActiveSub || tier !== "free";
    return new Response(JSON.stringify({
      subscribed: isSubscribed,
      product_id: productId,
      subscription_end: subscriptionEnd,
      tier
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logStep("ERROR in check-subscription", { message: redactedMessage(error) });
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
