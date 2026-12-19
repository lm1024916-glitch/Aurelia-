import React from "react";
import { redirect } from "next/navigation";
import { getServerAppContext } from "@/lib/auth";
import { AuthClient } from "@/components/auth/AuthClient";

async function checkGoogleProviderEnabled(): Promise<boolean> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return false;
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const json = (await res.json()) as {
      external?: { google?: boolean };
    };
    return Boolean(json.external?.google);
  } catch {
    return false;
  }
}

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{
    mode?: string;
    next?: string;
    error?: string;
    message?: string;
  }>;
}) {
  const ctx = await getServerAppContext();
  if (ctx.userId && ctx.profile) {
    if (ctx.profile.status === "suspended") redirect("/suspended");
    redirect("/today");
  }

  const [sp, googleEnabled] = await Promise.all([
    searchParams,
    checkGoogleProviderEnabled(),
  ]);
  const mode = sp.mode === "signup" ? "signup" : "login";
  const nextPath =
    sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//")
      ? sp.next
      : "/today";
  const initialError =
    sp.message
      ? sp.message
      : sp.error === "auth_callback_failed"
      ? "Authentication link expired or cancelled. Please try signing in again."
      : "";

  return (
    <AuthClient
      settings={ctx.settings}
      initialMode={mode}
      nextPath={nextPath}
      initialError={initialError}
      googleEnabled={googleEnabled}
    />
  );
}
