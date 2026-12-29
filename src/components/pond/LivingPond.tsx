"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, Check, Plus } from "lucide-react";
import { Lotus } from "@/components/pond/Lotus";
import { PondFish } from "@/components/pond/PondFish";
import { usePondWater } from "@/components/pond/usePondWater";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { petalShower } from "@/components/scenery/PetalBurst";
import { dayId, useEdits } from "@/lib/instantEdits";
import type { HabitRecord } from "@/types/aurelia";

/** More pads than this and the water disappears. */
const MOST_PADS = 8;
/** Small nudges, so the pads float instead of standing in rows. */
const DRIFT = [
  [-6, 4], [8, -12], [-4, 10], [10, -2], [-10, -8], [6, 12], [-2, -6], [4, 8],
];

function PondBed() {
  return (
    <>
      <div className="pond-light" />
      <svg
        aria-hidden
        className="absolute -left-6 -top-8 h-36 w-52 sm:h-44 sm:w-64"
        viewBox="0 0 260 180"
      >
        <path d="M20 30C60 10 110 14 124 44 134 74 92 92 54 86 14 80-6 46 20 30Z" fill="var(--pond-stone)" />
        <path d="M34 34C60 20 96 24 106 42 88 34 60 34 34 34Z" fill="#fff" fillOpacity="0.26" />
        <path d="M130 14C160 4 190 12 192 32 192 52 156 58 138 48 122 38 116 20 130 14Z" fill="var(--pond-stone)" />
        <g fill="none" stroke="var(--leaf-deep)" strokeWidth="6" strokeLinecap="round">
          <path d="M40 66C70 88 92 112 100 142" />
          <path d="M34 70C50 98 58 126 54 158" stroke="var(--leaf)" />
          <path d="M50 58C90 70 128 86 152 112" stroke="var(--leaf)" />
          <path d="M28 76C28 102 22 126 12 144" />
        </g>
        <g fill="var(--bloom-3)">
          <path d="M150 110C162 100 176 106 176 120 164 126 152 122 150 110Z" />
          <path d="M150 110C146 126 156 138 168 134 168 120 160 112 150 110Z" />
        </g>
        <path d="M100 140C90 150 92 164 104 168 114 158 110 146 100 140Z" fill="var(--bloom-4)" />
      </svg>
      <svg
        aria-hidden
        className="absolute -bottom-7 -right-5 h-32 w-52 sm:h-40 sm:w-64"
        viewBox="0 0 260 160"
      >
        <path d="M150 96C190 76 250 84 262 118 262 156 200 170 160 156 128 144 126 108 150 96Z" fill="var(--pond-stone)" />
        <path d="M160 100C192 86 232 92 246 110 218 100 190 100 160 100Z" fill="#fff" fillOpacity="0.22" />
        <path d="M92 124C112 112 142 118 144 138 142 156 108 160 92 150 78 140 80 130 92 124Z" fill="var(--pond-stone)" />
        <g fill="none" stroke="var(--leaf)" strokeWidth="6" strokeLinecap="round">
          <path d="M216 108C204 78 184 54 160 40" />
          <path d="M228 104C228 72 222 44 208 20" stroke="var(--leaf-deep)" />
          <path d="M202 114C176 94 146 84 118 84" stroke="var(--leaf-deep)" />
        </g>
        <path d="M160 42C146 40 138 28 144 16 158 18 166 30 160 42Z" fill="var(--bloom-1)" />
        <path d="M160 42C172 36 176 24 168 14 156 20 152 32 160 42Z" fill="var(--bloom-4)" />
      </svg>
      <div className="show-fireflies">
        <span className="pond-lantern left-[14%] top-[46%]" />
        <span className="pond-lantern left-[78%] top-[20%]" style={{ animationDelay: "-4s" }} />
      </div>
    </>
  );
}

