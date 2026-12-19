import React from "react";
import { redirect } from "next/navigation";
import { getServerAppContext } from "@/lib/auth";
import { SuspendedClient } from "@/components/auth/SuspendedClient";

export default async function SuspendedPage() {
  const ctx = await getServerAppContext();

  if (!ctx.userId || !ctx.profile) {
    redirect("/auth");
  }
  if (ctx.profile.status === "active") {
    redirect("/today");
  }

  return <SuspendedClient email={ctx.profile.email} settings={ctx.settings} />;
}
