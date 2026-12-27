"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  Check,
  Download,
  Lock,
  LogOut,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { InstallSteps, type Install } from "@/components/pwa/PwaInstallControl";
import { requestBrowserNotificationPermission } from "@/lib/notifications";
import { getLastActiveReminderSong, REMINDER_SONG_OPTIONS } from "@/lib/reminderMelody";
import { createClient } from "@/lib/supabase/client";
import { resolveReminderSongId, type TimeFormat } from "@/types/aurelia";

const PRIMARY =
  "btn-bloom inline-flex min-h-12 w-full items-center justify-center gap-2 bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)] disabled:opacity-60";
const PLAIN =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-60";
const LEAD = "text-sm leading-relaxed text-[var(--text-secondary)]";
const PICK =
  "flex min-h-16 w-full items-center justify-between gap-3 rounded-[22px] border-2 bg-[var(--bg-surface)] px-4 text-left transition";
const picked = (on: boolean) =>
  on ? "border-[var(--accent-primary)]" : "border-transparent hover:border-[var(--border-strong)]";

function Switch({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-16 w-full items-center justify-between gap-4 rounded-[22px] bg-[var(--bg-surface)] px-4 py-3 text-left"
    >
      <span>
        <span className="block text-base font-bold text-[var(--text-primary)]">{label}</span>
        <span className="block text-sm text-[var(--text-secondary)]">{hint}</span>
      </span>
      <span
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
          checked ? "bg-[var(--accent-primary)]" : "bg-[var(--border-strong)]"
        }`}
      >
        <span
          className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-6" : ""
          }`}
        />
      </span>
    </button>
  );
}

export function ProfilePanel({ onDone }: { onDone: () => void }) {
  const { profile, updateProfile } = useAurelia();
  const [name, setName] = useState(profile.full_name);
  const [saving, setSaving] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        const saved = await updateProfile({ full_name: name.trim() });
        setSaving(false);
        if (saved) onDone();
      }}
    >
      <label className="block space-y-1.5 text-sm font-bold text-[var(--text-primary)]">
        <span>Your name</span>
        <input
          type="text"
          value={name}
          maxLength={120}
          autoComplete="name"
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="field w-full font-normal"
        />
      </label>
      <p className={LEAD}>
        You log in with <span className="break-all">{profile.email}</span>
      </p>
      <button type="submit" disabled={saving} className={PRIMARY}>
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

const TIMES: { id: TimeFormat; name: string; example: string }[] = [
  { id: "12h", name: "12-hour", example: "2:30 PM" },
  { id: "24h", name: "24-hour", example: "14:30" },
];

export function TimePanel() {
  const { profile, updateProfile } = useAurelia();
  const [saving, setSaving] = useState<TimeFormat | null>(null);
  const shown = saving ?? profile.time_format;

  return (
    <div className="space-y-2.5">
      {TIMES.map((time) => (
        <button
          key={time.id}
          type="button"
          aria-pressed={shown === time.id}
          onClick={async () => {
            if (saving || shown === time.id) return;
            setSaving(time.id);
            await updateProfile({ time_format: time.id });
            setSaving(null);
          }}
          className={`${PICK} ${picked(shown === time.id)}`}
        >
          <span>
            <span className="block text-base font-bold text-[var(--text-primary)]">{time.name}</span>
            <span className="tabular-time block text-sm text-[var(--text-secondary)]">{time.example}</span>
          </span>
          {shown === time.id && <Check className="h-5 w-5 text-[var(--accent-primary)]" />}
        </button>
      ))}
    </div>
  );
}

export function AlertsPanel() {
  const { profile, updateProfile, pushToast, notifyTaskEvent, triggerTaskReminder } = useAurelia();
  const [saving, setSaving] = useState<boolean | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() =>
    "Notification" in window ? Notification.permission : "unsupported"
  );
  const on = saving ?? profile.notifications_enabled;

  const save = async (next: boolean) => {
    setSaving(next);
    await updateProfile({ notifications_enabled: next });
    setSaving(null);
  };

  const allowPopUps = async () => {
    const result = await requestBrowserNotificationPermission();
    setPermission(result);
    if (result === "granted") {
      if (!on) await save(true);
      notifyTaskEvent({
        kind: "start",
        title: "Pop-ups are on",
        message: "You will hear a chime and see a pop-up when a task starts or ends.",
      });
    } else if (result === "denied") {
      pushToast("Pop-ups are blocked in your browser. You still get alerts inside the app.", "info");
    }
  };

  return (
    <div className="space-y-3">
      <Switch
        label="Task alerts"
        hint="A chime and a message when a task starts or ends"
        checked={on}
        disabled={saving !== null}
        onChange={(next) => void save(next)}
      />
      <p className={LEAD}>
        {permission === "granted"
          ? "Pop-ups on this device are on."
          : permission === "denied"
            ? "Pop-ups are blocked on this device. You can allow them in your phone or browser settings."
            : permission === "unsupported"
              ? "This device shows alerts inside the app only."
              : "To see alerts while you are in another app, allow pop-ups on this device."}
      </p>
      {permission === "default" && (
        <button type="button" onClick={() => void allowPopUps()} className={PRIMARY}>
          <BellRing className="h-4 w-4" /> Allow pop-ups
        </button>
      )}
      <button type="button" onClick={() => triggerTaskReminder(null, "This is a test")} className={PLAIN}>
        <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" /> Test a reminder
      </button>
    </div>
  );
}

