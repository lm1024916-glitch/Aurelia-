import React from "react";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";
import { LivingScene } from "@/components/scenery/LivingScene";
import { getPublicSettings } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PrivacyPolicyPage() {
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
          <Link href="/terms" className="hover:text-[var(--text-primary)]">
            Terms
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
            <Shield className="h-3.5 w-3.5" /> Privacy Policy
          </span>
          <h1 className="font-editorial text-4xl text-[var(--text-primary)]">
            {settings.app_title} Privacy Policy
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Last updated: December 20, 2026
          </p>
        </header>

        <section className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            1. Information We Collect
          </h2>
          <p>
            When you create an account on {settings.app_title}, we store only the
            data needed to provide your calendar, tasks, goals, habits,
            Not-To-Do boundaries, and Pro Digital Wellbeing features: your email
            address, display name, profile avatar URL (if using Google Sign-In),
            your scheduled tasks and notes, focus session records, and app/feed
            blocking preferences.
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            2. Android Accessibility, Usage Access &amp; Overlay Disclosure
          </h2>
          <p>
            On the {settings.app_title} Android app, permissions for{" "}
            <strong>Usage Access</strong>,{" "}
            <strong>Display Over Other Apps</strong>, and the opt-in{" "}
            <strong>{settings.app_title} Distraction Shield Accessibility Service</strong>{" "}
            are used strictly on your device solely when you activate an app lock
            or Reels/Shorts distraction shield.
          </p>
          <p>
            {settings.app_title} checks only foreground app package names and
            short-form feed container indicators on distraction platforms you
            explicitly choose to pause.{" "}
            <strong>
              We never read, record, store, or transmit your messages, passwords,
              keystrokes, personal media, or screen contents from any app.
            </strong>
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            3. Data Storage &amp; Security
          </h2>
          <p>
            Your workspace data is encrypted in transit over HTTPS and stored in
            Supabase PostgreSQL protected by strict per-user Row Level Security
            (RLS). We do not sell your personal information or share it with
            third-party advertisers.
          </p>
        </section>

        <section
          id="delete-account"
          className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]"
        >
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            4. Account &amp; Data Deletion
          </h2>
          <p>
            You can permanently delete your account and all associated tasks,
            habits, goals, and focus records anytime inside the app under{" "}
            <Link
              href="/settings#delete-account"
              className="font-semibold text-[var(--accent-primary)] underline"
            >
              Settings → Delete Account
            </Link>{" "}
            or by following our{" "}
            <Link
              href="/delete-account"
              className="font-semibold text-[var(--accent-primary)] underline"
            >
              Public Deletion Guide
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            5. Contact Us
          </h2>
          <p>
            For privacy or data requests, email{" "}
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
