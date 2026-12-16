"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { switchWorkspace } from "@/app/(app)/workspace-actions";
import { ROLE_LABEL, type AccountRole } from "@/lib/team";

type W = { id: string; name: string; role: AccountRole; own: boolean };

function Initials({ name, dark }: { name: string; dark?: boolean }) {
  const t =
    name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";
  return (
    <span
      aria-hidden="true"
      className={`grid h-6 w-6 shrink-0 place-items-center rounded-[4px] text-[10px] font-semibold ${dark ? "bg-ink text-white" : "bg-fill text-ink-2"}`}
    >
      {t}
    </span>
  );
}

/** Which account you're working in: your own, or a team's. Dashboard, Library and new events follow it. */
export function AccountSwitcher({ current, all }: { current: W; all: W[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();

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

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="flex h-8 items-center gap-2 rounded-[4px] px-1.5 hover:bg-fill disabled:opacity-60"
        aria-label={`Account: ${current.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        data-tour="account-switcher"
        onClick={() => setOpen((v) => !v)}
        disabled={pending}
      >
        <Initials name={current.name} dark={!current.own} />
        <span className="hidden max-w-[180px] truncate text-[14px] font-medium text-ink lg:inline">{current.name}</span>
        <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" className="shrink-0 text-ink-2">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 top-10 z-50 w-72 rounded-[8px] bg-white p-1.5 shadow-[0_0_0_1px_rgba(20,10,40,.08),0_16px_40px_-12px_rgba(20,10,40,.35)]"
        >
          <p className="t-meta px-2.5 pb-1 pt-1.5">Switch account</p>
          {all.map((w) => {
            const here = w.id === current.id;
            return (
              <button
                key={w.id}
                type="button"
                role="menuitemradio"
                aria-checked={here}
                className="flex w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left hover:bg-fill"
                onClick={() => {
                  setOpen(false);
                  if (!here) start(() => switchWorkspace(w.id, path.startsWith("/library") ? "/library" : "/dashboard"));
                }}
              >
                <Initials name={w.name} dark={!w.own} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-ink">{w.name}</span>
                  <span className="block text-[12px] text-ink-2">{w.own ? "Your account" : `Team · ${ROLE_LABEL[w.role]}`}</span>
                </span>
                {here && (
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="shrink-0 text-ink">
                    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
