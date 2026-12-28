import React from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PayClient } from "@/components/billing/PayClient";
import { getAccessState } from "@/lib/access";
import { getServerAppContext } from "@/lib/auth";
import { isProAccount } from "@/lib/plans";
import { readCycle } from "@/lib/pricing";
import { isRazorpayConfigured, isRazorpayTestMode } from "@/lib/razorpay";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Get Pro" };

/** The only page that loads Razorpay's program. next.config.ts allows it only here. */
export default async function PayPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const cycle = readCycle((await searchParams).plan);
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) {
    redirect(`/auth?mode=signup&next=${encodeURIComponent(`/pay?plan=${cycle}`)}`);
  }
  if (ctx.profile.status === "suspended") redirect("/suspended");
  if (getAccessState(ctx.profile, ctx.isSuperAdmin) !== "ok") redirect("/age-check");

  const test = isRazorpayTestMode();
  return (
    <PayClient
      firstChoice={cycle}
      appTitle={ctx.settings.app_title}
      supportEmail={ctx.settings.support_email}
      email={ctx.profile.email}
      teen={ctx.profile.age_group === "teen"}
      hasPro={isProAccount(ctx.profile, ctx.isSuperAdmin) && !(test && ctx.isSuperAdmin)}
      open={isRazorpayConfigured() && (!test || ctx.isSuperAdmin)}
      test={test}
    />
  );
}
