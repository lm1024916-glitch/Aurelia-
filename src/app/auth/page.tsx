import React from "react";
import { redirect } from "next/navigation";
import { getServerAppContext } from "@/lib/auth";
import { sanitizeRedirectPath } from "@/lib/authRedirect";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { AuthClient } from "@/components/auth/AuthClient";

async function checkGoogleProviderEnabled(): Promise<boolean> {
  try {
    const env = getSupabasePublicEnv();
    if (!env) return false;
    const res = await fetch(`${env.url}/auth/v1/settings`, {
      headers: { apikey: env.key },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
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
  const nextPath = sanitizeRedirectPath(sp.next, "/today");
  const envConfigured = Boolean(getSupabasePublicEnv());
  const initialError = !envConfigured
    ? "Supabase environment variables are missing in this deployment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in your hosting settings and redeploy."
    : sp.error === "oauth_error"
    ? "Sign-in could not be completed. Please try again, or use another sign-in method."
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
      envConfigured={envConfigured}
    />
  );
}
