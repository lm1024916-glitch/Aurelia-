import React from "react";
import { redirect } from "next/navigation";
import { getServerAppContext } from "@/lib/auth";
import { LandingShowcase } from "@/components/landing/LandingShowcase";

export default async function HomePage() {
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
