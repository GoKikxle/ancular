/**
 * Ancular's plans, in one place (pricing v2, December 2026). The pricing page, Settings and
 * Stripe checkout all read these, so the price on the page is the price people pay.
 * The database enforces the same limits (supabase/migrations/0017_pricing_v2.sql,
 * plan_limits() and event_upload_limit()); keep both in step.
 *
 * Hosts pay; guests never pay to find their photos.
 * Prices are in minor units (pence, kobo). Stripe charges GBP; ₦ is shown in Nigeria only.
 *
 *   Trial       each account's first event: 7 days, 200 photos, no card.
 *   Event pass  one event, 500 uploads, guests search for 1 month from when photos go live.
 *   Pro         10 new events a month, 1,000 uploads each, 5,000 face scans a month.
 *   Premium     30 new events a month, 3,000 uploads each, 12,000 face scans a month.
 *   Enterprise  set up by us: unlimited events, 10,000 uploads each, 30,000 scans a month.
 *
 * Uploads, scans and new events count once, even if deleted later (10% allowance per event).
 */

export type SubPlan = "pro" | "premium";
export type HostPlan = "free" | SubPlan | "enterprise";
export type EventPlan = "legacy" | "trial" | "free" | "pass" | "sub";
export type Interval = "month" | "year";

export const TRIAL_DAYS = 7;
export const TRIAL_PHOTOS = 200;

export const PASS_UPLOADS = 500;
export const PASS_GUEST_MONTHS = 1;

export const LIMITS = {
  pro: { eventsPerMonth: 10, uploadsPerEvent: 1000, scansPerMonth: 5000 },
  premium: { eventsPerMonth: 30, uploadsPerEvent: 3000, scansPerMonth: 12000 },
  enterprise: { eventsPerMonth: Infinity, uploadsPerEvent: 10000, scansPerMonth: 30000 },
} as const;

/** After a subscription ends, its events stay open to guests for this many days. */
export const SUB_GRACE_DAYS = 30;
export const SCAN_PACK_SIZE = 5000;
export const LEGACY_UPLOADS = 5000;

export type Currency = "GBP" | "NGN";

/**
 * NGN figures are a display conversion (about ₦1,300 to £1, rounded), not a separate
 * Paystack price list yet. Checkout still charges the GBP price.
 */
export const PRICES = {
  GBP: {
    pass: 2500,
    extend: 1000,
    scans: 1500,
    pro: { month: 3500, year: 33000 },
    premium: { month: 7500, year: 79000 },
    enterpriseFrom: 20000,
  },
  NGN: {
    pass: 3250000,
    extend: 1300000,
    scans: 1950000,
    pro: { month: 4550000, year: 42900000 },
    premium: { month: 9750000, year: 102700000 },
    enterpriseFrom: 26000000,
  },
} as const;

export const PLAN_NAMES: Record<HostPlan, string> = {
  free: "No plan",
  pro: "Pro",
  premium: "Premium",
  enterprise: "Enterprise",
};

/** Show ₦ only for visitors in Nigeria. Everyone else sees £. Checkout stays GBP. */
export function displayCurrencyForCountry(country: string | null | undefined): Currency {
  return country?.trim().toUpperCase() === "NG" ? "NGN" : "GBP";
}

export function formatMoney(minor: number, currency: Currency) {
  const whole = minor / 100;
  return new Intl.NumberFormat(currency === "GBP" ? "en-GB" : "en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: whole % 1 === 0 ? 0 : 2,
  }).format(whole);
}

export const n = (x: number) => x.toLocaleString("en-GB");

/** Yearly saving against twelve monthly payments, in minor units. */
export function yearlySaving(plan: SubPlan, currency: Currency = "GBP") {
  const p = PRICES[currency][plan];
  return p.month * 12 - p.year;
}
