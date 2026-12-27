import { after, NextResponse } from "next/server";
import { getAccessState } from "@/lib/access";
import { getServerAppContext } from "@/lib/auth";
import { resolveSafeRequestOrigin } from "@/lib/authRedirect";
import { createClient } from "@/lib/supabase/server";
import {
  cleanText,
  MAX_FORM_MESSAGE,
  MAX_SUBJECT,
  resolveCategory,
} from "@/lib/support";
import { loadAssistant } from "@/lib/assistant/server";
import { emailReportToOwner } from "@/lib/supportInbox";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function requireMember() {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) return null;
  if (ctx.profile.status !== "active") return null;
  if (getAccessState(ctx.profile, ctx.isSuperAdmin) !== "ok") return null;
  return { userId: ctx.userId, profile: ctx.profile, settings: ctx.settings, isSuperAdmin: ctx.isSuperAdmin };
}

export async function GET(request: Request) {
  // The main assistant needs only what the support assistant knows.
  const brief = new URL(request.url).searchParams.has("brief");
  const [member, assistant] = await Promise.all([requireMember(), loadAssistant()]);
  if (!member) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const about = assistant?.settings.enabled
    ? { name: assistant.settings.name, welcome: assistant.settings.welcome, taught: assistant.taught }
    : null;
  if (brief) return NextResponse.json({ assistant: about });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("support_threads")
    .select(
      "id, source, category, subject, summary, urgent, status, created_at, updated_at, messages:support_messages(id, role, body, created_at)"
    )
    .eq("user_id", member.userId)
    .order("updated_at", { ascending: false })
    .order("id", { referencedTable: "support_messages", ascending: true })
    .limit(30);
  if (error) {
    console.error("Support messages could not be loaded:", error.message);
    return NextResponse.json({ error: "Could not load your messages." }, { status: 500 });
  }
  return NextResponse.json({ assistant: about, threads: data ?? [] });
}

/** A new message to the team, or a follow-up when threadId is given. */
export async function POST(request: Request) {
  const member = await requireMember();
  if (!member) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const message = cleanText(body?.message, MAX_FORM_MESSAGE, true);
  if (message.length < 2) {
    return NextResponse.json({ error: "Write a message first." }, { status: 400 });
  }

  const supabase = await createClient();
  const { profile, settings, userId } = member;
  let threadId = typeof body?.threadId === "string" ? body.threadId : "";
  const followUp = Boolean(threadId);
  let category: string = resolveCategory(body?.category);
  let subject = cleanText(body?.subject, MAX_SUBJECT);

  if (followUp) {
    const { data: thread } = UUID.test(threadId)
      ? await supabase
          .from("support_threads")
          .select("id, subject, category, status")
          .eq("id", threadId)
          .eq("user_id", userId)
          .neq("status", "chat")
          .maybeSingle()
      : { data: null };
    if (!thread) {
      return NextResponse.json({ error: "That conversation was not found." }, { status: 404 });
    }
    category = thread.category;
    subject = thread.subject;
  } else {
    if (!subject) subject = cleanText(message, 80);
    const { data: thread, error } = await supabase
      .from("support_threads")
      .insert({ user_id: userId, category, subject, source: "form", status: "open" })
      .select("id")
      .single();
    if (error || !thread) return writeError(error?.message, settings.support_email);
    threadId = thread.id;
  }

  const { error } = await supabase
    .from("support_messages")
    .insert({ thread_id: threadId, user_id: userId, role: "user", body: message });
  if (error) return writeError(error.message, settings.support_email);

  const origin = resolveSafeRequestOrigin(request);
  after(() =>
    emailReportToOwner({
      appTitle: settings.app_title,
      origin,
      from: { name: profile.full_name, email: profile.email, plan: profile.plan },
      category,
      subject: followUp ? `Re: ${subject}` : subject,
      body: message,
      urgent: category === "safety",
      byAssistant: false,
    })
  );
  return NextResponse.json({ threadId });
}

function writeError(message: string | undefined, supportEmail: string) {
  if (message?.includes("Daily support limit")) {
    return NextResponse.json(
      { error: "You've sent a lot of messages today. Please try again tomorrow." },
      { status: 429 }
    );
  }
  console.error("Support message could not be saved:", message);
  return NextResponse.json(
    { error: `Your message was not sent. Please try again, or email ${supportEmail}.` },
    { status: 500 }
  );
}
