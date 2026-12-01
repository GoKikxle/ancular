import "server-only";
import Stripe from "stripe";
import { PRICES, type Interval, type SubPlan } from "./plans";

/**
 * Stripe side of the plans. Prices come from lib/plans.ts, the same file the pricing page
 * reads, so checkout always charges what the page shows. Stripe Checkout gets prices inline.
 * Charged in pounds for now; naira comes later through Paystack.
 */

export const CURRENCY = "gbp";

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

export function subPrice(plan: SubPlan, interval: Interval) {
  return PRICES.GBP[plan][interval];
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export function formatPrice(pence: number) {
  return `£${pence % 100 === 0 ? pence / 100 : (pence / 100).toFixed(2)}`;
}
