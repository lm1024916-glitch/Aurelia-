import { createHash, randomBytes } from "node:crypto";
import type { createAdminClient } from "@/lib/supabase/admin";

export type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

export const CONSENT_LINK_DAYS = 7;
export const MAX_CONSENT_EMAILS_PER_DAY = 5;
const TOKEN_REGEX = /^[A-Za-z0-9_-]{43}$/;

/** Only the hash is stored, so a copy of the database cannot approve anyone. */
export function createConsentToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$/.test(email)
    ? email
    : null;
}

/** Treats me+mum@gmail.com and m.e@gmail.com as the same inbox as me@gmail.com. */
export function sameInbox(a: string, b: string): boolean {
  const key = (email: string) => {
    const at = email.lastIndexOf("@");
    let local = email.slice(0, at).toLowerCase().split("+")[0];
    let domain = email.slice(at + 1).toLowerCase();
    if (domain === "googlemail.com") domain = "gmail.com";
    if (domain === "gmail.com") local = local.replace(/\./g, "");
    return `${local}@${domain}`;
  };
  return key(a) === key(b);
}

export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  return `${local.slice(0, Math.min(2, local.length))}•••${email.slice(at)}`;
}

/**
 * Finds the request behind an emailed link. The first link lets a parent decide;
 * the one in the confirmation email lets them change their mind later.
 */
export async function findConsentByToken(admin: AdminClient, token: string) {
  if (!TOKEN_REGEX.test(token)) return null;
  const hash = hashToken(token);
  for (const column of ["token_hash", "manage_token_hash"] as const) {
    const { data: consent } = await admin
      .from("parental_consents")
      .select("*")
      .eq(column, hash)
      .maybeSingle();
    if (!consent) continue;
    const { data: child } = await admin
      .from("users")
      .select("*")
      .eq("id", consent.user_id)
      .maybeSingle();
    if (!child || child.age_group !== "teen") return null;
    const manage = column === "manage_token_hash";
    const expired =
      !manage &&
      (!consent.token_expires_at ||
        Date.parse(consent.token_expires_at) < Date.now());
    return { consent, child, manage, expired };
  }
  return null;
}
