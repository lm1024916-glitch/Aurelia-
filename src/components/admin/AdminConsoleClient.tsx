"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Ban,
  CheckCircle2,
  Crown,
  Megaphone,
  Palette,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { AdminSupportPanel, SignupAnswers } from "@/components/admin/AdminSupportPanel";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { THEME_PRESETS } from "@/lib/themes";
import type {
  AnnouncementTone,
  AppSettings,
  PlanTier,
  ThemeId,
  UserProfile,
  UserRole,
  UserStatus,
  WaitlistEntry,
} from "@/types/aurelia";

interface AdminUserRow extends UserProfile {
  task_count: number;
}

interface AdminOverviewResponse {
  analytics: {
    totalUsers: number;
    activeToday: number;
    newSignupsThisWeek: number;
    totalTasks: number;
    completedTasks: number;
    totalBoundaries: number;
    totalGoals?: number;
    totalHabits?: number;
    suspendedUsers: number;
    planDistribution: {
      free: number;
      pro: number;
    };
  };
  users: AdminUserRow[];
  settings: AppSettings;
  waitlist: WaitlistEntry[];
}

type FeatureKey =
  | "feature_not_to_do"
  | "feature_goals_habits"
  | "feature_pro_themes"
  | "feature_signups_enabled"
  | "waitlist_mode";

