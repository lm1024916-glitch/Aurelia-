import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { getPublicSettings } from "@/lib/auth";
import { getLegalOperator } from "@/lib/legal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "About and contact" };

export default async function ContactPage() {
  const { app_title: app, support_email } = await getPublicSettings();
  const operator = getLegalOperator();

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
          Email <a href={`mailto:${support_email}`}>{support_email}</a> with questions about
          the app, your account or a payment. If you are logged in, you can also use{" "}
          <Link href="/support">Support</Link>.
        </p>
      </LegalSection>
      <LegalSection title="Who runs it">
        <p>
          {operator.name ? `${operator.name} runs ${app}.` : `${app} is run by its owner.`}
          {operator.address && ` Address: ${operator.address}.`}
        </p>
      </LegalSection>
    </LegalPage>
  );
}
