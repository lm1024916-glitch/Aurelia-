import React from "react";
import { redirect } from "next/navigation";
import { getServerAppContext } from "@/lib/auth";
import { AureliaProvider } from "@/components/providers/AureliaProvider";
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

  if (!ctx.profile.onboarding_completed) {
    redirect("/onboarding");
  }

  return (
    <AureliaProvider
      initialProfile={ctx.profile}
      initialSettings={ctx.settings}
      isSuperAdmin={ctx.isSuperAdmin}
    >
      <AppShell>{children}</AppShell>
    </AureliaProvider>
  );
}
