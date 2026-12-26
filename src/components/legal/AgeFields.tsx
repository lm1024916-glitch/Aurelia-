"use client";

import React, { useId } from "react";
import Link from "next/link";
import type { AgeGroup } from "@/types/aurelia";

const AGE_OPTIONS: { id: AgeGroup; label: string }[] = [
  { id: "adult", label: "18 or older" },
  { id: "teen", label: "13 to 17" },
  { id: "under_13", label: "Under 13" },
];

/** The age question. Nothing is chosen in advance. */
export function AgeQuestion({
  value,
  onChange,
  error,
}: {
  value: AgeGroup | null;
  onChange: (next: AgeGroup) => void;
  error?: string;
}) {
  const name = useId();
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="text-sm font-semibold text-[var(--text-primary)]">
        How old are you?
      </legend>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {AGE_OPTIONS.map((option) => (
          <label
            key={option.id}
            className={`flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border-2 px-2 text-center text-sm font-bold transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent-primary)] ${
              value === option.id
                ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && <FieldError id={`${name}-error`}>{error}</FieldError>}
    </fieldset>
  );
}

export function FieldError({
  id,
  children,
}: {
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <p id={id} role="alert" className="mt-2 text-sm font-semibold text-[var(--danger)]">
      {children}
    </p>
  );
}

export function Under13Notice() {
  return (
    <p className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
      You need to be at least 13 to have an account, so we can&apos;t make one for
      you yet. We haven&apos;t saved anything you typed here.
    </p>
  );
}

export function ParentEmailField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (next: string) => void;
  error?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-[var(--text-primary)]">
        Parent&apos;s or guardian&apos;s email
      </label>
      <input
        id={id}
        type="email"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-help ${id}-error` : `${id}-help`}
        className="mt-1.5 min-h-12 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-base text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
      />
      <p id={`${id}-help`} className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
        We&apos;ll email them a link to say yes or no. Your account opens when they
        say yes.
      </p>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

export function AgreementCheckbox({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  error?: string;
}) {
  const id = useId();
  const link = "font-semibold text-[var(--accent-primary)] underline";
  return (
    <div>
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--accent-primary)]"
        />
        <label htmlFor={id} className="text-sm leading-relaxed text-[var(--text-primary)]">
          I agree to the{" "}
          <Link href="/terms" target="_blank" className={link}>
            Terms
          </Link>{" "}
          and have read the{" "}
          <Link href="/privacy" target="_blank" className={link}>
            Privacy Policy
          </Link>
          .
        </label>
      </div>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}
