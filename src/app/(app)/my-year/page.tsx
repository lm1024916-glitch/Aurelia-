"use client";

import React, { useState } from "react";
import { SceneHeader } from "@/components/scenery/SceneHeader";
import { SavingsJar } from "@/components/year/SavingsJar";
import { VisionBoard } from "@/components/year/VisionBoard";
import { YearDots } from "@/components/year/YearDots";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { useYearPlans } from "@/lib/useYearPlan";
import { EMPTY_PLAN, LONGEST_WORD } from "@/lib/year";

const IDEAS = ["Bloom", "Calm", "Brave", "Steady", "Grow"];

export default function MyYearPage() {
  const { todayKey } = useHydratedToday();
  const thisYear = Number(todayKey.slice(0, 4));
  const { plans, status, save, retry } = useYearPlans([thisYear, thisYear + 1]);
  const [picked, setPicked] = useState<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // In December, people are already dreaming about the next year.
  const nextFirst = todayKey.slice(5, 7) === "12" && !plans[thisYear];
  const year = picked ?? (nextFirst ? thisYear + 1 : thisYear);
  const plan = plans[year] ?? EMPTY_PLAN;
  const ready = status === "ready";
  const word = draft ?? plan.word;

  const keepWord = async (next: string) => {
    if (saving) return;
    setSaving(true);
    const kept = await save(year, { word: next.trim() });
    setSaving(false);
    if (kept) setDraft(null);
  };

  return (
    <div className="space-y-6">
      <SceneHeader
        label="My Year"
        title={ready && plan.word ? `My word for ${year} is ${plan.word}` : `One word for ${year}`}
        description="Your word, your dreams and every day you showed up, in one place."
        prop="balloon"
      >
        <div className="flex items-center rounded-full bg-[var(--bg-subtle)] p-1" role="group" aria-label="Year">
          {[thisYear, thisYear + 1].map((y) => (
            <button
              key={y}
              type="button"
              aria-pressed={year === y}
              onClick={() => {
                setPicked(y);
                setDraft(null);
              }}
              className={`tabular-time min-h-11 rounded-full px-4 text-sm font-bold transition ${year === y ? "nav-pill text-[var(--text-primary)]" : "border border-transparent text-[var(--text-primary)]"}`}
            >
              {y}
            </button>
          ))}
        </div>
        <form
          className="flex min-w-0 flex-1 basis-64 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void keepWord(word);
          }}
        >
          <input
            aria-label={`Your word for ${year}`}
            className="field min-w-0 flex-1"
            maxLength={LONGEST_WORD}
            placeholder="Your word"
            disabled={!ready}
            value={word}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button
            type="submit"
            disabled={!ready || saving || word.trim() === plan.word}
            className={`min-h-12 rounded-full px-5 text-sm font-bold ${
              ready && word.trim() !== plan.word
                ? "btn-bloom bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                : "bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {saving ? "Saving" : "Keep it"}
          </button>
        </form>
        {ready && !plan.word && (
          <div className="flex w-full flex-wrap gap-2">
            {IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                disabled={saving}
                onClick={() => void keepWord(idea)}
                className="min-h-10 rounded-full bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] transition hover:-translate-y-0.5 active:scale-95"
              >
                {idea}
              </button>
            ))}
          </div>
        )}
      </SceneHeader>

      {status === "failed" ? (
        <section role="alert" className="surface-card p-6">
          <h2 className="font-editorial text-2xl text-[var(--text-primary)]">Your board and jar did not open</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">Nothing is lost. Check your connection and try again.</p>
          <button type="button" onClick={retry} className="btn-bloom mt-4 min-h-12 rounded-full bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)]">
            Try again
          </button>
        </section>
      ) : ready ? (
        // The key starts each year with its own board and jar.
        <div key={year} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <VisionBoard year={year} word={plan.word} items={plan.vision} onSave={(vision) => save(year, { vision })} />
          <SavingsJar plan={plan} onSave={(patch) => save(year, patch)} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]" aria-hidden>
          <div className="surface-card aspect-[4/5]" />
          <div className="surface-card h-96" />
        </div>
      )}

      <YearDots year={year} todayKey={todayKey} />
    </div>
  );
}
