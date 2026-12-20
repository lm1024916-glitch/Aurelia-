import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import {
  isStripeCheckoutConfigured,
  isStripeWebhookConfigured,
  STRIPE_PRICING,
} from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    stripeConfigured: isStripeCheckoutConfigured(),
    webhookConfigured: isStripeWebhookConfigured(),
    adminSyncConfigured: Boolean(createAdminClient()),
    hasCustomer: Boolean(ctx.profile.stripe_customer_id),
    subscriptionStatus: ctx.profile.stripe_subscription_status ?? null,
    currentPeriodEnd: ctx.profile.stripe_current_period_end ?? null,
    pricing: STRIPE_PRICING,
  });
}