export function SongPanel() {
  const {
    profile,
    reminderPlayback,
    previewReminderSong,
    stopReminderSong,
    setReminderSong,
    uploadCustomReminderSong,
    clearCustomReminderSong,
  } = useAurelia();
  const fileInput = useRef<HTMLInputElement>(null);
  const active = resolveReminderSongId(profile.reminder_song);
  const own = reminderPlayback.customSongName;
  const songs = REMINDER_SONG_OPTIONS.filter(
    (song) => song.id !== "off" && (song.id !== "custom" || own)
  );

  return (
    <div className="space-y-2.5">
      <Switch
        label="Play a song"
        hint="About 30 seconds when a task is due"
        checked={active !== "off"}
        onChange={(next) => void setReminderSong(next ? getLastActiveReminderSong() : "off")}
      />

      {songs.map((song) => {
        const name = song.id === "custom" && own ? own : song.label;
        const playing = reminderPlayback.isPlaying && reminderPlayback.resolvedSongId === song.id;
        return (
          <div
            key={song.id}
            className={`flex min-h-16 items-center gap-1 rounded-[22px] border-2 bg-[var(--bg-surface)] pr-2 transition ${picked(active === song.id)}`}
          >
            <button
              type="button"
              aria-pressed={active === song.id}
              onClick={() => void setReminderSong(song.id)}
              className="flex min-h-16 min-w-0 flex-1 items-center justify-between gap-2 py-2.5 pl-4 text-left"
            >
              <span className="min-w-0">
                <span className="block truncate text-base font-bold text-[var(--text-primary)]">{name}</span>
                <span className="block text-sm text-[var(--text-secondary)]">
                  {song.id === "custom" ? "Your own song, on this device" : song.tagline.replace(" (30s)", "")}
                </span>
              </span>
              {active === song.id && <Check className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" />}
            </button>
            {song.id === "custom" && (
              <button
                type="button"
                onClick={() => void clearCustomReminderSong()}
                aria-label="Remove your song"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--danger)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => (playing ? stopReminderSong() : previewReminderSong(song.id, `Preview · ${name}`))}
              aria-label={playing ? `Stop ${name}` : `Listen to ${name}`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]"
            >
              {playing ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            </button>
          </div>
        );
      })}

      <input
        ref={fileInput}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void uploadCustomReminderSong(file);
        }}
      />
      <button type="button" onClick={() => fileInput.current?.click()} className={PLAIN}>
        <Upload className="h-4 w-4 text-[var(--accent-primary)]" />
        {own ? "Choose another song" : "Use your own song"}
      </button>
    </div>
  );
}

export function InstallPanel({ install }: { install: Install }) {
  if (install.installed) {
    return <p className={LEAD}>You are using the installed app on this device.</p>;
  }
  return install.canPrompt ? (
    <div className="space-y-4">
      <p className={LEAD}>It opens from your home screen and fills the whole screen.</p>
      <button type="button" onClick={() => void install.prompt()} className={PRIMARY}>
        <Download className="h-4 w-4" /> Install
      </button>
    </div>
  ) : (
    <InstallSteps />
  );
}

const EXPORT_TABLES = [
  "tasks",
  "not_to_do_items",
  "not_to_do_logs",
  "goals",
  "goal_steps",
  "habits",
  "habit_logs",
  "daily_checkins",
  "year_plans",
  "wellbeing_blocking_rules",
  "wellbeing_app_limits",
  "wellbeing_focus_sessions",
  "wellbeing_usage_logs",
  "support_threads",
  "support_messages",
] as const;

