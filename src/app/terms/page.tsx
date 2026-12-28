import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection, TRADEMARK_NOTICE } from "@/components/legal/LegalPage";
import { getPublicSettings } from "@/lib/auth";
import { getLegalOperator } from "@/lib/legal";
import { PRO_PRICES } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Terms of Service" };

export default async function TermsOfServicePage() {
  const settings = await getPublicSettings();
  const app = settings.app_title;
  const operator = getLegalOperator();
  const email = <a href={`mailto:${settings.support_email}`}>{settings.support_email}</a>;

  return (
    <LegalPage
      title={`${app} Terms of Service`}
      appTitle={app}
      intro={
        <p>
          These are the rules for using {app}. By making an account you agree to them and
          confirm that you have read the <Link href="/privacy" className="font-semibold text-[var(--accent-primary)] underline">Privacy Policy</Link>.
        </p>
      }
    >
      <LegalSection title="1. The agreement">
        <p>
          The agreement is between you and{" "}
          {operator.name
            ? `${operator.name}${operator.address ? `, ${operator.address}` : ""}`
            : `the owner of ${app}`}
          , called &quot;we&quot; below. You can reach us at {email}.
        </p>
      </LegalSection>

      <LegalSection title="2. Who can use it">
        <ul>
          <li>You must be at least 13.</li>
          <li>
            If you are under 18, or under the age of adulthood where you live, a parent or
            guardian must approve your account and accept these Terms for you. They can
            withdraw that at any time.
          </li>
          <li>Tell us your true age, and use an email address that is yours.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. What you get">
        <p>
          {app} is a planner with a calendar, tasks, goals, habits, reminders and
          not-to-do rules. These core tools are free. Pro adds Digital Wellbeing tools,
          themes and other extras shown before you buy.
        </p>
        <p>
          Reminders and blocking depend on your phone, browser and permissions, so they
          can fail. Don&apos;t rely on {app} for medicine, emergencies or anything where a
          missed reminder could cause harm. {app} is not medical or mental health advice.
        </p>
      </LegalSection>

      <LegalSection title="4. Strict Mode">
        <p>
          When you start a Strict Mode session, the blocks you chose stay on until the
          timer ends. Before you start, make sure you won&apos;t need those apps.
        </p>
      </LegalSection>

      <LegalSection id="billing" title="5. Pro, renewal and cancelling">
        <ul>
          <li>
            Pro costs{" "}
            <strong>
              {PRO_PRICES.monthly.price} a month, billed monthly, or{" "}
              {PRO_PRICES.annual.price} a year, billed yearly
            </strong>
            . Razorpay takes the payment and shows the price before you pay.
          </li>
          <li>
            It <strong>renews automatically</strong> at the end of each period and your
            payment method is charged until you cancel.
          </li>
          <li>
            Cancel any time in Settings, under Subscription, with Cancel Pro. Pro then
            stays on until the end of the period you paid for. Deleting your account
            cancels it right away.
          </li>
          <li>
            If a renewal payment fails, Razorpay tries again for a few days. If it still
            fails, Pro turns off.
          </li>
          <li>
            If the price changes, we tell you before your next renewal so you can cancel
            first.
          </li>
          <li>
            For a wrong charge or a refund request, write to {email}. The{" "}
            <Link href="/refunds">refunds page</Link> says how it works. You keep every
            refund and withdrawal right that the law where you live gives you.
          </li>
          <li>
            If you are under 18, a parent or guardian must agree to the purchase and pay
            for it.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Your content">
        <p>
          What you write stays yours. You allow us to store and process it only to run{" "}
          {app} for you. If you upload a reminder song, use only music you are allowed to
          use. If you send us an idea, we may use it without paying you.
        </p>
      </LegalSection>

      <LegalSection title="7. Fair use">
        <p>
          Don&apos;t break the law with {app}, try to get into other accounts, attack or
          overload the service, copy it to resell it, or send harmful or abusive messages
          to our team or the assistants.
        </p>
      </LegalSection>

      <LegalSection title="8. The assistants">
        <p>
          The support assistant is free. The main assistant is part of Pro. Both are
          automatic programs. Their answers can be wrong, and they can&apos;t make
          promises for us about refunds, prices or features. If something matters, ask our
          team.
        </p>
        <p>
          The main assistant adds and changes tasks when you write or say so, and it can
          misunderstand you. Check important dates and times yourself.
        </p>
      </LegalSection>

      <LegalSection title="9. Other companies">
        <p>{TRADEMARK_NOTICE}</p>
        <p>Services such as Razorpay and Google have their own terms.</p>
      </LegalSection>

      <LegalSection title="10. Ending an account">
        <p>
          You can delete your account at any time in Settings. We can suspend or close an
          account that breaks these Terms, puts others at risk, or belongs to someone who
          is not allowed to use {app}. We tell you why where we can, and you can write to{" "}
          {email} if you disagree. If we ever close {app}, we give notice so you can
          download your data.
        </p>
      </LegalSection>

      <LegalSection title="11. Our responsibility">
        <p>
          We work to keep {app} running well, but we provide it &quot;as is&quot; and
          can&apos;t promise that it is always available or free of errors. As far as the
          law allows, we are not responsible for indirect losses or lost data or profit,
          and our total responsibility is limited to what you paid us in the 12 months
          before the problem.
        </p>
        <p>
          Nothing here limits responsibility that the law does not let us limit, or the
          rights you have as a consumer where you live.
        </p>
      </LegalSection>

      <LegalSection title="12. Law and changes">
        <p>
          {operator.governingLaw
            ? `The law of ${operator.governingLaw} applies, together with any consumer protection you have where you live.`
            : "The law that applies is the law of the place where we are based, together with any consumer protection you have where you live."}{" "}
          Please write to us first about a dispute so we can try to solve it.
        </p>
        <p>
          If we change these Terms in an important way, we tell you in the app or by email
          before the change applies. If you don&apos;t agree, you can stop using {app} and
          delete your account.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
