import { NextResponse } from "next/server";
import { readState } from "@/lib/assistant/engine";
import { TOPICS } from "@/lib/assistant/knowledge";
import { currentSettings, DEFAULT_ASSISTANT } from "@/lib/assistant/settings";
import { getServerAppContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cleanText } from "@/lib/support";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_ANSWERS = 300;
const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

async function isAdmin() {
  const ctx = await getServerAppContext();
  return Boolean(ctx.userId && ctx.isSuperAdmin);
}

export async function GET() {
  if (!(await isAdmin())) return fail("Forbidden", 403);
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [settings, answers, chats] = await Promise.all([
    supabase.from("support_assistant").select("enabled, name, welcome").eq("id", 1).maybeSingle(),
    supabase
      .from("support_answers")
      .select("id, topic_id, question, examples, answer, enabled")
      .order("created_at")
      .limit(MAX_ANSWERS),
    supabase
      .from("support_threads")
      .select("assistant_state")
      .eq("source", "assistant")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);
  const error = settings.error ?? answers.error ?? chats.error;
  if (error) {
    console.error("Assistant panel could not be loaded:", error.message);
    return fail("The assistant could not be loaded.", 500);
  }
  const states = (chats.data ?? []).map((c) => readState(c.assistant_state));
  return NextResponse.json({
    settings: currentSettings(settings.data ?? DEFAULT_ASSISTANT),
    answers: answers.data ?? [],
    stats: {
      chats: states.length,
      solved: states.filter((s) => s.outcome === "solved").length,
      reported: states.filter((s) => s.outcome === "reported").length,
    },
    missed: [...new Set(states.flatMap((s) => s.missed ?? []))].slice(0, 100),
  });
}

/** Saves the settings, or one answer. */
export async function POST(request: Request) {
  if (!(await isAdmin())) return fail("Forbidden", 403);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const supabase = await createClient();
  const updated_at = new Date().toISOString();

  if (body?.settings && typeof body.settings === "object") {
    const input = body.settings as Record<string, unknown>;
    const name = cleanText(input.name, 40);
    const welcome = cleanText(input.welcome, 400, true);
    if (!name || !welcome) return fail("Give the assistant a name and a welcome message.", 400);
    const { error } = await supabase
      .from("support_assistant")
      .upsert({ id: 1, enabled: input.enabled !== false, name, welcome, updated_at });
    if (error) return fail("The settings were not saved. Please try again.", 500);
    return NextResponse.json({ ok: true });
  }

  const question = cleanText(body?.question, 120);
  const answer = cleanText(body?.answer, 1500, true);
  if (question.length < 3) return fail("Write the question.", 400);
  if (answer.length < 2) return fail("Write the answer.", 400);
  const topic_id = TOPICS.find((t) => t.id === body?.topic_id)?.id ?? null;
  const row = {
    topic_id,
    question,
    answer,
    examples: cleanText(body?.examples, 2000, true),
    enabled: body?.enabled !== false,
    updated_at,
  };
  const id = typeof body?.id === "string" && UUID.test(body.id) ? body.id : null;
  if (!id) {
    const { count } = await supabase
      .from("support_answers")
      .select("id", { count: "exact", head: true });
    if ((count ?? 0) >= MAX_ANSWERS) return fail(`The assistant can hold ${MAX_ANSWERS} answers. Delete one first.`, 400);
  }
  const { error } = id
    ? await supabase.from("support_answers").update(row).eq("id", id)
    : topic_id
    ? await supabase.from("support_answers").upsert(row, { onConflict: "topic_id" })
    : await supabase.from("support_answers").insert(row);
  if (error) {
    console.error("Assistant answer could not be saved:", error.message);
    return fail("The answer was not saved. Please try again.", 500);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return fail("Forbidden", 403);
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  if (typeof body?.id !== "string" || !UUID.test(body.id)) return fail("That answer was not found.", 404);
  const supabase = await createClient();
  const { error } = await supabase.from("support_answers").delete().eq("id", body.id);
  if (error) return fail("The answer was not deleted. Please try again.", 500);
  return NextResponse.json({ ok: true });
}
