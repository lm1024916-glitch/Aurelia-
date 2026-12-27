"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { createClient } from "@/lib/supabase/client";

interface Day {
  key: string;
  month: number;
  date: number;
}

interface Done {
  tasks: number;
  habits: number;
  checkin: boolean;
}

const NOTHING: Done = { tasks: 0, habits: 0, checkin: false };
const CELL = 10;
const LEFT = 16;
const TOP = 13;
const WIDE = LEFT + 31 * CELL;
const HIGH = TOP + 12 * CELL + 3;

const total = (d: Done) => d.tasks + d.habits + (d.checkin ? 1 : 0);
/** Four steps of one colour, so a fuller day is a deeper dot. */
const depth = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 5 ? 2 : n < 8 ? 3 : 4);
const SHADES = [14, 34, 56, 78, 100];

function daysOf(year: number): Day[] {
  const days: Day[] = [];
  for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d = new Date(d.getTime() + 86_400_000)) {
    days.push({ key: d.toISOString().slice(0, 10), month: d.getUTCMonth(), date: d.getUTCDate() });
  }
  return days;
}

const monthName = (month: number, style: "long" | "narrow") =>
  new Date(Date.UTC(2024, month, 1)).toLocaleDateString("en-US", { month: style, timeZone: "UTC" });
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function tell(day: Day, done: Done, todayKey: string) {
  const name = `${day.date} ${monthName(day.month, "long")}`;
  if (day.key > todayKey) return { name, what: "Still to come" };
  const parts = [
    done.tasks && count(done.tasks, "task", "tasks"),
    done.habits && count(done.habits, "habit", "habits"),
    done.checkin && "a check-in",
  ].filter(Boolean);
  return { name, what: parts.length ? parts.join(", ") : "A quiet day" };
}

