import React from "react";
import { redirect } from "next/navigation";
import { AgeCheckClient } from "@/components/legal/AgeCheckClient";
import { getAccessState } from "@/lib/access";
import { getServerAppContext } from "@/lib/auth";
import { maskEmail } from "@/lib/consent";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AgeCheckPage() {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) redirect("/auth");
  if (ctx.profile.status === "suspended") redirect("/suspended");
  const state = getAccessState(ctx.profile, ctx.isSuperAdmin);
  if (state === "ok") {
    redirect(ctx.profile.onboarding_completed ? "/today" : "/onboarding");
  }

  let request: { email: string; masked: string; sent: boolean } | null = null;
  if (state === "waiting_parent" || state === "parent_declined") {
    const { data } =
      (await createAdminClient()
        ?.from("parental_consents")
        .select("parent_email, last_sent_at")
        .eq("user_id", ctx.userId)
        .maybeSingle()) ?? {};
    if (data) {
      const sent = Boolean(data.last_sent_at);
      request = {
        // Typed a moment ago at sign-up and not used yet, so it can be corrected.
        email: sent ? "" : data.parent_email,
        masked: maskEmail(data.parent_email),
        sent,
      };
    }
  }

  return (
    <AgeCheckClient
      key={state}
      state={state}
      userId={ctx.userId}
      email={ctx.profile.email}
      settings={ctx.settings}
      request={request}
      returning={ctx.profile.onboarding_completed}
    />
  );
}
