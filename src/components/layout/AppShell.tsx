"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Ban,
  Bot,
  CalendarDays,
  Compass,
  Crown,
  Flame,
  Headphones,
  History,
  LayoutGrid,
  Layers,
  LifeBuoy,
  LogOut,
  Megaphone,
  Mic,
  Plus,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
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
import { onDemand } from "@/lib/onDemand";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";

const QuickAddModal = onDemand(async () => (await import("@/components/tasks/QuickAddModal")).QuickAddModal);
const FocusStudioModal = onDemand(
  async () => (await import("@/components/focus/FocusStudioModal")).FocusStudioModal
);

const AssistantWindow = onDemand(
  async () => (await import("@/components/assistant/AssistantWindow")).AssistantWindow
);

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
  "/my-year": "--bloom-2",
  "/left-out": "--bloom-4",
  "/boundaries": "--bloom-1",
  "/tasks": "--petal-3",
  "/support": "--bloom-4",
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
    quickAddOpen,
    focusStudioOpen,
  } = useAurelia();

  const {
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
        label: "Digital Wellbeing",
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

    items.push(
      {
        href: "/my-year",
        label: "My Year",
        shortLabel: "Year",
        icon: Sparkles,
      },
      {
        href: "/left-out",
        label: "Left-Out Tasks",
        shortLabel: "Missed",
        icon: History,
        badge: leftOutCount,
      }
    );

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
        href: "/support",
        label: "Support",
        shortLabel: "Support",
        icon: LifeBuoy,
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

  // The tapped place lights up at once, before its page has finished drawing.
  const [heading, setHeading] = useState<{ from: string; to: string } | null>(null);
  const travelling = heading !== null && heading.from === pathname;
  const current = travelling ? heading.to : pathname;
  const goTo = (href: string) => {
    if (href === pathname) return;
    const order = navItems.map((item) => item.href);
    document.documentElement.style.setProperty(
      "--travel",
      order.indexOf(href) >= order.indexOf(pathname) ? "1" : "-1"
    );
    setHeading({ from: pathname, to: href });
  };

  // Fetch every page of the menu, code included, once the app is idle, so opening
  // one is instant. The admin page checks its visitor on the server each time, so
  // it is left out.
  const placesKey = navItems
    .map((item) => item.href)
    .filter((href) => href !== "/admin")
    .join(" ");
  useEffect(() => {
    const timers = placesKey.split(" ").map((href, i) =>
      window.setTimeout(() => router.prefetch(href, { kind: "full" }), 700 + i * 120)
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [placesKey, router]);

  // Phone: five places in the bar, the add button floats above it, and "More"
  // holds everything else.
  const mobileTabs = useMemo(() => {
    const fourth = settings.feature_goals_habits ? "/goals" : "/tasks";
    return ["/today", "/calendar", "/wellbeing", fourth]
      .map((href) => navItems.find((item) => item.href === href))
      .filter((item): item is NavItem => Boolean(item));
  }, [navItems, settings.feature_goals_habits]);
  const moreItems = useMemo(
    () => navItems.filter((item) => !mobileTabs.includes(item)),
    [mobileTabs, navItems]
  );
  const moreActive = moreItems.some((item) => item.href === current);
  const [moreOpen, setMoreOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const closeAssistant = useCallback(() => setAssistantOpen(false), []);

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
    <div className="shell min-h-dvh">
      {travelling && <div className="nav-vine" aria-hidden="true" />}

      {/* Desktop Editorial Sidebar Rail */}
      <aside className="frost fixed bottom-3 left-3 top-3 z-30 hidden w-[17.5rem] flex-col justify-between gap-4 overflow-y-auto rounded-[30px] px-3.5 py-5 md:flex">
        <div className="space-y-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2">
            <Link href="/today" className="flex items-center gap-2.5">
              <BrandMark size={42} />
              <span>
                <span className="font-editorial block text-[26px] leading-none text-[var(--text-primary)]">
                  {settings.app_title}
                </span>
                <span className="mt-1 block text-xs font-semibold text-[var(--text-secondary)]">
                  Intentional OS
                </span>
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

            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              aria-haspopup="dialog"
              className="flex w-full items-center justify-between rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent-primary)] hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-[var(--accent-primary)]" />
                Ask or talk
              </span>
              <Mic className="h-4 w-4 text-[var(--accent-primary)]" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav aria-label="Main" className="space-y-1">
            {navItems.map((item) => {
              const active = current === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={item.href !== "/admin" || null}
                  onNavigate={() => goTo(item.href)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center justify-between rounded-full py-1 pl-1.5 pr-3 text-[15px] font-semibold transition ${
                    active
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="nav-pill absolute inset-0 rounded-full"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3">
                    <SectionIcon href={item.href} icon={item.icon} active={active} />
                    {item.label}
                  </span>
                  {item.href === "/wellbeing" ? (
                    <WellbeingBadge
                      locked={isStrictLocked}
                      shields={activeShieldsCount}
                    />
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
              onNavigate={() => goTo("/goals")}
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
      {/* Clipped sideways: a page gliding in must never widen the screen */}
      <div className="relative flex min-h-dvh min-w-0 flex-col overflow-x-clip pb-44 md:pb-8 md:pl-[var(--rail)]">
        {/* Mobile Top Bar */}
        <header className="frost frost-top sticky top-0 z-40 flex items-center justify-between px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden">
          <Link href="/today" onNavigate={() => goTo("/today")} className="flex min-h-11 items-center gap-2">
            <BrandMark size={34} />
            <span className="font-editorial text-2xl leading-none text-[var(--text-primary)]">
              {settings.app_title}
            </span>
          </Link>
          <div className="flex items-center">
            {isSuperAdmin && (
              <Link
                href="/admin"
                onNavigate={() => goTo("/admin")}
                aria-label="Admin Console"
                title="Admin Console"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-primary)] active:bg-[var(--bg-hover)]"
              >
                <ShieldCheck className="h-5 w-5" />
              </Link>
            )}
            <ThemeSwitcher compact />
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
              onNavigate={() => goTo("/settings")}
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
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--text-primary)]">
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
                  const active = current === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={item.href !== "/admin" || null}
                      onNavigate={() => {
                        goTo(item.href);
                        setMoreOpen(false);
                      }}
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

      {/* Phone: add button, always within reach of the thumb. On Support it would
          cover the message box. */}
      {pathname !== "/support" && (
      <>
      <button
        type="button"
        onClick={() => setAssistantOpen(true)}
        aria-label="Ask or talk to the assistant"
        aria-haspopup="dialog"
        className="frost fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+9.75rem)] right-[1.4rem] z-30 flex h-12 w-12 items-center justify-center rounded-full text-[var(--accent-primary)] transition active:scale-95 md:hidden"
      >
        <Bot className="h-6 w-6" />
      </button>
      <button
        type="button"
        onClick={() => openQuickAdd()}
        aria-label="Quick Add"
        className="btn-bloom fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.25rem)] right-4 z-30 flex h-15 w-15 items-center justify-center bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] ring-4 ring-white/35 md:hidden"
      >
        <Plus className="h-7 w-7" />
      </button>
      </>
      )}

      {/* Phone: bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] frost z-30 grid grid-cols-5 items-center rounded-[32px] p-1.5 md:hidden"
      >
        {mobileTabs.map((item) => (
          <MobileTab
            key={item.href}
            item={item}
            active={current === item.href}
            onGo={() => goTo(item.href)}
          />
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          aria-haspopup="dialog"
          className="relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[26px] text-xs font-bold text-[var(--text-primary)] transition active:scale-95"
        >
          {moreActive && <PhonePill />}
          <TabIcon icon={LayoutGrid} color="--bloom-4" active={moreActive} />
          <span className="relative">More</span>
          {leftOutCount > 0 && <TabCount count={leftOutCount} label="missed tasks" />}
        </button>
      </nav>

      <QuickAddModal when={quickAddOpen} />
      <FocusStudioModal when={focusStudioOpen} />
      <AssistantWindow
        when={assistantOpen}
        open={assistantOpen}
        onClose={closeAssistant}
      />
    </div>
  );
}

/** Says at a glance that this is the Pro space, and whether it is guarding you. */
function WellbeingBadge({ locked, shields }: { locked: boolean; shields: number }) {
  if (locked) {
    return (
      <span className="seg-active relative z-10 rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary-ink)]">
        Locked
      </span>
    );
  }
  return (
    <span className="relative z-10 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)]">
      <Crown className="h-3 w-3" />
      {shields > 0 ? `${shields} on` : "Pro"}
    </span>
  );
}

function TabIcon({
  icon: Icon,
  color,
  active,
}: {
  icon: NavItem["icon"];
  color: string;
  active: boolean;
}) {
  return (
    <span className="relative flex h-8 w-8 items-center justify-center">
      <span
        aria-hidden="true"
        className={`petal-badge absolute inset-0 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          active ? "scale-100 opacity-100" : "rotate-[-60deg] scale-50 opacity-0"
        }`}
        style={{ background: `var(${color})` }}
      />
      <span className={`relative ${active ? "text-[#241430]" : ""}`}>
        <Icon className="h-5 w-5" />
      </span>
    </span>
  );
}

/** The clear drop that slides to the place you are in. */
function PhonePill() {
  return (
    <motion.span
      layoutId="phone-nav-pill"
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className="nav-pill absolute inset-0 rounded-[26px]"
    />
  );
}

function TabCount({ count, label }: { count: number; label: string }) {
  return (
    <span className="tabular-time absolute left-[56%] top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-[11px] font-bold text-[var(--accent-primary-ink)] ring-2 ring-[var(--bg-canvas)]">
      {count}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

function MobileTab({
  item,
  active,
  onGo,
}: {
  item: NavItem;
  active: boolean;
  onGo: () => void;
}) {
  return (
    <Link
      href={item.href}
      prefetch
      onNavigate={onGo}
      aria-current={active ? "page" : undefined}
      className="relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[26px] text-xs font-bold text-[var(--text-primary)] transition active:scale-95 max-[350px]:text-[11px]"
    >
      {active && <PhonePill />}
      <TabIcon icon={item.icon} color={SECTION_COLOR[item.href] ?? "--bloom-2"} active={active} />
      <span className="relative">{item.shortLabel}</span>
      {item.href === "/wellbeing" && item.badge ? (
        <TabCount count={item.badge} label="shields on" />
      ) : null}
    </Link>
  );
}
