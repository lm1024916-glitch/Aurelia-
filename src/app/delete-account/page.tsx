import React from "react";
import Link from "next/link";
import { ArrowLeft, Trash2 } from "lucide-react";
import { LivingScene } from "@/components/scenery/LivingScene";
import { getPublicSettings } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DeleteAccountInfoPage() {
  const settings = await getPublicSettings();

  return (
    <main className="relative isolate">
      <div className="absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden">
        <LivingScene height="11rem" />
      </div>
      <div className="mx-auto min-h-dvh max-w-2xl px-5 pb-16 pt-5 sm:px-8">
      <div className="mb-24 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 min-h-11 text-sm font-semibold text-[var(--text-primary)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {settings.app_title}
        </Link>
        <Link
          href="/privacy"
          className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Privacy Policy
        </Link>
      </div>

      <article className="surface-card space-y-5 p-6 sm:p-8">
        <header className="space-y-2 border-b border-[var(--border-hairline)] pb-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--danger)]/10 px-3 py-1 text-xs font-semibold text-[var(--danger)]">
            <Trash2 className="h-3.5 w-3.5" /> Account Deletion
          </span>
          <h1 className="font-editorial text-3xl text-[var(--text-primary)] sm:text-4xl">
            Delete Your {settings.app_title} Account &amp; Data
          </h1>
        </header>

        <section className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          <p>
            You can permanently erase your account and all data immediately inside
            the {settings.app_title} app or website:
          </p>
          <ol className="list-decimal space-y-1.5 pl-5 text-[var(--text-primary)]">
            <li>
              Sign in at{" "}
              <Link
                href="/settings#delete-account"
                className="font-semibold text-[var(--accent-primary)] underline"
              >
                Settings → Account &amp; Deletion
              </Link>
              .
            </li>
            <li>
              Click <strong>Delete Account Permanently</strong> and type{" "}
              <code>DELETE</code> to confirm.
            </li>
            <li>
              Your authentication user record, tasks, notes, boundaries, goals,
              habits, support messages and Digital Wellbeing logs are deleted
              immediately.
            </li>
            <li>
              Any active Aurelia Pro subscription is cancelled right away, so you
              will not be charged again.
            </li>
          </ol>
        </section>

        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
          If you cannot sign in and need manual deletion support, email{" "}
          <a
            href={`mailto:${settings.support_email}?subject=Account%20Deletion%20Request`}
            className="font-semibold text-[var(--accent-primary)] underline"
          >
            {settings.support_email}
          </a>{" "}
          from your registered email address and we will permanently purge your
          account within 48 hours.
        </section>
      </article>
      </div>
    </main>
  );
}
