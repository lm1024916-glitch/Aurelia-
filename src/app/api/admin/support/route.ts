import { after, NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { resolveSafeRequestOrigin } from "@/lib/authRedirect";
import { getLegalOperator } from "@/lib/legal";
import { isMailConfigured, sendMail } from "@/lib/mailer";
import {
  canBuyPro,
  isRazorpayConfigured,
  isRazorpayTestMode,
  isRazorpayWebhookConfigured,
} from "@/lib/razorpay";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { cleanText, MAX_FORM_MESSAGE } from "@/lib/support";

const DEFAULT_SUPPORT_EMAIL = "hello@aurelia.app";

export async function GET() {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("support_threads")
    .select(
      "id, source, category, subject, summary, urgent, status, created_at, updated_at, user:users(full_name, email, plan), messages:support_messages(id, role, body, created_at)"
    )
    .neq("status", "chat")
    .order("updated_at", { ascending: false })
    .order("id", { referencedTable: "support_messages", ascending: true })
    .limit(100);
  if (error) console.error("Support inbox could not be loaded:", error.message);

  const operator = getLegalOperator();
  const realKey = isRazorpayConfigured() && !isRazorpayTestMode();
  return NextResponse.json({
    ready: !error,
    threads: data ?? [],
    // Only whether each one is set. The values never leave the server.
    setup: [
      { id: "secret", done: Boolean(createAdminClient()), name: "SUPABASE_SECRET_KEY", label: "Parent permission and the support assistant" },
      { id: "email", done: isMailConfigured(), name: "SMTP_USER and SMTP_PASS", label: "Emails to parents, users and you" },
      { id: "razorpay", done: realKey && isRazorpayWebhookConfigured(), name: "RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET", label: isRazorpayConfigured() && isRazorpayTestMode() ? "Pro payments (test key now: only you can open the payment page)" : "Pro payments" },
      { id: "sales", done: !realKey || canBuyPro(false), name: "RAZORPAY_LIVE_PAYMENTS, with the value on", label: "Real payments (off now: nobody can buy Pro)" },
      { id: "legal", done: Object.values(operator).every(Boolean), name: "LEGAL_OPERATOR_NAME, LEGAL_OPERATOR_ADDRESS, LEGAL_OPERATOR_PHONE, LEGAL_GRIEVANCE_OFFICER and LEGAL_GOVERNING_LAW", label: "Your business details on the contact page, in the Privacy Policy and in the Terms" },
      { id: "inbox", done: ctx.settings.support_email !== DEFAULT_SUPPORT_EMAIL, name: "Support Contact Email, below", label: "A support address that you can open" },
    ],
  });
}

/** Reply to a report, or change its status. */
export async function POST(request: Request) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const threadId = typeof body?.threadId === "string" ? body.threadId : "";
  const reply = cleanText(body?.reply, MAX_FORM_MESSAGE, true);
  const status = body?.status === "resolved" || body?.status === "open" ? body.status : null;
  if (!threadId || (!reply && !status)) {
    return NextResponse.json({ error: "Write a reply first." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: thread } = await supabase
    .from("support_threads")
    .select("id, user_id, subject, user:users(email, full_name)")
    .eq("id", threadId)
    .maybeSingle();
  if (!thread) {
    return NextResponse.json({ error: "That report was not found." }, { status: 404 });
  }

  let emailing = false;
  if (reply) {
    const { error } = await supabase
      .from("support_messages")
      .insert({ thread_id: threadId, user_id: thread.user_id, role: "team", body: reply });
    if (error) {
      return NextResponse.json({ error: "The reply was not saved." }, { status: 500 });
    }
    const to = thread.user?.email;
    emailing = Boolean(to) && isMailConfigured();
    if (to && emailing) {
      const app = ctx.settings.app_title;
      const origin = resolveSafeRequestOrigin(request);
      after(() =>
        sendMail({
          to,
          fromName: `${app} Support`,
          subject: `Re: ${thread.subject}`,
          text: `Hello ${thread.user?.full_name || "there"},\n\nThe ${app} team replied to your message:\n\n${reply}`,
          button: { label: "Open the conversation", url: `${origin}/support` },
        })
      );
    }
  }
  if (status) {
    const { error } = await supabase
      .from("support_threads")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", threadId);
    if (error) {
      return NextResponse.json({ error: "The status was not changed." }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true, emailing });
}
