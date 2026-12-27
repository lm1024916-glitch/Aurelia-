"use client";

import React, { useState } from "react";
import { formatShortDate } from "@/lib/date";
import type { DailyCheckinRecord } from "@/types/aurelia";

const LONGEST = 280;

/** One sentence to keep from the day, with the last few underneath. */
export function EveningLineCard({
  dateKey,
  line: saved,
  checkins,
  disabled,
  onSave,
}: {
  dateKey: string;
  line: string;
  checkins: DailyCheckinRecord[];
  disabled: boolean;
  onSave: (line: string) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const text = draft ?? saved;
  const changed = text.trim() !== saved.trim();

  const earlier = checkins
    .filter((c) => c.checkin_date < dateKey && c.reflection.trim())
    .sort((a, b) => b.checkin_date.localeCompare(a.checkin_date))
    .slice(0, 2);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changed || saving) return;
    setSaving(true);
    const kept = await onSave(text.trim());
    setSaving(false);
    // If it could not be saved, the words stay in the box.
    if (kept) setDraft(null);
  };

  return (
    <form onSubmit={onSubmit} className="surface-card card-sprig flex flex-col p-5 sm:p-6">
      <label htmlFor="evening-line" className="font-editorial text-2xl text-[var(--text-primary)]">
        One line before bed
      </label>
      <p id="evening-line-help" className="mt-1 text-sm text-[var(--text-secondary)]">
        One thing from today worth keeping.
      </p>
      <textarea
        id="evening-line"
        aria-describedby="evening-line-help"
        rows={3}
        maxLength={LONGEST}
        disabled={disabled}
        value={text}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="The light on the river after lunch"
        className="mt-3 w-full resize-none rounded-[20px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-base leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
      />
      <button
        type="submit"
        disabled={disabled || saving || !changed}
        className="mt-3 min-h-12 self-start rounded-full bg-[var(--bg-subtle)] px-6 text-sm font-bold text-[var(--text-primary)] transition hover:brightness-95 active:scale-[0.97] disabled:opacity-60"
      >
        {saving ? "Keeping" : !changed && saved ? "Kept" : "Keep it"}
      </button>
      {earlier.length > 0 && (
        <ul className="mt-auto space-y-3 pt-5">
          {earlier.map((c) => (
            <li key={c.id} className="text-sm text-[var(--text-primary)]">
              <span className="tabular-time block text-[13px] text-[var(--text-secondary)]">
                {formatShortDate(c.checkin_date)}
              </span>
              <span className="line-clamp-2 break-words">{c.reflection}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