/** Every day of the year as one dot. Fuller days are deeper. */
export function YearDots({ year, todayKey }: { year: number; todayKey: string }) {
  const { profile, tasks } = useAurelia();
  const supabase = useMemo(() => createClient(), []);
  const [kept, setKept] = useState<{ year: number; habits: string[]; checkins: string[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [looking, setLooking] = useState<number | null>(null);
  const sheet = useRef<SVGSVGElement>(null);
  const days = useMemo(() => daysOf(year), [year]);

  useEffect(() => {
    let left = false;
    const from = `${year}-01-01`;
    const to = `${year}-12-31`;
    void (async () => {
      const habits: string[] = [];
      // The database returns at most 1,000 rows at a time.
      for (let start = 0; ; start += 1000) {
        const { data, error } = await supabase
          .from("habit_logs")
          .select("log_date")
          .eq("user_id", profile.id)
          .eq("completed", true)
          .gte("log_date", from)
          .lte("log_date", to)
          .order("id")
          .range(start, start + 999);
        if (left) return;
        if (error) return setFailed(true);
        habits.push(...data.map((row) => row.log_date));
        if (data.length < 1000) break;
      }
      const { data, error } = await supabase
        .from("daily_checkins")
        .select("checkin_date")
        .eq("user_id", profile.id)
        .gte("checkin_date", from)
        .lte("checkin_date", to);
      if (left) return;
      if (error) return setFailed(true);
      setFailed(false);
      setKept({ year, habits, checkins: data.map((row) => row.checkin_date) });
    })();
    return () => {
      left = true;
    };
  }, [profile.id, supabase, year]);

  const done = useMemo(() => {
    const byDay = new Map<string, Done>();
    const add = (key: string, patch: (d: Done) => Done) => byDay.set(key, patch(byDay.get(key) ?? NOTHING));
    for (const task of tasks) {
      if (task.status === "completed" && task.scheduled_date.startsWith(`${year}-`)) {
        add(task.scheduled_date, (d) => ({ ...d, tasks: d.tasks + 1 }));
      }
    }
    if (kept?.year === year) {
      kept.habits.forEach((key) => add(key, (d) => ({ ...d, habits: d.habits + 1 })));
      kept.checkins.forEach((key) => add(key, (d) => ({ ...d, checkin: true })));
    }
    return byDay;
  }, [kept, tasks, year]);

  const today = days.findIndex((d) => d.key === todayKey);
  const shown = looking ?? (today >= 0 ? today : 0);
  const day = days[shown];
  const { name, what } = tell(day, done.get(day.key) ?? NOTHING, todayKey);
  const past = days.filter((d) => d.key <= todayKey);
  const alive = past.filter((d) => total(done.get(d.key) ?? NOTHING) > 0).length;

  const point = (e: React.PointerEvent | React.MouseEvent) => {
    const box = sheet.current!.getBoundingClientRect();
    const x = Math.floor((((e.clientX - box.left) / box.width) * WIDE - LEFT) / CELL) + 1;
    const month = Math.floor((((e.clientY - box.top) / box.height) * HIGH - TOP) / CELL);
    const last = days.filter((d) => d.month === month).length;
    if (!last || x < 0) return;
    setLooking(days.findIndex((d) => d.month === month && d.date === Math.min(last, Math.max(1, x))));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7, PageDown: 30, PageUp: -30, Home: -999, End: 999 };
    if (!(e.key in steps)) return;
    e.preventDefault();
    setLooking(Math.min(days.length - 1, Math.max(0, shown + steps[e.key])));
  };

  return (
    <section className="surface-card p-5 sm:p-6" aria-labelledby="dots-title">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="dots-title" className="font-editorial text-2xl text-[var(--text-primary)]">{year} in dots</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {past.length === 0
              ? `${year} has not started yet. Each day will fill its own dot.`
              : `${count(alive, "day", "days")} with something done, out of ${past.length} so far.`}
          </p>
        </div>
        <p className="min-w-[13rem] text-sm text-[var(--text-secondary)]" aria-live="polite">
          <span className="tabular-time block text-base font-bold text-[var(--text-primary)]">{what}</span>
          {name}
        </p>
      </div>
      {failed && (
        <p role="alert" className="mt-3 text-sm font-semibold text-[var(--danger)]">
          Habits and check-ins could not be loaded, so some dots are paler than they should be.
        </p>
      )}
      <svg
        ref={sheet}
        viewBox={`0 0 ${WIDE} ${HIGH}`}
        role="slider"
        tabIndex={0}
        aria-label={`Days of ${year}`}
        aria-valuemin={1}
        aria-valuemax={days.length}
        aria-valuenow={shown + 1}
        aria-valuetext={`${name}: ${what}`}
        onKeyDown={onKeyDown}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse") point(e);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setLooking(null);
        }}
        onClick={point}
        className="mt-4 block w-full cursor-pointer touch-manipulation rounded-xl"
      >
        <g aria-hidden className="text-[10px] sm:text-[5.4px]" fontWeight="600" fill="var(--text-secondary)" textAnchor="middle">
          {[1, 5, 10, 15, 20, 25, 30].map((n) => <text key={n} x={LEFT + (n - 0.5) * CELL} y="8" className={n % 10 === 5 ? "max-sm:hidden" : undefined}>{n}</text>)}
          {Array.from({ length: 12 }, (_, m) => <text key={m} x="5" y={TOP + m * CELL + 5} dominantBaseline="central">{monthName(m, "narrow")}</text>)}
        </g>
        {days.map((d, i) => {
          const x = LEFT + (d.date - 0.5) * CELL;
          const y = TOP + (d.month + 0.5) * CELL;
          if (d.key > todayKey) {
            return <circle key={d.key} cx={x} cy={y} r="2.6" fill="none" stroke="var(--border-strong)" strokeWidth="0.7" />;
          }
          const shade = SHADES[depth(total(done.get(d.key) ?? NOTHING))];
          return (
            <circle key={d.key} cx={x} cy={y} r={i === today ? 4 : 3.5} fill={`color-mix(in srgb, var(--dot) ${shade}%, var(--bg-surface))`} />
          );
        })}
        <circle cx={LEFT + (day.date - 0.5) * CELL} cy={TOP + (day.month + 0.5) * CELL} r="4.7" fill="none" stroke="var(--text-primary)" strokeWidth="1" />
      </svg>
      <div className="mt-3 flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
        <span className="mr-1">Quiet</span>
        {SHADES.map((s) => (
          <span key={s} aria-hidden className="h-3 w-3 rounded-full" style={{ background: `color-mix(in srgb, var(--dot) ${s}%, var(--bg-surface))` }} />
        ))}
        <span className="ml-1">Full</span>
      </div>
      <div className="sr-only"><table>
        <caption>Days with something done in {year}</caption>
        <thead><tr><th>Month</th><th>Days</th></tr></thead>
        <tbody>
          {Array.from({ length: 12 }, (_, m) => (
            <tr key={m}>
              <th scope="row">{monthName(m, "long")}</th>
              <td>{past.filter((d) => d.month === m && total(done.get(d.key) ?? NOTHING) > 0).length}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </section>
  );
}
