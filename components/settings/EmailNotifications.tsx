"use client";

import { useState, useTransition } from "react";
import { setNotificationEmails } from "@/app/(app)/notification-actions";

/** The one email setting: guest requests and plan reminders. Everything else stays under the bell. */
export function EmailNotifications({ on }: { on: boolean }) {
  const [value, setValue] = useState(on);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggle = () => {
    const next = !value;
    setValue(next);
    setError(null);
    start(async () => {
      const res = await setNotificationEmails(next);
      if (res.error) {
        setValue(!next);
        setError(res.error);
      }
    });
  };

  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={value}
          onChange={toggle}
          disabled={pending}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--ink)]"
        />
        <span>
          <span className="block text-[15px] font-medium text-ink">Email me about guest requests and plan reminders</span>
          <span className="t-item-sub mt-1 block">
            When a guest asks to join an approval-only event, and a few days before your plan or trial ends. Everything
            else stays under the bell.
          </span>
        </span>
      </label>
      {error && <p className="text-[13px] text-danger">{error}</p>}
    </div>
  );
}
