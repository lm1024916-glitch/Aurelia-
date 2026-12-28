export type BillingCycle = "monthly" | "annual";

/** What Pro costs. Every page, and what Razorpay charges, comes from here. */
export const PRO_PRICES: Record<
  BillingCycle,
  { name: string; paise: number; price: string; per: "month" | "year"; billed: string }
> = {
  monthly: { name: "Monthly", paise: 9900, price: "₹99", per: "month", billed: "Billed monthly" },
  annual: { name: "Yearly", paise: 99900, price: "₹999", per: "year", billed: "Billed yearly" },
};

export const CYCLES: BillingCycle[] = ["monthly", "annual"];

/** What a year on the yearly plan saves against twelve months on the monthly one. */
export const YEARLY_SAVING = `₹${(PRO_PRICES.monthly.paise * 12 - PRO_PRICES.annual.paise) / 100}`;

export const readCycle = (value: unknown): BillingCycle =>
  value === "monthly" ? "monthly" : "annual";
