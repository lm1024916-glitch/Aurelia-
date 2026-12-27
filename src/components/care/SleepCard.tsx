"use client";

import React, { useEffect, useRef } from "react";
import { useScene } from "@/lib/gl/useScene";
import { useSavedDraft } from "@/lib/useSavedDraft";
import type { SkyScene } from "@/components/care/skyScene";
import type { DailyCheckinRecord } from "@/types/aurelia";

const MOST = 12 * 60;
const STEP = 30;
const WIDTH = 260;
const HEIGHT = 150;
const CENTRE = { x: 130, y: 132 };
const RADIUS = 104;
const STARS = [[40, 26, 1.6], [92, 12, 1.1], [168, 16, 1.5], [224, 36, 1.2], [18, 70, 1], [244, 82, 1.5], [100, 66, 1], [162, 60, 1.2]];

const spot = (minutes: number) => {
  const a = Math.PI * (1 - minutes / MOST);
  return { x: CENTRE.x + Math.cos(a) * RADIUS, y: CENTRE.y - Math.sin(a) * RADIUS };
};

export function sleepLabel(minutes: number) {
  const h = Math.floor(minutes / 60);
  return minutes % 60 ? `${h} h ${minutes % 60} min` : `${h} h`;
}

function sleepNote(minutes: number) {
  if (minutes < 5 * 60) return "A short night. Go gently today.";
  if (minutes < 7 * 60) return "A little short. An early night might help.";
  if (minutes <= 10 * 60) return "A good night of rest.";
  return "A long, deep rest.";
}

/** The seven days that end with this one. */
export function weekBefore(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.UTC(y, m - 1, d - 6 + i));
    return {
      key: day.toISOString().slice(0, 10),
      letter: day.toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" }),
      name: day.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }),
    };
  });
}

