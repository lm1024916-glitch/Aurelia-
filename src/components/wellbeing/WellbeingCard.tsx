"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Crown,
  Hourglass,
  Lock,
  Shield,
  Timer,
} from "lucide-react";
import { LivingScene } from "@/components/scenery/LivingScene";
import { WellbeingGuardian } from "@/components/wellbeing/WellbeingGuardian";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { toDateKey } from "@/lib/date";

export const WELLBEING_SECTIONS = {
  timer: "focus-timer",
  blocking: "feed-blocking",
  limits: "app-limits",
  insights: "usage-insights",
} as const;

function formatMinutes(total: number) {
  if (total < 60) return `${total}m`;
  const minutes = total % 60;
  return minutes ? `${Math.floor(total / 60)}h ${minutes}m` : `${total / 60}h`;
}

/** Four doors into Digital Wellbeing, each showing what is really going on. */
export function WellbeingTiles({ inPage = false }: { inPage?: boolean }) {
  const { hasProAccess, blockingRules, appLimits, focusSessions, usageLogs, isStrictLocked } =
    useWellbeing();
  const { todayKey } = useHydratedToday();

  const shields = blockingRules.filter((r) => r.is_enabled).length;
  const limits = appLimits.filter((l) => l.is_enabled).length;
  const focusToday = focusSessions
    .filter((s) => toDateKey(new Date(s.started_at)) === todayKey)
    .reduce((sum, s) => sum + s.elapsed_minutes, 0);
  const savedToday = usageLogs
    .filter((l) => l.usage_date === todayKey)
    .reduce((sum, l) => sum + l.minutes_saved, 0);

  const tiles = [
    {
      id: WELLBEING_SECTIONS.timer,
      icon: Timer,
      color: "--bloom-2",
      title: "Focus timer",
      value: isStrictLocked
        ? "Strict lock on"
        : focusToday > 0
        ? `${formatMinutes(focusToday)} today`
        : "Strict Mode ready",
    },
    {
      id: WELLBEING_SECTIONS.blocking,
      icon: Shield,
      color: "--bloom-1",
      title: "Feed blocking",
      value: shields > 0 ? `${shields} ${shields === 1 ? "shield" : "shields"} on` : "Reels and Shorts",
    },
    {
      id: WELLBEING_SECTIONS.limits,
      icon: Hourglass,
      color: "--petal-3",
      title: "App limits",
      value: limits > 0 ? `${limits} ${limits === 1 ? "limit" : "limits"} set` : "Daily budgets",
    },
    {
      id: WELLBEING_SECTIONS.insights,
      icon: BarChart3,
      color: "--leaf",
      title: "Insights",
      value: savedToday > 0 ? `${formatMinutes(savedToday)} saved today` : "Focus and app minutes",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {tiles.map(({ id, icon: Icon, color, title, value }) => {
        const body = (
          <>
            <span
              className="petal-badge flex h-10 w-10 shrink-0 items-center justify-center text-[#241430]"
              style={{ background: `var(${color})` }}
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-tight text-[var(--text-primary)]">
                {title}
              </span>
              <span className="tabular-time mt-0.5 block text-xs leading-tight text-[var(--text-secondary)]">
                {hasProAccess ? value : "Pro"}
              </span>
            </span>
          </>
        );
        const tileClass =
          "surface-interactive flex min-h-16 items-center gap-2.5 rounded-[20px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5 active:scale-[0.97]";
        return inPage ? (
          <a key={id} href={`#${id}`} className={tileClass}>
            {body}
          </a>
        ) : (
          <Link key={id} href={`/wellbeing#${id}`} className={tileClass}>
            {body}
          </Link>
        );
      })}
    </div>
  );
}

/** Digital Wellbeing on the Today page: a Pro space, always visible. */
export function WellbeingCard() {
  const { hasProAccess, isStrictLocked, strictLock, blockingRules, openPaywall } = useWellbeing();
  const active = blockingRules.filter((r) => r.is_enabled);

  const status = !hasProAccess
    ? "Block Reels and Shorts, lock in a focus session, and set daily limits for the apps that pull you away."
    : isStrictLocked && strictLock
    ? `${strictLock.label} is locked until ${new Date(strictLock.endsAtMs).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })}.`
    : active.length > 0
    ? `Guarding your attention from ${active
        .slice(0, 2)
        .map((r) => r.target_name)
        .join(" and ")}${active.length > 2 ? ` and ${active.length - 2} more` : ""}.`
    : "Your shields are resting. Turn one on and the noise stays outside.";

  return (
    <section className="surface-card overflow-hidden" aria-labelledby="wellbeing-card-title">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_17rem] lg:grid-cols-[1fr_22rem]">
        <div className="relative isolate flex h-52 items-start justify-center overflow-hidden sm:order-2 sm:m-4 sm:mb-0 sm:ml-0 sm:h-auto sm:min-h-52 sm:rounded-[22px]">
          <LivingScene className="-z-10" height="8.5rem" rise={0.85} orbX={760} />
          <WellbeingGuardian
            state={!hasProAccess ? "preview" : isStrictLocked ? "locked" : "on"}
            className="mt-3 w-40"
          />
        </div>
        <div className="px-5 pt-5 sm:px-7 sm:pt-7">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)]">
            <Crown className="h-3.5 w-3.5" />
            {hasProAccess ? "Pro is on" : "Pro feature"}
          </span>
          <h2
            id="wellbeing-card-title"
            className="font-editorial mt-3 text-3xl leading-tight text-[var(--text-primary)] sm:text-4xl"
          >
            Digital Wellbeing
          </h2>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {status}
          </p>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        <WellbeingTiles />
        <div className="flex flex-wrap items-center gap-2.5">
          {!hasProAccess && (
            <button
              type="button"
              onClick={() => openPaywall(null)}
              className="btn-bloom inline-flex min-h-11 items-center gap-2 bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)]"
            >
              <Lock className="h-4 w-4" /> Unlock with Pro
            </button>
          )}
          <Link
            href="/wellbeing"
            className={
              hasProAccess
                ? "btn-bloom inline-flex min-h-11 items-center gap-2 bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)]"
                : "inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-hairline)] px-5 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
            }
          >
            {hasProAccess ? "Open Digital Wellbeing" : "Look around"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
