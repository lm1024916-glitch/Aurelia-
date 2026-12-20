import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { isProAccount } from "@/lib/plans";
import {
  getStripeClient,
  isStripeCheckoutConfigured,
  isStripeProStatus,
  syncSubscriptionToSupabase,
} from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Authoritatively checks the signed-in user's current plan tier from Supabase,
 * and when a Stripe Checkout sessionId or customerId is present, syncs live Stripe status.
 */
export async function POST(request: Request) {
  try {
    const ctx = await getServerAppContext();
    if (!ctx.userId || !ctx.profile) {
      return NextResponse.json(
        { error: "Please sign in to restore or verify your subscription." },
        { status: 401 }
      );
    }
    if (ctx.profile.status === "suspended") {
      return NextResponse.json(
        { error: "This account is suspended." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      sessionId?: string;
    } | null;
    const sessionId =
      typeof body?.sessionId === "string" && body.sessionId.startsWith("cs_")
        ? body.sessionId.trim()
        : null;

    if (isStripeCheckoutConfigured() && createAdminClient()) {
      const stripe = getStripeClient();

      if (sessionId) {
        const session = await stripe.checkout.sessions.retrieve(sessionId, {
          expand: ["subscription"],
        });
        const ownerMatch =
          session.metadata?.aurelia_user_id === ctx.userId ||
          session.client_reference_id === ctx.userId;

        if (!ownerMatch) {
          return NextResponse.json(
            { error: "This checkout session belongs to another account." },
            { status: 403 }
          );
        }

        const customerId =
          typeof session.customer === "string"
            ? session.customer
            : session.customer?.id ?? null;

        if (customerId && session.subscription) {
          const subscription =
            typeof session.subscription === "string"
              ? await stripe.subscriptions.retrieve(session.subscription)
              : session.subscription;
          await syncSubscriptionToSupabase({
            userId: ctx.userId,
            customerId,
            subscription,
          });
        }
      } else if (ctx.profile.stripe_customer_id) {
        const subs = await stripe.subscriptions.list({
          customer: ctx.profile.stripe_customer_id,
          status: "all",
          limit: 5,
        });
        const preferredSub =
          subs.data.find((s) => isStripeProStatus(s.status)) ?? subs.data[0];

        if (preferredSub) {
          await syncSubscriptionToSupabase({
            userId: ctx.userId,
            customerId: ctx.profile.stripe_customer_id,
            subscription: preferredSub,
          });
        }
      }
    }

    // Re-read fresh user row from DB after any Stripe sync
    const supabase = await createClient();
    const { data: freshProfile } = await supabase
      .from("users")
      .select("*")
      .eq("id", ctx.userId)
      .maybeSingle();

    const effectiveProfile = (freshProfile ?? ctx.profile) as typeof ctx.profile;
    const isPro = isProAccount(effectiveProfile, ctx.isSuperAdmin);

    return NextResponse.json({
      restored: isPro,
      plan: effectiveProfile.plan,
      role: effectiveProfile.role,
      status: effectiveProfile.status,
      isPro,
      profile: effectiveProfile,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to verify subscription status right now.",
      },
      { status: 500 }
    );
  }
}
