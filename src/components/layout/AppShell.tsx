"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Ban,
  CalendarDays,
  Compass,
  Flame,
  Headphones,
  History,
  Layers,
  LogOut,
  Megaphone,
  Plus,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { QuickAddModal } from "@/components/tasks/QuickAddModal";
import { FocusStudioModal } from "@/components/focus/FocusStudioModal";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const {
    profile,
    settings,
    isSuperAdmin,
    tasks,
    forest,
    openQuickAdd,
    openFocusStudio,
  } = useAurelia();

  const {
    hasProAccess,
    blockingRules,
    isStrictLocked,
  } = useWellbeing();

  const activeShieldsCount = useMemo(
    () => blockingRules.filter((r) => r.is_enabled).length,
    [blockingRules]
  );

  const { todayKey } = useHydratedToday();

  const leftOutCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.scheduled_date < todayKey &&
          (t.status === "scheduled" || t.status === "in_progress")
      ).length,
    [tasks, todayKey]
  );

  const navItems: NavItem[] = useMemo(() => {
    const items: NavItem[] = [
      { href: "/today", label: "Today's Focus", shortLabel: "Today", icon: Sun },
      {
        href: "/calendar",
        label: "Calendar",
        shortLabel: "Cal",
        icon: CalendarDays,
      },
      {
        href: "/wellbeing",
        label: "Wellbeing",
        shortLabel: "Wellbeing",
        icon: Shield,
        badge: isStrictLocked || activeShieldsCount > 0 ? activeShieldsCount || 1 : undefined,
      },
    ];

    if (settings.feature_goals_habits) {
      items.push({
        href: "/goals",
        label: "Goals & Forest",
        shortLabel: "Goals",
        icon: Compass,
      });
    }

    items.push({
      href: "/left-out",
      label: "Left-Out Tasks",
      shortLabel: "Missed",
      icon: History,
      badge: leftOutCount,
    });

    if (settings.feature_not_to_do) {
      items.push({
        href: "/boundaries",
        label: "Not-To-Do List",
        shortLabel: "Rules",
        icon: Ban,
      });
    }

    items.push(
      {
        href: "/tasks",
        label: "All Tasks Hub",
        shortLabel: "Tasks",
        icon: Layers,
      },
      {
        href: "/settings",
        label: "Settings",
        shortLabel: "Settings",
        icon: Settings,
      }
    );

    if (isSuperAdmin) {
      items.push({
        href: "/admin",
        label: "Admin Console",
        shortLabel: "Admin",
        icon: ShieldCheck,
      });
    }

    return items;
  }, [
    activeShieldsCount,
    isStrictLocked,
    isSuperAdmin,
    leftOutCount,
    settings.feature_goals_habits,
    settings.feature_not_to_do,
  ]);

  const mobileNavItems = useMemo(
    () => navItems.filter((item) => item.href !== "/settings" && item.href !== "/admin"),
    [navItems]
  );

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const initials = (profile.full_name || profile.email || "A")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const announcementToneClasses: Record<string, string> = {
    warm: "border-[var(--accent-primary)]/25 bg-[var(--accent-soft)] text-[var(--text-primary)]",
    info: "border-[#3864E5]/25 bg-[#3864E5]/10 text-[var(--text-primary)]",
    alert: "border-[#C44F44]/30 bg-[#C44F44]/12 text-[#C44F44]",
  };

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* Desktop Editorial Sidebar Rail */}
      <aside className="hidden md:sticky md:top-0 md:z-30 md:flex md:h-dvh md:w-68 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-[var(--border-hairline)] md:bg-[var(--bg-surface)]/75 md:px-4 md:py-5 md:backdrop-blur-xl">
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2">
            <Link href="/today" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-sm">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <span className="font-editorial text-2xl leading-none tracking-tight text-[var(--text-primary)]">
                  {settings.app_title}
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Intentional OS
                </span>
              </div>
            </Link>
          </div>

          {/* Quick-Add & Focus Studio Triggers */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => openQuickAdd()}
              className="accent-glow-ring flex w-full items-center justify-between rounded-2xl bg-[var(--accent-primary)] px-3.5 py-2.5 text-sm font-semibold text-[var(--accent-primary-ink)] transition hover:opacity-95"
            >
              <span className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Schedule Task
              </span>
              <kbd className="rounded-lg bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => openFocusStudio(null)}
              className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2">
                <Headphones className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                Focus Studio
              </span>
              <span className="rounded-full bg-[var(--accent-secondary)]/15 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-secondary)]">
                Audio
              </span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/90 shadow-xs"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        active
                          ? "text-[var(--accent-primary)]"
                          : "text-[var(--text-muted)]"
                      }`}
                    />
                    {item.label}
                  </span>
                  {item.href === "/wellbeing" ? (
                    <span
                      className={`relative z-10 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        isStrictLocked
                          ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                          : hasProAccess
                          ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {isStrictLocked
                        ? "Locked"
                        : activeShieldsCount > 0
                        ? `${activeShieldsCount} on`
                        : hasProAccess
                        ? "Pro"
                        : "Pro"}
                    </span>
                  ) : (
                    typeof item.badge === "number" &&
                    item.badge > 0 && (
                      <span className="tabular-time relative z-10 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)]">
                        {item.badge}
                      </span>
                    )
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Forest Pill, Theme & Profile Area */}
        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
          {settings.feature_goals_habits && (
            <Link
              href="/goals"
              className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 px-3 py-2 transition hover:border-[var(--accent-secondary)]/60"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-[var(--text-primary)]">
                  {forest.stageLabel}
                </p>
                <p className="tabular-time flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                  <Flame className="h-2.5 w-2.5 text-[var(--accent-primary)]" />
                  {forest.activeStreak}d streak · {forest.treesGrown} trees
                </p>
              </div>
              <ForestTreeArtwork
                stage={forest.todaySummary.stage}
                species={forest.todaySummary.species}
                size={34}
              />
            </Link>
          )}
          <ThemeSwitcher />

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name || "User avatar"}
                  className="h-8 w-8 rounded-xl object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent-primary)]">
                  {initials}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {profile.full_name || profile.email.split("@")[0]}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    {profile.plan}
                  </span>
                  {isSuperAdmin && (
                    <span className="rounded bg-[var(--accent-soft)] px-1 py-0.2 text-[9px] font-semibold text-[var(--accent-primary)]">
                      BOSS
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Sign out"
              className="rounded-xl p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 md:pb-8">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 px-4 py-3 backdrop-blur-lg md:hidden">
          <Link href="/today" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="font-editorial text-xl text-[var(--text-primary)]">
              {settings.app_title}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            {isSuperAdmin && (
              <Link
                href="/admin"
                className={`flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] ${
                  pathname === "/admin"
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "bg-[var(--bg-subtle)]/65 text-[var(--text-secondary)]"
                }`}
                aria-label="Admin Console"
                title="Admin Console"
              >
                <ShieldCheck className="h-4 w-4" />
              </Link>
            )}
            <Link
              href="/wellbeing"
              className={`flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] ${
                pathname === "/wellbeing"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  : "bg-[var(--bg-subtle)]/65 text-[var(--text-secondary)]"
              }`}
              aria-label="Wellbeing & Shield"
              title="Wellbeing & Shield"
            >
              <Shield className="h-4 w-4" />
            </Link>
            <Link
              href="/settings"
              className={`flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] ${
                pathname === "/settings"
                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  : "bg-[var(--bg-subtle)]/65 text-[var(--text-secondary)]"
              }`}
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => openFocusStudio(null)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 text-[var(--accent-secondary)]"
              aria-label="Focus Studio"
              title="Focus Studio"
            >
              <Headphones className="h-4 w-4" />
            </button>
            <ThemeSwitcher compact />
            <button
              type="button"
              onClick={() => openQuickAdd()}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
              aria-label="Quick Add"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Global Announcement Banner (Admin Controlled) */}
        {settings.announcement_enabled &&
          settings.announcement_text.trim().length > 0 && (
            <div className="px-4 pt-4 sm:px-8">
              <div
                className={`mx-auto flex max-w-6xl items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-medium ${
                  announcementToneClasses[settings.announcement_tone] ??
                  announcementToneClasses.warm
                }`}
              >
                <Megaphone className="h-4 w-4 shrink-0" />
                <span>{settings.announcement_text}</span>
              </div>
            </div>
          )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="surface-glass fixed inset-x-2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 grid items-center rounded-2xl px-1 py-1.5 md:hidden"
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, mobileNavItems.length)}, minmax(0, 1fr))`,
        }}
      >
        {mobileNavItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9.5px] font-medium transition ${
                active
                  ? "text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <div className="relative">
                <Icon className="h-4 w-4" />
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-[8px] font-bold text-[var(--accent-primary-ink)]">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="max-w-full truncate leading-tight">
                {item.shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>

      <QuickAddModal />
      <FocusStudioModal />
    </div>
  );
}
