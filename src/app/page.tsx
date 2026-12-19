import React from "react";
import { redirect } from "next/navigation";
import { getServerAppContext } from "@/lib/auth";
import { LandingShowcase } from "@/components/landing/LandingShowcase";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  if (typeof sp.code === "string" || typeof sp.error === "string") {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (typeof v === "string") qs.set(k, v);
    }
    redirect(`/auth/callback?${qs.toString()}`);
  }

  const ctx = await getServerAppContext();

  if (ctx.userId && ctx.profile) {
    if (ctx.profile.status === "suspended") {
      redirect("/suspended");
    }
    if (!ctx.profile.onboarding_completed) {
      redirect("/onboarding");
    }
    redirect("/today");
  }

  return <LandingShowcase settings={ctx.settings} />;
}
