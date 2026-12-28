import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { isProAccount } from "@/lib/plans";
import { isPaymentSigned, isRazorpayConfigured, saveSubscription } from "@/lib/razorpay";

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/**
 * Asks Razorpay about this person's subscription and turns Pro on if it is paid.
 * Used right after a payment, and by "Restore Purchases".
 */
export async function POST(request: Request) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) return fail("Please sign in first.", 401);
  if (ctx.profile.status === "suspended") return fail("This account is suspended.", 403);

  const body = (await request.json().catch(() => null)) as {
    paymentId?: unknown;
    signature?: unknown;
  } | null;
  const id = ctx.profile.stripe_subscription_id;
  let isPro = isProAccount(ctx.profile, ctx.isSuperAdmin);
  let status = ctx.profile.stripe_subscription_status ?? null;

  if (id && isRazorpayConfigured()) {
    const { paymentId, signature } = body ?? {};
    if (
      paymentId !== undefined &&
      !isPaymentSigned(id, String(paymentId), String(signature ?? ""))
    ) {
      return fail("This payment could not be confirmed.", 400);
    }
    try {
      const saved = await saveSubscription(id, ctx.userId);
      if (typeof saved === "object") ({ isPro, status } = saved);
    } catch (err) {
      console.error("Checking a subscription failed:", err);
      if (!isPro) return fail("Your payment can't be checked right now. Please try again in a minute.", 502);
    }
  }
  return NextResponse.json({ isPro, status });
}
