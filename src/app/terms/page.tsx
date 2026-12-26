import React from "react";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { LivingScene } from "@/components/scenery/LivingScene";
import { getPublicSettings } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function TermsOfServicePage() {
  const settings = await getPublicSettings();

  return (
    <main className="relative isolate">
      <div className="absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden">
        <LivingScene height="11rem" />
      </div>
      <div className="mx-auto min-h-dvh max-w-3xl px-5 pb-16 pt-5 sm:px-8">
      <div className="mb-24 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 min-h-11 text-sm font-semibold text-[var(--text-primary)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {settings.app_title}
        </Link>
        <div className="flex gap-4 text-sm font-semibold text-[var(--text-primary)]">
          <Link href="/privacy" className="hover:text-[var(--text-primary)]">
            Privacy
          </Link>
          <Link
            href="/delete-account"
            className="hover:text-[var(--text-primary)]"
          >
            Delete Account
          </Link>
        </div>
      </div>

      <article className="surface-card space-y-6 p-6 sm:p-10">
        <header className="space-y-2 border-b border-[var(--border-hairline)] pb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)]">
            <FileText className="h-3.5 w-3.5" /> Terms of Service
          </span>
          <h1 className="font-editorial text-4xl text-[var(--text-primary)]">
            {settings.app_title} Terms of Service
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Last updated: December 20, 2026
          </p>
        </header>

        <section className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            1. Service Overview
          </h2>
          <p>
            {settings.app_title} provides calendar scheduling, task management,
            2027 goals &amp; habit tracking, Not-To-Do boundaries, and Pro Digital
            Wellbeing shields. Your core organizer features are free to use; Pro
            Wellbeing shields, strict focus sessions, app limits, and advanced
            themes require an active Pro subscription.
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            2. User Accounts &amp; Strict Mode Sessions
          </h2>
          <p>
            You are responsible for safeguarding your login credentials. When you
            explicitly start a Strict Shield or Strict Focus Lock session, rules
            remain locked for the countdown period you selected.
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            3. Acceptable Use &amp; Support
          </h2>
          <p>
            You agree not to misuse or attempt unauthorized access against{" "}
            {settings.app_title} services or user accounts. For billing, support,
            or refund inquiries, contact{" "}
            <a
              href={`mailto:${settings.support_email}`}
              className="font-semibold text-[var(--accent-primary)] underline"
            >
              {settings.support_email}
            </a>
            .
          </p>
        </section>
      </article>
      </div>
    </main>
  );
}
