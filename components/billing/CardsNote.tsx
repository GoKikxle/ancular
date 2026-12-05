import type { Currency } from "@/lib/plans";

/**
 * Which cards checkout takes, shown beside pay buttons. Stripe takes Visa and Mastercard
 * naira cards, but not Verve, Nigeria's local card scheme.
 */
export function CardsNote({ currency, className = "" }: { currency: Currency; className?: string }) {
  const cards = currency === "NGN" ? ["Visa", "Mastercard"] : ["Visa", "Mastercard", "Amex"];
  return (
    <p className={`t-meta flex flex-wrap items-center gap-x-1.5 gap-y-1 ${className}`}>
      <span>Pay by card:</span>
      {cards.map((c) => (
        <span key={c} className="rounded-[3px] border border-hairline bg-white px-1.5 py-px text-[11px] font-semibold tracking-wide text-ink-2">
          {c}
        </span>
      ))}
      {currency === "NGN" && <span>· Verve cards aren&apos;t accepted yet</span>}
    </p>
  );
}
