import type { Faq } from "./faqs";

/** A stable link for each question, e.g. "Who is Ancular for?" -> "faq-who-is-ancular-for". */
export function faqId(q: string) {
  return (
    "faq-" +
    q
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  );
}

/** Questions as plain rows between hairlines; the first one starts open. */
export function FaqList({
  items,
  className = "",
}: {
  items: Faq[];
  className?: string;
}) {
  return (
    <div className={`faq-list ${className}`}>
      {items.map((f, i) => (
        <details key={f.q} id={faqId(f.q)} className="faq scroll-mt-28" open={i === 0}>
          <summary>
            <span>{f.q}</span>
            <span className="faq-icon" aria-hidden="true" />
          </summary>
          <div className="faq-a">{f.a}</div>
        </details>
      ))}
    </div>
  );
}
