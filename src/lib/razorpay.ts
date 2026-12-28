import { createHmac, timingSafeEqual } from "node:crypto";
import { PRO_PRICES, type BillingCycle } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserProfile } from "@/types/aurelia";

/**
 * Pro payments through Razorpay Subscriptions.
 *
 * Razorpay is always asked what is true: neither the browser nor a webhook's
 * contents turn Pro on. The columns in `users` still carry the name of the first
 * payment company (stripe_...). The database already keeps people from editing
 * those, so they now hold Razorpay's numbers.
 */
const API = "https://api.razorpay.com/v1";
const DAY = 86_400;

export interface RazorpaySubscription {
  id: string;
  plan_id: string;
  status: string;
  current_end: number | null;
  paid_count: number;
  expire_by: number | null;
  /** Razorpay sends an empty list when there are none. */
  notes: Record<string, string> | unknown[];
}

interface RazorpayPlan {
  id: string;
  period: string;
  interval: number;
  item: { amount: number; currency: string; active?: boolean };
  notes: Record<string, string> | unknown[];
}

type Account = Pick<
  UserProfile,
  "id" | "stripe_subscription_id" | "stripe_subscription_status"
>;

class RazorpayError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

const env = (name: string) => process.env[name]?.trim() || null;
export const getRazorpayKeyId = () => env("RAZORPAY_KEY_ID");
export const isRazorpayConfigured = () =>
  Boolean(getRazorpayKeyId() && env("RAZORPAY_KEY_SECRET"));
export const isRazorpayWebhookConfigured = () => env("RAZORPAY_WEBHOOK_SECRET") !== null;
/** With a test key nobody really pays, so only the owner may use the payment page. */
export const isRazorpayTestMode = () => !getRazorpayKeyId()?.startsWith("rzp_live_");
/**
 * May this person start paying? A real key alone sells nothing: the owner also has to
 * write RAZORPAY_LIVE_PAYMENTS=on. Only new purchases ask this, so people who already
 * pay can always renew, restore and cancel.
 */
export const canBuyPro = (isOwner: boolean) =>
  isRazorpayConfigured() &&
  (isRazorpayTestMode() ? isOwner : env("RAZORPAY_LIVE_PAYMENTS")?.toLowerCase() === "on");

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const id = getRazorpayKeyId();
  const secret = env("RAZORPAY_KEY_SECRET");
  if (!id || !secret) throw new Error("Razorpay is not configured.");
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const data = (await res.json().catch(() => null)) as
    | (T & { error?: { description?: string } })
    | null;
  if (!res.ok || !data) {
    throw new RazorpayError(
      res.status,
      data?.error?.description ?? `Razorpay answered ${res.status}.`
    );
  }
  return data;
}

const note = (notes: RazorpaySubscription["notes"], key: string) =>
  Array.isArray(notes) ? null : (notes?.[key] ?? null);

const path = (id: string) => `/subscriptions/${encodeURIComponent(id)}`;
const fetchSubscription = (id: string) =>
  call<RazorpaySubscription>("GET", path(id));
const cancelSubscription = (id: string, atPeriodEnd: boolean) =>
  call<RazorpaySubscription>("POST", `${path(id)}/cancel`, {
    cancel_at_cycle_end: atPeriodEnd,
  });

const planIds = new Map<string, string>();

/** Razorpay's plan for this price. Made the first time somebody needs it. */
async function getPlanId(cycle: BillingCycle): Promise<string> {
  const { paise, name } = PRO_PRICES[cycle];
  const period = cycle === "monthly" ? "monthly" : "yearly";
  const key = `${getRazorpayKeyId()}:${period}:${paise}`;
  const known = planIds.get(key);
  if (known) return known;

  const { items } = await call<{ items: RazorpayPlan[] }>("GET", "/plans?count=100");
  const plan =
    items.find(
      (p) =>
        note(p.notes, "aurelia") === "pro" &&
        p.period === period &&
        p.interval === 1 &&
        p.item.amount === paise &&
        p.item.currency === "INR" &&
        p.item.active !== false
    ) ??
    (await call<RazorpayPlan>("POST", "/plans", {
      period,
      interval: 1,
      item: { name: `Aurelia Pro, ${name}`, amount: paise, currency: "INR" },
      notes: { aurelia: "pro" },
    }));
  planIds.set(key, plan.id);
  return plan.id;
}

