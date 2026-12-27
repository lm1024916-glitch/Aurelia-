"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Check, Lock, Palette } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getTodayKey, resolveNextEndTime, timeToMinutes } from "@/lib/date";
import {
  canUseTheme,
  isProAccount,
  resolveAllowedTheme,
} from "@/lib/plans";
import { THEME_PRESETS } from "@/lib/themes";
import { HEARD_FROM, OCCUPATIONS, STUDY_AREAS } from "@/lib/signupQuestions";
import { BrandMark } from "@/components/scenery/BrandMark";
import { LivingScene } from "@/components/scenery/LivingScene";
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

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [occupation, setOccupation] = useState("");
  const [studyFocus, setStudyFocus] = useState("");
  const [heardFrom, setHeardFrom] = useState("");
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
        ...(profile.age_check_ready
          ? {
              occupation: occupation || null,
              study_focus: studyFocus || null,
              heard_from: heardFrom || null,
            }
          : {}),
      })
      .eq("id", profile.id);

    setSaving(false);
    router.push("/today");
    router.refresh();
  };

  return (
    <div
      data-theme={selectedTheme}
      className="relative isolate flex min-h-dvh items-center justify-center px-4 pb-32 pt-8"
    >
      <LivingScene className="-z-10" height="clamp(14rem, 34vw, 26rem)" prop="cottage" />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card w-full max-w-2xl p-6 sm:p-9"
      >
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark size={38} />
            <span className="font-editorial text-2xl text-[var(--text-primary)]">
              {settings.app_title}
            </span>
          </div>

          <span className="tabular-time rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
            Step {step} of 3
          </span>
        </div>

        {step === 1 ? (
          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              setStep(2);
            }}
          >
            <div>
              <h1 className="font-editorial text-4xl text-[var(--text-primary)]">
                Tell us a little about you
              </h1>
              <p className="mt-1.5 text-[15px] text-[var(--text-secondary)]">
                Your answers help us improve {settings.app_title}. You can leave
                any of them empty.
              </p>
            </div>
            <ChoiceQuestion
              question="What do you do?"
              options={OCCUPATIONS}
              value={occupation}
              onChange={setOccupation}
            />
            <ChoiceQuestion
              question="What are you studying?"
              options={STUDY_AREAS}
              value={studyFocus}
              onChange={setStudyFocus}
            />
            <ChoiceQuestion
              question={`Where did you hear about ${settings.app_title}?`}
              options={HEARD_FROM}
              value={heardFrom}
              onChange={setHeardFrom}
            />
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="btn-bloom inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 text-sm font-semibold text-[var(--accent-primary-ink)]"
              >
                {occupation || studyFocus || heardFrom ? "Continue" : "Skip"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        ) : step === 2 ? (
          <div className="space-y-6">
            <div>
              <h1 className="font-editorial text-4xl text-[var(--text-primary)]">
                Pick the view from your window
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                This is the garden your days will grow in. You can move
                anytime.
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
                    aria-pressed={active}
                    className={`surface-interactive overflow-hidden rounded-[24px] border-[3px] bg-[var(--bg-surface)] text-left active:scale-[0.98] ${
                      active
                        ? "border-[var(--accent-primary)]"
                        : "border-[var(--bg-subtle)]"
                    } ${locked ? "cursor-not-allowed" : ""}`}
                  >
                    <span data-theme={preset.id} className="relative block h-28">
                      <LivingScene simple height="7rem" />
                      {(locked || active) && (
                        <span className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--accent-primary)]">
                          {locked ? (
                            <Lock className="h-4 w-4" />
                          ) : (
                            <Check className="h-4 w-4 stroke-[3]" />
                          )}
                        </span>
                      )}
                    </span>
                    <span className="block px-4 py-3">
                      <span className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
                        {preset.name}
                        {preset.isPro && (
                          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs text-[var(--accent-primary)]">
                            Pro
                          </span>
                        )}
                      </span>
                      <span className="block text-sm text-[var(--text-secondary)]">
                        {preset.tagline}
                      </span>
                    </span>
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

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-11 rounded-xl px-4 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="btn-bloom inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-primary-ink)]"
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
                Plant your first task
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
                  maxLength={300}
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
                    maxLength={300}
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
                onClick={() => setStep(2)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-bloom inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60"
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

function ChoiceQuestion({
  question,
  options,
  value,
  onChange,
}: {
  question: string;
  options: readonly string[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <fieldset>
      <legend className="text-base font-bold text-[var(--text-primary)]">
        {question}
      </legend>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map((option) => {
          const active = value === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(active ? "" : option)}
              className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold transition active:scale-[0.97] ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
