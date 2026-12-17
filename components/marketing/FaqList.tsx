import type { ReactNode } from "react";
import type { Faq } from "./faqs";

/** Questions as plain rows between hairlines; the first one starts open. */
export function FaqList({
  items,
  className = "",
  icons,
}: {
  items: Faq[];
  className?: string;
  /** Optional line icon shown before each question (homepage). */
  icons?: ReactNode[];
}) {
  return (
    <div className={`faq-list ${className}`}>
      {items.map((f, i) => (
        <details key={f.q} className="faq" open={i === 0}>
          <summary>
            {icons?.[i] ? <span className="faq-ic">{icons[i]}</span> : null}
            <span>{f.q}</span>
            <span className="faq-icon" aria-hidden="true" />
          </summary>
          <div className="faq-a">{f.a}</div>
        </details>
      ))}
    </div>
  );
}