function downloadFile(content: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function DataPanel() {
  const { profile, isPro, tasks, pushToast } = useAurelia();
  const supabase = useMemo(() => createClient(), []);
  const [exporting, setExporting] = useState(false);

  // Everyone can download everything kept about them, on any plan.
  const exportEverything = async () => {
    setExporting(true);
    try {
      const payload: Record<string, unknown> = {
        exported_at: new Date().toISOString(),
      };
      const { data: account, error: accountError } = await supabase
        .from("users")
        .select("*")
        .eq("id", profile.id)
        .single();
      if (accountError) throw accountError;
      payload.account = account;
      for (const table of EXPORT_TABLES) {
        const rows: unknown[] = [];
        // The database returns at most 1,000 rows at a time.
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase
            .from(table)
            .select("*")
            .eq("user_id", profile.id)
            .order("id")
            .range(from, from + 999);
          // A table that does not exist yet holds nothing to download.
          if (error?.code === "PGRST205") break;
          if (error) throw error;
          rows.push(...data);
          if (data.length < 1000) break;
        }
        payload[table] = rows;
      }
      downloadFile(
        JSON.stringify(payload, null, 2),
        `aurelia-export-${new Date().toISOString().slice(0, 10)}.json`,
        "application/json"
      );
      pushToast("Your data has been downloaded");
    } catch {
      pushToast("Your data could not be downloaded. Please try again.", "error");
    } finally {
      setExporting(false);
    }
  };

  const exportTasks = () => {
    if (!isPro) {
      pushToast("The spreadsheet of your tasks is part of Aurelia Pro.", "info");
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
    pushToast("Your tasks have been downloaded");
  };

  return (
    <div className="space-y-3">
      <p className={LEAD}>
        Get everything we keep about you in one file. It is free. The spreadsheet
        of your tasks is part of Pro.
      </p>
      <button
        type="button"
        disabled={exporting}
        onClick={() => void exportEverything()}
        className={PRIMARY}
      >
        <Download className="h-4 w-4" />
        {exporting ? "Preparing..." : "Download my data"}
      </button>
      <button type="button" aria-disabled={!isPro} onClick={exportTasks} className={PLAIN}>
        {isPro ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
        Tasks as a spreadsheet
      </button>
    </div>
  );
}

export function SignOutPanel({ onStay }: { onStay: () => void }) {
  const { profile } = useAurelia();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="space-y-3">
      <p className={LEAD}>
        You are logged in as <span className="break-all">{profile.email}</span>.
        Everything stays saved for next time.
      </p>
      <button
        type="button"
        disabled={leaving}
        onClick={async () => {
          setLeaving(true);
          await createClient().auth.signOut();
          router.push("/");
          router.refresh();
        }}
        className={PRIMARY}
      >
        <LogOut className="h-4 w-4" /> {leaving ? "Signing out..." : "Sign out"}
      </button>
      <button type="button" onClick={onStay} className={PLAIN}>
        Stay
      </button>
    </div>
  );
}

export function DeletePanel({
  onStay,
  onBusy,
}: {
  onStay: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const { settings, pushToast } = useAurelia();
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  useEffect(() => onBusy(deleting), [deleting, onBusy]);

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: typed }),
      });
      const data = (await res.json()) as { deleted?: boolean; error?: string };
      if (!res.ok || !data.deleted) {
        pushToast(data.error ?? "Unable to delete account right now.", "error");
        return;
      }
      await createClient()
        .auth.signOut()
        .catch(() => null);
      pushToast("Account permanently deleted.", "info");
      router.replace("/");
      router.refresh();
    } catch {
      pushToast("Unable to delete account right now.", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className={LEAD}>
        This deletes your {settings.app_title} account and everything in it right
        away: tasks, goals, habits, boundaries, My Year and Wellbeing records.
        Aurelia Pro is cancelled too. This cannot be undone.
      </p>
      <label className="block space-y-1.5 text-sm font-bold text-[var(--text-primary)]">
        <span>
          Type <code>DELETE</code> to confirm
        </span>
        <input
          type="text"
          value={typed}
          autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
          placeholder="DELETE"
          className="field w-full font-normal"
        />
      </label>
      <button
        type="button"
        disabled={deleting || typed !== "DELETE"}
        onClick={() => void deleteAccount()}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--danger)] px-5 text-sm font-bold text-[var(--accent-primary-ink)] disabled:opacity-45"
      >
        <Trash2 className="h-4 w-4" /> {deleting ? "Deleting..." : "Delete my account"}
      </button>
      <button type="button" disabled={deleting} onClick={onStay} className={PLAIN}>
        Keep my account
      </button>
    </div>
  );
}
