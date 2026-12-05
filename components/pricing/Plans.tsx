"use client";

import Link from "next/link";
import { useState } from "react";
import { goToCheckout } from "@/components/billing/checkout";
import {
  LIMITS,
  PASS_GUEST_MONTHS,
  PASS_UPLOADS,
  PRICES,
  TRIAL_DAYS,
  approxNaira,
  TRIAL_PHOTOS,
  formatMoney,
  n,
  yearlySaving,
  type Currency,
  type Interval,
} from "@/lib/plans";

type PlanId = "pass" | "pro" | "premium" | "enterprise";
type Point = { t: string; soon?: boolean };

function IconPass() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 8V6h18v2a2.5 2.5 0 0 0 0 5v5H3v-5a2.5 2.5 0 0 0 0-5z" />
      <path d="M14 6v12" strokeDasharray="1.5 2.5" />
    </svg>
  );
}
function IconPro() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.2" />
    </svg>
  );
}
function IconPremium() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 12c-2-2.7-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.3 5.5-4zm0 0c2 2.7 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.3-5.5 4z" />
    </svg>
  );
}
function IconEnterprise() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20V6l6-2v16M10 9l10 2v9M4 20h16M7 8h0M7 12h0M7 16h0M14 14h2M14 17h2" />
    </svg>
  );
}

function Check() {
  return (
    <span className="pc-check" aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4.5 8.5l2.2 2.2L11.5 5.8" />
      </svg>
    </span>
  );
}

/**
 * Four plans: Event pass, Pro, Premium, Enterprise, with a monthly/yearly switch.
 * Prices are in pounds everywhere, and checkout charges pounds. Visitors in Nigeria
 * also see a rough naira figure under each price.
 * Features that aren't built yet are marked "coming soon", never sold as ready.
 */
