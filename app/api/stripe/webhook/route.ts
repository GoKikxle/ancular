import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/billing";
import { SCAN_PACK_SIZE } from "@/lib/plans";

/**
 * Stripe tells us when a payment or subscription changes. This is the only place plans
 * are written. Endpoint: https://ancular.com/api/stripe/webhook, with the events
 * checkout.session.completed, customer.subscription.updated, customer.subscription.deleted.
 *
 * The Stripe account may be shared with other products (such as Komon), so only events
 * Ancular created are acted on: every Ancular checkout and subscription carries
 * metadata.app = "ancular". Anything else gets a 200 and is ignored.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook secret missing" }, { status: 500 });

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(payload, request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }

  const admin = createAdminClient();
  const now = () => new Date().toISOString();

  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.metadata?.app !== "ancular") return NextResponse.json({ ok: true, ignored: true });
    const kind = s.metadata?.kind ?? "";
    const userId = s.metadata?.user_id;
    if (!userId) return NextResponse.json({ ok: true });
    const customerId = typeof s.customer === "string" ? s.customer : s.customer?.id;
    const paid = s.payment_status === "paid" || s.payment_status === "no_payment_required";

    // Stripe can send the same event twice: only act on a session we haven't recorded.
    const { data: seen } = await admin.from("payments").select("id").eq("stripe_session_id", s.id).maybeSingle();
    if (seen) return NextResponse.json({ ok: true, duplicate: true });

    if (customerId) {
      await admin
        .from("host_billing")
        .upsert({ user_id: userId, stripe_customer_id: customerId, updated_at: now() }, { onConflict: "user_id" });
    }

    const eventId = s.metadata?.event_id;

    if (kind === "pass" && paid && eventId) {
      await admin.from("events").update({ plan: "pass", paid_at: now() }).eq("id", eventId).in("plan", ["trial", "free", "sub"]);
    }

    if (kind === "extend" && paid && eventId) {
      const { data: ev } = await admin.from("events").select("extra_months").eq("id", eventId).maybeSingle();
      if (ev) await admin.from("events").update({ extra_months: Number(ev.extra_months ?? 0) + 1 }).eq("id", eventId);
    }

    if (kind === "scans" && paid) {
      const d = new Date();
      const month = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString().slice(0, 10);
      const { data: u } = await admin
        .from("host_usage")
        .select("extra_scans")
        .eq("user_id", userId)
        .eq("month", month)
        .maybeSingle();
      await admin
        .from("host_usage")
        .upsert(
          { user_id: userId, month, extra_scans: Number(u?.extra_scans ?? 0) + SCAN_PACK_SIZE },
          { onConflict: "user_id,month" }
        );
    }

    if (kind === "pro" || kind === "premium") {
      const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id;
      let replaces: string | null = null;
      let periodEnd: string | null = null;
      if (subId) {
        const sub = await stripe().subscriptions.retrieve(subId);
        replaces = sub.metadata?.replaces ?? null;
        const end = sub.items?.data?.[0]?.current_period_end;
        periodEnd = end ? new Date(end * 1000).toISOString() : null;
      }
      await admin.from("host_billing").upsert(
        {
          user_id: userId,
          plan: kind,
          billing_interval: s.metadata?.interval === "year" ? "year" : "month",
          stripe_customer_id: customerId ?? null,
          stripe_subscription_id: subId ?? null,
          subscription_status: "active",
          current_period_end: periodEnd,
          subscription_ended_at: null,
          updated_at: now(),
        },
        { onConflict: "user_id" }
      );
      await admin.rpc("adopt_events_into_subscription", { p_user: userId });
      // Switching plan: end the old subscription and credit its unused time.
      if (replaces && replaces !== subId) {
        await stripe()
          .subscriptions.cancel(replaces, { prorate: true, invoice_now: true })
          .catch((err) => console.error("cancel replaced subscription", err));
      }
    }

    await admin.from("payments").insert({
      user_id: userId,
      event_id: eventId ?? null,
      kind: ["pass", "extend", "scans", "pro", "premium"].includes(kind) ? kind : "pass",
      stripe_session_id: s.id,
      amount: s.amount_total ?? 0,
      currency: s.currency ?? "gbp",
    });
  }

  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const sub = event.data.object as Stripe.Subscription;
    if (sub.metadata?.app !== "ancular") return NextResponse.json({ ok: true, ignored: true });
    const plan = sub.metadata?.plan === "premium" ? "premium" : "pro";
    const active = event.type === "customer.subscription.updated" && ["active", "trialing", "past_due"].includes(sub.status);
    const item = sub.items?.data?.[0];
    const periodEnd = item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null;
    const interval = item?.price?.recurring?.interval === "year" ? "year" : "month";
    // Only the host's current subscription changes their plan (a replaced one is ignored).
    await admin
      .from("host_billing")
      .update({
        plan: active ? plan : "free",
        billing_interval: interval,
        subscription_status: sub.status,
        current_period_end: periodEnd,
        subscription_ended_at: active ? null : now(),
        updated_at: now(),
      })
      .eq("stripe_subscription_id", sub.id);
  }

  return NextResponse.json({ ok: true });
}
