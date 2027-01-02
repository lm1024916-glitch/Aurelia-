import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { getPublicSettings } from "@/lib/auth";
import { DARK_PATTERN_CHECK, getLegalOperator } from "@/lib/legal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "About and contact" };

export default async function ContactPage() {
  const { app_title: app, support_email } = await getPublicSettings();
  const operator = getLegalOperator();
  const email = <a href={`mailto:${support_email}`}>{support_email}</a>;
  const phone = operator.phone && (
    <a href={`tel:${operator.phone.replace(/[^+\d]/g, "")}`} className="whitespace-nowrap">
      {operator.phone}
    </a>
  );

  return (
    <LegalPage
      title="About and contact"
      appTitle={app}
      intro={
        <p>
          {app} is a planner with a calendar, tasks, goals, habits and reminders, and with
          tools that help you spend less time in apps that pull you away.
        </p>
      }
    >
      <LegalSection title="Write to us">
        <p>
          Email {email}
          {phone && <> or call {phone}</>} with questions about the app, your account or a
          payment. If you are logged in, you can also use{" "}
          <Link href="/support">Support</Link>.
        </p>
      </LegalSection>
      <LegalSection title="Who runs it">
        <p>
          {operator.name ? `${operator.name} runs ${app}.` : `${app} is run by its owner.`}
          {operator.address && ` Address: ${operator.address.replace(/\.$/, "")}.`}
        </p>
      </LegalSection>
      {operator.complaintsPerson && (
        <LegalSection id="complaints" title="Complaints">
          <p>
            Our grievance officer is <strong>{operator.complaintsPerson}</strong>. Email{" "}
            {email}
            {phone && <> or call {phone}</>}.
          </p>
          <p>
            We confirm your complaint within 48 hours, send you a copy of it, and solve it
            within one month.
          </p>
        </LegalSection>
      )}
      {operator.name && operator.complaintsPerson && (
        <LegalSection id="no-tricks" title="Our yearly check for dark patterns">
          <p>
            {operator.name} checked {app} on {DARK_PATTERN_CHECK} against India&apos;s
            Guidelines for Prevention and Regulation of Dark Patterns, 2023, and declares
            that {app} is free from dark patterns: no hidden costs, no false hurry, nothing
            added to what you buy, and cancelling takes a few presses in Settings.
          </p>
        </LegalSection>
      )}
    </LegalPage>
  );
}
