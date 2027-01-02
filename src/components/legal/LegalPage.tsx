import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LivingScene } from "@/components/scenery/LivingScene";
import { LEGAL_LAST_UPDATED } from "@/lib/legal";

export function LegalPage({
  title,
  appTitle,
  intro,
  children,
}: {
  title: string;
  appTitle: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="relative isolate">
      <div className="absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden">
        <LivingScene height="11rem" />
      </div>
      <div className="mx-auto min-h-dvh max-w-3xl px-5 pb-16 pt-5 sm:px-8">
        <div className="mb-24 flex flex-wrap items-center justify-between gap-x-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to {appTitle}
          </Link>
          <div className="flex gap-4 text-sm font-semibold text-[var(--text-primary)]">
            <Link href="/privacy" className="inline-flex min-h-11 items-center hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="inline-flex min-h-11 items-center hover:underline">
              Terms
            </Link>
            <Link href="/contact" className="inline-flex min-h-11 items-center hover:underline">
              Contact
            </Link>
            <Link href="/delete-account" className="inline-flex min-h-11 items-center hover:underline">
              Delete Account
            </Link>
          </div>
        </div>

        <article className="surface-card space-y-7 p-6 sm:p-10">
          <header className="space-y-3 border-b border-[var(--border-hairline)] pb-6">
            <h1 className="font-editorial text-4xl leading-tight text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Last updated: {LEGAL_LAST_UPDATED}
            </p>
            <div className="text-[15px] leading-relaxed text-[var(--text-primary)]">{intro}</div>
          </header>
          {children}
        </article>
      </div>
    </main>
  );
}

export function LegalSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-6 space-y-3 text-[15px] leading-relaxed text-[var(--text-secondary)] [&_a]:font-semibold [&_a]:text-[var(--accent-primary)] [&_a]:underline [&_li]:pl-1 [&_strong]:text-[var(--text-primary)] [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5"
    >
      <h2 className="text-lg font-bold text-[var(--text-primary)]">{title}</h2>
      {children}
    </section>
  );
}

export const TRADEMARK_NOTICE =
  "Instagram, YouTube, TikTok, Facebook, Snapchat, X, Reddit and other names belong to their owners. They have not approved this app and are not connected to it.";