/** The person this subscription was made for. */
export function ownerOf(sub: Pick<RazorpaySubscription, "notes">): string | null {
  const id = note(sub.notes, "aurelia_user_id");
  return id && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

const OVER = ["cancelled", "completed", "expired"];
/** Nothing can be charged anymore. "ended" is our word, see saveSubscription. */
const CANNOT_BILL = [...OVER, "ended"];

/** Paid and running. A failed renewal is tried again for a few days, and Pro stays on. */
const isRunning = (sub: RazorpaySubscription) =>
  sub.status === "active" || (sub.status === "pending" && sub.paid_count > 0);

/**
 * The subscription to pay for. Nobody may end up paying for two, so an earlier one
 * is used again, or closed first. It is not "created" when it is already paid.
 */
export async function openSubscription(
  account: Account,
  cycle: BillingCycle
): Promise<RazorpaySubscription> {
  const planId = await getPlanId(cycle);
  const now = Math.floor(Date.now() / 1000);

  const id = account.stripe_subscription_id;
  if (id && !CANNOT_BILL.includes(account.stripe_subscription_status ?? "")) {
    const earlier = await fetchSubscription(id).catch((err) => {
      // Razorpay does not know it, for example after changing from test to live keys.
      if (err instanceof RazorpayError && err.status === 400) return null;
      throw err;
    });
    if (earlier && !OVER.includes(earlier.status)) {
      if (isRunning(earlier) || earlier.status === "authenticated") return earlier;
      const usable =
        earlier.status === "created" &&
        earlier.plan_id === planId &&
        (earlier.expire_by ?? 0) > now + 900;
      if (usable) return earlier;
      await cancelSubscription(id, false);
    }
  }

  return call<RazorpaySubscription>("POST", "/subscriptions", {
    plan_id: planId,
    // Ten years. Razorpay wants a last payment to be named.
    total_count: cycle === "monthly" ? 120 : 10,
    quantity: 1,
    customer_notify: true,
    expire_by: now + DAY,
    notes: { aurelia_user_id: account.id, aurelia_plan: cycle },
  });
}

/** Is this what Razorpay signed after a payment for our subscription? */
export function isPaymentSigned(subscriptionId: string, paymentId: string, signature: string) {
  return matches(`${paymentId}|${subscriptionId}`, env("RAZORPAY_KEY_SECRET"), signature);
}

export function isWebhookSigned(rawBody: string, signature: string) {
  return matches(rawBody, env("RAZORPAY_WEBHOOK_SECRET"), signature);
}

function matches(message: string, secret: string | null, signature: string) {
  if (!secret) return false;
  const ours = createHmac("sha256", secret).update(message).digest();
  const theirs = Buffer.from(signature, "hex");
  return ours.length === theirs.length && timingSafeEqual(ours, theirs);
}

/** Pro came from a subscription in one of these, so its end takes Pro away again. */
const GAVE_PRO = ["active", "cancelling", "pausing", "pending", "cancelled", "completed"];

type Row = Pick<
  UserProfile,
  "role" | "plan" | "stripe_subscription_id" | "stripe_subscription_status" | "stripe_current_period_end"
>;

/**
 * What an account should say, given what Razorpay says now. Besides Razorpay's own
 * words there are three of ours: "cancelling" (paid until the end of the period, then
 * over), "pausing" (paused in a UPI app, with paid time left) and "ended" (over, and
 * Pro taken away once, so a Pro plan that the admin gives later is left alone).
 */
function decide(row: Row, sub: RazorpaySubscription) {
  const current = row.stripe_subscription_id === sub.id;
  const before = (current && row.stripe_subscription_status) || null;
  const running = isRunning(sub);

  // Only a running subscription tells until when it is paid.
  const paidUntil =
    sub.current_end && (sub.status === "active" || (!before && sub.paid_count > 0))
      ? new Date(sub.current_end * 1000).toISOString()
      : ((current && row.stripe_current_period_end) || null);
  const over = OVER.includes(sub.status);
  const paused = sub.status === "paused";
  const timeLeft =
    (over || paused) &&
    before !== null &&
    GAVE_PRO.includes(before) &&
    paidUntil !== null &&
    Date.parse(paidUntil) > Date.now();

  return {
    plan:
      running || timeLeft || row.role === "SUPER_ADMIN"
        ? ("pro" as const)
        : before && GAVE_PRO.includes(before)
          ? ("free" as const)
          : row.plan,
    stripe_subscription_id: sub.id,
    stripe_price_id: sub.plan_id,
    stripe_subscription_status:
      before === "cancelling" && sub.status === "active"
        ? "cancelling"
        : over && !timeLeft
          ? "ended"
          : paused && timeLeft
            ? "pausing"
            : sub.status,
    stripe_current_period_end: paidUntil,
  };
}

export type SaveResult = { isPro: boolean; status: string } | "no_account" | "not_current";

/**
 * Brings an account in line with its subscription at Razorpay.
 *
 * Several messages about one payment arrive in the same second. So the account is
 * read first, then Razorpay is asked, and nothing is written if the account has
 * changed since: an older answer can never replace a newer one.
 */
export async function saveSubscription(id: string, userId: string): Promise<SaveResult> {
  const admin = createAdminClient();
  if (!admin) throw new Error("SUPABASE_SECRET_KEY is needed to save subscriptions.");

  for (let tries = 0; tries < 5; tries++) {
    const { data: row, error: readError } = await admin
      .from("users")
      .select(
        "role, plan, stripe_subscription_id, stripe_subscription_status, stripe_current_period_end"
      )
      .eq("id", userId)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!row) return "no_account";

    const sub = await fetchSubscription(id);
    if (ownerOf(sub) !== userId) return "not_current";
    if (row.stripe_subscription_id !== id) {
      // Old news about an earlier subscription.
      if (!isRunning(sub)) return "not_current";
      if (
        ["active", "pending", "cancelling", "pausing"].includes(
          row.stripe_subscription_status ?? ""
        )
      ) {
        console.error("A second subscription for one account was cancelled:", id);
        await cancelSubscription(id, false);
        return "not_current";
      }
    }

    const next = decide(row as Row, sub);
    let write = admin.from("users").update(next).eq("id", userId);
    for (const column of ["stripe_subscription_id", "stripe_subscription_status"] as const) {
      const seen = row[column];
      write = seen === null ? write.is(column, null) : write.eq(column, seen);
    }
    const { data: written, error } = await write.select("id");
    if (error) throw new Error(error.message);
    if (written.length > 0) {
      return { isPro: next.plan === "pro", status: next.stripe_subscription_status };
    }
  }
  throw new Error("The account kept changing while its subscription was saved.");
}

