"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Ban, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LivingScene } from "@/components/scenery/LivingScene";
import type { AppSettings } from "@/types/aurelia";

export function SuspendedClient({
  email,
  settings,
}: {
  email: string;
  settings: AppSettings;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="relative isolate flex min-h-dvh items-center justify-center px-4">
      <LivingScene className="-z-10" height="clamp(14rem, 34vw, 26rem)" weather="mist" rise={0.1} />
      <div className="surface-card w-full max-w-md space-y-5 p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger)]/12 text-[var(--danger)]">
          <Ban className="h-6 w-6" />
        </span>
        <div>
          <h1 className="font-editorial text-4xl text-[var(--text-primary)]">
            Account Suspended
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Access for <strong>{email}</strong> has been suspended by the{" "}
            {settings.app_title} administrator.
          </p>
        </div>

        <p className="text-sm text-[var(--text-secondary)]">
          If you believe this is an error, contact{" "}
          <a
            href={`mailto:${settings.support_email}`}
            className="underline hover:text-[var(--text-primary)]"
          >
            {settings.support_email}
          </a>
          .
        </p>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] min-h-12 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );
}