export function LivingPond({
  dateKey,
  habits,
  isDone: isSaved,
  loading,
  onToggle,
}: {
  dateKey: string;
  habits: HabitRecord[];
  isDone: (habit: HabitRecord) => boolean;
  loading: boolean;
  onToggle: (habit: HabitRecord) => void;
}) {
  // A tapped flower opens at once. The rest of the page follows.
  const edits = useEdits(useAurelia().live.habits);
  const isDone = (habit: HabitRecord) =>
    edits.get(dayId(habit.id, dateKey))?.completed ?? isSaved(habit);

  const open = habits.filter(isDone).length;
  const allOpen = habits.length > 0 && open === habits.length;
  const shown = habits.slice(0, MOST_PADS);
  const hidden = habits.length - shown.length;

  const pond = useRef<HTMLDivElement>(null);
  const water = usePondWater(
    pond,
    loading ? [] : shown.map((habit) => ({ id: habit.id, color: habit.color_label, open: isDone(habit) }))
  );

  // The last flower of the day is worth a celebration, but only when it opens.
  const last = useRef<{ day: string; left: number } | null>(null);
  useEffect(() => {
    if (loading) return;
    const was = last.current;
    if (was?.day === dateKey && was.left > 0 && allOpen) petalShower();
    last.current = { day: dateKey, left: habits.length - open };
  }, [allOpen, dateKey, habits.length, loading, open]);

  return (
    <section className="surface-card overflow-hidden" aria-labelledby="pond-title">
      <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-6 sm:pt-6">
        <div>
          <h2 id="pond-title" className="font-editorial text-2xl text-[var(--text-primary)]">
            Your habit pond
          </h2>
          <p className="tabular-time mt-1 text-sm text-[var(--text-secondary)]" aria-live="polite">
            {loading
              ? "The fish are waking up."
              : habits.length === 0
              ? "Each habit you add becomes a lily pad here."
              : allOpen
              ? "Every flower is open. See you tomorrow."
              : open === 0
              ? "Tap a lily pad when its habit is done."
              : `${open} of ${habits.length} flowers open today.`}
          </p>
        </div>
        <Link
          href="/goals"
          className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
        >
          Manage <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div ref={pond} className="pond relative isolate overflow-hidden" data-water={water}>
        {/* Browsers that cannot draw real water get the painted pond. */}
        {water === "off" && (
          <>
            <PondBed />
            <PondFish />
          </>
        )}
        {!loading && habits.length === 0 ? (
          <div className="relative flex min-h-80 items-center justify-center p-6 sm:min-h-96">
            <Link
              href="/goals"
              className="btn-bloom inline-flex min-h-12 items-center gap-2 bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)]"
            >
              <Plus className="h-4 w-4" /> Add your first habit
            </Link>
          </div>
        ) : (
          <ul
            className={`relative mx-auto flex min-h-80 flex-wrap content-around items-start justify-around gap-x-2 gap-y-6 px-3 py-9 sm:min-h-96 sm:gap-x-14 sm:px-10 ${
              // Three and three looks calmer than five and one.
              shown.length === 5 || shown.length === 6 ? "max-w-[44rem]" : ""
            }`}
          >
            {!loading &&
              shown.map((habit, i) => {
                const done = isDone(habit);
                const [x, y] = DRIFT[i % DRIFT.length];
                return (
                  <li key={habit.id} style={{ transform: `translate(${x}px, ${y}px)` }}>
                    <button
                      type="button"
                      aria-pressed={done}
                      data-bloom={done ? undefined : ""}
                      onClick={() => onToggle(habit)}
                      className="group flex w-[6.5rem] flex-col items-center rounded-3xl sm:w-32"
                    >
                      <span
                        data-bloom-from
                        data-pad={habit.id}
                        className={`h-[5.5rem] w-[5.5rem] sm:h-28 sm:w-28 ${
                          water === "off"
                            ? "transition-transform duration-300 group-hover:scale-105 group-active:scale-95"
                            : ""
                        }`}
                      >
                        {water === "off" && (
                          <Lotus open={done} color={habit.color_label} turn={i * 67} className="h-full w-full" />
                        )}
                      </span>
                      <span className="relative mt-0.5 max-w-full rounded-[14px] bg-[var(--bg-surface)] px-2.5 py-1 text-center text-[13px] font-bold leading-tight text-[var(--text-primary)]">
                        {done && (
                          <span className="absolute -right-1.5 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--bg-surface)] shadow-sm">
                            <Check className="h-3 w-3 stroke-[4] text-[var(--accent-secondary)]" />
                          </span>
                        )}
                        <span className="line-clamp-3 break-words">{habit.title}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 px-5 py-3 text-[13px] text-[var(--text-secondary)] sm:px-6">
        <span>Tap the water to feed the fish.</span>
        {hidden > 0 && (
          <Link
            href="/goals"
            className="inline-flex min-h-11 items-center font-semibold text-[var(--accent-primary)] hover:underline"
          >
            {hidden} more in Goals &amp; Forest
          </Link>
        )}
      </div>
    </section>
  );
}
