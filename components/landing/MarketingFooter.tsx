import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { CookieSettingsLink } from "@/components/consent/CookieConsent";

type Item = { label: string; href: string };

/**
 * Footer for the public pages (Dec 2026), like beside.com: the mark on the left of the link columns,
 * then two lines about the company under the links. Every link goes somewhere real: a section of
 * the homepage (always "/#…", so it works from any page), a page, or email.
 */
const COLUMNS: { title: string; items: Item[] }[] = [
  {
    title: "Product",
    items: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "One event, start to finish", href: "/#story" },
      { label: "Teams", href: "/#teams" },
      { label: "Photo library", href: "/#library" },
      { label: "Privacy", href: "/#privacy" },
    ],
  },
  {
    title: "Who it's for",
    items: [
      { label: "Event organisers", href: "/#story" },
      { label: "Photographers and studios", href: "/#teams" },
      { label: "Conferences and brands", href: "/#brands" },
      { label: "Festivals and big crowds", href: "/#any-size" },
    ],
  },
  {
    title: "Resources",
    items: [
      { label: "Pricing", href: "/pricing" },
      { label: "Questions", href: "/#faq" },
      { label: "Pricing questions", href: "/pricing#faq" },
      { label: "Sign in", href: "/login" },
      { label: "Start free", href: "/signup" },
    ],
  },
  {
    title: "Contact",
    items: [
      { label: "Email us", href: "mailto:hello@ancular.com" },
      { label: "Talk to us", href: "mailto:hello@ancular.com?subject=Ancular%20for%20our%20events" },
      { label: "Instagram", href: "https://www.instagram.com/ancularapp/" },
      { label: "X", href: "https://x.com/ancularapp" },
      { label: "LinkedIn", href: "https://www.linkedin.com/company/ancular" },
    ],
  },
];

function FootLink({ item }: { item: Item }) {
  return item.href.startsWith("/") && !item.href.includes("#") ? (
    <Link href={item.href} className="ft-link">
      {item.label}
    </Link>
  ) : item.href.startsWith("http") ? (
    <a href={item.href} className="ft-link" target="_blank" rel="noopener noreferrer">
      {item.label}
    </a>
  ) : (
    <a href={item.href} className="ft-link">
      {item.label}
    </a>
  );
}

export function MarketingFooter() {
  return (
    <footer className="ft">
      <div className="ft-wrap">
        <div className="ft-grid">
          <Link href="/" aria-label="Ancular home" className="ft-mark">
            <LogoMark size={40} solid />
          </Link>
          <div>
            <nav aria-label="Footer" className="ft-cols">
              {COLUMNS.map((c) => (
                <div key={c.title}>
                  <p className="ft-title">{c.title}</p>
                  <ul>
                    {c.items.map((i) => (
                      <li key={i.label}>
                        <FootLink item={i} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <div>
                <p className="ft-title">Legal</p>
                <ul>
                  <li>
                    <Link href="/privacy" className="ft-link">
                      Privacy policy
                    </Link>
                  </li>
                  <li>
                    <CookieSettingsLink className="ft-link" />
                  </li>
                </ul>
              </div>
            </nav>
            <div className="ft-about">
              <p>
                Ancular is private photo sharing for events. Guests take one selfie and see only the photos they&apos;re in.
              </p>
              <p>
                © {new Date().getFullYear()} Halvane Ltd. Ancular is a trading name of Halvane Ltd, a company registered in
                England and Wales. Registered office: 167-169 Great Portland Street, London, W1W 5PF. ICO registration
                ZC297871.
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
