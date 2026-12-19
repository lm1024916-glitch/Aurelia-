"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Ban,
  CalendarDays,
  Check,
  Clock,
  Compass,
  Flame,
  History,
  Palette,
  Sparkles,
  Sun,
  Trees,
} from "lucide-react";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";
import { THEME_PRESETS } from "@/lib/themes";
import type { AppSettings, ThemeId } from "@/types/aurelia";

type PreviewTab = "today" | "calendar" | "goals" | "leftout" | "boundaries";

export function LandingShowcase({ settings }: { settings: AppSettings }) {
  const [previewTheme, setPreviewTheme] = useState<ThemeId>(
    settings.default_theme
  );
  const [activeTab, setActiveTab] = useState<PreviewTab>("today");

  // Interactive demo toggles inside the showcase preview
  const [demoTasks, setDemoTasks] = useState([
    {
      id: 1,
      title: "Architecture & Product Strategy Review",
      time: "09:00 AM – 10:30 AM",
      duration: "1h 30m",
      category: "Work",
      dot: "#C46D53",
      done: true,
    },
    {
      id: 2,
      title: "Deep Writing: Q1 Editorial Essay",
      time: "11:00 AM – 12:30 PM",
      duration: "1h 30m",
      category: "Deep Focus",
      dot: "#5F856D",
      done: false,
      active: true,
    },
    {
      id: 3,
      title: "Sunset Run along the Riverfront",
      time: "05:30 PM – 06:15 PM",
      duration: "45m",
      category: "Health",
      dot: "#3864E5",
      done: false,
    },
  ]);

  const [demoBoundaries, setDemoBoundaries] = useState([
    { id: 1, text: "No doomscrolling before 10:00 AM", streak: 14, kept: true },
    { id: 2, text: "Decline unscheduled morning calls", streak: 9, kept: true },
    { id: 3, text: "No screens after 10:30 PM", streak: 6, kept: false },
  ]);

  const [demoSteps, setDemoSteps] = useState([
    { id: 1, text: "Define Q1 calm weekly cadence", done: true },
    { id: 2, text: "Block 90m Tuesday & Thursday deep focus", done: true },
    { id: 3, text: "Ship milestone 1 before Feb 2027", done: false },
  ]);
  const [demoHabits, setDemoHabits] = useState([
    { id: 1, text: "20m Morning Walk", done: true },
    { id: 2, text: "Read 15 Pages", done: false },
  ]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", previewTheme);
  }, [previewTheme]);

  const completedCount = demoTasks.filter((t) => t.done).length;
  const pct = Math.round((completedCount / demoTasks.length) * 100);

  return (
    <div className="min-h-dvh">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-xs">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="font-editorial text-2xl tracking-tight text-[var(--text-primary)]">
              {settings.app_title}
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-[var(--text-secondary)] md:flex">
            <a href="#preview" className="hover:text-[var(--text-primary)]">
              Product
            </a>
            <a href="#themes" className="hover:text-[var(--text-primary)]">
              Themes
            </a>
            <a href="#pricing" className="hover:text-[var(--text-primary)]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth"
              className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              Log In
            </Link>
            <Link
              href="/auth?mode=signup"
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs transition hover:opacity-95"
            >
              {settings.waitlist_mode || !settings.feature_signups_enabled
                ? "Join Waitlist"
                : "Get Started"}
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-8 sm:pt-20">
        <div className="mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-xs"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Intentional Time-Blocking, Rollover Clarity & Daily Boundaries
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.06 }}
            className="font-editorial mt-6 text-5xl leading-[1.06] text-[var(--text-primary)] sm:text-7xl"
          >
            A calmer home for <span className="italic">every hour</span> you
            protect.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12 }}
            className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg"
          >
            {settings.app_title} unites an editorial calendar, natural-language
            scheduling, 2027 goals &amp; daily habits, guilt-free rollover, and
            a calm Forest consistency layer on one serene canvas.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.18 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
          >
            <Link
              href="/auth?mode=signup"
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-primary-ink)] shadow-md transition hover:opacity-95"
            >
              {settings.waitlist_mode || !settings.feature_signups_enabled
                ? "Request Early Access"
                : "Start Free Today"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#preview"
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-3.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              Explore Live Preview
            </a>
          </motion.div>

          {/* Live Theme Selector Strip */}
          <div id="themes" className="mt-10 flex flex-wrap items-center justify-center gap-2">
            <span className="mr-1 flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <Palette className="h-3.5 w-3.5" /> Try atmosphere:
            </span>
            {THEME_PRESETS.map((preset) => {
              const active = previewTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPreviewTheme(preset.id)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="flex -space-x-1">
                    {preset.swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="h-3 w-3 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                  {preset.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Interactive UI Showcase Frame */}
        <div id="preview" className="surface-card mt-14 overflow-hidden p-3 sm:p-5">
          {/* Interactive Tab Switcher */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["today", "Today's Focus", Sun],
                  ["calendar", "Calendar Grid", CalendarDays],
                  ["goals", "2027 Goals & Forest", Compass],
                  ["leftout", "Left-Out Rollover", History],
                  ["boundaries", "Not-To-Do List", Ban],
                ] as [
                  PreviewTab,
                  string,
                  React.ComponentType<{ className?: string }>,
                ][]
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    activeTab === key
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Interactive Preview · Click items to test
            </span>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === "today" && (
              <motion.div
                key="today-preview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="grid grid-cols-1 gap-5 rounded-2xl bg-[var(--bg-canvas)]/60 p-4 sm:p-6 lg:grid-cols-3"
              >
                <div className="space-y-4 lg:col-span-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                      Chronological Schedule
                    </p>
                    <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                      Morning & Deep Focus
                    </h3>
                  </div>

                  <div className="space-y-2.5">
                    {demoTasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setDemoTasks((prev) =>
                            prev.map((item) =>
                              item.id === t.id
                                ? { ...item, done: !item.done }
                                : item
                            )
                          )
                        }
                        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-left transition hover:border-[var(--accent-primary)]/45"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                              t.done
                                ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white"
                                : "border-[var(--border-strong)]"
                            }`}
                          >
                            {t.done && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                          <div>
                            <p
                              className={`text-sm font-semibold ${
                                t.done
                                  ? "text-[var(--text-muted)] line-through"
                                  : "text-[var(--text-primary)]"
                              }`}
                            >
                              {t.title}
                            </p>
                            <p className="tabular-time mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                              <Clock className="h-3 w-3" /> {t.time} ·{" "}
                              {t.duration}
                            </p>
                          </div>
                        </div>

                        <span className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: t.dot }}
                          />
                          {t.category}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-center">
                  <div className="tabular-time font-editorial text-6xl text-[var(--accent-primary)]">
                    {pct}%
                  </div>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
                    Today Completed
                  </p>
                  <p className="tabular-time mt-2 text-xs text-[var(--text-secondary)]">
                    {completedCount} of {demoTasks.length} intentions checked off
                  </p>
                </div>
              </motion.div>
            )}

            {activeTab === "calendar" && (
              <motion.div
                key="calendar-preview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl bg-[var(--bg-canvas)]/60 p-4 sm:p-6"
              >
                <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                    (d) => (
                      <div key={d} className="pb-2">
                        {d}
                      </div>
                    )
                  )}
                  {Array.from({ length: 14 }, (_, i) => i + 15).map((day) => {
                    const marked = [16, 19, 21, 24, 27].includes(day);
                    const today = day === 19;
                    return (
                      <div
                        key={day}
                        className={`flex min-h-[68px] flex-col items-start justify-between rounded-xl border p-2 text-left ${
                          today
                            ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                            : "border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        <span className="tabular-time text-xs font-semibold text-[var(--text-primary)]">
                          {day}
                        </span>
                        {marked && (
                          <span className="w-full truncate rounded-md bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-primary)]">
                            {day === 19 ? "Launch" : day === 24 ? "Review" : "Focus"}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {activeTab === "goals" && (
              <motion.div
                key="goals-preview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="grid grid-cols-1 gap-5 rounded-2xl bg-[var(--bg-canvas)]/60 p-4 sm:p-6 lg:grid-cols-3"
              >
                <div className="space-y-3 lg:col-span-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-secondary)]">
                      2027 North Star Goal &amp; Daily Habits
                    </p>
                    <h3 className="font-editorial text-2xl text-[var(--text-primary)]">
                      Build my calm creative studio in 2027
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {demoSteps.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          setDemoSteps((prev) =>
                            prev.map((item) =>
                              item.id === s.id
                                ? { ...item, done: !item.done }
                                : item
                            )
                          )
                        }
                        className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 text-left text-sm"
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            s.done
                              ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white"
                              : "border-[var(--border-strong)]"
                          }`}
                        >
                          {s.done && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span
                          className={
                            s.done
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]"
                          }
                        >
                          {s.text}
                        </span>
                      </button>
                    ))}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {demoHabits.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() =>
                            setDemoHabits((prev) =>
                              prev.map((item) =>
                                item.id === h.id
                                  ? { ...item, done: !item.done }
                                  : item
                              )
                            )
                          }
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition ${
                            h.done
                              ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          {h.text}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-center">
                  <ForestTreeArtwork
                    stage={
                      demoSteps.filter((s) => s.done).length +
                        demoHabits.filter((h) => h.done).length >=
                      4
                        ? 4
                        : 3
                    }
                    species="sakura"
                    size={96}
                  />
                  <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-secondary)]">
                    <Trees className="h-3.5 w-3.5" /> Forest Grove Active
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Toggle steps &amp; habits to watch your tree bloom
                  </p>
                </div>
              </motion.div>
            )}

            {activeTab === "leftout" && (
              <motion.div
                key="leftout-preview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="space-y-3 rounded-2xl bg-[var(--bg-canvas)]/60 p-4 sm:p-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-2xl text-[var(--text-primary)]">
                    Rolled Over Without Guilt
                  </h3>
                  <span className="rounded-full bg-[rgba(196,79,68,0.12)] px-3 py-1 text-xs font-semibold text-[#C44F44]">
                    2 days overdue
                  </span>
                </div>
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      Finalize Q4 Investor Update Memo
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Originally scheduled for Thursday · 02:00 PM
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)]">
                      Move to Today
                    </span>
                    <span className="rounded-xl border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
                      Reschedule
                    </span>
                    <span className="rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                      Drop / Archive
                    </span>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "boundaries" && (
              <motion.div
                key="boundaries-preview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="space-y-2.5 rounded-2xl bg-[var(--bg-canvas)]/60 p-4 sm:p-6"
              >
                {demoBoundaries.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      setDemoBoundaries((prev) =>
                        prev.map((item) =>
                          item.id === b.id
                            ? { ...item, kept: !item.kept }
                            : item
                        )
                      )
                    }
                    className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-left"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          b.kept
                            ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white"
                            : "border-[var(--border-strong)]"
                        }`}
                      >
                        {b.kept && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {b.text}
                      </span>
                    </div>
                    <span className="tabular-time inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)]">
                      <Flame className="h-3.5 w-3.5" /> {b.streak}d
                    </span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="mx-auto max-w-5xl px-4 py-16 sm:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Simple Pricing
          </p>
          <h2 className="font-editorial mt-2 text-4xl text-[var(--text-primary)] sm:text-5xl">
            Designed for daily calm
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Free Tier */}
          <div className="surface-card flex flex-col justify-between p-7">
            <div>
              <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                Essential
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Everything you need to plan your day with intention.
              </p>
              <div className="tabular-time font-editorial mt-5 text-5xl text-[var(--text-primary)]">
                $0 <span className="font-sans text-xs text-[var(--text-muted)]">/ forever</span>
              </div>

              <ul className="mt-6 space-y-2.5 text-sm text-[var(--text-secondary)]">
                {[
                  "Today's Focus & natural-language scheduling",
                  "Month, Week & Day calendar views",
                  "2027 North Star goals, habits & Forest rewards",
                  "Left-Out rollover & Not-To-Do boundaries",
                  "Warm Linen & Minimalist Snow themes",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/auth?mode=signup"
              className="mt-8 block rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-3 text-center text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              Start Free
            </Link>
          </div>

          {/* Pro Tier */}
          <div className="surface-card relative flex flex-col justify-between border-[var(--accent-primary)]/40 p-7">
            <span className="absolute right-6 top-6 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Studio Pro
            </span>
            <div>
              <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                Aurelia Pro
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                For deliberate builders, founders, and deep creatives.
              </p>
              <div className="tabular-time font-editorial mt-5 text-5xl text-[var(--text-primary)]">
                $12 <span className="font-sans text-xs text-[var(--text-muted)]">/ month</span>
              </div>

              <ul className="mt-6 space-y-2.5 text-sm text-[var(--text-secondary)]">
                {[
                  "Everything in Essential",
                  "Midnight Obsidian & Botanical Mist themes",
                  "Unlimited recurring boundaries & streak analytics",
                  "Full JSON & CSV workspace exports",
                  "Priority support & early access releases",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/auth?mode=signup"
              className="mt-8 block rounded-2xl bg-[var(--accent-primary)] py-3 text-center text-xs font-semibold text-[var(--accent-primary-ink)] shadow-sm transition hover:opacity-95"
            >
              Get {settings.app_title} Pro
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--border-hairline)] py-8 text-center text-xs text-[var(--text-muted)]">
        {settings.app_title} · Support:{" "}
        <a
          href={`mailto:${settings.support_email}`}
          className="underline hover:text-[var(--text-primary)]"
        >
          {settings.support_email}
        </a>
      </footer>
    </div>
  );
}
