"use client";

import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { petalShower } from "@/components/scenery/PetalBurst";
import { useSavedDraft } from "@/lib/useSavedDraft";

export const STEP_GOAL = 8000;
const MOST = 100_000;
const HOP = 1000;
/** Footprints up the hill, one for each thousand: x, y, turn. */
const TRAIL = [[26, 138, 62], [58, 131, 70], [92, 121, 64], [122, 105, 48], [146, 88, 52], [172, 76, 66], [200, 62, 50], [220, 42, 34]];

/** A walk up a hill. Every thousand steps leaves a footprint. */
export function StepsCard({
  steps: saved,
  disabled,
  onSave,
}: {
  steps: number;
  disabled: boolean;
  onSave: (steps: number) => Promise<unknown>;
}) {
  const [steps, setSteps] = useSavedDraft(saved, onSave);
  const [typed, setTyped] = useState<string | null>(null);
  const there = steps >= STEP_GOAL;

  const set = (next: number) => {
    const kept = Math.min(MOST, Math.max(0, Math.round(next)));
    if (kept === steps) return;
    if (!there && kept >= STEP_GOAL) petalShower();
    setSteps(kept);
  };
  const keepTyped = () => {
    if (typed !== null && typed.trim() !== "") set(Number(typed));
    setTyped(null);
  };

  return (
    <section className="surface-card flex flex-col p-5 sm:p-6" aria-labelledby="steps-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="steps-title" className="font-editorial text-2xl text-[var(--text-primary)]">Steps</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {there ? "You reached the top." : `The top is at ${STEP_GOAL.toLocaleString("en-US")}`}
          </p>
        </div>
        <input
          aria-label="Steps today"
          title="Type the number from your phone or watch"
          inputMode="numeric"
          disabled={disabled}
          value={typed ?? steps.toLocaleString("en-US")}
          onFocus={(e) => {
            setTyped(String(steps));
            requestAnimationFrame(() => e.target.select());
          }}
          onChange={(e) => setTyped(e.target.value.replace(/\D/g, "").slice(0, 6))}
          onBlur={keepTyped}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          className="field tabular-time font-editorial w-32 text-right text-2xl! leading-none"
        />
      </div>

      <div aria-hidden className="walk my-3 flex flex-1 items-end overflow-hidden rounded-[20px]">
        <svg viewBox="0 0 260 160" className="block w-full">
          <circle cx="62" cy="34" r="13" fill="var(--sun)" />
          <path d="M0 126Q60 118 112 92T234 40Q250 34 260 40V160H0Z" fill="var(--leaf)" />
          <path d="M0 144Q80 140 140 104T260 62V160H0Z" fill="var(--leaf-deep)" fillOpacity="0.42" />
          <path d="M236 40V12" stroke="var(--text-primary)" strokeWidth="2.6" strokeLinecap="round" />
          <path className="water-move" d="M236 12 256 18 236 25Z" fill={there ? "var(--bloom-1)" : "var(--bg-surface)"} />
          {TRAIL.map(([x, y, turn], i) => {
            const made = steps >= (i + 1) * HOP;
            return (
              <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
                <g className="footprint" data-made={made || undefined}>
                  <path d="M-8-8C-8-15 0-16 1-9 2-4 0-1-1 2-3 5-6 4-7 1-8-2-8-5-8-8ZM-6 6C-3 4 0 6-1 10-2 13-6 13-6 10Z" />
                  <path d="M4-3C4-10 12-11 13-4 14 1 12 4 11 7 9 10 6 9 5 6 4 3 4 0 4-3ZM6 11C9 9 12 11 11 15 10 18 6 18 6 15Z" />
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-auto flex items-center gap-2">
        <button
          type="button"
          aria-label="Take 1,000 steps away"
          disabled={disabled || steps === 0}
          onClick={() => set(steps - HOP)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] transition hover:brightness-95 active:scale-95 disabled:opacity-45"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={disabled || steps >= MOST}
          onClick={() => set(steps + HOP)}
          className="btn-bloom inline-flex min-h-12 flex-1 items-center justify-center gap-2 bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-primary-ink)] disabled:opacity-45"
        >
          <Plus className="h-4 w-4" /> 1,000 steps
        </button>
      </div>
    </section>
  );
}
