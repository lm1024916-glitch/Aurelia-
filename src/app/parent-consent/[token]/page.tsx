import React from "react";
import type { Metadata } from "next";
import { ParentConsentClient } from "@/components/legal/ParentConsentClient";
import { BrandMark } from "@/components/scenery/BrandMark";
import { LivingScene } from "@/components/scenery/LivingScene";
import { getPublicSettings } from "@/lib/auth";
import { findConsentByToken } from "@/lib/consent";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanText } from "@/lib/support";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Parent permission",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ParentConsentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [{ token }, settings] = await Promise.all([params, getPublicSettings()]);
  const admin = createAdminClient();
  const found = admin ? await findConsentByToken(admin, token) : null;

  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center px-4 pb-32 pt-8">
      <LivingScene className="-z-10" height="clamp(14rem, 34vw, 26rem)" prop="cottage" />
      <div className="surface-card w-full max-w-xl space-y-6 p-6 sm:p-9">
        <div className="flex items-center gap-2.5">
          <BrandMark size={38} />
          <span className="font-editorial text-2xl text-[var(--text-primary)]">
            {settings.app_title}
          </span>
        </div>
        {!found || found.expired ? (
          <div>
            <h1 className="font-editorial text-4xl leading-tight text-[var(--text-primary)]">
              {found ? "This link has expired" : "This link doesn't work"}
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
              {found
                ? "Ask your child to log in and send you a new one."
                : "It may have been used already, or replaced by a newer email. Open the latest email from us, or ask your child to send a new one."}{" "}
              For help, write to{" "}
              <a
                href={`mailto:${settings.support_email}`}
                className="font-semibold text-[var(--accent-primary)] underline"
              >
                {settings.support_email}
              </a>
              .
            </p>
          </div>
        ) : (
          <ParentConsentClient
            token={token}
            appTitle={settings.app_title}
            childName={cleanText(found.child.full_name, 60) || "Your child"}
            childEmail={found.child.email}
            manage={found.manage}
            status={found.child.parent_consent_status}
          />
        )}
      </div>
    </main>
  );
}
