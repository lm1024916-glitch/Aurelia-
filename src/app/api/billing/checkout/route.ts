import { NextResponse } from "next/server";
import { getAccessState } from "@/lib/access";
import { getServerAppContext } from "@/lib/auth";
import { resolveSafeRequestOrigin } from "@/lib/authRedirect";
import { isProAccount } from "@/lib/plans";
import {
  findOrCreateStripeCustomer,
  getStripeClient,
  isStripeCheckoutConfigured,
  resolveCheckoutLineItem,
  type StripeBillingCycle,
} from "@/lib/stripe";

export async function POST(request: Request) {
  try {
    const ctx = await getServerAppContext();
    if (!ctx.userId || !ctx.profile) {
      return NextResponse.json(
        { error: "Please sign in before upgrading." },
        { status: 401 }
      );
    }

    if (ctx.profile.status === "suspended") {
      return NextResponse.json(
        { error: "This account is suspended." },
        { status: 403 }
      );
    }

    if (getAccessState(ctx.profile, ctx.isSuperAdmin) !== "ok") {
      return NextResponse.json(
        { error: "Finish the age check before upgrading." },
        { status: 403 }
      );
    }

    if (isProAccount(ctx.profile)) {
      return NextResponse.json({
        alreadyPro: true,
        configured: isStripeCheckoutConfigured(),
        error: "Your account already has Aurelia Pro active.",
      });
    }

    if (!isStripeCheckoutConfigured()) {
      return NextResponse.json(
        {
          configured: false,
          error:
            "Stripe secret key is not configured yet. Add STRIPE_SECRET_KEY in your environment variables.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      billingCycle?: string;
      parentAgrees?: boolean;
    } | null;
    if (ctx.profile.age_group === "teen" && body?.parentAgrees !== true) {
      return NextResponse.json(
        { error: "A parent or guardian must agree to this payment first." },
        { status: 403 }
      );
    }
    const cycle: StripeBillingCycle =
      body?.billingCycle === "monthly" ? "monthly" : "annual";

    const origin = resolveSafeRequestOrigin(request);
    const stripe = getStripeClient();

    const customerId = await findOrCreateStripeCustomer({
      userId: ctx.userId,
      email: ctx.profile.email,
      fullName: ctx.profile.full_name,
      existingCustomerId: ctx.profile.stripe_customer_id,
    });

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: ctx.userId,
      customer_update: {
        address: "auto",
      },
      allow_promotion_codes: true,
      line_items: [resolveCheckoutLineItem(cycle)],
      metadata: {
        aurelia_user_id: ctx.userId,
        billing_cycle: cycle,
      },
      subscription_data: {
        metadata: {
          aurelia_user_id: ctx.userId,
          billing_cycle: cycle,
        },
      },
      success_url: `${origin}/wellbeing?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/settings?checkout=cancelled`,
    });

    if (!session.url) {
      return NextResponse.json(
        { error: "Stripe did not return a checkout redirect URL." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
      configured: true,
    });
  } catch (err) {
    console.error("Billing checkout failed:", err);
    return NextResponse.json({ error: "Unable to create Stripe checkout session." }, { status: 500 });
  }
}
