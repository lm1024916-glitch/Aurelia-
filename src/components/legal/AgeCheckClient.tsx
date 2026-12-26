"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Hourglass, LogOut, Mail, Trash2 } from "lucide-react";
import {
  AgeQuestion,
  AgreementCheckbox,
  FieldError,
  ParentEmailField,
} from "@/components/legal/AgeFields";
import { BrandMark } from "@/components/scenery/BrandMark";
import { LivingScene } from "@/components/scenery/LivingScene";
import type { AccessState } from "@/lib/access";
import { TERMS_VERSION } from "@/lib/legal";
import { createClient } from "@/lib/supabase/client";
import type { AgeGroup, AppSettings } from "@/types/aurelia";

const PRIMARY =
  "btn-bloom flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-5 text-base font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60";

export function AgeCheckClient({
  state,
  userId,
  email,
  settings,
  request,
  returning,
}: {
  state: Exclude<AccessState, "ok">;
  userId: string;
  email: string;
  settings: AppSettings;
  request: { email: string; masked: string; sent: boolean } | null;
  returning: boolean;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const signOut = async () => {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center px-4 pb-32 pt-8">
      <LivingScene
        className="-z-10"
        height="clamp(14rem, 34vw, 26rem)"
        prop={state === "needs_age" ? "cottage" : "lantern"}
      />
      <div className="surface-card w-full max-w-md space-y-6 p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <BrandMark size={38} />
          <span className="font-editorial text-2xl text-[var(--text-primary)]">
            {settings.app_title}
          </span>
        </div>

        {state === "needs_age" && (
          <AgeStep userId={userId} supabase={supabase} returning={returning} />
        )}
        {state === "under_13" && (
          <Message title="You need to be 13 to use this">
            You told us you are under 13, so this account is locked. You can delete
            it below. If you picked the wrong answer, ask a parent to write to{" "}
            {settings.support_email}.
          </Message>
        )}
        {(state === "waiting_parent" || state === "parent_declined") && (
          <ParentStep
            declined={state === "parent_declined"}
            request={request}
            appTitle={settings.app_title}
          />
        )}

        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-4">
          <p className="break-words text-sm text-[var(--text-secondary)]">
            Logged in as {email}
          </p>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--text-primary)] hover:underline"
            >
              <LogOut className="h-4 w-4" /> Log out
            </button>
            <DeleteAccount onDeleted={signOut} />
          </div>
        </div>
      </div>
    </main>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h1 className="font-editorial text-4xl leading-tight text-[var(--text-primary)]">
        {title}
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
        {children}
      </p>
    </div>
  );
}

function AgeStep({
  userId,
  supabase,
  returning,
}: {
  userId: string;
  supabase: ReturnType<typeof createClient>;
  returning: boolean;
}) {
  const router = useRouter();
  const [age, setAge] = useState<AgeGroup | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<{ age?: string; agree?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = {
      age: age ? undefined : "Choose your age to continue.",
      agree:
        agreed || age === "under_13" ? undefined : "Tick the box to continue.",
    };
    setErrors(next);
    if (!age || next.agree) return;
    setSaving(true);
    const { error } = await supabase
      .from("users")
      .update({
        age_group: age,
        ...(age === "under_13" ? {} : { terms_version: TERMS_VERSION }),
      })
      .eq("id", userId);
    if (error) {
      setSaving(false);
      setErrors({ save: "Your answer was not saved. Please try again." });
      return;
    }
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Message title="One quick question">
        {returning
          ? "We now ask everyone their age, so that under-18s only use the app with a parent's permission. You answer this once."
          : "We ask everyone their age, so that under-18s only use the app with a parent's permission. You answer this once."}
      </Message>
      <AgeQuestion value={age} onChange={setAge} error={errors.age} />
      {age === "under_13" ? (
        <p className="rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
          You need to be at least 13 to have an account. If you continue, this
          account will be locked.
        </p>
      ) : (
        <AgreementCheckbox checked={agreed} onChange={setAgreed} error={errors.agree} />
      )}
      {errors.save && <FieldError>{errors.save}</FieldError>}
      <button type="submit" disabled={saving} className={PRIMARY}>
        {saving ? "Saving..." : "Continue"}
      </button>
    </form>
  );
}

