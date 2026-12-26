import { after, NextResponse } from "next/server";
import { getAccessState } from "@/lib/access";
import { getServerAppContext } from "@/lib/auth";
import { resolveSafeRequestOrigin } from "@/lib/authRedirect";
import { isProAccount } from "@/lib/plans";
import { cleanText, MAX_CHAT_MESSAGE } from "@/lib/support";
import { hideSecrets, readState, respond } from "@/lib/assistant/engine";
import { loadAssistant, MAX_CHATS_PER_USER_PER_DAY } from "@/lib/assistant/server";
import { emailReportToOwner } from "@/lib/supportInbox";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) return fail("Please log in again.", 401);
  const { userId, profile, settings, isSuperAdmin } = ctx;
  if (profile.status !== "active" || getAccessState(profile, isSuperAdmin) !== "ok") {
    return fail("This account can't use support chat.", 403);
  }
  const assistant = await loadAssistant();
  if (!assistant?.settings.enabled) {
    return fail("The assistant isn't available. Please write to the team instead.", 503);
  }

  const { admin } = assistant;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const safe = hideSecrets(cleanText(body?.message, MAX_CHAT_MESSAGE, true));
  const message = safe.text;
  if (!message) return fail("Write a message first.", 400);
  let threadId = typeof body?.threadId === "string" ? body.threadId : "";

  const since = new Date(Date.now() - 86_400_000).toISOString();
  const [mine, existing] = await Promise.all([
    admin
      .from("support_messages")
      .select("id, support_threads!inner(source)", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("role", "user")
      .eq("support_threads.source", "assistant")
      .gte("created_at", since),
    threadId && UUID.test(threadId)
      ? admin
          .from("support_threads")
          .select("id, status, assistant_state")
          .eq("id", threadId)
          .eq("user_id", userId)
          .eq("source", "assistant")
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (mine.error) {
    console.error("Support chat limits could not be read:", mine.error.message);
    return fail("The assistant isn't available. Please write to the team instead.", 503);
  }
  if ((mine.count ?? 0) >= MAX_CHATS_PER_USER_PER_DAY) {
    return fail("You've reached today's chat limit. You can still write to the team.", 429);
  }
  if (threadId && !existing.data) return fail("That chat was not found. Start a new one.", 404);
  let status = existing.data?.status ?? "chat";
  if (!threadId) {
    const { data: thread, error } = await admin
      .from("support_threads")
      .insert({
        user_id: userId,
        source: "assistant",
        status: "chat",
        subject: cleanText(message, 80),
      })
      .select("id")
      .single();
    if (error || !thread) {
      console.error("Support chat could not be started:", error?.message);
      return fail("The chat could not be started. Please try again.", 500);
    }
    threadId = thread.id;
  }

  const { error: saveError } = await admin
    .from("support_messages")
    .insert({ thread_id: threadId, user_id: userId, role: "user", body: message });
  if (saveError) {
    console.error("Support chat message could not be saved:", saveError.message);
    return fail("Your message was not sent. Please try again.", 500);
  }

  const turn = respond({
    message,
    state: readState(existing.data?.assistant_state),
    matcher: assistant.createMatcher(),
    ctx: {
      appTitle: settings.app_title,
      isPro: isProAccount(profile, isSuperAdmin),
      renewsOn: profile.stripe_current_period_end
        ? new Date(profile.stripe_current_period_end).toLocaleDateString("en-US", {
            dateStyle: "long",
            timeZone: "UTC",
          })
        : null,
    },
  });
  const reply = safe.found
    ? `I hid the private number or password in your message. Please never share those with anyone, and change the password if it is a real one.\n\n${turn.reply}`
    : turn.reply;

  const { data: saved, error: replyError } = await admin
    .from("support_messages")
    .insert({ thread_id: threadId, user_id: userId, role: "assistant", body: reply })
    .select("id, role, body, created_at")
    .single();
  if (replyError || !saved) {
    console.error("Assistant reply could not be saved:", replyError?.message);
    return fail("The assistant could not answer. Please try again.", 500);
  }

  // One email per chat, except that a safety concern is always sent.
  const tellOwner = status === "chat" || turn.report?.category === "safety";
  const { error: stateError } = await admin
    .from("support_threads")
    .update({
      assistant_state: { ...turn.state },
      ...(turn.report ? { ...turn.report, status: "open", updated_at: new Date().toISOString() } : {}),
    })
    .eq("id", threadId);
  const answer = { threadId, message: saved, choices: turn.choices, link: turn.link };
  if (stateError) {
    console.error("Support chat could not be updated:", stateError.message);
    return NextResponse.json({
      ...answer,
      reported: status !== "chat",
      warning: turn.report ? "Your report was not saved. Please write to the team." : undefined,
    });
  }
  if (turn.report) status = "open";
  if (turn.report && tellOwner) {
    const report = turn.report;
    const origin = resolveSafeRequestOrigin(request);
    after(() =>
      emailReportToOwner({
        appTitle: settings.app_title,
        origin,
        from: { name: profile.full_name, email: profile.email, plan: profile.plan },
        category: report.category,
        subject: report.subject,
        body: report.summary,
        urgent: report.urgent,
        byAssistant: true,
      })
    );
  }
  return NextResponse.json({ ...answer, reported: status !== "chat" });
}