/** Drag the moon across the sky to say how long you slept. */
export function SleepCard({
  dateKey,
  minutes: saved,
  checkins,
  disabled,
  onSave,
}: {
  dateKey: string;
  minutes: number | null;
  checkins: DailyCheckinRecord[];
  disabled: boolean;
  onSave: (minutes: number | null) => Promise<unknown>;
}) {
  const [minutes, setMinutes] = useSavedDraft(saved, onSave);
  const sky = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const value = minutes ?? 0;
  const moon = spot(value);
  const start = spot(0);

  const card = useRef<HTMLElement>(null);
  /** Where the moon's path lies inside the card. */
  const measure = () => {
    const from = card.current!.getBoundingClientRect();
    const to = sky.current!.getBoundingClientRect();
    const scale = to.width / WIDTH;
    return {
      x: to.left - from.left + CENTRE.x * scale,
      y: to.top - from.top + CENTRE.y * scale,
      ring: RADIUS * scale,
      moon: 21 * scale,
    };
  };
  const { state, scene } = useScene<SkyScene>(card, "sky", {
    onOpen: (night) => {
      night.setPath(measure());
      night.setSlept(value / MOST);
    },
  });

  useEffect(() => {
    scene.current?.setSlept(value / MOST);
  }, [scene, value]);

  useEffect(() => {
    if (state !== "on" || !card.current || !sky.current) return;
    const sizes = new ResizeObserver(() => {
      if (card.current && sky.current) scene.current?.setPath(measure());
    });
    sizes.observe(card.current);
    sizes.observe(sky.current);
    return () => sizes.disconnect();
  }, [scene, state]);

  const set = (next: number) => {
    if (disabled) return;
    const kept = Math.max(0, Math.min(MOST, Math.round(next / STEP) * STEP));
    if (kept !== value) setMinutes(kept === 0 ? null : kept);
  };

  const follow = (e: React.PointerEvent | React.MouseEvent) => {
    const box = sky.current?.getBoundingClientRect();
    if (!box) return;
    const x = ((e.clientX - box.left) / box.width) * WIDTH - CENTRE.x;
    const y = CENTRE.y - ((e.clientY - box.top) / box.height) * HEIGHT;
    // Below the horizon, stay on the side the finger is on.
    const angle = y <= 0 ? (x < 0 ? Math.PI : 0) : Math.atan2(y, x);
    set((1 - angle / Math.PI) * MOST);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const moves: Record<string, number> = {
      ArrowRight: value + STEP,
      ArrowUp: value + STEP,
      ArrowLeft: value - STEP,
      ArrowDown: value - STEP,
      PageUp: value + 60,
      PageDown: value - 60,
      Home: 0,
      End: MOST,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    set(moves[e.key]);
  };

  return (
    <section
      ref={card}
      className="night-card relative isolate flex flex-col overflow-hidden rounded-[28px] p-5 text-white [text-shadow:0_1px_8px_rgba(12,8,40,0.9)] sm:p-6"
      aria-labelledby="sleep-title"
    >
      <h2 id="sleep-title" className="relative font-editorial text-2xl">
        Sleep
      </h2>
      <p className="relative mt-1 text-sm text-[#e9e4ff]">
        {minutes === null ? "How long did you sleep last night?" : sleepNote(minutes)}
      </p>

      <div
        ref={sky}
        className="relative mx-auto mt-4 w-full max-w-[17rem] select-none [container-type:inline-size]"
        onClick={(e) => {
          if (e.target instanceof Element && !e.target.closest("[role=slider]")) follow(e);
        }}
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden className={`block w-full ${state === "off" ? "" : "invisible"}`}>
          {STARS.map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} fill="#fff" fillOpacity="0.7" />
          ))}
          <path
            d={`M${start.x} ${start.y}A${RADIUS} ${RADIUS} 0 0 1 ${CENTRE.x + RADIUS} ${CENTRE.y}`}
            fill="none"
            stroke="#fff"
            strokeOpacity="0.2"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {value > 0 && (
            <path
              d={`M${start.x} ${start.y}A${RADIUS} ${RADIUS} 0 0 1 ${moon.x} ${moon.y}`}
              fill="none"
              stroke="#c9b8ff"
              strokeWidth="10"
              strokeLinecap="round"
            />
          )}
        </svg>
        <p className="tabular-time pointer-events-none absolute inset-x-0 bottom-3 text-center">
          {minutes === null ? (
            <span className="block pb-3 text-[15px] font-bold">Drag the moon</span>
          ) : (
            <span className="font-editorial block text-[min(2rem,11.5cqw)] leading-none">
              {sleepLabel(minutes)}
            </span>
          )}
        </p>
        <div
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label="Hours of sleep"
          aria-valuemin={0}
          aria-valuemax={12}
          aria-valuenow={value / 60}
          aria-valuetext={minutes === null ? "Not recorded" : sleepLabel(minutes)}
          aria-disabled={disabled}
          onKeyDown={onKeyDown}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (dragging.current) follow(e);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
          className="absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing"
          style={{ left: `${(moon.x / WIDTH) * 100}%`, top: `${(moon.y / HEIGHT) * 100}%` }}
        >
          {state === "off" && (
            <svg viewBox="0 0 40 40" aria-hidden className="moon h-10 w-10">
              <circle cx="20" cy="20" r="18" fill="#fff4cf" />
              <circle cx="14" cy="15" r="4" fill="#dccb95" fillOpacity="0.7" />
              <circle cx="26" cy="25" r="5" fill="#dccb95" fillOpacity="0.6" />
              <circle cx="25" cy="12" r="2.4" fill="#dccb95" fillOpacity="0.6" />
            </svg>
          )}
        </div>
      </div>

      <ul className="relative mt-auto flex items-end justify-between gap-1 pt-5" aria-label="Last seven nights">
        {weekBefore(dateKey).map((day) => {
          const slept =
            day.key === dateKey
              ? minutes
              : checkins.find((c) => c.checkin_date === day.key)?.sleep_minutes ?? null;
          return (
            <li key={day.key} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="flex h-11 w-3 items-end overflow-hidden rounded-full bg-white/15">
                <span
                  className="w-full rounded-full bg-[#c9b8ff]"
                  style={{ height: `${Math.min(100, ((slept ?? 0) / (10 * 60)) * 100)}%` }}
                />
              </span>
              <span aria-hidden className={`text-xs ${day.key === dateKey ? "font-bold" : "text-[#e9e4ff]"}`}>
                {day.letter}
              </span>
              <span className="sr-only">
                {day.name}: {slept === null ? "not recorded" : sleepLabel(slept)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
