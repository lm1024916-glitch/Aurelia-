import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const ALLOWED_THEMES = new Set([
  "warm-linen",
  "midnight-obsidian",
  "botanical-mist",
  "minimalist-snow",
]);
const ALLOWED_TONES = new Set(["warm", "info", "alert"]);
const SAFE_EMAIL_REGEX = /^[^\s@<>?&"'\\]+@[^\s@<>?&"'\\]+\.[^\s@<>?&"'\\]+$/;

export async function PATCH(request: Request) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.isSuperAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const updates: Database["public"]["Tables"]["app_settings"]["Update"] = {};

  if (typeof body.app_title === "string") {
    const cleanTitle = body.app_title.replace(/[<>]/g, "").trim().slice(0, 48);
    if (cleanTitle.length > 0) {
      updates.app_title = cleanTitle;
    }
  }
  if (
    typeof body.default_theme === "string" &&
    ALLOWED_THEMES.has(body.default_theme)
  ) {
    updates.default_theme = body.default_theme;
  }
  if (typeof body.support_email === "string" && body.support_email.trim()) {
    const cleanEmail = body.support_email.trim().slice(0, 120);
    if (!SAFE_EMAIL_REGEX.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Invalid support email format" },
        { status: 400 }
      );
    }
    updates.support_email = cleanEmail;
  }
  if (typeof body.announcement_enabled === "boolean") {
    updates.announcement_enabled = body.announcement_enabled;
  }
  if (typeof body.announcement_text === "string") {
    updates.announcement_text = body.announcement_text
      .replace(/[<>]/g, "")
      .trim()
      .slice(0, 280);
  }
  if (
    typeof body.announcement_tone === "string" &&
    ALLOWED_TONES.has(body.announcement_tone)
  ) {
    updates.announcement_tone = body.announcement_tone;
  }
  if (typeof body.feature_not_to_do === "boolean") {
    updates.feature_not_to_do = body.feature_not_to_do;
  }
  if (typeof body.feature_goals_habits === "boolean") {
    updates.feature_goals_habits = body.feature_goals_habits;
  }
  if (typeof body.feature_pro_themes === "boolean") {
    updates.feature_pro_themes = body.feature_pro_themes;
  }
  if (typeof body.feature_signups_enabled === "boolean") {
    updates.feature_signups_enabled = body.feature_signups_enabled;
  }
  if (typeof body.waitlist_mode === "boolean") {
    updates.waitlist_mode = body.waitlist_mode;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid settings provided" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("app_settings")
    .update(updates)
    .eq("id", 1)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ settings: data });
}
