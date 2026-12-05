import "server-only";
import { headers } from "next/headers";
import { displayCurrencyForCountry, type Currency } from "./plans";

/** The visitor's currency from Vercel's location header: naira in Nigeria, pounds elsewhere. */
export async function visitorCurrency(): Promise<Currency> {
  const h = await headers();
  return displayCurrencyForCountry(h.get("x-vercel-ip-country"));
}
