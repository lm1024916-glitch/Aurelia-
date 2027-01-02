"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Crown, Hourglass, Shield, Timer } from "lucide-react";
import { LivingScene } from "@/components/scenery/LivingScene";
import { WellbeingGuardian } from "@/components/wellbeing/WellbeingGuardian";

const SHIELDS = [
  { id: "reels", title: "Instagram Reels", keeps: "Messages and search stay open", on: true },
  { id: "shorts", title: "YouTube Shorts", keeps: "Normal videos stay open", on: true },
  { id: "strict", title: "Strict Mode", keeps: "No quitting until the timer ends", on: false },
];

const TOOLS = [
  { icon: Shield, color: "--bloom-1", title: "Feed blocking", desc: "Hide the endless feeds and keep the useful parts of each app." },
  { icon: Timer, color: "--bloom-2", title: "Strict focus timer", desc: "Pomodoro or deep work that holds until the countdown is done." },
  { icon: Hourglass, color: "--petal-3", title: "Daily app limits", desc: "Give each app a time budget and note the minutes you use." },
  { icon: BarChart3, color: "--leaf", title: "Usage insights", desc: "See your focus time and the minutes you noted, day by day." },
];

export function LandingWellbeing({ appTitle }: { appTitle: string }) {
  const [shields, setShields] = useState(SHIELDS);
  const on = shields.filter((s) => s.on).length;

  return (
    <section id="wellbeing" className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-20 sm:px-8 sm:pt-28">
      <div className="surface-card relative isolate overflow-hidden">
        <LivingScene className="-z-10" height="11rem" prop="lantern" orbX={600} rise={0.8} />
        <div className="grid grid-cols-1 items-start gap-8 p-6 pb-10 sm:p-10 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3.5 py-1.5 text-sm font-bold text-[var(--accent-primary)]">
              <Crown className="h-4 w-4" /> Included in Pro
            </span>
            <h2 className="font-editorial mt-4 text-4xl leading-[1.08] text-[var(--text-primary)] sm:text-5xl">
              Digital Wellbeing keeps the noise outside
            </h2>
            <p className="mt-4 max-w-lg text-[17px] font-medium leading-relaxed text-[var(--text-primary)]">
              Put a shield around your attention. {appTitle} blocks the feeds that
              swallow an afternoon, through its Chrome extension and Android app.
            </p>
            <Link
              href="/auth?mode=signup"
              className="btn-bloom mt-6 inline-flex min-h-12 items-center gap-2 bg-[var(--accent-primary)] px-6 text-[15px] font-bold text-[var(--accent-primary-ink)]"
            >
              Get {appTitle} Pro <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex flex-col items-center gap-5">
            <WellbeingGuardian state={on === 0 ? "preview" : "on"} className="w-48 sm:w-60" />
            <div className="w-full rounded-[26px] bg-[var(--bg-surface)] p-2.5">
              <p className="px-3 pb-1 pt-1.5 text-sm font-bold text-[var(--text-primary)]" aria-live="polite">
                {on === 0 ? "Try a shield" : `${on} of ${shields.length} shields on`}
              </p>
              {shields.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="switch"
                  aria-checked={s.on}
                  data-bloom={s.on ? undefined : ""}
                  onClick={() =>
                    setShields((prev) => prev.map((x) => (x.id === s.id ? { ...x, on: !x.on } : x)))
                  }
                  className="flex min-h-14 w-full items-center justify-between gap-3 rounded-[18px] px-3 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold leading-tight text-[var(--text-primary)]">
                      {s.title}
                    </span>
                    <span className="block text-[13px] text-[var(--text-secondary)]">{s.keeps}</span>
                  </span>
                  <span
                    data-bloom-from
                    className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
                      s.on ? "bg-[var(--accent-primary)]" : "bg-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className={`h-5 w-5 rounded-full bg-white transition-transform duration-200 ${
                        s.on ? "translate-x-5" : ""
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map(({ icon: Icon, color, title, desc }) => (
          <li
            key={title}
            className="reveal rounded-[26px] p-5"
            style={{ background: `color-mix(in srgb, var(${color}) 26%, var(--bg-canvas))` }}
          >
            <span
              className="petal-badge flex h-12 w-12 items-center justify-center text-[#241430]"
              style={{ background: `var(${color})` }}
            >
              <Icon className="h-5 w-5" />
            </span>
            <h3 className="font-editorial mt-3 text-xl text-[var(--text-primary)]">{title}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-[var(--text-primary)]">{desc}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
