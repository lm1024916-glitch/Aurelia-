import React from "react";
import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { getPublicSettings } from "@/lib/auth";
import { PRO_PRICES } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cancelling and refunds" };

export default async function RefundsPage() {
  const { app_title: app, support_email } = await getPublicSettings();
  const email = <a href={`mailto:${support_email}`}>{support_email}</a>;

  return (
    <LegalPage
      title="Cancelling and refunds"
      appTitle={app}
      intro={
        <p>
          {app} Pro costs {PRO_PRICES.monthly.price} a month or {PRO_PRICES.annual.price} a
          year. It renews by itself until you cancel. Everything else in {app} is free.
        </p>
      }
    >
      <LegalSection title="How to cancel">
        <p>
          Open Settings, then Subscription, and press Cancel Pro. You are not charged
          again, and Pro stays on until the end of the time you paid for. If you delete
          your account, the renewal stops right away.
        </p>
      </LegalSection>
      <LegalSection title="Refunds">
        <ul>
          <li>
            If you were charged by mistake, charged twice, or charged after cancelling, we
            pay that money back.
          </li>
          <li>
            For any other refund, write to {email} and tell us what went wrong. We look at
            every request.
          </li>
          <li>You keep every refund right that the law where you live gives you.</li>
        </ul>
        <p>
          Write from the email address of your account, and give the date and the amount.
          Never send us your card number.
        </p>
      </LegalSection>
      <LegalSection title="When the money arrives">
        <p>
          A refund goes back to the card, UPI or bank account you paid with. Razorpay says
          this normally takes 5 to 7 working days.
        </p>
      </LegalSection>
      <LegalSection title="Delivery">
        <p>
          Pro is part of the app, so nothing is sent by post. It normally turns on within
          a few minutes of your payment.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
