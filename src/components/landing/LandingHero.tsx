"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { PwaInstallButton } from "@/components/pwa/PwaInstallControl";
import { DayFlower } from "@/components/scenery/DayFlower";
import { LivingScene } from "@/components/scenery/LivingScene";
import { THEME_PRESETS } from "@/lib/themes";
import { petalShower } from "@/components/scenery/PetalBurst";
import type { AppSettings, ThemeId } from "@/types/aurelia";

const FIRST_TASKS = [
  { id: 1, title: "Water the plants", color: "--bloom-1", done: true },
  { id: 2, title: "Write for an hour", color: "--bloom-2", done: true },
  { id: 3, title: "Lunch in the park", color: "--petal-3", done: false },
  { id: 4, title: "Call Grandma", color: "--bloom-4", done: false },
  { id: 5, title: "Finish the poster", color: "--bloom-1", done: false },
  { id: 6, title: "Read before bed", color: "--bloom-2", done: false },
];

/** The product's one idea, playable: tick a task and the day opens. */
export function LandingHero({
  settings,
  theme,
  onTheme,
}: {
  settings: AppSettings;
  theme: ThemeId;
  onTheme: (theme: ThemeId) => void;
}) {
  const [tasks, setTasks] = useState(FIRST_TASKS);
  const done = tasks.filter((t) => t.done).length;
  const progress = done / tasks.length;

  return (
    <section className="relative isolate overflow-hidden">
      <LivingScene
        className="-z-10"
        height="clamp(16rem, 34vw, 27rem)"
        rise={0.15 + progress * 0.85}
        bloom={0.35 + progress * 0.65}
        orbX={600}
      />

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-x-10 px-5 pb-10 pt-28 sm:px-8 sm:pt-36 lg:min-h-[820px] lg:grid-cols-[1.1fr_1fr] lg:pb-0">
        <div className="lg:pt-6">
          <h1 className="font-editorial text-[52px] leading-[1] text-[var(--text-primary)] sm:text-7xl lg:text-[84px]">
            Plant your day. Watch it <span className="swash">bloom.</span>
          </h1>
          <p className="mt-8 max-w-md text-lg font-medium leading-relaxed text-[var(--text-primary)]">
            {settings.app_title} is a calendar, task list and focus timer in one
            living garden. Every task you finish opens a petal.
          </p>
          <div className="mt-8 flex max-w-sm flex-wrap items-center gap-3">
            <Link
              href="/auth?mode=signup"
              className="btn-bloom inline-flex min-h-14 items-center gap-2 bg-[var(--accent-primary)] px-8 text-base font-bold text-[var(--accent-primary-ink)]"
            >
              {settings.waitlist_mode || !settings.feature_signups_enabled
                ? "Request early access"
                : "Start free today"}
              <ArrowRight className="h-5 w-5" />
            </Link>
            <a
              href="#preview"
              className="inline-flex min-h-14 items-center rounded-full bg-[var(--bg-surface)] px-6 text-base font-bold text-[var(--text-primary)] shadow-[var(--shadow-card)] transition hover:-translate-y-0.5"
            >
              Try it live
            </a>
            <PwaInstallButton variant="button" />
          </div>
          <div role="group" aria-label="Change the view" className="mt-5 flex w-fit items-center rounded-full bg-[var(--bg-surface)] px-1.5">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                aria-label={preset.name}
                title={preset.name}
                aria-pressed={theme === preset.id}
                onClick={() => onTheme(preset.id)}
                className="flex h-11 w-11 items-center justify-center rounded-full transition active:scale-90"
              >
                <span
                  data-theme={preset.id}
                  className={`h-8 w-8 rounded-full border-[3px] transition-transform ${
                    theme === preset.id ? "scale-110 border-[var(--accent-primary)]" : "border-[var(--border-hairline)]"
                  }`}
                  style={{
                    background:
                      "linear-gradient(180deg, var(--sky-1), var(--sky-3) 55%, var(--hill-3) 56%) border-box",
                  }}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="relative mt-10 flex min-h-[430px] items-end sm:min-h-[520px] lg:mt-0">
          <DayFlower
            total={tasks.length}
            done={done}
            className="pointer-events-none absolute -bottom-14 right-[-4.75rem] h-[400px] w-auto sm:right-0 sm:h-[540px] lg:-bottom-6 lg:right-[-4rem] lg:h-[640px]"
          />
          <div className="surface-card relative mb-6 w-[13.5rem] p-2.5 sm:w-72 sm:p-4 lg:mb-24 lg:-ml-20">
            <p className="font-editorial px-2 pb-2 text-xl text-[var(--text-primary)]">
              Tick one, go on
            </p>
            <ul>
              {tasks.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    aria-pressed={t.done}
                    data-bloom={t.done ? undefined : ""}
                    onClick={() => {
                      if (!t.done && done === tasks.length - 1) petalShower();
                      setTasks((prev) =>
                        prev.map((x) =>
                          x.id === t.id ? { ...x, done: !x.done } : x
                        )
                      );
                    }}
                    className="flex min-h-11 w-full items-center gap-2.5 rounded-full px-1.5 text-left text-sm font-semibold sm:text-[15px] transition hover:bg-[var(--bg-hover)] active:scale-[0.98]"
                  >
                    <span
                      data-bloom-from
                      className="petal-badge flex h-7 w-7 shrink-0 items-center justify-center transition-colors"
                      style={{
                        background: t.done
                          ? `var(${t.color})`
                          : `color-mix(in srgb, var(${t.color}) 32%, transparent)`,
                      }}
                    >
                      {t.done && (
                        <Check className="h-3.5 w-3.5 stroke-[3.5] text-[#241430]" />
                      )}
                    </span>
                    <span
                      className={
                        t.done
                          ? "text-[var(--text-muted)] line-through"
                          : "text-[var(--text-primary)]"
                      }
                    >
                      {t.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
