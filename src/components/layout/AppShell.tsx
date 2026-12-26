"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Ban,
  CalendarDays,
  Compass,
  Flame,
  Headphones,
  History,
  LayoutGrid,
  Layers,
  LogOut,
  Megaphone,
  Plus,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { ThemeGrid, ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { BrandMark } from "@/components/scenery/BrandMark";
import { LivingScene } from "@/components/scenery/LivingScene";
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

/** Each section keeps one flower colour everywhere it appears. */
const SECTION_COLOR: Record<string, string> = {
  "/today": "--bloom-2",
  "/calendar": "--bloom-1",
  "/wellbeing": "--petal-3",
  "/goals": "--leaf",
  "/left-out": "--bloom-4",
  "/boundaries": "--bloom-1",
  "/tasks": "--petal-3",
  "/settings": "--bloom-2",
  "/admin": "--leaf",
};

function SectionIcon({
  href,
  icon: Icon,
  active,
  size = 34,
}: {
  href: string;
  icon: NavItem["icon"];
  active: boolean;
  size?: number;
}) {
  const color = `var(${SECTION_COLOR[href] ?? "--bloom-2"})`;
  return (
    <span
      className="petal-badge flex shrink-0 items-center justify-center transition-colors"
      style={{
        width: size,
        height: size,
        background: active
          ? color
          : `color-mix(in srgb, ${color} 30%, transparent)`,
        color: active ? "#241430" : "var(--text-primary)",
      }}
    >
      <Icon className="h-4 w-4" />
    </span>
  );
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
        shortLabel: "Calendar",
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

  // Phone: four places plus the add button. Everything else lives under "More".
  const mobileTabs = useMemo(() => {
    const third = settings.feature_goals_habits ? "/goals" : "/tasks";
    return ["/today", "/calendar", third]
      .map((href) => navItems.find((item) => item.href === href))
      .filter((item): item is NavItem => Boolean(item));
  }, [navItems, settings.feature_goals_habits]);
  const moreItems = useMemo(
    () => navItems.filter((item) => !mobileTabs.includes(item)),
    [mobileTabs, navItems]
  );
  const moreActive = moreItems.some((item) => item.href === pathname);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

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
    info: "border-[var(--petal-3)]/40 bg-[var(--petal-3)]/15 text-[var(--text-primary)]",
    alert: "border-[var(--danger)]/30 bg-[var(--danger)]/12 text-[var(--danger)]",
  };

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* Desktop Editorial Sidebar Rail */}
      <aside className="hidden md:sticky md:top-0 md:z-30 md:flex md:h-dvh md:w-72 md:shrink-0 md:flex-col md:justify-between md:gap-4 md:overflow-y-auto md:border-r md:border-[var(--border-hairline)] md:bg-[var(--bg-surface-glass)] md:px-4 md:py-5">
        <div className="space-y-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2">
            <Link href="/today" className="flex items-center gap-2.5">
              <BrandMark size={42} />
              <span className="font-editorial text-[26px] leading-none text-[var(--text-primary)]">
                {settings.app_title}
              </span>
            </Link>
          </div>

          {/* Quick-Add & Focus Studio Triggers */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => openQuickAdd()}
              className="btn-bloom flex w-full items-center justify-between rounded-2xl bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-[var(--accent-primary-ink)]"
            >
              <span className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Schedule Task
              </span>
              <kbd className="rounded-lg bg-black/15 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => openFocusStudio(null)}
              className="flex w-full items-center justify-between rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2">
                <Headphones className="h-4 w-4 text-[var(--accent-secondary)]" />
                Focus Studio
              </span>
              <span className="rounded-full bg-[var(--accent-secondary)]/15 px-2 py-0.5 text-[11px] font-medium text-[var(--accent-secondary)]">
                Audio
              </span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav aria-label="Main" className="space-y-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center justify-between rounded-full py-1 pl-1.5 pr-3 text-[15px] font-semibold transition ${
                    active
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3">
                    <SectionIcon href={item.href} icon={item.icon} active={active} />
                    {item.label}
                  </span>
                  {item.href === "/wellbeing" ? (
                    <span
                      className={`relative z-10 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        isStrictLocked
                          ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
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
                      <span className="tabular-time relative z-10 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent-primary)]">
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
        <div className="space-y-2.5">
          {settings.feature_goals_habits && (
            <Link
              href="/goals"
              className="surface-interactive relative isolate flex h-[104px] items-end justify-between overflow-hidden rounded-[24px] border border-[var(--border-hairline)] p-3"
            >
              <LivingScene simple height="104px" className="-z-10" />
              <div className="min-w-0 rounded-2xl bg-[var(--bg-surface)] px-3 py-1.5">
                <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                  {forest.stageLabel}
                </p>
                <p className="tabular-time flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                  <Flame className="h-3 w-3 text-[var(--accent-primary)]" />
                  {forest.activeStreak} days · {forest.treesGrown} trees
                </p>
              </div>
              <ForestTreeArtwork
                stage={forest.todaySummary.stage}
                species={forest.todaySummary.species}
                size={76}
                className="-mb-2 shrink-0"
              />
            </Link>
          )}
          <ThemeSwitcher />

          <div className="flex items-center justify-between gap-2 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 pl-2.5">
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
                  <span className="text-xs font-medium capitalize text-[var(--text-muted)]">
                    {profile.plan}
                  </span>
                  {isSuperAdmin && (
                    <span className="rounded bg-[var(--accent-soft)] px-1 py-0.2 text-[11px] font-semibold text-[var(--accent-primary)]">
                      Admin
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Sign out"
              aria-label="Sign out"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col pb-28 md:pb-8">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden">
          <Link href="/today" className="flex min-h-11 items-center gap-2">
            <BrandMark size={34} />
            <span className="font-editorial text-2xl leading-none text-[var(--text-primary)]">
              {settings.app_title}
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openFocusStudio(null)}
              className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--accent-secondary)] active:bg-[var(--bg-hover)]"
              aria-label="Focus Studio"
              title="Focus Studio"
            >
              <Headphones className="h-5 w-5" />
            </button>
            <Link
              href="/settings"
              aria-label="Settings"
              title="Settings"
              className="flex h-11 w-11 items-center justify-center"
            >
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent-primary)]">
                  {initials}
                </span>
              )}
            </Link>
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

        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>

      {/* Phone: "More" sheet */}
      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMoreOpen(false)}
              className="absolute inset-0 bg-[#1c1030]/55"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="More places"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-[32px] bg-[var(--bg-canvas)] px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4"
            >
              <div className="mb-3 flex items-center justify-between pl-1">
                <p className="font-editorial text-2xl text-[var(--text-primary)]">
                  Where to?
                </p>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {moreItems.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex min-h-16 items-center gap-2.5 rounded-[22px] border bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-primary)] transition active:scale-[0.97] ${
                        active
                          ? "border-[var(--accent-primary)]"
                          : "border-[var(--border-hairline)]"
                      }`}
                    >
                      <SectionIcon href={item.href} icon={item.icon} active={active} size={40} />
                      <span className="min-w-0 leading-tight">{item.label}</span>
                      {typeof item.badge === "number" && item.badge > 0 && (
                        <span className="tabular-time ml-auto rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-bold text-[var(--accent-primary)]">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
              <p className="font-editorial mb-2.5 mt-6 pl-1 text-xl text-[var(--text-primary)]">
                Choose your view
              </p>
              <ThemeGrid />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Phone: bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 grid grid-cols-5 items-center rounded-[28px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-1.5 shadow-[var(--shadow-float)] md:hidden"
      >
        {mobileTabs.slice(0, 2).map((item) => (
          <MobileTab key={item.href} item={item} active={pathname === item.href} />
        ))}
        <button
          type="button"
          onClick={() => openQuickAdd()}
          aria-label="Quick Add"
          className="btn-bloom mx-auto -mt-7 flex h-15 w-15 items-center justify-center bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] ring-4 ring-[var(--bg-canvas)]"
        >
          <Plus className="h-7 w-7" />
        </button>
        {mobileTabs.slice(2).map((item) => (
          <MobileTab key={item.href} item={item} active={pathname === item.href} />
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          aria-haspopup="dialog"
          className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold ${
            moreActive
              ? "text-[var(--accent-primary)]"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <LayoutGrid className="h-5 w-5" />
          More
          {leftOutCount > 0 && (
            <span className="absolute right-[24%] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)] ring-2 ring-[var(--bg-surface)]" />
          )}
        </button>
      </nav>

      <QuickAddModal />
      <FocusStudioModal />
    </div>
  );
}

function MobileTab({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-bold transition active:scale-95 ${
        active ? "text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
      }`}
    >
      {active ? (
        <SectionIcon href={item.href} icon={Icon} active size={32} />
      ) : (
        <Icon className="h-5 w-5" />
      )}
      {item.shortLabel}
    </Link>
  );
}
