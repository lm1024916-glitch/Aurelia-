import React from "react";
import { CYCLES, PRO_PRICES, YEARLY_SAVING, type BillingCycle } from "@/lib/pricing";

export function PlanPrice({ cycle }: { cycle: BillingCycle }) {
  const { name, price, per, billed } = PRO_PRICES[cycle];
  return (
    <>
      <span className="flex min-h-7 flex-wrap items-center gap-2">
        <span className="text-base font-bold text-[var(--text-primary)]">{name}</span>
        {cycle === "annual" && (
          <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--accent-primary)]">
            Save {YEARLY_SAVING}
          </span>
        )}
      </span>
      <span className="tabular-time mt-2 block text-4xl font-bold tracking-tight text-[var(--text-primary)]">
        {price}{" "}
        <span className="text-sm font-semibold tracking-normal text-[var(--text-secondary)]">
          a {per}
        </span>
      </span>
      <span className="mt-1 block text-sm text-[var(--text-secondary)]">{billed}</span>
    </>
  );
}

/** What people must know before they pay. Keep it true: change it when the apps are in a store. */
export function BlockingNote({ app }: { app: string }) {
  return (
    <p className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
      <strong>Before you buy:</strong> blocking feeds and apps needs the {app} Android app,
      or our add-on for Chrome or Edge on a computer. Neither is in an app store yet, and
      nothing is blocked on an iPhone. App limits and insights use the minutes you write
      down yourself.
    </p>
  );
}

/**
 * The two ways to pay for Pro, side by side. Plain links on purpose: /pay has its
 * own safety header for Razorpay, and that only counts when the page loads fresh.
 */
export function ProPlanCards() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {CYCLES.map((cycle) => (
        <section
          key={cycle}
          aria-label={`Pro, ${PRO_PRICES[cycle].billed.toLowerCase()}`}
          className="flex flex-col justify-between gap-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
        >
          <div>
            <PlanPrice cycle={cycle} />
          </div>
          <a
            href={`/pay?plan=${cycle}`}
            className="btn-bloom flex min-h-12 items-center justify-center rounded-full bg-[var(--accent-primary)] px-5 text-center text-base font-bold text-[var(--accent-primary-ink)]"
          >
            Choose {PRO_PRICES[cycle].name.toLowerCase()}
          </a>
        </section>
      ))}
    </div>
  );
}
