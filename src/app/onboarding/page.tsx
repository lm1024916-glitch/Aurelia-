import React from "react";
import { redirect } from "next/navigation";
import { getServerAppContext } from "@/lib/auth";
import { OnboardingClient } from "@/components/onboarding/OnboardingClient";

export default async function OnboardingPage() {
  const ctx = await getServerAppContext();

  if (!ctx.userId || !ctx.profile) {
    redirect("/auth");
  }
  if (ctx.profile.status === "suspended") {
    redirect("/suspended");
  }
  if (ctx.profile.onboarding_completed) {
    redirect("/today");
  }

  return <OnboardingClient profile={ctx.profile} settings={ctx.settings} />;
}
