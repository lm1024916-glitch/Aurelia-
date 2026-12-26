import { Matcher } from "@/lib/assistant/engine";
import { DEFAULT_ASSISTANT, mergeTopics } from "@/lib/assistant/merge";
import { createAdminClient } from "@/lib/supabase/admin";

export const MAX_CHATS_PER_USER_PER_DAY = 60;

/** Null when the server has no secret key, so the assistant cannot save a chat. */
export async function loadAssistant() {
  const admin = createAdminClient();
  if (!admin) return null;
  const [settings, taught] = await Promise.all([
    admin.from("support_assistant").select("enabled, name, welcome").eq("id", 1).maybeSingle(),
    admin
      .from("support_answers")
      .select("id, topic_id, question, examples, answer, enabled")
      .order("created_at")
      .limit(300),
  ]);
  if (settings.error || taught.error) {
    console.error("Assistant settings could not be read:", settings.error?.message ?? taught.error?.message);
    return null;
  }
  return {
    admin,
    settings: settings.data ?? DEFAULT_ASSISTANT,
    createMatcher: () => new Matcher(mergeTopics(taught.data)),
  };
}
