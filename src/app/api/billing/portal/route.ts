import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { resolveSafeRequestOrigin } from "@/lib/authRedirect";
import {
  getStripeClient,
  isStripeCheckoutConfigured,
} from "@/lib/stripe";

export async function POST(request: Request) {
  try {
    const ctx = await getServerAppContext();
    if (!ctx.userId || !ctx.profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (ctx.profile.status === "suspended") {
      return NextResponse.json(
        { error: "This account is suspended." },
        { status: 403 }
      );
    }

    if (!isStripeCheckoutConfigured()) {
      return NextResponse.json(
        {
          configured: false,
          error: "Stripe is not configured on this deployment yet.",
        },
        { status: 503 }
      );
    }

    const customerId = ctx.profile.stripe_customer_id;
    if (!customerId) {
      return NextResponse.json(
        {
          error:
            "No Stripe customer record is linked to this account yet. Complete a Stripe checkout first.",
        },
        { status: 404 }
      );
    }

    const stripe = getStripeClient();
    const origin = resolveSafeRequestOrigin(request);

    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${origin}/settings`,
    });

    return NextResponse.json({ url: portal.url });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to open Stripe billing portal right now.",
      },
      { status: 500 }
    );
  }
}
