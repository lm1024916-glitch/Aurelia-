"use client";

import React, { useId, useState } from "react";
import { petalShower } from "@/components/scenery/PetalBurst";
import { useSavedDraft } from "@/lib/useSavedDraft";
import { CURRENCIES, MOST_MONEY, formatMoney, handyAmounts, type YearPlan } from "@/lib/year";

const PER_ROW = 6;
const ROWS = 8;
const COINS = PER_ROW * ROWS;
/** A coin lies a little differently from its neighbours. */
const lean = (i: number) => ((i * 47) % 17) - 8;

function Jar({ full }: { full: number }) {
  const id = useId();
  const shown = full > 0 ? Math.max(1, Math.round(full * COINS)) : 0;
  return (
    <svg viewBox="0 0 200 206" aria-hidden className="mx-auto h-56 w-auto lg:h-auto lg:w-full lg:max-w-[21rem]">
      <defs>
        <clipPath id={`${id}in`}><path d="M36-60H164V60Q174 66 174 82V172Q174 194 150 194H50Q26 194 26 172V82Q26 66 36 60Z" /></clipPath>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe9a3" /><stop offset="0.5" stopColor="#f7bf43" /><stop offset="1" stopColor="#d98f1d" /></linearGradient>
        <linearGradient id={`${id}glass`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0.5" /><stop offset="0.18" stopColor="#fff" stopOpacity="0.08" /><stop offset="0.8" stopColor="#fff" stopOpacity="0.04" /><stop offset="1" stopColor="#fff" stopOpacity="0.34" /></linearGradient>
      </defs>
      <ellipse cx="100" cy="196" rx="76" ry="8" fill="#1c1030" fillOpacity="0.14" />
      <path d="M48 44H152Q156 58 164 62 176 68 176 84V172Q176 196 150 196H50Q24 196 24 172V84Q24 68 36 62 44 58 48 44Z" fill="var(--glass)" />
      <g clipPath={`url(#${id}in)`}>
        {Array.from({ length: shown }, (_, i) => {
          const row = Math.floor(i / PER_ROW);
          const x = 42 + (i % PER_ROW) * 22.5 + (row % 2 ? 5 : -2);
          const y = 184 - row * 15 - Math.abs(lean(i)) * 0.4;
          return (
            <g key={i} transform={`translate(${x} ${y}) rotate(${lean(i)})`}>
              <g className="coin" style={{ animationDelay: `${(i % 12) * 35}ms` }}>
                <path d="M-15 0V5A15 7.5 0 0 0 15 5V0Z" fill="#b9761a" />
                <ellipse rx="15" ry="7.5" fill={`url(#${id}gold)`} />
                <ellipse rx="10.5" ry="4.9" fill="none" stroke="#c07f1c" strokeOpacity="0.7" strokeWidth="1.2" />
              </g>
            </g>
          );
        })}
      </g>
      <path d="M48 44H152Q156 58 164 62 176 68 176 84V172Q176 196 150 196H50Q24 196 24 172V84Q24 68 36 62 44 58 48 44Z" fill={`url(#${id}glass)`} stroke="var(--glass-edge)" strokeWidth="3" />
      <path d="M38 88V160" stroke="#fff" strokeOpacity="0.75" strokeWidth="6" strokeLinecap="round" />
      <rect x="42" y="34" width="116" height="14" rx="7" fill="var(--glass)" stroke="var(--glass-edge)" strokeWidth="3" />
      <path d="M58 47Q100 56 142 47" stroke="var(--accent-primary)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M100 52Q84 42 80 52T100 54Q116 42 120 52T100 54L92 68M100 54 108 68" stroke="var(--accent-primary)" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const whole = (text: string) => {
  const n = Math.round(Number(text.replace(/[,\s]/g, "")));
  return Number.isFinite(n) ? Math.min(MOST_MONEY, Math.max(0, n)) : 0;
};

function homeCurrency() {
  return typeof navigator !== "undefined" && /-IN$/i.test(navigator.language) ? "INR" : "USD";
}

/** Counts what you put aside for one dream. It never touches real money. */
export function SavingsJar({
  plan,
  onSave,
}: {
  plan: YearPlan;
  onSave: (patch: Partial<YearPlan>) => Promise<boolean>;
}) {
  const [now, setNow] = useSavedDraft(plan.saving_now, (saving_now) => onSave({ saving_now }));
  const [setting, setSetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [other, setOther] = useState("");
  const [draft, setDraft] = useState({ name: "", goal: "", currency: "USD" });
  const started = plan.saving_goal > 0;
  const currency = plan.saving_currency || "USD";
  const full = started ? Math.min(1, now / plan.saving_goal) : 0;

  const move = (by: number) => {
    const next = Math.min(MOST_MONEY, Math.max(0, now + by));
    if (next === now) return;
    setNow(next);
    if (started && now < plan.saving_goal && next >= plan.saving_goal) petalShower();
  };

  const open = () => {
    setDraft({
      name: plan.saving_for,
      goal: started ? String(plan.saving_goal) : "",
      currency: started ? currency : homeCurrency(),
    });
    setSetting(true);
  };

  const keep = async (e: React.FormEvent) => {
    e.preventDefault();
    const goal = whole(draft.goal);
    if (!goal || busy) return;
    setBusy(true);
    const kept = await onSave({ saving_for: draft.name.trim(), saving_goal: goal, saving_currency: draft.currency });
    setBusy(false);
    if (kept) setSetting(false);
  };

  const soft = "min-h-12 rounded-full bg-[var(--bg-subtle)] px-4 text-sm font-bold text-[var(--text-primary)] transition hover:brightness-95 active:scale-[0.97] disabled:opacity-45";

  return (
    <section className="surface-card flex flex-col p-5 sm:p-6 lg:sticky lg:top-6 lg:self-start" aria-labelledby="jar-title">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="jar-title" className="font-editorial break-words text-2xl text-[var(--text-primary)]">
            {started && plan.saving_for ? plan.saving_for : "Savings jar"}
          </h2>
          <p className="tabular-time mt-1 text-sm text-[var(--text-secondary)]" aria-live="polite">
            {started
              ? now >= plan.saving_goal
                ? `${formatMoney(now, currency)}. You did it.`
                : `${formatMoney(now, currency)} of ${formatMoney(plan.saving_goal, currency)}, ${Math.floor(full * 100)}% there`
              : "Pick a dream and watch the jar fill up."}
          </p>
        </div>
        {started && !setting && (
          <button type="button" onClick={open} className="min-h-11 shrink-0 rounded-full px-3 text-sm font-bold text-[var(--accent-primary)] hover:bg-[var(--bg-hover)]">
            Change
          </button>
        )}
      </div>

      {setting ? (
        <form onSubmit={keep} className="mt-4 space-y-3">
          <label className="block text-sm font-semibold text-[var(--text-primary)]">
            Saving for
            <input className="field mt-1 w-full" value={draft.name} maxLength={60} placeholder="A trip to the sea" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <label className="block min-w-0 text-sm font-semibold text-[var(--text-primary)]">
              How much
              <input className="field mt-1 w-full" inputMode="numeric" required value={draft.goal} maxLength={13} placeholder="500" onChange={(e) => setDraft({ ...draft, goal: e.target.value.replace(/[^\d,\s]/g, "") })} />
            </label>
            <label className="block text-sm font-semibold text-[var(--text-primary)]">
              Money
              <select className="field mt-1" value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })}>
                {[...new Set([draft.currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !whole(draft.goal)} className="btn-bloom min-h-12 flex-1 rounded-full bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)] disabled:opacity-45">
              {busy ? "Saving" : "Keep it"}
            </button>
            <button type="button" onClick={() => setSetting(false)} className={soft}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="my-3 flex flex-1 items-center justify-center"><Jar full={full} /></div>
          {started ? (
            <div className="mt-auto space-y-2">
              <div className="grid grid-cols-3 gap-2">
                {handyAmounts(currency).map((n) => (
                  <button key={n} type="button" onClick={() => move(n)} className={`${soft} tabular-time px-2`}>
                    +{formatMoney(n, currency)}
                  </button>
                ))}
              </div>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  move(whole(other));
                  setOther("");
                }}
              >
                <input aria-label="Another amount" className="field min-w-0 flex-1" inputMode="numeric" maxLength={13} placeholder="Other" value={other} onChange={(e) => setOther(e.target.value.replace(/[^\d,\s]/g, ""))} />
                <button type="submit" disabled={!whole(other)} className={soft}>Add</button>
                <button type="button" disabled={!whole(other) || now === 0} onClick={() => { move(-whole(other)); setOther(""); }} className={soft}>Take out</button>
              </form>
              <p className="pt-1 text-[13px] text-[var(--text-secondary)]">Only for counting. Aurelia never touches your money.</p>
            </div>
          ) : (
            <button type="button" onClick={open} className="btn-bloom mt-auto min-h-12 rounded-full bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)]">
              Start my jar
            </button>
          )}
        </>
      )}
    </section>
  );
}
