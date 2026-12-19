"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTour } from "@/components/onboarding/Tour";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/(app)/actions";

/**
 * The avatar in the top right: Organisation, Settings and Sign out. These are always about your own
 * account, whichever account you're working in, so they live here and not in the main menu.
 */
export function AccountMenu({ name, email }: { name: string; email: string | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  // The tour lives on the dashboard; from anywhere else, go there and start it.
  const tourAgain = () => {
    setOpen(false);
    if (pathname === "/dashboard") startTour("dashboard");
    else router.push("/dashboard?tour=1");
  };
  const initials =
    name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";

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

  const item = "flex w-full items-center rounded-[4px] px-2.5 py-2 text-left text-[14px] text-ink hover:bg-fill";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Your account"
        aria-haspopup="menu"
        aria-expanded={open}
        data-tour="account-menu"
        onClick={() => setOpen((v) => !v)}
        className="group flex h-8 items-center gap-1 rounded-full py-0 pl-0 pr-1.5 hover:bg-fill"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-fill text-[11px] font-semibold text-ink-2 group-hover:bg-[var(--fill-hover)]">
          {initials}
        </span>
        <svg
          viewBox="0 0 16 16"
          width="12"
          height="12"
          aria-hidden="true"
          className={`text-ink-2 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-50 w-64 rounded-[8px] bg-white p-1.5 shadow-[0_0_0_1px_rgba(20,10,40,.08),0_16px_40px_-12px_rgba(20,10,40,.35)]"
        >
          <div className="px-2.5 pb-2 pt-1.5">
            <p className="truncate text-[14px] font-medium text-ink">{name}</p>
            {email && email !== name && <p className="truncate text-[12px] text-ink-2">{email}</p>}
          </div>
          <div className="border-t border-hairline pt-1">
            <Link href="/profile" role="menuitem" className={item} onClick={() => setOpen(false)}>
              Organisation
            </Link>
            <Link href="/settings" role="menuitem" className={item} onClick={() => setOpen(false)}>
              Settings
            </Link>
            <button type="button" role="menuitem" className={`${item} max-lg:hidden`} onClick={tourAgain}>
              Take the tour again
            </button>
          </div>
          <div className="mt-1 border-t border-hairline pt-1">
            <form action={signOut}>
              <button type="submit" role="menuitem" className={item}>
                Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
