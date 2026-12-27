"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { FieldError } from "@/components/legal/AgeFields";

type Decision = "approve" | "decline" | "withdraw" | "delete";

const PRIMARY =
  "btn-bloom min-h-12 w-full rounded-2xl bg-[var(--accent-primary)] px-5 text-base font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60";
const SECONDARY =
  "min-h-12 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-base font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-60";
const LINK = "font-semibold text-[var(--accent-primary)] underline";

export function ParentConsentClient({
  token,
  appTitle,
  childName,
  childEmail,
  manage,
  status,
}: {
  token: string;
  appTitle: string;
  childName: string;
  childEmail: string;
  manage: boolean;
  status: string;
}) {
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("parent");
  const [isAdult, setIsAdult] = useState(false);
  const [agrees, setAgrees] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; boxes?: string; send?: string }>({});
  const [busy, setBusy] = useState<Decision | null>(null);
  const [done, setDone] = useState<{ status: string; emailed?: boolean; managePath?: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const decide = async (decision: Decision) => {
    setErrors({});
    if (decision === "approve") {
      const next = {
        name: name.trim().length < 2 ? "Enter your full name." : undefined,
        boxes: isAdult && agrees ? undefined : "Tick both boxes to approve.",
      };
      if (next.name || next.boxes) return setErrors(next);
    }
    setBusy(decision);
    try {
      const res = await fetch("/api/consent/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, decision, name, relationship, isAdult, agrees }),
      });
      const data = (await res.json()) as {
        status?: string;
        emailed?: boolean;
        managePath?: string;
        error?: string;
      };
      if (!res.ok || !data.status) {
        setErrors({ send: data.error ?? "Your answer was not saved. Please try again." });
        return;
      }
      setDone({ status: data.status, emailed: data.emailed, managePath: data.managePath });
    } catch {
      setErrors({ send: "You seem to be offline. Please try again." });
    } finally {
      setBusy(null);
    }
  };

  if (done) {
    const text: Record<string, [string, string]> = {
      approved: [
        "Thank you, it's approved",
        `${childName} can use ${appTitle} now. ${
          done.emailed
            ? "We emailed you a link to change your mind at any time."
            : "Save this link, because it lets you change your mind later:"
        }`,
      ],
      declined: ["You declined", `The account stays locked. ${childName} can't use ${appTitle}.`],
      withdrawn: [
        "Permission withdrawn",
        `The account is locked and any paid plan is cancelled. Your email link still works if you want to allow it again or delete the account.`,
      ],
      deleted: ["Account deleted", `${childName}'s account and everything in it is gone. You can close this page.`],
    };
    const [title, body] = text[done.status] ?? text.declined;
    return (
      <div role="status">
        <CheckCircle2 className="h-10 w-10 text-[var(--accent-secondary)]" />
        <h1 className="font-editorial mt-3 text-4xl leading-tight text-[var(--text-primary)]">{title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">{body}</p>
        {done.managePath && !done.emailed && (
          <Link href={done.managePath} className={`${LINK} mt-3 inline-block text-[15px]`}>
            Manage this permission
          </Link>
        )}
      </div>
    );
  }

  const approved = manage && status === "approved";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-4xl leading-tight text-[var(--text-primary)]">
          {approved
            ? `${childName} has your permission`
            : `Can ${childName} use ${appTitle}?`}
        </h1>
        <p className="mt-2 break-words text-[15px] leading-relaxed text-[var(--text-secondary)]">
          {approved
            ? `This is for the account ${childEmail}. You can withdraw your permission or delete the account here.`
            : `${childName} made an account with ${childEmail} and told us they are 13 to 17. ${appTitle} is a planner for tasks, goals, habits and healthy screen time.`}
        </p>
      </div>

      {!approved && (
        <>
          <section className="space-y-3 rounded-2xl bg-[var(--bg-subtle)] p-5 text-[15px] leading-relaxed text-[var(--text-primary)]">
            <h2 className="text-base font-bold">What we keep about your child</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Name, email and age</li>
              <li>A phone number and address, only if they add them</li>
              <li>The tasks, goals, habits and check-ins they write</li>
              <li>Screen-time settings and records, if they use those tools</li>
              <li>What they do or study and how they found us, if they choose to say</li>
              <li>Messages they send to our team or our automatic support assistant</li>
            </ul>
            <p>
              We don&apos;t show ads or sell this information. You can ask to see
              their data, and you can withdraw permission or delete the account at any time.
            </p>
          </section>

          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void decide("approve");
            }}
            className="space-y-5"
          >
            <div>
              <label htmlFor="parent-name" className="text-sm font-semibold text-[var(--text-primary)]">
                Your full name
              </label>
              <input
                id="parent-name"
                autoComplete="name"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={Boolean(errors.name)}
                className="mt-1.5 min-h-12 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-base text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
              {errors.name && <FieldError>{errors.name}</FieldError>}
            </div>
            <div>
              <label htmlFor="parent-relation" className="text-sm font-semibold text-[var(--text-primary)]">
                You are their
              </label>
              <select
                id="parent-relation"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="mt-1.5 min-h-12 w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-base text-[var(--text-primary)]"
              >
                <option value="parent">Parent</option>
                <option value="guardian">Legal guardian</option>
              </select>
            </div>
            <div className="space-y-3">
              <Tick checked={isAdult} onChange={setIsAdult}>
                I am 18 or older and I am this person&apos;s parent or legal guardian.
              </Tick>
              <Tick checked={agrees} onChange={setAgrees}>
                I agree to the{" "}
                <Link href="/terms" target="_blank" className={LINK}>
                  Terms
                </Link>{" "}
                for them, and to how the{" "}
                <Link href="/privacy" target="_blank" className={LINK}>
                  Privacy Policy
                </Link>{" "}
                says their information is used.
              </Tick>
              {errors.boxes && <FieldError>{errors.boxes}</FieldError>}
            </div>
            {errors.send && <FieldError>{errors.send}</FieldError>}
            <div className="grid gap-3 sm:grid-cols-2">
              {!manage && (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void decide("decline")}
                  className={`${SECONDARY} order-2 sm:order-1`}
                >
                  {busy === "decline" ? "Saving..." : "Decline"}
                </button>
              )}
              <button
                type="submit"
                disabled={busy !== null}
                className={`${PRIMARY} order-1 sm:order-2`}
              >
                {busy === "approve" ? "Saving..." : manage ? "Allow it again" : "Approve"}
              </button>
            </div>
          </form>
        </>
      )}

      {manage && (
        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
          {approved && errors.send && <FieldError>{errors.send}</FieldError>}
          {approved && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void decide("withdraw")}
              className={SECONDARY}
            >
              {busy === "withdraw" ? "Saving..." : "Withdraw permission"}
            </button>
          )}
          {confirmDelete ? (
            <div className="space-y-3 rounded-2xl bg-[var(--bg-subtle)] p-4">
              <p className="text-sm text-[var(--text-primary)]">
                Delete {childName}&apos;s account and everything in it? Any paid plan
                is cancelled. This can&apos;t be undone.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmDelete(false)} className={SECONDARY}>
                  Keep it
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void decide("delete")}
                  className="min-h-12 w-full rounded-2xl border border-[var(--danger)] px-5 text-base font-semibold text-[var(--danger)] disabled:opacity-60"
                >
                  {busy === "delete" ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-11 w-full text-sm font-semibold text-[var(--danger)] hover:underline"
            >
              Delete the account
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Tick({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-6 w-6 shrink-0 accent-[var(--accent-primary)]"
      />
      <label htmlFor={id} className="text-sm leading-relaxed text-[var(--text-primary)]">
        {children}
      </label>
    </div>
  );
}
