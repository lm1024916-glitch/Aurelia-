"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Check, Lock, Palette, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getTodayKey, resolveNextEndTime, timeToMinutes } from "@/lib/date";
import {
  canUseTheme,
  isProAccount,
  resolveAllowedTheme,
} from "@/lib/plans";
import { THEME_PRESETS } from "@/lib/themes";
import type { AppSettings, ThemeId, UserProfile } from "@/types/aurelia";

export function OnboardingClient({
  profile,
  settings,
}: {
  profile: UserProfile;
  settings: AppSettings;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [step, setStep] = useState<1 | 2>(1);
  const userIsPro = isProAccount(profile);
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>(() =>
    resolveAllowedTheme(profile.theme_preference, profile, settings)
  );
  const [taskTitle, setTaskTitle] = useState(
    "Review my top 3 priorities for today"
  );
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [category, setCategory] = useState("Deep Focus");
  const [boundaryRule, setBoundaryRule] = useState(
    "No doomscrolling before 10:00 AM"
  );
  const [saving, setSaving] = useState(false);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [proNotice, setProNotice] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", selectedTheme);
  }, [selectedTheme]);

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (taskTitle.trim() && startTime && endTime) {
      const startMins = timeToMinutes(startTime);
      const endMins = timeToMinutes(endTime);
      if (startMins !== null && endMins !== null && endMins <= startMins) {
        setTimeError("End time must be after start time.");
        return;
      }
    }
    setTimeError(null);
    setSaving(true);
    const todayKey = getTodayKey();

    if (taskTitle.trim()) {
      await supabase.from("tasks").insert({
        user_id: profile.id,
        title: taskTitle.trim(),
        content: "Added during initial Aurelia setup.",
        scheduled_date: todayKey,
        start_time: startTime || null,
        end_time: endTime || null,
        category,
        color_label: "terracotta",
        priority: "high",
        status: "scheduled",
      });
    }

    if (boundaryRule.trim() && settings.feature_not_to_do) {
      await supabase.from("not_to_do_items").insert({
        user_id: profile.id,
        rule_text: boundaryRule.trim(),
        category: "Focus",
        is_recurring: true,
        date: todayKey,
      });
    }

    const allowedTheme = resolveAllowedTheme(selectedTheme, profile, settings);

    await supabase
      .from("users")
      .update({
        theme_preference: allowedTheme,
        onboarding_completed: true,
      })
      .eq("id", profile.id);

    setSaving(false);
    router.push("/today");
    router.refresh();
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card w-full max-w-2xl p-6 sm:p-9"
      >
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="font-editorial text-2xl text-[var(--text-primary)]">
              {settings.app_title}
            </span>
          </div>

          <span className="tabular-time rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
            Step {step} of 2
          </span>
        </div>

        {step === 1 ? (
          <div className="space-y-6">
            <div>
              <h1 className="font-editorial text-4xl text-[var(--text-primary)]">
                Choose your <span className="italic">atmosphere</span>
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Pick the aesthetic preset that feels calmest to work in. You can
                switch anytime.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {THEME_PRESETS.map((preset) => {
                const active = selectedTheme === preset.id;
                const check = canUseTheme(preset.id, profile, settings);
                const locked = !check.allowed;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-disabled={locked}
                    onClick={() => {
                      if (locked) {
                        setProNotice(
                          check.reason === "admin_paused"
                            ? "Pro themes are currently paused by the administrator."
                            : `${preset.name} requires Aurelia Pro. Essential includes Warm Linen & Minimalist Snow.`
                        );
                        return;
                      }
                      setProNotice(null);
                      setSelectedTheme(preset.id);
                    }}
                    className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 hover:bg-[var(--bg-hover)]"
                    } ${locked ? "cursor-not-allowed opacity-55" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex -space-x-1.5">
                        {preset.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-5 w-5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            {preset.name}
                          </p>
                          {preset.isPro && (
                            <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                              Pro
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {preset.tagline}
                        </p>
                      </div>
                    </div>
                    {locked ? (
                      <Lock className="h-4 w-4 text-[var(--text-muted)]" />
                    ) : active ? (
                      <Check className="h-4 w-4 text-[var(--accent-primary)]" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {proNotice ? (
              <p className="rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--text-primary)]">
                {proNotice}
              </p>
            ) : !userIsPro ? (
              <p className="text-xs text-[var(--text-muted)]">
                Essential includes Warm Linen &amp; Minimalist Snow. Aurelia Pro
                unlocks Midnight Obsidian &amp; Botanical Mist.
              </p>
            ) : null}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-primary-ink)] shadow-xs"
              >
                <Palette className="h-4 w-4" /> Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleFinish} className="space-y-6">
            <div>
              <h1 className="font-editorial text-4xl text-[var(--text-primary)]">
                Set today&apos;s <span className="italic">first rhythm</span>
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Add one intentional task for today and one boundary to protect
                your energy.
              </p>
            </div>

            <div className="space-y-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-4">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                First Today Task
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                  Start Time
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartTime(nextStart);
                      setEndTime((prev) => resolveNextEndTime(nextStart, prev));
                      setTimeError(null);
                    }}
                    className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                  End Time
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => {
                      setEndTime(e.target.value);
                      setTimeError(null);
                    }}
                    className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                  Category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    <option>Deep Focus</option>
                    <option>Work</option>
                    <option>Personal</option>
                    <option>Health</option>
                    <option>Study</option>
                  </select>
                </label>
              </div>
            </div>

            {settings.feature_not_to_do && (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-4">
                <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  First Not-To-Do Boundary (Recurring)
                  <input
                    type="text"
                    value={boundaryRule}
                    onChange={(e) => setBoundaryRule(e.target.value)}
                    placeholder="What will you refuse to do today?"
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </label>
              </div>
            )}

            {timeError && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                {timeError}
              </p>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-primary-ink)] shadow-xs disabled:opacity-60"
              >
                {saving ? "Entering Workspace..." : `Enter ${settings.app_title}`}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
