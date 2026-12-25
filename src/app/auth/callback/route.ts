import { NextResponse } from "next/server";
import {
  resolveSafeRequestOrigin,
  sanitizeRedirectPath,
} from "@/lib/authRedirect";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const resolvedOrigin = resolveSafeRequestOrigin(request);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const oauthErrorDesc = searchParams.get("error_description");
  const next = sanitizeRedirectPath(searchParams.get("next"), "/today");

  if (oauthError || oauthErrorDesc) {
    // Never echo URL text onto the login page: anyone could craft a link to it.
    console.error("OAuth sign-in failed:", JSON.stringify(oauthError), JSON.stringify(oauthErrorDesc));
    return NextResponse.redirect(`${resolvedOrigin}/auth?error=oauth_error`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${resolvedOrigin}${next}`);
    }
    console.error("OAuth code exchange failed:", error.message);
    return NextResponse.redirect(`${resolvedOrigin}/auth?error=oauth_error`);
  }

  return NextResponse.redirect(`${resolvedOrigin}/auth?error=auth_callback_failed`);
}
