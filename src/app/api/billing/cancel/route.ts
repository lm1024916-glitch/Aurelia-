import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { cancelRenewal } from "@/lib/razorpay";

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/** Stops the renewal. Suspended accounts can do this too: nobody has to keep paying. */
export async function POST() {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) return fail("Please sign in first.", 401);
  const status = ctx.profile.stripe_subscription_status ?? "";
  if (status === "cancelling") return NextResponse.json({ cancelled: true });
  if (!["active", "pending", "halted", "pausing", "paused"].includes(status)) {
    return fail("There is no renewal to cancel.", 404);
  }
  try {
    await cancelRenewal(ctx.profile);
    return NextResponse.json({ cancelled: true });
  } catch (err) {
    console.error("Cancelling a subscription failed:", err);
    return fail("Your renewal could not be cancelled. Please try again, or write to our team.", 502);
  }
}