export function Plans({
  currency,
  signedIn = false,
  billingOn = false,
}: {
  currency: Currency;
  signedIn?: boolean;
  billingOn?: boolean;
}) {
  const [interval, setInterval] = useState<Interval>("month");
  const [selected, setSelected] = useState<PlanId>("pro");
  const [busy, setBusy] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const price = PRICES.GBP;
  const money = (x: number) => formatMoney(x, "GBP");
  const naira = currency === "NGN";
  const per = interval === "year" ? "/ year" : "/ month";

  const plans: {
    id: PlanId;
    name: string;
    Icon: () => React.ReactElement;
    badge?: string;
    for: string;
    price: string;
    pence?: number;
    unit: string;
    note?: string;
    points: Point[];
    cta: string;
  }[] = [
    {
      id: "pass",
      name: "Event pass",
      Icon: IconPass,
      for: "One wedding, party or graduation.",
      price: money(price.pass),
      pence: price.pass,
      unit: "/ event, once",
      note: "No subscription needed",
      points: [
        { t: `Up to ${n(PASS_UPLOADS)} photos` },
        { t: `Guests find their photos for ${PASS_GUEST_MONTHS} month from when they go live` },
        { t: `${money(price.extend)} for each extra month` },
        { t: "No subscription" },
      ],
      cta: "Get an Event pass",
    },
    {
      id: "pro",
      name: "Pro",
      Icon: IconPro,
      badge: "Photographers",
      for: "Solo photographers and regular hosts.",
      price: money(price.pro[interval]),
      pence: price.pro[interval],
      unit: per,
      note:
        interval === "year"
          ? `Save ${money(yearlySaving("pro"))} a year`
          : `Or ${money(price.pro.year)} a year`,
      points: [
        { t: `${LIMITS.pro.eventsPerMonth} new events a month` },
        { t: `Up to ${n(LIMITS.pro.uploadsPerEvent)} photos per event` },
        { t: `${n(LIMITS.pro.scansPerMonth)} face scans a month` },
        { t: "Your logo, colours and verified badge" },
        { t: "Photo library, 500 GB", soon: true },
      ],
      cta: "Choose Pro",
    },
    {
      id: "premium",
      name: "Premium",
      Icon: IconPremium,
      for: "Studios and busy photographers.",
      price: money(price.premium[interval]),
      pence: price.premium[interval],
      unit: per,
      note:
        interval === "year"
          ? `Save ${money(yearlySaving("premium"))} a year`
          : `Or ${money(price.premium.year)} a year`,
      points: [
        { t: `${LIMITS.premium.eventsPerMonth} new events a month` },
        { t: `Up to ${n(LIMITS.premium.uploadsPerEvent)} photos per event` },
        { t: `${n(LIMITS.premium.scansPerMonth)} face scans a month` },
        { t: "Priority support" },
        { t: "3 team seats", soon: true },
        { t: "Only your brand on guest pages", soon: true },
        { t: "Photo library, 1 TB", soon: true },
      ],
      cta: "Choose Premium",
    },
    {
      id: "enterprise",
      name: "Enterprise",
      Icon: IconEnterprise,
      for: "Churches, agencies and venues.",
      price: "Custom",
      unit: "",
      note: "Priced for your organisation",
      points: [
        { t: "Unlimited events" },
        { t: "Photo and scan limits to fit you" },
        { t: "Invoiced billing and a named contact" },
        { t: "10 team seats with roles", soon: true },
        { t: "Your own domain", soon: true },
      ],
      cta: "Talk to us",
    },
  ];

  async function subscribe(plan: "pro" | "premium") {
    setError(null);
    setBusy(plan);
    try {
      await goToCheckout({ kind: "sub", plan, interval });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open checkout. Try again.");
      setBusy(null);
    }
  }

  function hrefFor(id: PlanId) {
    if (id === "enterprise") return "mailto:hello@ancular.com?subject=Ancular%20Enterprise";
    if (id === "pass") return signedIn ? "/billing/pass" : `/login?next=${encodeURIComponent("/billing/pass")}`;
    return signedIn ? "/settings" : `/signup?next=${encodeURIComponent("/settings")}`;
  }

  return (
    <div>
      <div className="flex flex-col items-center gap-3">
        <div className="inline-flex rounded-full bg-fill p-1" role="radiogroup" aria-label="Billing">
          {(["month", "year"] as const).map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={interval === i}
              onClick={() => setInterval(i)}
              className={`t-ui rounded-full px-5 py-1.5 ${interval === i ? "bg-white text-ink shadow-sm" : "text-ink-3"}`}
            >
              {i === "month" ? "Monthly" : "Yearly"}
            </button>
          ))}
        </div>
        <p className="text-center text-[13px] font-medium text-ink-3">
          {naira
            ? "Prices in pounds. Pay with your naira card; your bank sets the exact naira amount."
            : "Prices in pounds"}
        </p>
      </div>

      <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4" role="listbox" aria-label="Plans">
        {plans.map(({ id, name, Icon, badge, for: who, price: p, pence, unit, note, points, cta }) => {
          const active = selected === id;
          const checkout = (id === "pro" || id === "premium") && signedIn && billingOn;
          return (
            <li key={id}>
              <div
                className="pc-card h-full"
                data-highlight={!!badge}
                data-selected={active}
                role="option"
                aria-selected={active}
                tabIndex={0}
                onClick={() => setSelected(id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(id);
                  }
                }}
              >
                <div className="pc-head">
                  <h2>{name}</h2>
                  {badge && <span className="pc-badge">{badge}</span>}
                </div>
                <div className="pc-body">
                  <span className="pc-icon">
                    <Icon />
                  </span>
                  <p className="pc-for">{who}</p>
                  <p className="pc-price">
                    <span key={p} className="count-in">
                      {p}
                    </span>
                    <span className="pc-unit">{unit}</span>
                  </p>
                  {naira && <p className="t-meta mt-1 min-h-[1.25rem]">{pence !== undefined ? approxNaira(pence) : ""}</p>}
                  <p className="t-meta mt-3 min-h-[1.25rem]">{note}</p>
                  <ul className="pc-points">
                    {points.map((pt) => (
                      <li key={pt.t} className={pt.soon ? "text-ink-3" : undefined}>
                        <Check />
                        <span>
                          {pt.t}
                          {pt.soon && <span className="ml-1.5 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide">· coming soon</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="pc-cta">
                    {checkout ? (
                      <button
                        type="button"
                        className={`btn btn-pill w-full ${active || badge ? "btn-primary" : "btn-quiet"}`}
                        disabled={busy !== null}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(id);
                          void subscribe(id as "pro" | "premium");
                        }}
                      >
                        {busy === id ? "Opening checkout…" : cta}
                      </button>
                    ) : (
                      <Link
                        href={hrefFor(id)}
                        className={`btn btn-pill w-full ${active || badge ? "btn-primary" : "btn-quiet"}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(id);
                        }}
                      >
                        {cta}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="t-ui mt-4 text-center !text-danger">
          {error}
        </p>
      )}
      <p className="t-ui mx-auto mt-8 max-w-xl text-center">
        Every account starts with a free {TRIAL_DAYS}-day trial: one event, up to {n(TRIAL_PHOTOS)} photos, no card.
      </p>
      <p className="t-meta mx-auto mt-3 max-w-xl text-center">
        Guests never pay. Uploads, face scans and new events count once, even if you delete them later. Need more face
        scans in a month? Add {n(5000)} for {money(price.scans)}.
      </p>
    </div>
  );
}
