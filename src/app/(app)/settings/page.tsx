"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  Clock,
  Crown,
  Download,
  Lock,
  LogOut,
  Palette,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { PwaInstallButton } from "@/components/pwa/PwaInstallControl";
import { THEME_PRESETS } from "@/lib/themes";
import type { TimeFormat } from "@/types/aurelia";

export default function SettingsPage() {
  const {
    profile,
    settings,
    theme,
    setTheme,
    tasks,
    boundaries,
    goals,
    goalSteps,
    habits,
    habitLogs,
    dailyCheckins,
    updateProfile,
    pushToast,
  } = useAurelia();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [fullName, setFullName] = useState(profile.full_name);
  const [timeFormat, setTimeFormat] = useState<TimeFormat>(profile.time_format);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    profile.notifications_enabled
  );
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await updateProfile({
      full_name: fullName.trim(),
      time_format: timeFormat,
      notifications_enabled: notificationsEnabled,
    });
    setSaving(false);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      account: {
        email: profile.email,
        full_name: profile.full_name,
        plan: profile.plan,
        theme: profile.theme_preference,
      },
      tasks,
      not_to_do_items: boundaries,
      goals,
      goal_steps: goalSteps,
      habits,
      habit_logs: habitLogs,
      daily_checkins: dailyCheckins,
    };
    downloadFile(
      JSON.stringify(payload, null, 2),
      `aurelia-export-${new Date().toISOString().slice(0, 10)}.json`,
      "application/json"
    );
    pushToast("Exported workspace backup (JSON)");
  };

  const handleExportCsv = () => {
    const header = [
      "id",
      "title",
      "scheduled_date",
      "start_time",
      "end_time",
      "category",
      "priority",
      "status",
      "content",
    ];
    const escapeCsv = (val: string) =>
      `"${val.replaceAll('"', '""').replaceAll("\n", " ")}"`;
    const rows = tasks.map((t) =>
      [
        t.id,
        escapeCsv(t.title),
        t.scheduled_date,
        t.start_time ?? "",
        t.end_time ?? "",
        escapeCsv(t.category),
        t.priority,
        t.status,
        escapeCsv(t.content),
      ].join(",")
    );
    downloadFile(
      [header.join(","), ...rows].join("\n"),
      `aurelia-tasks-${new Date().toISOString().slice(0, 10)}.csv`,
      "text/csv;charset=utf-8;"
    );
    pushToast("Exported tasks (CSV)");
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
          Preferences & Identity
        </p>
        <h1 className="font-editorial mt-1 text-4xl text-[var(--text-primary)] sm:text-5xl">
          Workspace <span className="italic">Settings</span>
        </h1>
      </div>

      {/* Profile & Preferences */}
      <form onSubmit={handleSaveProfile} className="surface-card space-y-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <User className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                Profile & Rhythm
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {profile.email}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            <Crown className="h-3.5 w-3.5" /> {profile.plan} Plan
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            Display Name
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>

          <div className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> Time Format
            </span>
            <div className="flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-1">
              {(["12h", "24h"] as TimeFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setTimeFormat(fmt)}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
                    timeFormat === fmt
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {fmt === "12h" ? "12-Hour (2:30 PM)" : "24-Hour (14:30)"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/45 px-4 py-3">
          <span className="flex items-center gap-3">
            <Bell className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Gentle Daily Reminders
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                Show end-of-day boundary check-in prompts and morning focus cues
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={notificationsEnabled}
            onChange={(e) => setNotificationsEnabled(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-primary)]"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-[var(--accent-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </form>

      {/* Theme Selector */}
      <section className="surface-card space-y-4 p-6">
        <div className="flex items-center gap-2.5">
          <Palette className="h-5 w-5 text-[var(--accent-primary)]" />
          <div>
            <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
              Aesthetic Atmosphere
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Choose the light, tone, and tactile contrast of your workspace.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {THEME_PRESETS.map((preset) => {
            const active = theme === preset.id;
            const disabled = preset.isPro && !settings.feature_pro_themes;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => void setTheme(preset.id)}
                className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 hover:bg-[var(--bg-hover)]"
                } ${disabled ? "cursor-not-allowed opacity-45" : ""}`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex -space-x-1.5">
                    {preset.swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="h-6 w-6 rounded-full border border-black/15 shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {preset.name}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {preset.tagline}
                    </p>
                  </div>
                </div>
                {disabled ? (
                  <Lock className="h-4 w-4 text-[var(--text-muted)]" />
                ) : active ? (
                  <Check className="h-4 w-4 text-[var(--accent-primary)]" />
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* Data Export */}
      <section className="surface-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
            Data Ownership & Export
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Download your complete schedule, notes, and Not-To-Do history
            anytime.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <Download className="h-3.5 w-3.5" /> Export Tasks CSV
          </button>
        </div>
      </section>

      <PwaInstallButton variant="card" />

      {/* Sign Out */}
      <section className="surface-card flex items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
            Session
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Signed in as {profile.email}
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await supabase.auth.signOut();
            router.push("/");
            router.refresh();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-[#C44F44]/30 px-4 py-2 text-xs font-semibold text-[#C44F44] transition hover:bg-[#C44F44]/10"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </section>
    </div>
  );
}
