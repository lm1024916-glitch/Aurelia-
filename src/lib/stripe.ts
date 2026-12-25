import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PlanTier } from "@/types/aurelia";

export type StripeBillingCycle = "monthly" | "annual";

export const STRIPE_PRICING = {
  monthly: {
    amountCents: 900,
    display: "$9/mo",
    interval: "month" as const,
  },
  annual: {
    amountCents: 7900,
    display: "$79/yr",
    interval: "year" as const,
  },
};

const globalForStripe = globalThis as typeof globalThis & {
  __aureliaStripeClient?: Stripe;
  __aureliaStripeKey?: string;
};

export function getStripeSecretKey(): string | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function getStripeWebhookSecret(): string | null {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  return secret && secret.length > 0 ? secret : null;
}

export function isStripeCheckoutConfigured(): boolean {
  return getStripeSecretKey() !== null;
}

export function isStripeWebhookConfigured(): boolean {
  return getStripeSecretKey() !== null && getStripeWebhookSecret() !== null;
}

export function getStripeClient(): Stripe {
  const key = getStripeSecretKey();
  if (!key) {
    throw new Error("Stripe secret key is not configured.");
  }
  if (
    !globalForStripe.__aureliaStripeClient ||
    globalForStripe.__aureliaStripeKey !== key
  ) {
    globalForStripe.__aureliaStripeClient = new Stripe(key);
    globalForStripe.__aureliaStripeKey = key;
  }
  return globalForStripe.__aureliaStripeClient;
}

export function resolveCheckoutLineItem(
  cycle: StripeBillingCycle
): Stripe.Checkout.SessionCreateParams.LineItem {
  const configuredPriceId =
    cycle === "annual"
      ? process.env.STRIPE_PRICE_ID_ANNUAL?.trim()
      : process.env.STRIPE_PRICE_ID_MONTHLY?.trim();

  if (configuredPriceId) {
    return {
      price: configuredPriceId,
      quantity: 1,
    };
  }

  const tier = STRIPE_PRICING[cycle];
  return {
    price_data: {
      currency: "usd",
      unit_amount: tier.amountCents,
      recurring: {
        interval: tier.interval,
      },
      product_data: {
        name: "Aurelia Pro",
        description:
          "Targeted Feed Blocking, Strict Mode Focus Locks, App Limits, Usage Insights, Pro Themes & Workspace Exports.",
      },
    },
    quantity: 1,
  };
}

export function isStripeProStatus(status: string | null | undefined): boolean {
  return status === "active" || status === "trialing";
}

export function extractSubscriptionPeriodEndIso(
  sub: Stripe.Subscription
): string | null {
  const periodEndUnix = sub.items?.data?.[0]?.current_period_end;
  if (typeof periodEndUnix === "number" && Number.isFinite(periodEndUnix)) {
    return new Date(periodEndUnix * 1000).toISOString();
  }
  return null;
}

export function extractSubscriptionPriceId(
  sub: Stripe.Subscription
): string | null {
  const price = sub.items?.data?.[0]?.price;
  if (typeof price === "string") return price;
  return price?.id ?? null;
}

export async function findOrCreateStripeCustomer(input: {
  userId: string;
  email: string;
  fullName?: string | null;
  existingCustomerId?: string | null;
}): Promise<string> {
  const stripe = getStripeClient();

  if (input.existingCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(input.existingCustomerId);
      if (!("deleted" in existing && existing.deleted)) {
        return existing.id;
      }
    } catch {
      // Fallback to creating a fresh Stripe customer if old customer ID was removed
    }
  }

  const created = await stripe.customers.create({
    email: input.email,
    name: input.fullName?.trim() || undefined,
    metadata: {
      aurelia_user_id: input.userId,
    },
  });

  const admin = createAdminClient();
  if (admin) {
    await admin
      .from("users")
      .update({ stripe_customer_id: created.id })
      .eq("id", input.userId);
  }

  return created.id;
}

