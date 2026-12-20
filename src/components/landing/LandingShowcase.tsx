"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  Headphones,
  HeartHandshake,
  History,
  Palette,
  Sparkles,
  Sun,
  Trees,
  Wand2,
} from "lucide-react";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";
import { PwaInstallButton } from "@/components/pwa/PwaInstallControl";
import { formatShortDate, formatTime } from "@/lib/date";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { STAGE_LABELS, type TreeSpecies, type TreeStage } from "@/lib/forest";
import { parseNaturalTaskInput } from "@/lib/naturalLanguage";
import { THEME_PRESETS } from "@/lib/themes";
import type { AppSettings, ThemeId } from "@/types/aurelia";

type PreviewTab = "today" | "calendar" | "goals" | "leftout" | "boundaries";

const SAMPLE_PROMPTS = [
  "Deep work on 2027 launch tomorrow 9am for 90m #DeepFocus !high",
  "Morning run at 7:30am - 8:15am #Health",
  "Ship creative studio jan 15 at 2pm *milestone !urgent",
];

const HERO_FOREST_STAGES: { stage: TreeStage; species: TreeSpecies }[] = [
  { stage: 0, species: "olive" },
  { stage: 1, species: "pine" },
  { stage: 2, species: "cypress" },
  { stage: 3, species: "cedar" },
  { stage: 4, species: "sakura" },
];