/** Stops the next payment. Pro stays on for the time that is already paid. */
export async function cancelRenewal(account: Account): Promise<void> {
  const id = account.stripe_subscription_id;
  if (!id) throw new Error("There is no subscription to cancel.");
  const sub = await fetchSubscription(id);
  if (ownerOf(sub) !== account.id) {
    throw new Error("This subscription belongs to another account.");
  }

  if (sub.status !== "active") {
    // A failed renewal has no paid period to wait for.
    if (!OVER.includes(sub.status)) await cancelSubscription(id, false);
    await saveSubscription(id, account.id);
    return;
  }
  await cancelSubscription(id, true);
  const { error } =
    (await createAdminClient()
      ?.from("users")
      .update({ stripe_subscription_status: "cancelling" })
      .eq("id", account.id)) ?? {};
  if (error) throw new Error(error.message);
}

/**
 * Stops a subscription for good. Call before deleting an account, and keep the
 * account if this throws: once the row is gone, nothing links the person to it.
 */
export async function cancelSubscriptionsBeforeAccountDeletion(account: Account): Promise<void> {
  const id = account.stripe_subscription_id;
  const status = account.stripe_subscription_status ?? "";
  if (!id || CANNOT_BILL.includes(status)) return;
  if (OVER.includes((await fetchSubscription(id)).status)) return;
  try {
    await cancelSubscription(id, false);
  } catch (err) {
    // Already cancelled for the end of the period, so it cannot be charged again.
    if (status !== "cancelling") throw err;
    return;
  }
  // Only matters if the account stays, as when a parent withdraws permission.
  await saveSubscription(id, account.id).catch(() => null);
}

/** Somebody paid for an account that is gone. Nobody should keep paying for that. */
export async function stopOrphan(id: string): Promise<void> {
  if (OVER.includes((await fetchSubscription(id)).status)) return;
  console.error("A subscription without an account was cancelled:", id);
  await cancelSubscription(id, false);
}

const lastAsked = new Map<string, number>();

/** Has something probably happened at Razorpay that this account does not show yet? */
export function needsSubscriptionCheck(profile: UserProfile): boolean {
  if (!profile.stripe_subscription_id || !isRazorpayConfigured()) return false;
  const status = profile.stripe_subscription_status ?? "";
  const paidUntil = Date.parse(profile.stripe_current_period_end ?? "");
  const due =
    ["created", "authenticated"].includes(status) ||
    (GAVE_PRO.includes(status) && !(paidUntil > Date.now()));
  return due && Date.now() - (lastAsked.get(profile.id) ?? 0) > 120_000;
}

/** Catches up when a message was missed, and ends Pro when cancelled time runs out. */
export async function checkSubscription(profile: UserProfile): Promise<void> {
  lastAsked.set(profile.id, Date.now());
  try {
    await saveSubscription(profile.stripe_subscription_id!, profile.id);
  } catch (err) {
    console.error("Checking a subscription failed:", err);
  }
}
