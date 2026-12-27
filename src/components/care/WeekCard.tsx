"use client";

import React, { useState } from "react";
import { sleepLabel, weekBefore } from "@/components/care/SleepCard";
import { STEP_GOAL } from "@/components/care/StepsCard";
import type { DailyCheckinRecord } from "@/types/aurelia";

interface Row {
  name: string;
  colour: string;
  /** What a full tube stands for. */
  full: number;
  goal: string;
  read: (c: DailyCheckinRecord | undefined) => number;
  say: (n: number) => string;
}

const ROWS: Row[] = [
  { name: "Water", colour: "var(--tube-water)", full: 8, goal: "8 glasses", read: (c) => c?.water_glasses ?? 0, say: (n) => `${n} ${n === 1 ? "glass" : "glasses"}` },
  { name: "Sleep", colour: "var(--tube-sleep)", full: 480, goal: "8 hours", read: (c) => c?.sleep_minutes ?? 0, say: sleepLabel },
  { name: "Steps", colour: "var(--tube-steps)", full: STEP_GOAL, goal: STEP_GOAL.toLocaleString("en-US"), read: (c) => c?.steps ?? 0, say: (n) => `${n.toLocaleString("en-US")} steps` },
];

/** The last seven days as filling tubes, one line for each kind of care. */
export function WeekCard({
  dateKey,
  checkins,
  withSteps,
}: {
  dateKey: string;
  checkins: DailyCheckinRecord[];
  withSteps: boolean;
}) {
  const [looking, setLooking] = useState(6);
  const week = weekBefore(dateKey).map((day) => ({ ...day, care: checkins.find((c) => c.checkin_date === day.key) }));
  const rows = withSteps ? ROWS : ROWS.slice(0, 2);
  const day = week[looking];
  const told = rows.map((row) => ({ row, n: row.read(day.care) }));

  return (
    <section className="surface-card flex flex-col p-5 sm:p-6" aria-labelledby="week-title">
      <h2 id="week-title" className="font-editorial text-2xl text-[var(--text-primary)]">Your last 7 days</h2>
      <p className="tabular-time mt-1 min-h-10 text-sm text-[var(--text-secondary)]" aria-live="polite">
        <span className="font-bold text-[var(--text-primary)]">{looking === 6 ? "Today" : day.name}: </span>
        {told.some(({ n }) => n > 0) ? told.filter(({ n }) => n > 0).map(({ row, n }) => row.say(n)).join(", ") : "nothing written down"}
      </p>
      <div className="mt-3 flex flex-1 gap-2">
        <div className="flex w-14 shrink-0 flex-col gap-3 pb-7">
          {rows.map((row) => (
            <p key={row.name} className="flex min-h-16 flex-1 flex-col justify-center text-[13px] font-bold leading-tight text-[var(--text-primary)]">
              {row.name}
              <span className="text-xs font-medium text-[var(--text-secondary)]">{row.goal}</span>
            </p>
          ))}
        </div>
        <div className="grid flex-1 grid-cols-7" onPointerLeave={(e) => { if (e.pointerType === "mouse") setLooking(6); }}>
          {week.map((d, i) => (
            <button
              key={d.key}
              type="button"
              aria-label={`${d.name}: ${rows.map((row) => `${row.name.toLowerCase()} ${row.read(d.care) ? row.say(row.read(d.care)) : "not written down"}`).join(", ")}`}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setLooking(i); }}
              onFocus={() => setLooking(i)}
              onClick={() => setLooking(i)}
              className={`flex flex-col items-center gap-3 rounded-2xl pb-1 transition-colors ${looking === i ? "bg-[var(--bg-hover)]" : ""}`}
            >
              {rows.map((row) => {
                const n = row.read(d.care);
                return (
                  <span key={row.name} aria-hidden className="tube flex min-h-16 w-4 flex-1 items-end overflow-hidden rounded-full sm:w-5">
                    <span
                      className="block w-full rounded-full transition-[height] duration-700"
                      style={{ height: n > 0 ? `max(1rem, ${Math.min(100, (n / row.full) * 100)}%)` : 0, background: row.colour }}
                    />
                  </span>
                );
              })}
              <span aria-hidden className={`text-xs leading-4 ${i === 6 ? "font-bold text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}>{d.letter}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
