"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { GetStarted } from "@/lib/get-started";
import { startTour } from "./Tour";

const HIDE_KEY = "ancular-get-started-hidden";

/** Dashboard checklist. Steps tick themselves from what the host has done; hidden when all done or closed. */
export function GetStartedList({ data }: { data: GetStarted }) {
  const [hidden, setHidden] = useState(true);
  const firstOpen = data.steps.find((s) => !s.done)?.id ?? null;
  const [open, setOpen] = useState<string | null>(firstOpen);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        setHidden(localStorage.getItem(HIDE_KEY) === "1");
      } catch {
        setHidden(false);
      }
    });
  }, []);

  if (hidden || data.done === data.total) return null;

  const hide = () => {
    try {
      localStorage.setItem(HIDE_KEY, "1");
    } catch {
      /* storage blocked */
    }
    setHidden(true);
  };

  return (
    <section className="gs" data-tour="get-started" aria-labelledby="gs-title">
      <div className="gs-head">
        <div className="min-w-0">
          <p className="t-meta">
            {data.done} of {data.total} done
          </p>
          <h2 id="gs-title" className="t-title mt-1">
            Get started with Ancular
          </h2>
          <div className="pb-meter" aria-hidden="true">
            <span style={{ width: `${(data.done / data.total) * 100}%` }} />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => startTour("dashboard")}>
            Take the tour
          </button>
          <button type="button" className="btn btn-quiet btn-sm" onClick={hide}>
            Hide
          </button>
        </div>
      </div>

      <ol className="gs-list">
        {data.steps.map((s, i) => {
          const isOpen = open === s.id;
          return (
            <li key={s.id} className="gs-item" data-done={s.done || undefined}>
              <button
                type="button"
                className="gs-row"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : s.id)}
              >
                <span className="gs-tick" aria-hidden="true">
                  {s.done ? (
                    <svg viewBox="0 0 16 16" width="12" height="12">
                      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="gs-title">{s.title}</span>
                {s.paid && !s.done && <span className="gs-tag">Paid plans</span>}
                <span className="sr-only">{s.done ? "Done" : "Not done yet"}</span>
                <svg className="gs-chev" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {isOpen && (
                <div className="gs-body">
                  <p className="t-item-sub">{s.how}</p>
                  {s.paid && !s.done ? (
                    <Link href="/settings#plan" className="btn btn-quiet btn-sm mt-3">
                      See plans
                    </Link>
                  ) : (
                    !s.done && (
                      <Link href={s.href} className="btn btn-primary btn-sm mt-3">
                        {s.cta}
                      </Link>
                    )
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
