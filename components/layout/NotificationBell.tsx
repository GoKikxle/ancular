"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchNotifications, markNotificationsRead } from "@/app/(app)/notification-actions";
import { switchWorkspace } from "@/app/(app)/workspace-actions";
import { ago, type Notification } from "@/lib/notifications";

const REFRESH_MS = 120_000;

/** The bell left of the avatar: unread count, and a list of what happened, newest first. */
export function NotificationBell({ initialUnread }: { initialUnread: number }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[] | null>(null);
  const [unread, setUnread] = useState(initialUnread);
  const ref = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const list = await fetchNotifications();
    setItems(list);
    setUnread(list.filter((n) => !n.read).length);
  }, []);

  // Keep the count fresh while the tab is open.
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && refresh();
    const t = setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const toggle = () => {
    setOpen((v) => !v);
    if (!open) refresh();
  };

  const markAll = async () => {
    setItems((l) => l?.map((n) => ({ ...n, read: true })) ?? l);
    setUnread(0);
    await markNotificationsRead();
  };

  // Every notification opens the page it's about. Clicking also marks it read.
  const openItem = (n: Notification, e: React.MouseEvent) => {
    setOpen(false);
    if (!n.read) {
      setItems((l) => l?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) ?? l);
      setUnread((c) => Math.max(0, c - 1));
      markNotificationsRead([n.id]);
    }
    // A new role on someone's team: open their workspace, not yours.
    if (n.kind === "team_role" && n.account_id) {
      e.preventDefault();
      switchWorkspace(n.account_id, n.href ?? "/dashboard");
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        className="relative grid h-8 w-8 place-items-center rounded-full text-ink-2 hover:bg-fill hover:text-ink"
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          <path
            d="M10 2.75a4.75 4.75 0 0 0-4.75 4.75v2.6c0 .5-.15 1-.43 1.42l-1.07 1.6a.75.75 0 0 0 .62 1.17h11.26a.75.75 0 0 0 .62-1.17l-1.07-1.6a2.56 2.56 0 0 1-.43-1.42V7.5A4.75 4.75 0 0 0 10 2.75ZM8 16.25a2 2 0 0 0 4 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-16 z-50 rounded-[8px] bg-white shadow-[0_0_0_1px_rgba(20,10,40,.08),0_16px_40px_-12px_rgba(20,10,40,.35)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-10 sm:w-[380px]"
        >
          <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <p className="text-[14px] font-semibold text-ink">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="text-[13px] text-ink-2 hover:text-ink">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[min(480px,70vh)] overflow-y-auto p-1.5">
            {items === null ? (
              <p className="px-3 py-6 text-center text-[13px] text-ink-2">Loading…</p>
            ) : items.length === 0 ? (
              <div className="px-3 py-8 text-center">
                <p className="text-[14px] font-medium text-ink">You&apos;re all caught up</p>
                <p className="mt-1 text-[13px] text-ink-2">Guest requests, team changes and plan reminders show up here.</p>
              </div>
            ) : (
              <ul>
                {items.map((n) => (
                  <li key={n.id}>
                    <Link
                      href={n.href ?? "/dashboard"}
                      prefetch={false}
                      onClick={(e) => openItem(n, e)}
                      className="group flex w-full gap-3 rounded-[4px] px-2.5 py-2.5 text-left hover:bg-fill"
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-ink"}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[14px] leading-snug ${n.read ? "text-ink-2" : "font-medium text-ink"}`}>
                          {n.title}
                        </span>
                        {n.body && <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">{n.body}</span>}
                        <span className="mt-1 block text-[12px] text-ink-3">
                          {ago(n.created_at)}
                          {n.account_name ? ` · ${n.account_name}` : ""}
                        </span>
                      </span>
                      <svg
                        viewBox="0 0 16 16"
                        width="14"
                        height="14"
                        aria-hidden="true"
                        className="mt-[3px] shrink-0 text-ink-3 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
