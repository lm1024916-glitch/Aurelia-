import { after, NextResponse } from "next/server";
import { getAccessState } from "@/lib/access";
import { getServerAppContext } from "@/lib/auth";
import { resolveSafeRequestOrigin } from "@/lib/authRedirect";
import { isProAccount } from "@/lib/plans";
import { cleanText, MAX_CHAT_MESSAGE } from "@/lib/support";
import { hideSecrets, readState, respond } from "@/lib/assistant/engine";
import { loadAssistant, MAX_CHATS_PER_USER_PER_DAY } from "@/lib/assistant/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { emailReportToOwner } from "@/lib/supportInbox";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const UNAVAILABLE = "The assistant isn't available. Please write to the team instead.";
const NOT_FOUND = "That chat was not found. Start a new one.";
const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  // The login is read first, on the server itself. Every database read that follows
  // goes out together, and so do the writes, because each round trip is a wait.
  const supabase = await createClient();
  const [{ data: login }, body] = await Promise.all([
    supabase.auth.getClaims(),
    request.json().catch(() => null) as Promise<Record<string, unknown> | null>,
  ]);
  const claimed = login?.claims.sub;
  if (!claimed) return fail("Please log in again.", 401);

  const safe = hideSecrets(cleanText(body?.message, MAX_CHAT_MESSAGE, true));
  const message = safe.text;
  if (!message) return fail("Write a message first.", 400);
  const known = typeof body?.threadId === "string" ? body.threadId : "";
  if (known && !UUID.test(known)) return fail(NOT_FOUND, 404);

  const admin = createAdminClient();
  if (!admin) return fail(UNAVAILABLE, 503);
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const [ctx, assistant, mine, existing] = await Promise.all([
    getServerAppContext(),
    loadAssistant(admin),
    admin
      .from("support_messages")
      .select("id, support_threads!inner(source)", { count: "exact", head: true })
      .eq("user_id", claimed)
      .eq("role", "user")
      .eq("support_threads.source", "assistant")
      .gte("created_at", since),
    known
      ? admin
          .from("support_threads")
          .select("id, status, assistant_state")
          .eq("id", known)
          .eq("user_id", claimed)
          .eq("source", "assistant")
          .maybeSingle()
      : { data: null },
  ]);

  const { userId, profile, settings, isSuperAdmin } = ctx;
  if (!profile || userId !== claimed) return fail("Please log in again.", 401);
  if (profile.status !== "active" || getAccessState(profile, isSuperAdmin) !== "ok") {
    return fail("This account can't use support chat.", 403);
  }
  if (!assistant?.settings.enabled) return fail(UNAVAILABLE, 503);
  if (mine.error) {
    console.error("Support chat limits could not be read:", mine.error.message);
    return fail(UNAVAILABLE, 503);
  }
  if ((mine.count ?? 0) >= MAX_CHATS_PER_USER_PER_DAY) {
    return fail("You've reached today's chat limit. You can still write to the team.", 429);
  }
  if (known && !existing.data) return fail(NOT_FOUND, 404);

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

  const threadId = known || crypto.randomUUID();
  const thread = {
    assistant_state: { ...turn.state },
    ...(turn.report ? { ...turn.report, status: "open", updated_at: new Date().toISOString() } : {}),
  };
  const saveMessages = () =>
    admin
      .from("support_messages")
      .insert([
        { thread_id: threadId, user_id: userId, role: "user", body: message },
        { thread_id: threadId, user_id: userId, role: "assistant", body: reply },
      ])
      .select("id, role, body, created_at");
  const saveThread = () =>
    known
      ? admin.from("support_threads").update(thread).eq("id", known)
      : admin.from("support_threads").insert({
          id: threadId,
          user_id: userId,
          source: "assistant",
          status: "chat",
          subject: cleanText(message, 80),
          ...thread,
        });

  // A message needs its chat to exist, so only the first one has to wait.
  let chat: Awaited<ReturnType<typeof saveThread>>;
  let messages: Awaited<ReturnType<typeof saveMessages>>;
  if (known) {
    [chat, messages] = await Promise.all([saveThread(), saveMessages()]);
  } else {
    chat = await saveThread();
    if (chat.error) {
      console.error("Support chat could not be started:", chat.error.message);
      return fail("The chat could not be started. Please try again.", 500);
    }
    messages = await saveMessages();
  }
  const saved = messages.data?.find((m) => m.role === "assistant");
  if (messages.error || !saved) {
    console.error("Support chat could not be saved:", messages.error?.message);
    return fail("Your message was not sent. Please try again.", 500);
  }

  const before = existing.data?.status ?? "chat";
  const answer = {
    threadId,
    message: saved,
    choices: turn.choices,
    link: turn.link,
    /** It asked for details, so the next message is meant for the team. */
    asking: turn.state.step === "describe" || turn.state.step === "device",
    state: turn.state,
  };
  if (chat.error) {
    console.error("Support chat could not be updated:", chat.error.message);
    return NextResponse.json({
      ...answer,
      reported: before !== "chat",
      warning: turn.report ? "Your report was not saved. Please write to the team." : undefined,
    });
  }
  // One email per chat, except that a safety concern is always sent.
  if (turn.report && (before === "chat" || turn.report.category === "safety")) {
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
  return NextResponse.json({ ...answer, reported: Boolean(turn.report) || before !== "chat" });
}
