import { NextResponse } from "next/server";
import { getAccessState } from "@/lib/access";
import { getServerAppContext } from "@/lib/auth";
import { isProAccount } from "@/lib/plans";
import { readCycle } from "@/lib/pricing";
import {
  getRazorpayKeyId,
  isRazorpayConfigured,
  isRazorpayTestMode,
  openSubscription,
  saveSubscription,
} from "@/lib/razorpay";
import { createAdminClient } from "@/lib/supabase/admin";

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/** Prepares a subscription. The person pays for it in Razorpay's window on /pay. */
export async function POST(request: Request) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) return fail("Please sign in before upgrading.", 401);
  if (ctx.profile.status === "suspended") return fail("This account is suspended.", 403);
  if (getAccessState(ctx.profile, ctx.isSuperAdmin) !== "ok") {
    return fail("Finish the age check before upgrading.", 403);
  }

  const ownerTest = isRazorpayTestMode() && ctx.isSuperAdmin;
  if (isProAccount(ctx.profile, ctx.isSuperAdmin) && !ownerTest) {
    return NextResponse.json({ alreadyPro: true });
  }

  const admin = createAdminClient();
  if (!isRazorpayConfigured() || !admin || (isRazorpayTestMode() && !ctx.isSuperAdmin)) {
    return fail("Pro can't be bought yet. Please try again later.", 503);
  }

  const body = (await request.json().catch(() => null)) as {
    billingCycle?: unknown;
    parentAgrees?: unknown;
  } | null;
  const teen = ctx.profile.age_group === "teen";
  if (teen && body?.parentAgrees !== true) {
    return fail("A parent or guardian must agree to this payment first.", 403);
  }

  try {
    const sub = await openSubscription(ctx.profile, readCycle(body?.billingCycle));
    if (sub.status !== "created") {
      // Paid earlier, for example in another window that was closed too soon.
      const saved = await saveSubscription(sub.id, ctx.userId);
      return NextResponse.json(
        typeof saved === "object" && saved.isPro ? { alreadyPro: true } : { waiting: true }
      );
    }

    // Remembered before the payment, so it is found again whatever happens next.
    const { error } = await admin
      .from("users")
      .update({
        stripe_subscription_id: sub.id,
        stripe_price_id: sub.plan_id,
        stripe_subscription_status: sub.status,
        stripe_current_period_end: null,
      })
      .eq("id", ctx.userId);
    if (error) throw new Error(error.message);

    return NextResponse.json({
      keyId: getRazorpayKeyId(),
      subscriptionId: sub.id,
      // For under-18s the parent pays, so the child's name is not filled in.
      prefill: teen ? {} : { name: ctx.profile.full_name, email: ctx.profile.email },
    });
  } catch (err) {
    console.error("Opening a subscription failed:", err);
    return fail("The payment could not be opened. Nothing was charged. Please try again.", 502);
  }
}