const ENDED_SUBSCRIPTION_STATUSES = new Set(["canceled", "incomplete_expired"]);

/**
 * Cancels every subscription that could still bill this customer. Call before
 * deleting an account, and keep the account if this throws: once the user row is
 * gone, nothing links the person to their Stripe subscription anymore.
 */
export async function cancelSubscriptionsBeforeAccountDeletion(
  account: {
    stripe_customer_id?: string | null;
    stripe_subscription_id?: string | null;
    stripe_subscription_status?: string | null;
  },
  stripeClient?: Stripe
): Promise<number> {
  const customerId = account.stripe_customer_id;
  if (!customerId) return 0;

  if (!stripeClient && !isStripeCheckoutConfigured()) {
    const mayStillBill =
      Boolean(account.stripe_subscription_id) &&
      !ENDED_SUBSCRIPTION_STATUSES.has(account.stripe_subscription_status ?? "");
    if (mayStillBill) {
      throw new Error("Stripe is not configured, so the subscription cannot be cancelled.");
    }
    return 0;
  }

  const stripe = stripeClient ?? getStripeClient();
  const billable: string[] = [];
  try {
    for await (const sub of stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 100,
    })) {
      if (!ENDED_SUBSCRIPTION_STATUSES.has(sub.status)) billable.push(sub.id);
    }
  } catch (err) {
    // A customer that no longer exists in Stripe cannot be billed.
    if ((err as { code?: string }).code === "resource_missing") return 0;
    throw err;
  }

  for (const id of billable) {
    await stripe.subscriptions.cancel(id);
  }
  return billable.length;
}

export async function resolveUserIdFromStripe(input: {
  metadataUserId?: string | null;
  clientReferenceId?: string | null;
  customerId?: string | null;
}): Promise<string | null> {
  const candidate =
    input.metadataUserId?.trim() || input.clientReferenceId?.trim();
  if (candidate) {
    return candidate;
  }

  if (!input.customerId) return null;
  const admin = createAdminClient();
  if (!admin) return null;

  const { data } = await admin
    .from("users")
    .select("id")
    .eq("stripe_customer_id", input.customerId)
    .maybeSingle();

  return data?.id ?? null;
}

export async function syncSubscriptionToSupabase(input: {
  userId: string;
  customerId: string;
  subscription: Stripe.Subscription;
}): Promise<{ plan: PlanTier; status: string }> {
  const admin = createAdminClient();
  if (!admin) {
    throw new Error(
      "SUPABASE_SECRET_KEY is required on the server to sync Stripe subscriptions."
    );
  }

  const subStatus = input.subscription.status;
  const nextPlan: PlanTier = isStripeProStatus(subStatus) ? "pro" : "free";
  const priceId = extractSubscriptionPriceId(input.subscription);
  const periodEndIso = extractSubscriptionPeriodEndIso(input.subscription);

  const { data: existingUser } = await admin
    .from("users")
    .select("role, plan, stripe_subscription_id")
    .eq("id", input.userId)
    .maybeSingle();

  // Super Admin and manually-gifted Pro (without a Stripe subscription) stay Pro
  const keepGiftedPro =
    existingUser?.plan === "pro" &&
    !existingUser?.stripe_subscription_id &&
    nextPlan === "free";
  const effectivePlan: PlanTier =
    existingUser?.role === "SUPER_ADMIN" || keepGiftedPro ? "pro" : nextPlan;

  const { error } = await admin
    .from("users")
    .update({
      plan: effectivePlan,
      stripe_customer_id: input.customerId,
      stripe_subscription_id: input.subscription.id,
      stripe_price_id: priceId,
      stripe_subscription_status: subStatus,
      stripe_current_period_end: periodEndIso,
    })
    .eq("id", input.userId);

  if (error) {
    throw new Error(error.message);
  }

  return { plan: effectivePlan, status: subStatus };
}
