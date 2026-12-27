"use client";

import React, { useState } from "react";
import { weekBefore } from "@/components/care/SleepCard";
import type { DailyCheckinPatch } from "@/components/providers/AureliaProvider";
import type { DailyCheckinRecord } from "@/types/aurelia";

const KINDS: [string, string][] = [
  ["walk", "Walk"], ["run", "Run"], ["strength", "Strength"], ["yoga", "Yoga"],
  ["cycling", "Cycling"], ["dance", "Dance"], ["swim", "Swim"], ["other", "Other"],
];
const LENGTHS = [10, 20, 30, 45, 60];
const GOAL = 3;
const MOST = 1440;
const AROUND = 2 * Math.PI * 50;

/** Log what moved you, and see how many days of the week had some. */
export function MoveCard({
  dateKey,
  today,
  checkins,
  disabled,
  onSave,
}: {
  dateKey: string;
  today: DailyCheckinRecord | null;
  checkins: DailyCheckinRecord[];
  disabled: boolean;
  onSave: (patch: DailyCheckinPatch, message: string) => Promise<unknown>;
}) {
  const [kind, setKind] = useState("walk");
  const [length, setLength] = useState(30);
  const [saving, setSaving] = useState(false);
  const minutes = today?.move_minutes ?? 0;
  const week = weekBefore(dateKey);
  const active = week.filter(({ key }) => (checkins.find((c) => c.checkin_date === key)?.move_minutes ?? 0) > 0).length;
  const label = KINDS.find(([id]) => id === kind)![1];

  const save = async (patch: DailyCheckinPatch, message: string) => {
    if (saving) return;
    setSaving(true);
    await onSave(patch, message);
    setSaving(false);
  };

  const chip = (on: boolean) =>
    `min-h-11 rounded-full border px-3.5 text-sm font-semibold transition active:scale-95 ${
      on
        ? "border-transparent bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"
        : "border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
    }`;

  return (
    <section className="surface-card flex flex-col p-5 sm:p-6" aria-labelledby="move-title">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="move-title" className="font-editorial text-2xl text-[var(--text-primary)]">Movement</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {minutes > 0
              ? `${minutes} min today${today?.move_kind ? `, last: ${KINDS.find(([id]) => id === today.move_kind)?.[1].toLowerCase() ?? "other"}` : ""}`
              : "What moved you today?"}
          </p>
          {minutes > 0 && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void save({ move_minutes: 0, move_kind: null }, "Today's movement cleared")}
              className="-ml-2 mt-1 min-h-11 rounded-full px-2 text-sm font-bold text-[var(--accent-primary)]"
            >
              Clear today
            </button>
          )}
        </div>
        <div className="relative h-24 w-24 shrink-0" role="img" aria-label={`${active} active ${active === 1 ? "day" : "days"} in the last seven. The goal is ${GOAL}.`}>
          <svg viewBox="0 0 120 120" aria-hidden className="h-full w-full -rotate-90">
            {Array.from({ length: GOAL }, (_, i) => (
              <circle
                key={i}
                cx="60"
                cy="60"
                r="50"
                fill="none"
                strokeWidth="13"
                strokeLinecap="round"
                stroke={i < active ? "var(--tube-steps)" : "var(--bg-subtle)"}
                strokeDasharray={`${AROUND / GOAL - 20} ${AROUND}`}
                strokeDashoffset={-(AROUND / GOAL) * i - 10}
                className="transition-[stroke] duration-500"
              />
            ))}
          </svg>
          <p aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-editorial text-[1.7rem] leading-none text-[var(--text-primary)]">{active}</span>
            <span className="text-xs font-semibold text-[var(--text-secondary)]">{active === 1 ? "day" : "days"}</span>
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Kind">
        {KINDS.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className={chip(kind === id)}>{name}</button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-5 gap-1.5" role="group" aria-label="Minutes">
        {LENGTHS.map((n) => (
          <button key={n} type="button" aria-pressed={length === n} aria-label={`${n} minutes`} onClick={() => setLength(n)} className={`${chip(length === n)} tabular-time px-1!`}>{n}</button>
        ))}
      </div>
      <div className="mt-auto pt-4">
        <button
          type="button"
          disabled={disabled || saving || minutes >= MOST}
          onClick={() => void save({ move_minutes: Math.min(MOST, minutes + length), move_kind: kind }, `${label}, ${length} minutes. Well done`)}
          className="btn-bloom min-h-12 w-full bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-primary-ink)] disabled:opacity-45"
        >
          {saving ? "Saving" : `Log ${length} min ${label === "Other" ? "of movement" : label.toLowerCase()}`}
        </button>
      </div>
    </section>
  );
}
