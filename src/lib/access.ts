import type { UserProfile } from "@/types/aurelia";

export type AccessState =
  | "ok"
  | "needs_age"
  | "under_13"
  | "waiting_parent"
  | "parent_declined";

/**
 * Whether an account may use the workspace. Google and email-code sign-ins skip
 * the sign-up form, so every signed-in page checks this on the server.
 */
export function getAccessState(
  profile: Pick<
    UserProfile,
    "age_check_ready" | "age_group" | "parent_consent_status" | "terms_version"
  >,
  isSuperAdmin = false
): AccessState {
  if (isSuperAdmin || !profile.age_check_ready) return "ok";
  if (profile.age_group === "under_13") return "under_13";
  if (!profile.age_group || !profile.terms_version) return "needs_age";
  if (profile.age_group === "adult") return "ok";
  if (profile.parent_consent_status === "approved") return "ok";
  return profile.parent_consent_status === "pending"
    ? "waiting_parent"
    : "parent_declined";
}
