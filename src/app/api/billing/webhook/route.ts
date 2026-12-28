import { NextResponse } from "next/server";
import {
  isRazorpayConfigured,
  isRazorpayWebhookConfigured,
  isWebhookSigned,
  ownerOf,
  saveSubscription,
  stopOrphan,
} from "@/lib/razorpay";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Razorpay calls this when a subscription changes. The message only says which one
 * and whose: its state is asked for again, so old and repeated messages do no harm.
 */
export async function POST(request: Request) {
  if (!isRazorpayConfigured() || !isRazorpayWebhookConfigured() || !createAdminClient()) {
    return NextResponse.json({ error: "Payments are not set up." }, { status: 503 });
  }
  const rawBody = await request.text();
  if (!isWebhookSigned(rawBody, request.headers.get("x-razorpay-signature") ?? "")) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      payload?: { subscription?: { entity?: { id: string; notes: Record<string, string> } } };
    };
    const sub = event.payload?.subscription?.entity;
    // The same Razorpay account may also take payments for something else.
    const owner = sub ? ownerOf(sub) : null;
    if (sub && owner && (await saveSubscription(sub.id, owner)) === "no_account") {
      await stopOrphan(sub.id);
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    // Razorpay sends it again later.
    console.error("Razorpay webhook failed:", err);
    return NextResponse.json({ error: "Please send this again." }, { status: 500 });
  }
}