function ParentStep({
  declined,
  request,
  appTitle,
}: {
  declined: boolean;
  request: { email: string; masked: string; sent: boolean } | null;
  appTitle: string;
}) {
  const router = useRouter();
  const [parentEmail, setParentEmail] = useState(request?.email ?? "");
  const [sentTo, setSentTo] = useState(request?.sent && !declined ? request.masked : "");
  const [editing, setEditing] = useState(!sentTo);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const autoSent = useRef(false);

  const send = async (address: string) => {
    setError("");
    if (!address.trim()) {
      setError("Enter your parent's or guardian's email.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/consent/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parentEmail: address }),
      });
      const data = (await res.json()) as { maskedEmail?: string; error?: string };
      if (!res.ok || !data.maskedEmail) {
        setError(data.error ?? "The email was not sent. Please try again.");
        return;
      }
      setSentTo(data.maskedEmail);
      setEditing(false);
      setParentEmail("");
      if (declined) router.refresh();
    } catch {
      setError("You seem to be offline. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  // The address was given at sign-up, so the first email goes out by itself.
  useEffect(() => {
    if (declined || request?.sent || !request?.email || autoSent.current) return;
    autoSent.current = true;
    void send(request.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!editing) {
    return (
      <div className="space-y-5">
        <span className="petal-badge flex h-14 w-14 items-center justify-center bg-[var(--accent-soft)] text-[var(--accent-primary)]">
          <Hourglass className="h-6 w-6" />
        </span>
        <Message title="Waiting for your parent">
          We sent an email to {sentTo}. Ask them to open it and choose Approve. If
          they can&apos;t find it, check the spam folder.
        </Message>
        <button type="button" onClick={() => router.refresh()} className={PRIMARY}>
          They said yes, check again
        </button>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="min-h-11 w-full text-sm font-semibold text-[var(--accent-primary)] hover:underline"
        >
          Send it again or change the email
        </button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void send(parentEmail);
      }}
      className="space-y-5"
    >
      <Message title={declined ? "Your parent said no" : "Ask your parent"}>
        {declined
          ? `Your account stays locked for now. If they change their mind, you can send them a new link.`
          : `You're under 18, so a parent or guardian needs to approve before you use ${appTitle}.`}
      </Message>
      <ParentEmailField value={parentEmail} onChange={setParentEmail} error={error} />
      <button type="submit" disabled={busy} className={PRIMARY}>
        <Mail className="h-4 w-4" /> {busy ? "Sending..." : "Email my parent"}
      </button>
    </form>
  );
}

function DeleteAccount({ onDeleted }: { onDeleted: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--danger)] hover:underline"
      >
        <Trash2 className="h-4 w-4" /> Delete account
      </button>
    );
  }
  return (
    <div className="w-full space-y-3 rounded-2xl bg-[var(--bg-subtle)] p-4">
      <p className="text-sm text-[var(--text-primary)]">
        Delete this account and everything in it? This can&apos;t be undone.
      </p>
      {error && <FieldError>{error}</FieldError>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={busy}
          className="min-h-11 flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)]"
        >
          Keep it
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            const res = await fetch("/api/account", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ confirm: "DELETE" }),
            }).catch(() => null);
            if (!res?.ok) {
              setBusy(false);
              setError("The account was not deleted. Please try again.");
              return;
            }
            await onDeleted();
          }}
          className="min-h-11 flex-1 rounded-full border border-[var(--danger)] text-sm font-semibold text-[var(--danger)]"
        >
          {busy ? "Deleting..." : "Delete"}
        </button>
      </div>
    </div>
  );
}
