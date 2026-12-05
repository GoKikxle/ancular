import "server-only";
import Stripe from "stripe";
import { PRICES, type Currency, type Interval, type SubPlan } from "./plans";

/**
 * Stripe side of the plans. Prices come from lib/plans.ts, the same file the pricing page
 * reads, so checkout always charges what the page shows. Stripe Checkout gets prices inline.
 * Pounds, or naira for visitors in Nigeria (settled to us in pounds).
 */

/** Stripe's lowercase code for our currency. */
export const stripeCurrency = (c: Currency) => c.toLowerCase() as "gbp" | "ngn";

export function billingEnabled() {
  return !!process.env.STRIPE_SECRET_KEY;
}

let client: Stripe | null = null;
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is missing from the environment");
  client ??= new Stripe(key);
  return client;
}

export function subPrice(plan: SubPlan, interval: Interval, currency: Currency) {
  return PRICES[currency][plan][interval];
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