export function AdminConsoleClient() {
  const { profile, settings, applySettingsUpdate, pushToast } = useAurelia();

  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState<"all" | "free" | "pro">("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "suspended"
  >("all");
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // App-wide settings form state. The feature switches have none: they show what is saved.
  const saved = data?.settings ?? settings;
  const [appTitle, setAppTitle] = useState(settings.app_title);
  const [defaultTheme, setDefaultTheme] = useState<ThemeId>(settings.default_theme);
  const [supportEmail, setSupportEmail] = useState(settings.support_email);
  const [announcementEnabled, setAnnouncementEnabled] = useState(
    settings.announcement_enabled
  );
  const [announcementText, setAnnouncementText] = useState(settings.announcement_text);
  const [announcementTone, setAnnouncementTone] = useState<AnnouncementTone>(
    settings.announcement_tone
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const fillForm = useCallback((s: AppSettings) => {
    setAppTitle(s.app_title);
    setDefaultTheme(s.default_theme);
    setSupportEmail(s.support_email);
    setAnnouncementEnabled(s.announcement_enabled);
    setAnnouncementText(s.announcement_text);
    setAnnouncementTone(s.announcement_tone);
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) {
        pushToast("Unable to load admin console metrics", "error");
        return;
      }
      const json = (await res.json()) as AdminOverviewResponse;
      setData(json);
      fillForm(json.settings);
    } catch {
      pushToast("Network error loading admin console metrics", "error");
    } finally {
      setLoading(false);
    }
  }, [fillForm, pushToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.users.filter((u) => {
      if (q) {
        const hay = `${u.full_name} ${u.email} ${u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (planFilter !== "all" && u.plan !== planFilter) return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      return true;
    });
  }, [data, planFilter, search, statusFilter]);

  const handleUserMutation = async (
    userId: string,
    payload: {
      status?: UserStatus;
      plan?: PlanTier;
      role?: UserRole;
      reset_age?: true;
    }
  ) => {
    setBusyUserId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        user?: UserProfile;
        error?: string;
      };

      if (!res.ok || !json.user) {
        pushToast(json.error ?? "Failed to update user", "error");
        return;
      }

      setData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === userId ? { ...u, ...json.user } : u
              ),
            }
          : prev
      );
      pushToast("User account updated");
      void loadOverview();
    } catch {
      pushToast("Network error updating user", "error");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyUserId(deleteTarget.id);
    const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
      method: "DELETE",
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    setBusyUserId(null);

    if (!res.ok) {
      pushToast(json.error ?? "Could not remove user", "error");
      return;
    }

    pushToast(`Permanently removed ${deleteTarget.email}`, "info");
    setDeleteTarget(null);
    void loadOverview();
  };

  /** Sends only what changed, so a page opened earlier can't put its old values back. */
  const saveSettings = async (changes: Partial<AppSettings>) => {
    setSavingSettings(true);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(changes),
    }).catch(() => null);
    const json = ((await res?.json().catch(() => null)) ?? {}) as {
      settings?: AppSettings;
      error?: string;
    };
    setSavingSettings(false);

    if (!res?.ok || !json.settings) {
      pushToast(json.error ?? "Failed to update global controls", "error");
      return null;
    }

    applySettingsUpdate(json.settings);
    pushToast("Global controls updated across all workspaces");
    return json.settings;
  };

  const markSaved = (changes: Partial<AppSettings>) =>
    setData((prev) =>
      prev ? { ...prev, settings: { ...prev.settings, ...changes } } : prev
    );

  const toggleFeature = async (key: FeatureKey, next: boolean) => {
    markSaved({ [key]: next });
    if (!(await saveSettings({ [key]: next }))) markSaved({ [key]: !next });
  };

  const publishBranding = async () => {
    const form = {
      app_title: appTitle,
      default_theme: defaultTheme,
      support_email: supportEmail,
      announcement_enabled: announcementEnabled,
      announcement_text: announcementText,
      announcement_tone: announcementTone,
    };
    const changes = Object.fromEntries(
      Object.entries(form).filter(([key, value]) => value !== saved[key as keyof typeof form])
    );
    if (Object.keys(changes).length === 0) {
      pushToast("Nothing has changed, so nothing was saved", "info");
      return;
    }
    const next = await saveSettings(changes);
    if (next) {
      markSaved(next);
      fillForm(next);
    }
  };

  const handleDeleteWaitlist = async (entryId: number) => {
    const res = await fetch(`/api/admin/waitlist/${entryId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              waitlist: prev.waitlist.filter((w) => w.id !== entryId),
            }
          : prev
      );
      pushToast("Removed waitlist entry", "info");
    }
  };

  const analytics = data?.analytics;
  const totalPlans =
    (analytics?.planDistribution.free ?? 0) +
    (analytics?.planDistribution.pro ?? 0);
  const proPct =
    totalPlans === 0
      ? 0
      : Math.round(((analytics?.planDistribution.pro ?? 0) / totalPlans) * 100);

  return (
    <div className="space-y-8">
      {/* Admin Header */}
      <section className="surface-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)]">
            <ShieldCheck className="h-3.5 w-3.5" /> Super Admin Control Plane
          </span>
          <h1 className="font-editorial mt-2 text-4xl text-[var(--text-primary)] sm:text-5xl">
            Boss <span className="italic">Command</span>
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Signed in as permanent administrator {profile.email}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Telemetry
        </button>
      </section>

      {/* Overview Analytics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Total Users"
          value={analytics?.totalUsers ?? 0}
          icon={Users}
          sub={`${analytics?.suspendedUsers ?? 0} suspended`}
        />
        <MetricCard
          label="Active Today"
          value={analytics?.activeToday ?? 0}
          icon={Activity}
          sub="Last 24h pulse"
        />
        <MetricCard
          label="New This Week"
          value={analytics?.newSignupsThisWeek ?? 0}
          icon={UserPlus}
          sub="7-day signups"
        />
        <MetricCard
          label="Total Tasks"
          value={analytics?.totalTasks ?? 0}
          icon={CheckCircle2}
          sub={`${analytics?.completedTasks ?? 0} completed`}
        />
        <div className="surface-card flex flex-col justify-between p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Plan Split
            </span>
            <Crown className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="my-2">
            <div className="tabular-time flex items-baseline justify-between text-sm font-semibold">
              <span>Pro: {analytics?.planDistribution.pro ?? 0}</span>
              <span className="text-[var(--text-muted)]">
                Free: {analytics?.planDistribution.free ?? 0}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                style={{ width: `${proPct}%` }}
              />
            </div>
          </div>
          <span className="tabular-time text-xs text-[var(--text-muted)]">
            {proPct}% Pro adoption
          </span>
        </div>
      </section>

      <AdminSupportPanel />

      {/* God Mode Controls: Announcements, Feature Flags & Branding */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Global Announcements & Branding */}
        <div className="surface-card space-y-5 p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] pb-3">
            <Megaphone className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                Announcements & Branding
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Push live banners and update global identity without deploying
                code.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-4 py-3">
              <span className="text-sm font-medium text-[var(--text-primary)]">
                Show Global Announcement Banner
              </span>
              <input
                type="checkbox"
                checked={announcementEnabled}
                onChange={(e) => setAnnouncementEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
            </label>

            <div className="space-y-2">
              <textarea
                rows={2}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="Write a calm broadcast announcement for all users..."
                className="w-full resize-none rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--text-secondary)]">Tone:</span>
                {(["warm", "info", "alert"] as AnnouncementTone[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAnnouncementTone(t)}
                    className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                      announcementTone === t
                        ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                        : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                App Title
                <input
                  type="text"
                  value={appTitle}
                  onChange={(e) => setAppTitle(e.target.value)}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
                Support Contact Email
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5">
                <Palette className="h-3.5 w-3.5" /> Default Theme for New Users
              </span>
              <select
                value={defaultTheme}
                onChange={(e) => setDefaultTheme(e.target.value as ThemeId)}
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {THEME_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!data || savingSettings}
                onClick={() => void publishBranding()}
                className="btn-bloom rounded-2xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60"
              >
                {savingSettings ? "Publishing..." : "Publish Branding & Banner"}
              </button>
            </div>
          </div>
        </div>

        {/* Real-Time Feature Toggles */}
        <div className="surface-card space-y-4 p-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] pb-3">
            <Sliders className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
                Global Feature Toggles
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Enable or pause platform modules across every active session in
                real time.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <FeatureToggleRow
              title="Not-To-Do List Module"
              description="Show daily boundaries workspace in user navigation."
              checked={saved.feature_not_to_do}
              disabled={!data || savingSettings}
              onToggle={(val) => void toggleFeature("feature_not_to_do", val)}
            />
            <FeatureToggleRow
              title="2027 Goals, Habits & Forest"
              description="Show North Star goals, daily habits, and Forest consistency sanctuary."
              checked={saved.feature_goals_habits !== false}
              disabled={!data || savingSettings}
              onToggle={(val) => void toggleFeature("feature_goals_habits", val)}
            />
            <FeatureToggleRow
              title="Curated Pro Themes"
              description="Make Midnight Obsidian & Botanical Mist presets available to Pro members."
              checked={saved.feature_pro_themes}
              disabled={!data || savingSettings}
              onToggle={(val) => void toggleFeature("feature_pro_themes", val)}
            />
            <FeatureToggleRow
              title="New User Signups"
              description="Allow visitors to register new accounts openly."
              checked={saved.feature_signups_enabled}
              disabled={!data || savingSettings}
              onToggle={(val) => void toggleFeature("feature_signups_enabled", val)}
            />
            <FeatureToggleRow
              title="Waitlist Mode"
              description="Show waitlist capture form instead of instant sign-up."
              checked={saved.waitlist_mode}
              disabled={!data || savingSettings}
              onToggle={(val) => void toggleFeature("waitlist_mode", val)}
            />
          </div>
        </div>
      </section>

      <SignupAnswers users={data?.users ?? []} />

      {/* Complete User Management Table */}
      <section className="surface-card overflow-hidden p-6">
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
              User Directory & Governance
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Manage plans, roles, suspensions, and account removals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <select
              value={planFilter}
              onChange={(e) =>
                setPlanFilter(e.target.value as "all" | "free" | "pro")
              }
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All Plans</option>
              <option value="free">Free</option>
              <option value="pro">Pro</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "all" | "active" | "suspended"
                )
              }
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-muted)]">
                <th className="py-3 pr-4">Member</th>
                <th className="py-3 pr-4">Role</th>
                <th className="py-3 pr-4">Plan</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Age</th>
                <th className="py-3 pr-4">Tasks</th>
                <th className="py-3 pr-4">Joined</th>
                <th className="py-3 pr-4">Last Active</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredUsers.map((u) => {
                const isSelf = u.id === profile.id;
                const busy = busyUserId === u.id;
                return (
                  <tr key={u.id} className="hover:bg-[var(--bg-hover)]/60">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2.5">
                        {u.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={u.avatar_url}
                            alt={u.full_name}
                            className="h-8 w-8 rounded-xl object-cover"
                          />
                        ) : (
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent-primary)]">
                            {(u.full_name || u.email)[0]?.toUpperCase()}
                          </span>
                        )}
                        <div>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {u.full_name || "Unnamed User"}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 pr-4">
                      <select
                        disabled={busy || isSelf}
                        value={u.role}
                        onChange={(e) =>
                          void handleUserMutation(u.id, {
                            role: e.target.value as UserRole,
                          })
                        }
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-xs font-medium disabled:opacity-60"
                      >
                        <option value="USER">USER</option>
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                      </select>
                    </td>

                    <td className="py-3.5 pr-4">
                      <select
                        disabled={busy}
                        value={u.plan}
                        onChange={(e) =>
                          void handleUserMutation(u.id, {
                            plan: e.target.value as PlanTier,
                          })
                        }
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-xs font-semibold disabled:opacity-60"
                      >
                        <option value="free">Free</option>
                        <option value="pro">Pro</option>
                      </select>
                    </td>

                    <td className="py-3.5 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.status === "active"
                            ? "bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]"
                            : "bg-[var(--danger)]/15 text-[var(--danger)]"
                        }`}
                      >
                        {u.status === "active" ? "Active" : "Suspended"}
                      </span>
                    </td>

                    <td className="py-3.5 pr-4 text-[var(--text-secondary)]">
                      {describeAge(u)}
                      {u.age_group && !isSelf && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleUserMutation(u.id, { reset_age: true })}
                          className="block font-semibold text-[var(--accent-primary)] hover:underline"
                        >
                          Ask again
                        </button>
                      )}
                    </td>

                    <td className="tabular-time py-3.5 pr-4 font-medium text-[var(--text-primary)]">
                      {u.task_count}
                    </td>

                    <td className="tabular-time py-3.5 pr-4 text-[var(--text-secondary)]">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>

                    <td className="tabular-time py-3.5 pr-4 text-[var(--text-secondary)]">
                      {new Date(u.last_active_at).toLocaleString()}
                    </td>

                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleUserMutation(u.id, {
                                  status:
                                    u.status === "active"
                                      ? "suspended"
                                      : "active",
                                })
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                                u.status === "active"
                                  ? "border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger)]/10"
                                  : "border-[var(--accent-secondary)]/30 text-[var(--accent-secondary)] hover:bg-[var(--accent-secondary)]/10"
                              }`}
                            >
                              {u.status === "active" ? (
                                <>
                                  <Ban className="h-3 w-3" /> Suspend
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3 w-3" /> Restore
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeleteTarget(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] transition hover:border-[var(--danger)]/40 hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Waitlist Queue */}
      {data && data.waitlist.length > 0 && (
        <section className="surface-card p-6">
          <h2 className="font-editorial text-2xl text-[var(--text-primary)]">
            Waitlist Queue ({data.waitlist.length})
          </h2>
          <div className="mt-4 divide-y divide-[var(--border-hairline)]">
            {data.waitlist.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {entry.full_name || "Visitor"}
                  </span>{" "}
                  · <span className="text-[var(--text-secondary)]">{entry.email}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteWaitlist(entry.id)}
                  className="text-[var(--text-muted)] hover:text-[var(--danger)]"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Permanent Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
            onClick={() => setDeleteTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="surface-card w-full max-w-md space-y-4 p-6"
            >
              <div className="flex items-center gap-3 text-[var(--danger)]">
                <ShieldAlert className="h-6 w-6" />
                <h3 className="font-editorial text-2xl text-[var(--text-primary)]">
                  Permanently Delete Account
                </h3>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                This will immediately remove{" "}
                <strong className="text-[var(--text-primary)]">
                  {deleteTarget.email}
                </strong>{" "}
                and cascade-delete all {deleteTarget.task_count} tasks and
                boundaries. This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyUserId === deleteTarget.id}
                  onClick={() => void handleConfirmDelete()}
                  className="rounded-xl bg-[var(--danger)] px-4 py-2 text-xs font-semibold text-white"
                >
                  {busyUserId === deleteTarget.id
                    ? "Removing..."
                    : "Delete Permanently"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function describeAge(u: AdminUserRow): string {
  if (!u.age_group) return "Not answered";
  if (u.age_group === "adult") return "18 or older";
  if (u.age_group === "under_13") return "Under 13, locked";
  return {
    approved: "13 to 17, parent approved",
    pending: "13 to 17, waiting for parent",
    declined: "13 to 17, parent declined",
    withdrawn: "13 to 17, parent withdrew",
    not_needed: "13 to 17",
  }[u.parent_consent_status];
}

function MetricCard({
  label,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="surface-card flex flex-col justify-between p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </span>
        <Icon className="h-4 w-4 text-[var(--accent-primary)]" />
      </div>
      <p className="tabular-time font-editorial my-1.5 text-4xl text-[var(--text-primary)]">
        {value}
      </p>
      <span className="text-xs text-[var(--text-muted)]">{sub}</span>
    </div>
  );
}

function FeatureToggleRow({
  title,
  description,
  checked,
  disabled,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-3 transition hover:bg-[var(--bg-hover)]">
      <div>
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          {title}
        </p>
        <p className="text-xs text-[var(--text-secondary)]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onToggle(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
          checked ? "bg-[var(--accent-primary)]" : "bg-[var(--border-strong)]"
        }`}
      >
        <span
          className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-5.5" : "translate-x-0.5"
          }`}
        />
      </button>
    </label>
  );
}
