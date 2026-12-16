import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { getUser } from "@/lib/supabase/server";

/**
 * Top bar, laid out like swipe.hex: logo left, small nav in the middle,
 * one black action on the right. 49px tall with a hairline under it.
 * Without `logoHref`, the logo goes home: /home when signed in, / when not.
 */
export async function SiteHeader({
  logoHref,
  nav,
  action,
  account,
}: {
  logoHref?: string;
  /** Shown after the logo: which account you're working in. */
  account?: React.ReactNode;
  nav?: { href: string; label: string; current?: boolean; badge?: React.ReactNode; tour?: string }[];
  action?: React.ReactNode;
}) {
  // Signed in, the logo takes you to your own home (dashboard or your photos); signed out, to the homepage.
  const href = logoHref ?? ((await getUser()).user ? "/home" : "/");
  return (
    <header className="site-header">
      <div className="flex h-full items-center justify-between gap-4 px-3 sm:px-4">
        <div className="flex items-center gap-2">
          <Logo href={href} />
          <span className="rounded-full bg-fill px-[7px] py-[3px] text-[11px] font-semibold leading-none text-ink-2">Beta</span>
          {account && (
            <>
              <span aria-hidden="true" className="ml-1 text-[18px] font-light text-hairline-strong">/</span>
              {account}
            </>
          )}
        </div>
        {nav && nav.length > 0 && (
          <nav aria-label="Main" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-0.5 md:flex">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="nav-link" aria-current={item.current ? "page" : undefined} data-tour={item.tour}>
                {item.label}
                {item.badge}
              </Link>
            ))}
          </nav>
        )}
        <div className="flex items-center gap-2">{action}</div>
      </div>
    </header>
  );
}

/** Round initials button that opens account settings. */
export function AccountButton({ name, href = "/settings" }: { name: string; href?: string }) {
  const initials =
    name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";
  return (
    <Link
      href={href}
      aria-label="Your account"
      className="grid h-8 w-8 place-items-center rounded-full bg-fill text-[11px] font-semibold text-ink-2 hover:bg-[var(--fill-hover)]"
    >
      {initials}
    </Link>
  );
}
