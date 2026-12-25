"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  Check,
  Clock,
  Crown,
  Download,
  Lock,
  LogOut,
  Music2,
  Palette,
  Play,
  Square,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { PwaInstallButton } from "@/components/pwa/PwaInstallControl";
import { PlanStatusCard } from "@/components/wellbeing/PlanStatusCard";
import { requestBrowserNotificationPermission } from "@/lib/notifications";
import {
  getLastActiveReminderSong,
  getReminderSongLabel,
  REMINDER_SONG_DURATION_SEC,
  REMINDER_SONG_OPTIONS,
} from "@/lib/reminderMelody";
import { canUseTheme } from "@/lib/plans";
import { THEME_PRESETS } from "@/lib/themes";
import {
  resolveReminderSongId,
  type ReminderSongId,
  type TimeFormat,
} from "@/types/aurelia";

export default function SettingsPage() {
  const {
    profile,
    settings,
    isPro,
    isSuperAdmin,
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
    notifyTaskEvent,
    reminderPlayback,
    previewReminderSong,
    stopReminderSong,
    triggerTaskReminder,
    setReminderSong,
    uploadCustomReminderSong,
    clearCustomReminderSong,
  } = useAurelia();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const customSongInputRef = React.useRef<HTMLInputElement | null>(null);
  const activeReminderSong = resolveReminderSongId(profile.reminder_song);

  const [fullName, setFullName] = useState(profile.full_name);
  const [timeFormat, setTimeFormat] = useState<TimeFormat>(profile.time_format);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    profile.notifications_enabled
  );
  const [browserPermission, setBrowserPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const [saving, setSaving] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setBrowserPermission("unsupported");
      return;
    }
    setBrowserPermission(Notification.permission);
  }, []);

  const handleEnableBrowserAlerts = async () => {
    const result = await requestBrowserNotificationPermission();
    setBrowserPermission(result);
    if (result === "granted") {
      if (!notificationsEnabled) {
        setNotificationsEnabled(true);
        await updateProfile({ notifications_enabled: true });
      }
      notifyTaskEvent({
        kind: "start",
        title: "Desktop & Mobile Alerts Active",
        message: "You will hear a chime and get pop-ups when tasks start or finish.",
      });
    } else if (result === "denied") {
      pushToast(
        "Browser notifications are blocked in site permissions — in-app pop-ups & chimes remain active.",
        "info"
      );
    }
  };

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
    if (!isPro) {
      pushToast("Workspace JSON & CSV exports require Aurelia Pro.", "info");
      return;
    }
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
    if (!isPro) {
      pushToast("Workspace JSON & CSV exports require Aurelia Pro.", "info");
      return;
    }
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
            <Crown className="h-3.5 w-3.5" />{" "}
            {isPro ? "Aurelia Pro" : "Essential (Free)"}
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

        <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/45 p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="flex items-center gap-3">
              <Bell className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>
                <span className="block text-sm font-medium text-[var(--text-primary)]">
                  Task Alerts, Sound Chimes &amp; Pop-Ups
                </span>
                <span className="text-xs text-[var(--text-secondary)]">
                  Play chime sounds and show pop-up alerts on starting, completing,
                  and scheduled task times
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

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
            <span className="text-[var(--text-muted)]">
              OS / Browser Pop-Ups:{" "}
              <strong className="text-[var(--text-primary)]">
                {browserPermission === "granted"
                  ? "Enabled"
                  : browserPermission === "denied"
                  ? "Blocked in Browser"
                  : browserPermission === "unsupported"
                  ? "In-App Only"
                  : "Not Requested"}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {browserPermission !== "granted" &&
                browserPermission !== "unsupported" && (
                  <button
                    type="button"
                    onClick={() => void handleEnableBrowserAlerts()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
                  >
                    <BellRing className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Enable OS Alerts
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => triggerTaskReminder(null, "30-second sweet melody check")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 font-semibold text-[var(--accent-primary)] transition hover:opacity-90"
                >
                  <Volume2 className="h-3.5 w-3.5" /> Test 30s Reminder
                </button>
              </div>
            </div>
          </div>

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

      {/* 30-Second Sweet Reminder Song Selector */}
      <section id="reminder-song" className="surface-card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Music2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                Task Reminder Melody (~30 Seconds)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Active song:{" "}
                <strong className="text-[var(--text-primary)]">
                  {getReminderSongLabel(
                    activeReminderSong,
                    reminderPlayback.customSongName
                  )}
                </strong>{" "}
                — pick any sweet melody or upload a song of your choice.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {reminderPlayback.isPlaying && (
              <button
                type="button"
                onClick={stopReminderSong}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary)] transition hover:opacity-90"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop (0:
                {String(reminderPlayback.elapsedSeconds).padStart(2, "0")} / 0:
                {REMINDER_SONG_DURATION_SEC})
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (activeReminderSong === "off") {
                  void setReminderSong(getLastActiveReminderSong());
                } else {
                  void setReminderSong("off");
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                activeReminderSong === "off"
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[#C44F44]/40 hover:text-[#C44F44]"
              }`}
            >
              {activeReminderSong === "off" ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" /> Turn On Reminder Song
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" /> Turn Off Song
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {REMINDER_SONG_OPTIONS.filter((opt) => opt.id !== "custom").map(
            (opt) => {
              const selected = activeReminderSong === opt.id;
              const isOffCard = opt.id === "off";
              const isPlayingThis =
                !isOffCard &&
                reminderPlayback.isPlaying &&
                reminderPlayback.resolvedSongId === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                    selected
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void setReminderSong(opt.id as ReminderSongId)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {opt.label}
                      </span>
                      <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                        {opt.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {opt.tagline}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {isOffCard ? (
                      <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                        <VolumeX className="h-3 w-3" /> Muted
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (isPlayingThis) {
                            stopReminderSong();
                          } else {
                            previewReminderSong(opt.id, `Preview · ${opt.label}`);
                          }
                        }}
                        aria-label={
                          isPlayingThis
                            ? `Stop previewing ${opt.label}`
                            : `Preview 30s ${opt.label}`
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-primary)]"
                      >
                        {isPlayingThis ? (
                          <>
                            <Square className="h-3 w-3 fill-current text-[var(--accent-primary)]" />
                            Stop
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 text-[var(--accent-primary)]" />
                            30s
                          </>
                        )}
                      </button>
                    )}
                    {selected && (
                      <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    )}
                  </div>
                </div>
              );
            }
          )}
        </div>

        {/* Custom Song Uploader */}
        <div
          className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center ${
            activeReminderSong === "custom"
              ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
              : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/35"
          }`}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                {reminderPlayback.customSongName
                  ? `Custom Song: ${reminderPlayback.customSongName}`
                  : "Use Your Own Song"}
              </p>
              <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                Personal
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Upload any MP3, WAV, M4A, or OGG song of your interest. Saved on
              this device and fades out gently after 30 seconds.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={customSongInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) {
                  void uploadCustomReminderSong(file);
                }
              }}
            />
            <button
              type="button"
              onClick={() => customSongInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95"
            >
              <Upload className="h-3.5 w-3.5" />
              {reminderPlayback.customSongName ? "Change Audio" : "Choose Song"}
            </button>

            {reminderPlayback.customSongName && (
              <>
                {activeReminderSong !== "custom" && (
                  <button
                    type="button"
                    onClick={() => void setReminderSong("custom")}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Use This Song
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (
                      reminderPlayback.isPlaying &&
                      reminderPlayback.resolvedSongId === "custom"
                    ) {
                      stopReminderSong();
                    } else {
                      previewReminderSong("custom");
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  {reminderPlayback.isPlaying &&
                  reminderPlayback.resolvedSongId === "custom" ? (
                    <>
                      <Square className="h-3 w-3 fill-current text-[var(--accent-primary)]" />{" "}
                      Stop
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 text-[var(--accent-primary)]" />{" "}
                      30s
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void clearCustomReminderSong()}
                  title="Remove custom song"
                  aria-label="Remove custom song"
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 text-[var(--text-muted)] hover:text-[#C44F44]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Subscription Plan Status & Restore Purchases */}
      <PlanStatusCard />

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
            const check = canUseTheme(preset.id, profile, settings, isSuperAdmin);
            const locked = !check.allowed;
            return (
              <button
                key={preset.id}
                type="button"
                aria-disabled={locked}
                onClick={() => void setTheme(preset.id)}
                className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 hover:bg-[var(--bg-hover)]"
                } ${locked ? "cursor-not-allowed opacity-55" : ""}`}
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
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {preset.name}
                      </p>
                      {preset.isPro && (
                        <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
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
      </section>

      {/* Data Export */}
      <section className="surface-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
              Data Ownership & Export
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
              {!isPro && <Lock className="h-2.5 w-2.5" />}
              Pro
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {isPro
              ? "Download your complete schedule, notes, and Not-To-Do history anytime."
              : "Full JSON backup & Tasks CSV exports are unlocked with Aurelia Pro."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            aria-disabled={!isPro}
            onClick={handleExportJson}
            className={`inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition ${
              isPro
                ? "hover:bg-[var(--bg-hover)]"
                : "cursor-not-allowed opacity-55"
            }`}
          >
            {isPro ? (
              <Download className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            )}{" "}
            Export JSON
          </button>
          <button
            type="button"
            aria-disabled={!isPro}
            onClick={handleExportCsv}
            className={`inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition ${
              isPro
                ? "hover:bg-[var(--bg-hover)]"
                : "cursor-not-allowed opacity-55"
            }`}
          >
            {isPro ? (
              <Download className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            )}{" "}
            Export Tasks CSV
          </button>
        </div>
      </section>

      <PwaInstallButton variant="card" />

      {/* Sign Out, Legal & Self-Service Account Deletion */}
      <section
        id="delete-account"
        className="surface-card space-y-5 p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
              Session &amp; Account
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Signed in as {profile.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={async () => {
                await supabase.auth.signOut();
                router.push("/");
                router.refresh();
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
            {!isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmText("");
                  setDeleteModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C44F44]/30 px-4 py-2 text-xs font-semibold text-[#C44F44] transition hover:bg-[#C44F44]/10"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Account
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--text-secondary)]">
          <Link href="/privacy" className="underline hover:text-[var(--text-primary)]">
            Privacy Policy
          </Link>
          <Link href="/terms" className="underline hover:text-[var(--text-primary)]">
            Terms of Service
          </Link>
          <Link href="/delete-account" className="underline hover:text-[var(--text-primary)]">
            Data Deletion Info
          </Link>
        </div>
      </section>

      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!deletingAccount) setDeleteModalOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="surface-card w-full max-w-md space-y-4 rounded-[24px] p-6 shadow-2xl"
          >
            <h3 className="font-editorial text-2xl text-[var(--text-primary)]">
              Delete Account Permanently?
            </h3>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              This immediately deletes your {settings.app_title} account, scheduled
              tasks, goals, habits, boundaries, and Wellbeing records. Any
              active Aurelia Pro subscription is cancelled right away. This
              cannot be undone.
            </p>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-primary)]">
              Type <code>DELETE</code> to confirm:
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:border-[#C44F44] focus:outline-none"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteModalOpen(false)}
                className="rounded-xl border border-[var(--border-hairline)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount || deleteConfirmText !== "DELETE"}
                onClick={async () => {
                  setDeletingAccount(true);
                  try {
                    const res = await fetch("/api/account", {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ confirm: deleteConfirmText }),
                    });
                    const data = (await res.json()) as {
                      deleted?: boolean;
                      error?: string;
                    };
                    if (!res.ok || !data.deleted) {
                      pushToast(
                        data.error ?? "Unable to delete account right now.",
                        "error"
                      );
                      return;
                    }
                    await supabase.auth.signOut().catch(() => null);
                    pushToast("Account permanently deleted.", "info");
                    router.replace("/");
                    router.refresh();
                  } finally {
                    setDeletingAccount(false);
                  }
                }}
                className="rounded-xl bg-[#C44F44] px-4 py-2 text-xs font-semibold text-white disabled:opacity-45"
              >
                {deletingAccount ? "Deleting..." : "Confirm Deletion"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