export function LandingShowcase({ settings }: { settings: AppSettings }) {
  const [previewTheme, setPreviewTheme] = useState<ThemeId>(
    settings.default_theme
  );
  const [activeTab, setActiveTab] = useState<PreviewTab>("today");
  const [heroNaturalInput, setHeroNaturalInput] = useState(SAMPLE_PROMPTS[0]);
  const { todayKey } = useHydratedToday();

  const parsedHero = useMemo(
    () =>
      parseNaturalTaskInput(
        heroNaturalInput.trim() || SAMPLE_PROMPTS[0],
        todayKey
      ),
    [heroNaturalInput, todayKey]
  );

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
  const heroForestStage: TreeStage =
    demoSteps.filter((s) => s.done).length +
      demoHabits.filter((h) => h.done).length >=
    4
      ? 4
      : 3;

  return (
    <div className="min-h-dvh">
      {/* Floating Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-glass)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="accent-glow-ring flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="font-editorial text-2xl tracking-tight text-[var(--text-primary)]">
              {settings.app_title}
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-semibold text-[var(--text-secondary)] md:flex">
            <a href="#features" className="transition hover:text-[var(--text-primary)]">
              Features
            </a>
            <a href="#preview" className="transition hover:text-[var(--text-primary)]">
              Studio
            </a>
            <a href="#themes" className="transition hover:text-[var(--text-primary)]">
              Atmospheres
            </a>
            <a href="#pricing" className="transition hover:text-[var(--text-primary)]">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <LandingThemeBar
              previewTheme={previewTheme}
              onSelect={setPreviewTheme}
              className="hidden sm:flex"
            />
            <Link
              href="/auth"
              className="shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              Log In
            </Link>
            <Link
              href="/auth?mode=signup"
              className="accent-glow-ring shrink-0 whitespace-nowrap rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-ink)] transition hover:opacity-95"
            >
              {settings.waitlist_mode || !settings.feature_signups_enabled
                ? "Join Waitlist"
                : "Get Started"}
            </Link>
          </div>
        </div>
      </header>

      {/* Magnetic Atmospheric Hero */}
      <section className="relative overflow-hidden px-4 pb-16 pt-12 sm:px-8 sm:pt-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem]"
          style={{
            background:
              "radial-gradient(ellipse 65% 55% at 50% 15%, var(--accent-soft), transparent 72%)",
          }}
        />

        <div className="mx-auto max-w-5xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface-glass)] px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            All-In-One Calendar, Focus Audio, 2027 Goals &amp; Living Forest
          </div>

          <h1 className="font-editorial mt-6 text-5xl leading-[1.03] text-[var(--text-primary)] sm:text-7xl">
            A calmer home for{" "}
            <span className="editorial-gradient-text italic">every hour</span>{" "}
            you protect.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
            {settings.app_title} brings time-blocking, natural-language entry,
            ambient focus soundscapes, 2027 goal breakdowns, daily habits, and a
            living botanical Forest together on one refined editorial canvas.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/auth?mode=signup"
              className="accent-glow-ring inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-7 py-3.5 text-sm font-semibold text-[var(--accent-primary-ink)] transition hover:scale-[1.01] hover:opacity-95"
            >
              {settings.waitlist_mode || !settings.feature_signups_enabled
                ? "Request Early Access"
                : "Start Free Today"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#preview"
              className="surface-glass inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-surface)]"
            >
              Explore Interactive Studio
            </a>
            <PwaInstallButton variant="button" />
          </div>

          <div className="mt-5 flex items-center justify-center gap-2 sm:hidden">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Theme:
            </span>
            <LandingThemeBar
              previewTheme={previewTheme}
              onSelect={setPreviewTheme}
            />
          </div>

          {/* Interactive Try-It Natural Language Sandbox + Trio Showcase */}
          <div className="mt-12 grid grid-cols-1 gap-4 text-left lg:grid-cols-12">
            {/* Left Floating Card: Focus Studio + Ambient Audio */}
            <div className="surface-card surface-interactive flex flex-col justify-between p-5 lg:col-span-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-secondary)]">
                  <Headphones className="h-3.5 w-3.5" /> Focus Audio
                </span>
                <div className="flex h-3.5 items-end gap-0.5">
                  {[0, 0.25, 0.45, 0.15].map((delay, i) => (
                    <span
                      key={i}
                      style={{ animationDelay: `${delay}s` }}
                      className="animate-soundbar h-full w-1 rounded-full bg-[var(--accent-secondary)]"
                    />
                  ))}
                </div>
              </div>
              <div className="my-4 flex items-baseline gap-2">
                <span className="tabular-time font-editorial text-4xl text-[var(--text-primary)]">
                  25:00
                </span>
                <span className="text-xs text-[var(--text-muted)]">Felt Piano</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Built-in Web Audio soundscapes &amp; orbital timer inside every task.
              </p>
            </div>

            {/* Center Hero Interactive Sandbox: Natural Language -> Live Card */}
            <div className="surface-card accent-glow-ring flex flex-col justify-between p-5 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                  <Wand2 className="h-3.5 w-3.5" /> Try Natural Entry Live
                </span>
                <div className="flex flex-wrap gap-1">
                  {SAMPLE_PROMPTS.map((sample, idx) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setHeroNaturalInput(sample)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium transition ${
                        heroNaturalInput === sample
                          ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      Preset {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                aria-label="Try natural language task input"
                value={heroNaturalInput}
                onChange={(e) => setHeroNaturalInput(e.target.value)}
                placeholder="Type naturally: 'Write newsletter tomorrow 9am for 45m !high'"
                className="mt-3 w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55 px-3.5 py-2.5">
                <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {parsedHero.title}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="tabular-time rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 font-medium text-[var(--text-secondary)]">
                    {formatShortDate(parsedHero.scheduledDate)}
                  </span>
                  <span className="tabular-time rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 font-medium text-[var(--text-primary)]">
                    {parsedHero.startTime
                      ? formatTime(parsedHero.startTime, "12h")
                      : "Anytime"}
                  </span>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent-primary)]">
                    {parsedHero.category}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Floating Card: 5-Stage Living Forest */}
            <div className="surface-card surface-interactive flex flex-col justify-between p-5 lg:col-span-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-secondary)]">
                  <Trees className="h-3.5 w-3.5" /> Living Forest
                </span>
                <span className="tabular-time text-[11px] font-semibold text-[var(--accent-primary)]">
                  5 Stages
                </span>
              </div>
              <div className="my-2 flex items-end justify-between gap-1">
                {HERO_FOREST_STAGES.map((item) => (
                  <div
                    key={item.stage}
                    title={STAGE_LABELS[item.stage]}
                    className="flex flex-col items-center"
                  >
                    <ForestTreeArtwork
                      stage={item.stage}
                      species={item.species}
                      size={40}
                    />
                  </div>
                ))}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Every task, habit, and goal step grows your botanical grove.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Feature Showcase */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
              Crafted For Calm Momentum
            </p>
            <h2 className="font-editorial mt-1.5 text-4xl text-[var(--text-primary)] sm:text-5xl">
              Everything intentional, <span className="italic">never crowded</span>.
            </h2>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
            Replace fragmented to-do lists, habit apps, timers, and spreadsheets
            with one deeply cohesive sanctuary.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Clock,
              title: "Exact Time-Blocking & Flow",
              desc: "See your day chronologically with live 'Now & Up Next' awareness and drag-and-drop calendar rescheduling.",
              accent: "var(--accent-primary)",
            },
            {
              icon: Headphones,
              title: "Ambient Focus Studio",
              desc: "Click Focus on any task for an orbital countdown timer with real Rain on Window audio, Felt Piano, Acoustic Guitar, Celtic Harp & Tibetan Bowls.",
              accent: "var(--accent-secondary)",
            },
            {
              icon: Compass,
              title: "2027 North Star & Steps",
              desc: "Pick one big 2027 goal, break it into calm smaller milestones, and send any step directly onto Today.",
              accent: "var(--accent-primary)",
            },
            {
              icon: HeartHandshake,
              title: "Daily Pulse & Intentions",
              desc: "Check in with your energy mood each morning and anchor your day with a single calm intention sentence.",
              accent: "var(--accent-secondary)",
            },
            {
              icon: History,
              title: "Guilt-Free Rollover Queue",
              desc: "Left-out items never disappear or shame you—move to Today, reschedule, or consciously archive in one click.",
              accent: "var(--accent-primary)",
            },
            {
              icon: Ban,
              title: "Not-To-Do Boundaries",
              desc: "Protect your peace with daily and recurring rules, end-of-day discipline checkmarks, and streak tracking.",
              accent: "var(--accent-secondary)",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="surface-card surface-interactive flex flex-col justify-between p-6"
              >
                <div>
                  <span
                    className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--bg-subtle)]"
                    style={{ color: card.accent }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="font-editorial text-2xl text-[var(--text-primary)]">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {card.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Curated Stationery Atmosphere Gallery */}
      <section id="themes" className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
        <div className="surface-card p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                <Palette className="h-3.5 w-3.5" /> Curated Atmosphere Engine
              </p>
              <h2 className="font-editorial mt-1 text-3xl text-[var(--text-primary)] sm:text-4xl">
                Four collectible editorial palettes
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Click any card to transform this entire page live
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {THEME_PRESETS.map((preset) => {
              const active = previewTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPreviewTheme(preset.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                    active
                      ? "accent-glow-ring border-[var(--accent-primary)] bg-[var(--accent-soft)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex -space-x-1.5">
                      {preset.swatches.map((hex, i) => (
                        <span
                          key={i}
                          className="h-5 w-5 rounded-full border border-black/15 shadow-xs"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    {preset.isPro ? (
                      <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                        Pro
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                        Included
                      </span>
                    )}
                  </div>
                  <div className="mt-4">
                    <p className="font-editorial text-2xl text-[var(--text-primary)]">
                      {preset.name}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {preset.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Interactive Workspace Theatre */}
      <section id="preview" className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        <div className="surface-card overflow-hidden p-4 sm:p-6">
          {/* Studio Window Chrome + Interactive Tabs */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-1.5 sm:flex">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E26D5A]/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#E6B85C]/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#61A375]/70" />
              </div>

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
                        ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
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
                className="grid grid-cols-1 gap-5 rounded-2xl bg-[var(--bg-canvas)]/70 p-4 sm:p-6 lg:grid-cols-3"
              >
                <div className="space-y-4 lg:col-span-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                      Chronological Schedule
                    </p>
                    <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                      Morning &amp; Deep Focus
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
                className="rounded-2xl bg-[var(--bg-canvas)]/70 p-4 sm:p-6"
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
                className="grid grid-cols-1 gap-5 rounded-2xl bg-[var(--bg-canvas)]/70 p-4 sm:p-6 lg:grid-cols-3"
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
                    stage={heroForestStage}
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
                className="space-y-3 rounded-2xl bg-[var(--bg-canvas)]/70 p-4 sm:p-6"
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
                className="space-y-2.5 rounded-2xl bg-[var(--bg-canvas)]/70 p-4 sm:p-6"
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
          <div className="surface-card surface-interactive flex flex-col justify-between p-7">
            <div>
              <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                Essential
              </h3>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Everything you need to plan your day with intention.
              </p>
              <div className="tabular-time font-editorial mt-5 text-5xl text-[var(--text-primary)]">
                $0{" "}
                <span className="font-sans text-xs text-[var(--text-muted)]">
                  / forever
                </span>
              </div>

              <ul className="mt-6 space-y-2.5 text-sm text-[var(--text-secondary)]">
                {[
                  "Today's Focus, Daily Pulse & natural-language scheduling",
                  "Month, Week & Day calendar views",
                  "2027 North Star goals, habits & Forest rewards",
                  "Ambient Focus Studio timer & soundscapes",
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
          <div className="surface-card accent-glow-ring surface-interactive relative flex flex-col justify-between border-[var(--accent-primary)]/45 p-7">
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
                $9{" "}
                <span className="font-sans text-xs text-[var(--text-muted)]">
                  / month
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-[var(--accent-primary)]">
                or $79 / year · Save 27%
              </p>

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
              className="accent-glow-ring mt-8 block rounded-2xl bg-[var(--accent-primary)] py-3 text-center text-xs font-semibold text-[var(--accent-primary-ink)] transition hover:opacity-95"
            >
              Get {settings.app_title} Pro
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--border-hairline)] py-8 text-center text-xs text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <span>
            {settings.app_title} · Support:{" "}
            <a
              href={`mailto:${settings.support_email}`}
              className="underline hover:text-[var(--text-primary)]"
            >
              {settings.support_email}
            </a>
          </span>
          <Link href="/privacy" className="underline hover:text-[var(--text-primary)]">
            Privacy Policy
          </Link>
          <Link href="/terms" className="underline hover:text-[var(--text-primary)]">
            Terms
          </Link>
          <Link href="/delete-account" className="underline hover:text-[var(--text-primary)]">
            Delete Account
          </Link>
        </div>
      </footer>
    </div>
  );
}

function LandingThemeBar({
  previewTheme,
  onSelect,
  className = "",
}: {
  previewTheme: ThemeId;
  onSelect: (id: ThemeId) => void;
  className?: string;
}) {
  return (
    <div
      className={`flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 p-1 ${className}`}
      role="group"
      aria-label="Preview theme"
    >
      {THEME_PRESETS.map((preset) => {
        const active = previewTheme === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelect(preset.id)}
            title={`${preset.name}${preset.isPro ? " (Pro)" : ""}`}
            aria-label={`Preview ${preset.name} theme`}
            aria-pressed={active}
            className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
              active
                ? "ring-2 ring-[var(--accent-primary)] ring-offset-1 ring-offset-[var(--bg-canvas)]"
                : "opacity-80 hover:opacity-100"
            }`}
          >
            <span
              className="h-4 w-4 rounded-full border border-black/15"
              style={{
                background: `linear-gradient(135deg, ${preset.swatches[0]} 52%, ${preset.swatches[1]} 52%)`,
              }}
            />
          </button>
        );
      })}
    </div>
  );
}
