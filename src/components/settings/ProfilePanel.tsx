"use client";

import React, { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { FieldError } from "@/components/legal/AgeFields";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { LEAD, PLAIN, PRIMARY, Switch } from "@/components/settings/panels";
import { MAX_AGE, MIN_AGE, normalizeEmail, normalizePhone } from "@/lib/contact";
import type { ProfileDetailsState } from "@/lib/useProfileDetails";

type Errors = Partial<Record<"name" | "age" | "email" | "phone", React.ReactNode>>;

// The padding makes the links easy to tap without moving the text.
const LINK = "-my-3 inline-block py-3 underline";

const ASK_TEAM = (
  <Link href="/support" className={LINK}>
    Ask our team for help
  </Link>
);

export function ProfilePanel({ state, onDone }: { state: ProfileDetailsState; onDone: () => void }) {
  if (state.status === "loading") {
    return (
      <p role="status" className={LEAD}>
        Loading your details...
      </p>
    );
  }
  return <ProfileForm state={state} onDone={onDone} />;
}

function ProfileForm({ state, onDone }: { state: ProfileDetailsState; onDone: () => void }) {
  const { profile, settings, updateProfile, pushToast } = useAurelia();
  const { details, retry } = state;
  const ready = state.status === "ready";
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(profile.full_name);
  const [age, setAge] = useState(details ? String(details.age) : "");
  const [email, setEmail] = useState(details?.email ?? profile.email);
  const [phone, setPhone] = useState(details?.phone ?? "");
  const [address, setAddress] = useState(details?.address ?? "");
  const [updates, setUpdates] = useState(details?.email_updates ?? false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const years = /^\d{1,3}$/.test(age.trim()) ? Number(age) : 0;

  // A message goes away as soon as its field is changed.
  const edit = (key: keyof Errors, set: (value: string) => void) => (value: string) => {
    set(value);
    if (errors[key]) setErrors({ ...errors, [key]: undefined });
  };

  const checkAge = () => {
    if (!years) return "Write your age in numbers.";
    if (years < MIN_AGE) return `You need to be at least ${MIN_AGE} to use ${settings.app_title}.`;
    if (years > MAX_AGE) return "Check your age.";
    if (years === details?.age) return undefined;
    if (profile.age_group === "adult" && years < 18) {
      return <>You told us you are 18 or older. If that was wrong, a parent needs to agree first. {ASK_TEAM}.</>;
    }
    if (profile.age_group === "teen" && years > 17) {
      return <>You told us you are 13 to 17. If that is no longer right: {ASK_TEAM}.</>;
    }
    return undefined;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newName = name.trim();
    const newEmail = normalizeEmail(email);
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const newPhone = normalizePhone(phone, zone === "Asia/Kolkata" || zone === "Asia/Calcutta");
    const next: Errors = { name: newName ? undefined : "Write your name." };
    if (ready) {
      next.age = checkAge();
      if (email.trim() && !newEmail) next.email = "Check this email address.";
      if (phone.trim() && !newPhone) {
        next.phone = "Write the whole number with its country code, like +91 98765 43210.";
      }
    }
    // Drawn at once, so the cursor can go to the first field that needs a change.
    flushSync(() => setErrors(next));
    if (Object.values(next).some(Boolean)) {
      form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }

    setSaving(true);
    let saved =
      !ready ||
      (await state.save({
        age: years,
        email: newEmail === profile.email.toLowerCase() ? null : newEmail,
        phone: newPhone,
        address: address.trim() || null,
        email_updates: updates && years >= 18,
      }));
    if (!saved) {
      pushToast("Your details could not be saved. Please try again.", "error");
    } else if (newName !== profile.full_name) {
      saved = await updateProfile({ full_name: newName });
    } else {
      pushToast("Profile saved");
    }
    setSaving(false);
    if (saved) onDone();
  };

  return (
    <form ref={form} noValidate onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-[1fr_6.5rem] items-start gap-3">
        <Field label="Name" error={errors.name}>
          {(props) => (
            <input
              {...props}
              type="text"
              value={name}
              maxLength={120}
              autoComplete="name"
              onChange={(e) => edit("name", setName)(e.target.value)}
            />
          )}
        </Field>
        {ready && (
          <Field label="Age" invalid={Boolean(errors.age)}>
            {(props) => (
              <input
                {...props}
                type="text"
                inputMode="numeric"
                required
                value={age}
                maxLength={3}
                autoComplete="off"
                onChange={(e) => edit("age", setAge)(e.target.value)}
              />
            )}
          </Field>
        )}
        {errors.age && (
          <div className="col-span-2 -mt-2">
            <FieldError>{errors.age}</FieldError>
          </div>
        )}
      </div>

      {ready ? (
        <>
          <Field label="Email for updates" hint={`You log in with ${profile.email}`} error={errors.email}>
            {(props) => (
              <input
                {...props}
                type="email"
                value={email}
                maxLength={254}
                autoComplete="email"
                placeholder={profile.email}
                onChange={(e) => edit("email", setEmail)(e.target.value)}
              />
            )}
          </Field>
          {years >= 18 && (
            <Switch
              label="Send me news"
              hint={`By email, when there is something new in ${settings.app_title}`}
              checked={updates}
              onChange={setUpdates}
            />
          )}
          <Field
            label="Phone number"
            optional
            hint="For login codes by text message. We don't send these yet."
            error={errors.phone}
          >
            {(props) => (
              <input
                {...props}
                type="tel"
                value={phone}
                maxLength={30}
                autoComplete="tel"
                placeholder="+91 98765 43210"
                onChange={(e) => edit("phone", setPhone)(e.target.value)}
              />
            )}
          </Field>
          <Field label="Address" optional>
            {(props) => (
              <textarea
                {...props}
                rows={2}
                value={address}
                maxLength={300}
                autoComplete="street-address"
                onChange={(e) => setAddress(e.target.value)}
              />
            )}
          </Field>
          <p className={LEAD}>
            Other users can&apos;t see any of this.{" "}
            <Link href="/privacy" className={LINK}>
              Privacy Policy
            </Link>
          </p>
        </>
      ) : (
        <div className="space-y-3">
          <p className={LEAD}>Your age and contact details could not be loaded.</p>
          <button type="button" onClick={retry} className={PLAIN}>
            Try again
          </button>
        </div>
      )}
      <button type="submit" disabled={saving} className={PRIMARY}>
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}

function Field({
  label,
  optional,
  hint,
  error,
  invalid = Boolean(error),
  children,
}: {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: React.ReactNode;
  invalid?: boolean;
  children: (props: {
    id: string;
    className: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-bold text-[var(--text-primary)]">
        {label}
        {optional && <span className="font-normal text-[var(--text-secondary)]"> (optional)</span>}
      </label>
      {children({
        id,
        className: `field block w-full resize-none ${invalid ? "border-[var(--danger)]!" : ""}`,
        "aria-invalid": invalid,
        "aria-describedby": hint ? `${id}-hint` : undefined,
      })}
      {hint && (
        <p id={`${id}-hint`} className="break-words text-sm text-[var(--text-secondary)]">
          {hint}
        </p>
      )}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
