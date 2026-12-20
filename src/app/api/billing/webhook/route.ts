import { NextResponse } from "next/server";
import type Stripe from "stripe";
import {
  getStripeClient,
  getStripeWebhookSecret,
  isStripeCheckoutConfigured,
  resolveUserIdFromStripe,
  syncSubscriptionToSupabase,
} from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const webhookSecret = getStripeWebhookSecret();
  if (!webhookSecret || !isStripeCheckoutConfigured()) {
    return NextResponse.json(
      {
        error:
          "STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are required to process webhooks.",
      },
      { status: 503 }
    );
  }

  if (!createAdminClient()) {
    return NextResponse.json(
      { error: "SUPABASE_SECRET_KEY is not configured for webhook sync." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  const stripe = getStripeClient();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Webhook signature verification failed: ${err.message}`
            : "Invalid webhook signature.",
      },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerId =
          typeof session.customer === "string"
            ? session.customer
            : session.customer?.id ?? null;
        const subId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id ?? null;

        const userId = await resolveUserIdFromStripe({
          metadataUserId: session.metadata?.aurelia_user_id,
          clientReferenceId: session.client_reference_id,
          customerId,
        });

        if (userId && customerId && subId) {
          const subscription = await stripe.subscriptions.retrieve(subId);
          await syncSubscriptionToSupabase({
            userId,
            customerId,
            subscription,
          });
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer?.id ?? null;

        const userId = await resolveUserIdFromStripe({
          metadataUserId: subscription.metadata?.aurelia_user_id,
          customerId,
        });

        if (userId && customerId) {
          await syncSubscriptionToSupabase({
            userId,
            customerId,
            subscription,
          });
        }
        break;
      }

      case "invoice.payment_succeeded":
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer?.id ?? null;
        const subRef = invoice.parent?.subscription_details?.subscription;
        const subId = typeof subRef === "string" ? subRef : subRef?.id ?? null;

        if (customerId && subId) {
          const subscription = await stripe.subscriptions.retrieve(subId);
          const userId = await resolveUserIdFromStripe({
            metadataUserId: subscription.metadata?.aurelia_user_id,
            customerId,
          });
          if (userId) {
            await syncSubscriptionToSupabase({
              userId,
              customerId,
              subscription,
            });
          }
        }
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true, type: event.type });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Webhook processing failure.",
      },
      { status: 500 }
    );
  }
}
