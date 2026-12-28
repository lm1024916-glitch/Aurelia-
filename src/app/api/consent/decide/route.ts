import { NextResponse } from "next/server";
import { getPublicSettings } from "@/lib/auth";
import { resolveSafeRequestOrigin } from "@/lib/authRedirect";
import { createConsentToken, findConsentByToken } from "@/lib/consent";
import { TERMS_VERSION } from "@/lib/legal";
import { sendMail } from "@/lib/mailer";
import { cancelSubscriptionsBeforeAccountDeletion } from "@/lib/razorpay";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanText } from "@/lib/support";

type Decision = "approve" | "decline" | "withdraw" | "delete";
const DECISIONS: Decision[] = ["approve", "decline", "withdraw", "delete"];

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

/** Used by parents, who have no account. The secret link is the only key. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const decision = DECISIONS.find((d) => d === body?.decision);
  const token = typeof body?.token === "string" ? body.token : "";
  if (!decision || !token) return fail("This request is not complete.", 400);

  const admin = createAdminClient();
  if (!admin) return fail("This isn't available right now.", 503);

  const found = await findConsentByToken(admin, token);
  if (!found) return fail("This link is no longer valid.", 404);
  if (found.expired) {
    return fail("This link has expired. Ask your child to send a new one.", 410);
  }
  const { consent, child, manage } = found;
  if ((decision === "withdraw" || decision === "delete") && !manage) {
    return fail("Use the link in your confirmation email to do this.", 400);
  }

  if (decision === "withdraw" || decision === "delete") {
    // Nobody should keep paying for an account that is locked or gone.
    try {
      await cancelSubscriptionsBeforeAccountDeletion(child);
    } catch (err) {
      console.error("Subscription cancellation for a parent failed:", err);
      return fail(
        "We could not cancel the paid plan, so nothing was changed. Please try again or contact support.",
        502
      );
    }
  }

  if (decision === "delete") {
    await admin.auth.admin.signOut(child.id, "global").catch(() => null);
    const { error } = await admin.auth.admin.deleteUser(child.id);
    if (error) {
      console.error("Account deletion for a parent failed:", error.message);
      return fail("The account could not be deleted. Please try again.", 500);
    }
    return NextResponse.json({ status: "deleted" });
  }

  const now = new Date().toISOString();
  if (decision === "approve") {
    const name = cleanText(body?.name, 120);
    const relationship = body?.relationship === "guardian" ? "guardian" : "parent";
    if (name.length < 2) return fail("Enter your full name.", 400);
    if (body?.isAdult !== true || body?.agrees !== true) {
      return fail("Tick both boxes to approve.", 400);
    }
    const next = createConsentToken();
    const { error: consentError } = await admin
      .from("parental_consents")
      .update({
        parent_name: name,
        relationship,
        policy_version: TERMS_VERSION,
        decided_at: now,
        updated_at: now,
        token_hash: null,
        token_expires_at: null,
        manage_token_hash: next.hash,
      })
      .eq("user_id", child.id);
    const { error } = consentError
      ? { error: consentError }
      : await admin
          .from("users")
          .update({ parent_consent_status: "approved" })
          .eq("id", child.id);
    if (error) {
      console.error("Parent approval could not be saved:", error.message);
      return fail("Your answer could not be saved. Please try again.", 500);
    }

    const { app_title: app } = await getPublicSettings();
    const manageUrl = `${resolveSafeRequestOrigin(request)}/parent-consent/${next.token}`;
    const emailed = await sendMail({
      to: consent.parent_email,
      fromName: app,
      subject: `You approved an ${app} account`,
      text: `Hello ${name},

You gave ${cleanText(child.full_name, 60) || "your child"} (${child.email}) permission to use ${app}.

Keep this email. Its link lets you withdraw your permission or delete the account at any time. If you did not approve this, open the link and choose Withdraw permission.`,
      button: { label: "Manage this permission", url: manageUrl },
    });
    return NextResponse.json({
      status: "approved",
      emailed,
      managePath: `/parent-consent/${next.token}`,
    });
  }

  const status = decision === "decline" ? "declined" : "withdrawn";
  const { error } = await admin
    .from("users")
    .update({ parent_consent_status: status })
    .eq("id", child.id);
  if (error) {
    console.error("Parent decision could not be saved:", error.message);
    return fail("Your answer could not be saved. Please try again.", 500);
  }
  await admin
    .from("parental_consents")
    .update({ decided_at: now, updated_at: now })
    .eq("user_id", child.id);
  return NextResponse.json({ status });
}
