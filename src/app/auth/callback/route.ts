import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function resolveRequestOrigin(request: Request): string {
  const { origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const forwardedProto =
      request.headers.get("x-forwarded-proto") || "https";
    return `${forwardedProto}://${forwardedHost}`;
  }
  return origin;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const resolvedOrigin = resolveRequestOrigin(request);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const oauthErrorDesc = searchParams.get("error_description");

  let next = searchParams.get("next") ?? "/today";

  if (!next.startsWith("/") || next.startsWith("//")) {
    next = "/today";
  }

  if (oauthError || oauthErrorDesc) {
    const reason = encodeURIComponent(
      oauthErrorDesc || oauthError || "OAuth sign-in failed"
    );
    return NextResponse.redirect(
      `${resolvedOrigin}/auth?error=oauth_error&message=${reason}`
    );
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${resolvedOrigin}${next}`);
    }
    return NextResponse.redirect(
      `${resolvedOrigin}/auth?error=oauth_error&message=${encodeURIComponent(
        error.message
      )}`
    );
  }

  return NextResponse.redirect(`${resolvedOrigin}/auth?error=auth_callback_failed`);
}
