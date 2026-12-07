"use client";

import { useEffect, useState } from "react";

const key = (id: string) => `ancular-seen-${id}`;

/** Remember a new feature was opened, so its dot stops pulsing. */
export function markSeen(id: string) {
  try {
    localStorage.setItem(key(id), "1");
    window.dispatchEvent(new Event(`ancular-seen-${id}`));
  } catch {
    /* storage blocked */
  }
}

/** Pulsing purple dot beside a nav item, until the person opens it once. */
export function NewDot({ id, label }: { id: string; label: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const check = () => {
      try {
        setShow(!localStorage.getItem(key(id)));
      } catch {
        setShow(false);
      }
    };
    queueMicrotask(check);
    window.addEventListener(`ancular-seen-${id}`, check);
    return () => window.removeEventListener(`ancular-seen-${id}`, check);
  }, [id]);
  if (!show) return null;
  return (
    <span className="new-dot" role="img" aria-label={label}>
      <span />
    </span>
  );
}
