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
  CloudSun,
  Compass,
  Flame,
  History,
  Smartphone,
  Sun,
  Trees,
  Wand2,
} from "lucide-react";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";
import { LandingWellbeing } from "@/components/landing/LandingWellbeing";
import { LandingHero } from "@/components/landing/LandingHero";
import { BrandMark } from "@/components/scenery/BrandMark";
import { TRADEMARK_NOTICE } from "@/components/legal/LegalPage";
import { LivingScene, type SceneProp } from "@/components/scenery/LivingScene";
import { formatShortDate, formatTime } from "@/lib/date";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { STAGE_LABELS, type TreeSpecies, type TreeStage } from "@/lib/forest";
import { parseNaturalTaskInput } from "@/lib/naturalLanguage";
import { THEME_PRESETS } from "@/lib/themes";
import type { AppSettings, ThemeId } from "@/types/aurelia";

type PreviewTab = "today" | "calendar" | "goals" | "leftout" | "boundaries";

const THEME_PROPS: Record<ThemeId, SceneProp> = {
  "warm-linen": "cottage",
  "midnight-obsidian": "lantern",
  "botanical-mist": "gate",
  "minimalist-snow": "kites",
};

const FEATURES = [
  {
    icon: Clock,
    title: "Your day, hour by hour",
    desc: "See what is happening now and what comes next. Drag tasks to a new day on the calendar.",
    color: "--bloom-1",
  },
  {
    icon: Compass,
    title: "One big goal for 2027",
    desc: "Break it into small steps, then send any step straight to today.",
    color: "--bloom-2",
  },
  {
    icon: History,
    title: "Missed it? No guilt",
    desc: "Unfinished tasks wait for you. Bring them back, move them, or let them go.",
    color: "--bloom-4",
  },
  {
    icon: Ban,
    title: "A not-to-do list",
    desc: "Set the rules that protect your energy, and build a streak by keeping them.",
    color: "--petal-3",
  },
  {
    icon: CloudSun,
    title: "A check-in each morning",
    desc: "Tell it how you feel and set one intention. The weather over your day changes to match.",
    color: "--leaf",
  },
  {
    icon: Smartphone,
    title: "Install it like an app",
    desc: "Add it to your phone or computer and open your garden from the home screen.",
    color: "--bloom-1",
  },
];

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
      dot: "#E0553A",
      done: true,
    },
    {
      id: 2,
      title: "Deep Writing: Q1 Editorial Essay",
      time: "11:00 AM – 12:30 PM",
      duration: "1h 30m",
      category: "Deep Focus",
      dot: "#4C9A72",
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
      <header className="absolute inset-x-0 top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 max-[389px]:px-3 sm:px-8">
          <Link href="/" className="flex min-h-11 items-center gap-2.5">
            <BrandMark size={40} />
            <span className="font-editorial text-[26px] leading-none text-[var(--text-primary)] max-[389px]:text-[21px]">
              {settings.app_title}
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-[15px] font-semibold text-[var(--text-primary)] md:flex">
            <a href="#features" className="py-3 underline-offset-4 hover:underline">
              Features
            </a>
            <a href="#wellbeing" className="py-3 underline-offset-4 hover:underline">
              Digital Wellbeing
            </a>
            <a href="#preview" className="py-3 underline-offset-4 hover:underline">
              Try it
            </a>
            <a href="#themes" className="py-3 underline-offset-4 hover:underline">
              Themes
            </a>
            <a href="#pricing" className="py-3 underline-offset-4 hover:underline">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link
              href="/auth"
              className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full px-3 text-[15px] font-semibold text-[var(--text-primary)] underline-offset-4 hover:underline max-[389px]:px-1.5"
            >
              Log in
            </Link>
            <Link
              href="/auth?mode=signup"
              className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-[var(--bg-surface)] px-5 text-[15px] font-bold text-[var(--text-primary)] shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 max-[389px]:px-3.5"
            >
              {settings.waitlist_mode || !settings.feature_signups_enabled
                ? "Join waitlist"
                : "Get started"}
            </Link>
          </div>
        </div>
      </header>

      <LandingHero
        settings={settings}
        theme={previewTheme}
        onTheme={setPreviewTheme}
      />

      {/* Natural-language entry, live */}
      <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-28">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[0.85fr_1fr] lg:gap-14">
          <div>
            <h2 className="font-editorial text-4xl leading-[1.08] text-[var(--text-primary)] sm:text-5xl">
              Say it the way you think it
            </h2>
            <p className="mt-4 max-w-md text-[17px] leading-relaxed text-[var(--text-secondary)]">
              Type a sentence. {settings.app_title} finds the day, the time, the
              length and the category for you. Go on, change the words.
            </p>
          </div>
          <div className="surface-card card-sprig p-5 sm:p-7">
            <input
              type="text"
              aria-label="Try natural language task input"
              value={heroNaturalInput}
              onChange={(e) => setHeroNaturalInput(e.target.value)}
              placeholder="Write newsletter tomorrow 9am for 45m !high"
              className="min-h-14 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 text-base font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <div className="mt-5 flex items-start gap-3.5">
              <span className="petal-badge flex h-12 w-12 shrink-0 items-center justify-center bg-[var(--bloom-2)] text-[#241430]">
                <Wand2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-bold leading-snug text-[var(--text-primary)]">
                  {parsedHero.title}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <span className="tabular-time rounded-full bg-[var(--bg-subtle)] px-3 py-1">
                    {formatShortDate(parsedHero.scheduledDate)}
                  </span>
                  <span className="tabular-time rounded-full bg-[var(--bg-subtle)] px-3 py-1">
                    {parsedHero.startTime
                      ? formatTime(parsedHero.startTime, "12h")
                      : "Anytime"}
                  </span>
                  <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[var(--accent-primary)]">
                    {parsedHero.category}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-[var(--text-secondary)]">Or try:</span>
              {SAMPLE_PROMPTS.map((sample, idx) => (
                <button
                  key={sample}
                  type="button"
                  aria-pressed={heroNaturalInput === sample}
                  onClick={() => setHeroNaturalInput(sample)}
                  className={`min-h-10 rounded-full px-4 font-semibold transition active:scale-95 ${
                    heroNaturalInput === sample
                      ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:brightness-95"
                  }`}
                >
                  {["Deep work", "Morning run", "Big launch"][idx]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-20 sm:px-8 sm:pt-28">
        <h2 className="font-editorial max-w-2xl text-4xl leading-[1.08] text-[var(--text-primary)] sm:text-5xl">
          Everything your day needs to grow
        </h2>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-6">
          {/* Forest */}
          <article className="surface-card relative isolate flex min-h-[380px] flex-col justify-between overflow-hidden md:col-span-4">
            <LivingScene className="-z-10" height="15rem" prop="flag" />
            <div className="max-w-md p-6 sm:p-8">
              <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                A forest you grow yourself
              </h3>
              <p className="mt-2 text-base font-medium leading-relaxed text-[var(--text-primary)]">
                Tasks, habits and goal steps feed one tree a day. Look back and
                walk through the year you made.
              </p>
            </div>
            <div className="flex items-end justify-between px-3 pb-2 sm:px-8">
              {HERO_FOREST_STAGES.map((item) => (
                <div key={item.stage} title={STAGE_LABELS[item.stage]}>
                  <ForestTreeArtwork
                    stage={item.stage}
                    species={item.species}
                    size={52 + item.stage * 16}
                    className="h-auto max-w-full"
                  />
                </div>
              ))}
            </div>
          </article>

          {/* Focus */}
          <article
            data-theme="midnight-obsidian"
            className="surface-card relative isolate flex min-h-[380px] flex-col justify-between overflow-hidden md:col-span-2"
          >
            <LivingScene className="-z-10" height="13rem" orbX={600} rise={0.9} />
            <div className="p-6 sm:p-7">
              <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                Focus with the rain
              </h3>
              <p className="mt-2 text-base font-medium leading-relaxed text-[var(--text-primary)]">
                A timer with rain, piano, guitar, harp and singing bowls.
              </p>
            </div>
            <div className="m-4 flex items-center justify-between rounded-[22px] bg-[var(--bg-surface)] px-5 py-3.5">
              <span className="tabular-time font-editorial text-3xl text-[var(--text-primary)]">
                25:00
              </span>
              <span className="flex h-7 items-end gap-1" aria-hidden="true">
                {[0, 0.25, 0.45, 0.15, 0.35].map((delay) => (
                  <span
                    key={delay}
                    style={{ animationDelay: `${delay}s` }}
                    className="animate-soundbar h-full w-1.5 rounded-full bg-[var(--accent-primary)]"
                  />
                ))}
              </span>
            </div>
          </article>

          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <article
                key={f.title}
                className="reveal rounded-[28px] p-6 md:col-span-3 lg:col-span-2 lg:p-7"
                style={{
                  background: `color-mix(in srgb, var(${f.color}) 26%, var(--bg-canvas))`,
                }}
              >
                <span
                  className="petal-badge flex h-14 w-14 items-center justify-center text-[#241430]"
                  style={{ background: `var(${f.color})` }}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="font-editorial mt-4 text-2xl text-[var(--text-primary)]">
                  {f.title}
                </h3>
                <p className="mt-1.5 max-w-md text-base leading-relaxed text-[var(--text-primary)]">
                  {f.desc}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <LandingWellbeing appTitle={settings.app_title} />

      {/* Themes: four landscapes */}
      <section id="themes" className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-20 sm:px-8 sm:pt-28">
        <h2 className="font-editorial text-4xl leading-[1.08] text-[var(--text-primary)] sm:text-5xl">
          Pick the view from your window
        </h2>
        <p className="mt-3 text-[17px] text-[var(--text-secondary)]">
          Tap one and this whole page moves there.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {THEME_PRESETS.map((preset) => {
            const active = previewTheme === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPreviewTheme(preset.id)}
                className={`surface-interactive overflow-hidden rounded-[28px] border-[3px] text-left active:scale-[0.985] ${
                  active
                    ? "border-[var(--accent-primary)]"
                    : "border-[var(--bg-surface)]"
                }`}
              >
                <span
                  data-theme={preset.id}
                  className="relative isolate block h-56 sm:h-64"
                >
                  <LivingScene className="-z-10" height="11rem" prop={THEME_PROPS[preset.id]} />
                  <span className="block p-5">
                    <span className="font-editorial block text-2xl text-[var(--text-primary)]">
                      {preset.name}
                    </span>
                    <span className="block text-sm font-semibold text-[var(--text-primary)]">
                      {preset.tagline}
                    </span>
                  </span>
                  <span className="absolute right-4 top-4 rounded-full bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold text-[var(--text-primary)]">
                    {preset.isPro ? "Pro" : "Free"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Interactive Workspace Theatre */}
      <section id="preview" className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-20 sm:px-8 sm:pt-28">
        <h2 className="font-editorial mb-8 text-4xl leading-[1.08] text-[var(--text-primary)] sm:text-5xl">
          Walk around inside
        </h2>
        <div className="surface-card overflow-hidden p-4 sm:p-6">
          {/* Studio Window Chrome + Interactive Tabs */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
            <div className="flex items-center gap-3">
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
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
                      activeTab === key
                        ? "seg-active bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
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
                    <p className="eyebrow text-[var(--accent-primary)]">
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
                                ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"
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

                        <span className="flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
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
                  <p className="mt-1 text-xs font-semibold text-[var(--text-muted)]">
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
                <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[var(--text-muted)]">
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
                          <span className="w-full truncate rounded-md bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-primary)]">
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
                    <p className="eyebrow text-[var(--accent-secondary)]">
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
                              ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"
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
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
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
                  <span className="rounded-full bg-[var(--danger)]/12 px-3 py-1 text-xs font-semibold text-[var(--danger)]">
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
                    <span className="btn-bloom rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-ink)]">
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
                            ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"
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
      <section id="pricing" className="mx-auto max-w-5xl scroll-mt-6 px-5 py-20 sm:px-8 sm:py-28">
        <div className="text-center">
          <h2 className="font-editorial mt-2 text-4xl text-[var(--text-primary)] sm:text-5xl">
            Free to plant. Pro to flourish.
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Free Tier */}
          <div className="surface-card surface-interactive card-sprig card-sprig-top flex flex-col justify-between p-7">
            <div>
              <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                Essential
              </h3>
              <p className="mt-1 text-[15px] text-[var(--text-secondary)]">
                Everything you need to plan your day with intention.
              </p>
              <div className="tabular-time font-editorial mt-5 text-5xl text-[var(--text-primary)]">
                $0{" "}
                <span className="font-sans text-xs text-[var(--text-muted)]">
                  / forever
                </span>
              </div>

              <ul className="mt-6 space-y-3 text-[15px] text-[var(--text-secondary)]">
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
              className="mt-8 block rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-4 text-center text-base font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            >
              Start Free
            </Link>
          </div>

          {/* Pro Tier */}
          <div className="surface-card surface-interactive relative isolate flex flex-col justify-between overflow-hidden p-7">
            <LivingScene className="-z-10 !bottom-auto h-40" height="8.5rem" prop="balloon" />
            <div className="pt-36">
              <h3 className="font-editorial text-3xl text-[var(--text-primary)]">
                Aurelia Pro
              </h3>
              <p className="mt-1 text-[15px] text-[var(--text-secondary)]">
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
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Renews automatically until you cancel. Tax may apply.
              </p>

              <ul className="mt-6 space-y-3 text-[15px] text-[var(--text-secondary)]">
                {[
                  "Everything in Essential",
                  "Your own assistant: say it or write it, and it does it",
                  "Digital Wellbeing: block Reels, Shorts and other feeds",
                  "Strict Mode focus timer, app limits and usage insights",
                  "Midnight Obsidian & Botanical Mist themes",
                  "Unlimited recurring boundaries",
                  "Tasks export for spreadsheets (CSV)",
                  "Priority support",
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
              className="btn-bloom mt-8 block rounded-2xl bg-[var(--accent-primary)] py-4 text-center text-base font-bold text-[var(--accent-primary-ink)]"
            >
              Get {settings.app_title} Pro
            </Link>
          </div>
        </div>
      </section>

      <section
        data-theme="midnight-obsidian"
        className="relative isolate overflow-hidden px-5 pb-72 pt-20 text-center sm:pt-28"
      >
        <LivingScene className="-z-10" height="clamp(15rem, 28vw, 24rem)" prop="lantern" orbX={330} rise={0.8} />
        <h2 className="font-editorial mx-auto max-w-2xl text-4xl leading-[1.08] text-[var(--text-primary)] sm:text-6xl">
          Tomorrow is still a seed
        </h2>
        <Link
          href="/auth?mode=signup"
          className="btn-bloom mt-8 inline-flex min-h-14 items-center gap-2 bg-[var(--accent-primary)] px-8 text-base font-bold text-[var(--accent-primary-ink)]"
        >
          Plant it now <ArrowRight className="h-5 w-5" />
        </Link>
      </section>

      <footer className="px-5 py-8 text-center text-sm text-[var(--text-secondary)]">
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
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed">
          {TRADEMARK_NOTICE}
        </p>
      </footer>
    </div>
  );
}
