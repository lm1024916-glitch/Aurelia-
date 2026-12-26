import React from "react";
import { redirect } from "next/navigation";
import { getAccessState } from "@/lib/access";
import { getServerAppContext } from "@/lib/auth";
import { AureliaProvider } from "@/components/providers/AureliaProvider";
import { WellbeingProvider } from "@/components/wellbeing/WellbeingProvider";
import { AppShell } from "@/components/layout/AppShell";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getServerAppContext();

  if (!ctx.userId || !ctx.profile) {
    redirect("/auth");
  }

  if (ctx.profile.status === "suspended") {
    redirect("/suspended");
  }

  if (getAccessState(ctx.profile, ctx.isSuperAdmin) !== "ok") {
    redirect("/age-check");
  }

  if (!ctx.profile.onboarding_completed) {
    redirect("/onboarding");
  }

  return (
    <AureliaProvider
      initialProfile={ctx.profile}
      initialSettings={ctx.settings}
      isSuperAdmin={ctx.isSuperAdmin}
    >
      <WellbeingProvider>
        <AppShell>{children}</AppShell>
      </WellbeingProvider>
    </AureliaProvider>
  );
}
