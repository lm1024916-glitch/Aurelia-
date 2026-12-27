import { NextResponse } from "next/server";
import { getServerAppContext } from "@/lib/auth";
import { resolveSafeRequestOrigin } from "@/lib/authRedirect";
import {
  CONSENT_LINK_DAYS,
  createConsentToken,
  maskEmail,
  MAX_CONSENT_EMAILS_PER_DAY,
  sameInbox,
} from "@/lib/consent";
import { normalizeEmail } from "@/lib/contact";
import { isMailConfigured, sendMail } from "@/lib/mailer";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanText } from "@/lib/support";

const DAY_MS = 86_400_000;

export async function POST(request: Request) {
  const ctx = await getServerAppContext();
  if (!ctx.userId || !ctx.profile) {
    return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  }
  const { profile, settings } = ctx;
  if (
    profile.status !== "active" ||
    profile.age_group !== "teen" ||
    profile.parent_consent_status === "approved"
  ) {
    return NextResponse.json(
      { error: "This account does not need a parent's permission right now." },
      { status: 400 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    parentEmail?: unknown;
  } | null;
  const parentEmail = normalizeEmail(body?.parentEmail);
  if (!parentEmail) {
    return NextResponse.json(
      { error: "Enter your parent's full email address, like name@example.com." },
      { status: 400 }
    );
  }
  if (sameInbox(parentEmail, profile.email)) {
    return NextResponse.json(
      { error: "That is your own email. Enter your parent's or guardian's email." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin || !isMailConfigured()) {
    return NextResponse.json(
      {
        error: `We can't send emails to parents yet, so nothing was sent. Please write to ${settings.support_email}.`,
      },
      { status: 503 }
    );
  }

  const { data: existing, error: readError } = await admin
    .from("parental_consents")
    .select("*")
    .eq("user_id", ctx.userId)
    .maybeSingle();
  if (readError) {
    console.error("Parent request lookup failed:", readError.message);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }

  const lastSent = existing?.last_sent_at ? Date.parse(existing.last_sent_at) : 0;
  const sinceLast = Date.now() - lastSent;
  const sentRecently = sinceLast < DAY_MS ? (existing?.sent_count ?? 0) : 0;
  if (sinceLast < 60_000) {
    return NextResponse.json(
      { error: "We just sent one. Please wait a minute before sending another." },
      { status: 429 }
    );
  }
  if (sentRecently >= MAX_CONSENT_EMAILS_PER_DAY) {
    return NextResponse.json(
      { error: "That's all the emails we can send today. Please try again tomorrow." },
      { status: 429 }
    );
  }

  const { token, hash } = createConsentToken();
  const now = new Date();
  const { error: saveError } = await admin.from("parental_consents").upsert({
    user_id: ctx.userId,
    parent_email: parentEmail,
    parent_name: null,
    relationship: null,
    token_hash: hash,
    token_expires_at: new Date(
      now.getTime() + CONSENT_LINK_DAYS * DAY_MS
    ).toISOString(),
    // A link sent to an earlier address must stop working.
    manage_token_hash: null,
    sent_count: sentRecently + 1,
    last_sent_at: now.toISOString(),
    decided_at: null,
    updated_at: now.toISOString(),
  });
  const { error: statusError } = saveError
    ? { error: saveError }
    : await admin
        .from("users")
        .update({ parent_consent_status: "pending" })
        .eq("id", ctx.userId);
  if (statusError) {
    console.error("Parent request could not be saved:", statusError.message);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }

  // The name goes to an address the account chose, so it must not carry a link.
  const name = cleanText(profile.full_name, 60);
  const childName = !name || /[/:@]|\.\S/.test(name) ? "Your child" : name;
  const app = settings.app_title;
  const sent = await sendMail({
    to: parentEmail,
    fromName: app,
    subject: `${childName} needs your permission to use ${app}`,
    text: `Hello,

${childName} (${profile.email}) made an account on ${app}, a planner for tasks, goals and healthy screen time. They told us they are under 18, so the account stays locked until a parent or guardian decides.

Open the link to see what we collect, then approve or decline. It works for ${CONSENT_LINK_DAYS} days.

If you don't know this person, ignore this email or choose Decline. The account stays locked either way.`,
    button: {
      label: "Review the request",
      url: `${resolveSafeRequestOrigin(request)}/parent-consent/${token}`,
    },
  });
  if (!sent) {
    return NextResponse.json(
      {
        error:
          "The email could not be sent. Check the address, wait a minute and try again.",
      },
      { status: 502 }
    );
  }
  return NextResponse.json({ sent: true, maskedEmail: maskEmail(parentEmail) });
}
