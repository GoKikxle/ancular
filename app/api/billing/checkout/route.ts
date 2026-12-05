import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { billingEnabled, siteUrl, stripe, stripeCurrency, subPrice } from "@/lib/billing";
import { visitorCurrency } from "@/lib/currency";
import { readEventPlanState, readHostPlanState } from "@/lib/plan-state";
import {
  LIMITS,
  PASS_GUEST_MONTHS,
  PASS_UPLOADS,
  PLAN_NAMES,
  PRICES,
  SCAN_PACK_SIZE,
  n,
  type Currency,
  type Interval,
  type SubPlan,
} from "@/lib/plans";

type Body =
  | { kind: "sub"; plan: SubPlan; interval: Interval }
  | { kind: "pass"; eventId: string }
  | { kind: "extend"; eventId: string }
  | { kind: "scans" };

/**
 * Start a Stripe Checkout. Plans only change when Stripe's webhook confirms payment
 * (app/api/stripe/webhook). Every session carries metadata.app = "ancular".
 *   sub     Pro or Premium, monthly or yearly.
 *   pass    one payment that covers one event.
 *   extend  one more month of guest searching on an Event pass event.
 *   scans   5,000 more face scans this month (subscribers).
 */
export async function POST(request: Request) {
  if (!billingEnabled()) return NextResponse.json({ error: "Payments aren't switched on yet." }, { status: 503 });
  const { supabase, user, emailVerified } = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in again to pay." }, { status: 401 });
  if (!emailVerified) return NextResponse.json({ error: "Confirm your email before paying." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as Partial<Body> & Record<string, unknown>;
  const { data: billing } = await supabase
    .from("host_billing")
    .select("stripe_customer_id, stripe_subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();
  const customerId = (billing?.stripe_customer_id as string | null) ?? null;
  const customer = customerId ? { customer: customerId } : { customer_email: user.email ?? undefined };
  const base = siteUrl();
  const meta = (extra: Record<string, string>) => ({ app: "ancular", user_id: user.id, ...extra });

  // Charge in the currency the visitor was shown. A Stripe customer that already has a
  // subscription is tied to that subscription's currency, so stay on it for subscriptions.
  let currency: Currency = await visitorCurrency();
  if (customerId && body.kind === "sub") {
    const c = await stripe().customers.retrieve(customerId).catch(() => null);
    const locked = c && !c.deleted ? c.currency : null;
    if (locked === "gbp" || locked === "ngn") currency = locked.toUpperCase() as Currency;
  }
  const price = PRICES[currency];

  const oneOff = async (opts: {
    kind: string;
    amount: number;
    name: string;
    description: string;
    metadata: Record<string, string>;
    back: string;
  }) => {
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      ...customer,
      ...(customerId ? {} : { customer_creation: "always" as const }),
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: stripeCurrency(currency),
            unit_amount: opts.amount,
            product_data: { name: opts.name.slice(0, 120), description: opts.description },
          },
        },
      ],
      metadata: meta({ kind: opts.kind, currency, ...opts.metadata }),
      payment_intent_data: { metadata: meta({ kind: opts.kind, ...opts.metadata }) },
      success_url: `${base}${opts.back}${opts.back.includes("?") ? "&" : "?"}paid=1`,
      cancel_url: `${base}${opts.back}`,
    });
    return NextResponse.json({ url: session.url });
  };

  if (body.kind === "pass" || body.kind === "extend") {
    const eventId = typeof body.eventId === "string" ? body.eventId : "";
    if (!eventId) return NextResponse.json({ error: "Choose an event first." }, { status: 400 });
    const [{ data: event }, state] = await Promise.all([
      supabase.from("events").select("id, name").eq("id", eventId).maybeSingle(),
      readEventPlanState(supabase, eventId),
    ]);
    if (!event || !state) return NextResponse.json({ error: "That event isn't available." }, { status: 404 });
    const back = `/events/${event.id}?tab=photos`;

    if (body.kind === "pass") {
      if (state.eventPlan === "pass" || state.eventPlan === "legacy" || (state.eventPlan === "sub" && state.hostPlan !== "free")) {
        return NextResponse.json({ error: "This event is already covered." }, { status: 409 });
      }
      return oneOff({
        kind: "pass",
        amount: price.pass,
        name: `Event pass: ${event.name}`,
        description: `Up to ${n(PASS_UPLOADS)} photos. Guests can find their photos for ${PASS_GUEST_MONTHS} month from when photos go live.`,
        metadata: { event_id: event.id },
        back,
      });
    }

    if (state.eventPlan !== "pass") {
      return NextResponse.json({ error: "Extra months are for Event pass events." }, { status: 409 });
    }
    return oneOff({
      kind: "extend",
      amount: price.extend,
      name: `One more month: ${event.name}`,
      description: "Guests can keep finding their photos for one more month.",
      metadata: { event_id: event.id },
      back,
    });
  }

  if (body.kind === "scans") {
    const host = await readHostPlanState(supabase);
    if (host.plan === "free") return NextResponse.json({ error: "Scan packs are for Pro and Premium." }, { status: 409 });
    return oneOff({
      kind: "scans",
      amount: price.scans,
      name: `${n(SCAN_PACK_SIZE)} more face scans`,
      description: "Added to this month's face scans.",
      metadata: {},
      back: "/settings",
    });
  }

  if (body.kind === "sub") {
    const plan = body.plan === "premium" ? "premium" : body.plan === "pro" ? "pro" : null;
    const interval = body.interval === "year" ? "year" : body.interval === "month" ? "month" : null;
    if (!plan || !interval) return NextResponse.json({ error: "Choose a plan." }, { status: 400 });

    const host = await readHostPlanState(supabase);
    if (host.plan === "enterprise") {
      return NextResponse.json({ error: "Your Enterprise plan is managed by us. Email hello@ancular.com." }, { status: 409 });
    }
    if (host.plan === plan && host.interval === interval) {
      return NextResponse.json({ error: `You're already on ${PLAN_NAMES[plan]}.` }, { status: 409 });
    }
    const limits = LIMITS[plan];
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      ...customer,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: stripeCurrency(currency),
            unit_amount: subPrice(plan, interval, currency),
            recurring: { interval },
            product_data: {
              name: `Ancular ${PLAN_NAMES[plan]}`,
              description: `${limits.eventsPerMonth} new events a month, up to ${n(limits.uploadsPerEvent)} photos each, ${n(limits.scansPerMonth)} face scans a month.`,
            },
          },
        },
      ],
      metadata: meta({ kind: plan, plan, interval }),
      // Switching plan: the webhook cancels the old subscription once this one is paid.
      subscription_data: {
        metadata: meta({
          kind: plan,
          plan,
          interval,
          ...(billing?.stripe_subscription_id && host.plan !== "free"
            ? { replaces: billing.stripe_subscription_id as string }
            : {}),
        }),
      },
      success_url: `${base}/settings?paid=1`,
      cancel_url: `${base}/settings`,
    });
    return NextResponse.json({ url: session.url });
  }

  // Older pages still send { kind: "pro" }.
  if (body.kind === ("pro" as string)) {
    return NextResponse.json({ error: "Refresh the page and choose a plan again." }, { status: 400 });
  }
  return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
}
