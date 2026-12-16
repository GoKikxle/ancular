import Link from "next/link";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingHeader } from "@/components/landing/MarketingHeader";
import { FaqList } from "@/components/marketing/FaqList";
import { HOME_FAQS } from "@/components/marketing/faqs";
import { LIMITS, PASS_UPLOADS, PRICES, TRIAL_DAYS, TRIAL_PHOTOS, formatMoney, n, type Currency } from "@/lib/plans";

/**
 * Homepage v6 (Dec 2026). Clean and calm, in the app's own look: white page, flat light-grey
 * panels, black Inter headings, black and grey buttons. Real people in the photos and real
 * Ancular UI on top of them. Purple is only a small status dot.
 * "/" is in pounds; Nigerian visitors get naira at /ng (see proxy.ts).
 */

const L = "/landing/v6";
const THUMBS = ["32333369", "32333364", "32333376", "32333372", "32333365", "32333377"].map((id) => `${L}/t-${id}.webp`);

const EVENTS = [
  { img: `${L}/weddings-700.webp`, t: "Weddings", d: "Every guest leaves with the photos they're in." },
  { img: `${L}/conferences-700.webp`, t: "Conferences", d: "Attendees share your event with your name on it." },
  { img: `${L}/festivals-700.webp`, t: "Festivals", d: "One QR code on the big screen for 10,000 people." },
  { img: `${L}/marathon-700.webp`, t: "Races", d: "Thousands of runners, each found in seconds." },
] as const;

function Img({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} loading="lazy" decoding="async" />;
}

export function HomeV6({ currency }: { currency: Currency }) {
  const price = PRICES[currency];
  const money = (x: number) => formatMoney(x, currency);

  return (
    <div className="lp h6">
      <MarketingHeader />

      <main>
        {/* ---------- Hero ---------- */}
        <section className="h6-wrap h6-hero">
          <div className="h6-hero-text">
            <h1 className="h6-display">
              Every guest.
              <br />
              Every photo.
            </h1>
            <p className="h6-lead">
              Guests take one selfie and get every photo they&apos;re in, the same night. Nobody sees anyone
              else&apos;s.
            </p>
            <div className="h6-ctas">
              <Link href="/signup" className="h6-btn h6-btn-ink">
                Start free
              </Link>
              <a href="mailto:hello@ancular.com?subject=Ancular%20for%20our%20events" className="h6-btn h6-btn-quiet">
                Talk to us
              </a>
            </div>
            <p className="h6-meta">No card needed · Guests don&apos;t install anything</p>
          </div>

          <div className="h6-hero-art">
            <picture>
              <source media="(min-width: 1024px)" srcSet={`${L}/selfie-guest-1400.webp`} />
              { }
              <img
                src={`${L}/selfie-guest-900.webp`}
                alt="A guest taking a selfie at an event"
                className="h6-hero-photo"
                fetchPriority="high"
              />
            </picture>
            <div className="h6-card h6-results">
              <div className="h6-row">
                <p className="h6-k">Ada&apos;s 30th birthday</p>
                <span className="h6-dot-label">
                  <i className="h6-dot" /> Matched
                </span>
              </div>
              <p className="h6-card-title">38 photos of you</p>
              <div className="h6-thumbs">
                {THUMBS.map((t) => (
                  <Img key={t} src={t} />
                ))}
              </div>
              <span className="h6-ui-btn">Save all 38</span>
            </div>
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how-it-works" className="h6-wrap h6-sec scroll-mt-24">
          <h2 className="h6-h2">Three steps. Same night.</h2>

          <div className="h6-steps">
            <article>
              <div className="h6-panel h6-step-art">
                <div className="h6-card h6-upload">
                  <div className="h6-row">
                    <p className="h6-card-sm">Uploading</p>
                    <p className="h6-k">3,032 of 4,212</p>
                  </div>
                  <div className="h6-bar">
                    <span style={{ width: "72%" }} />
                  </div>
                  <p className="h6-k">Faces found as each photo lands</p>
                </div>
              </div>
              <p className="h6-step-n">1</p>
              <h3 className="h6-h3">Upload your photos</h3>
              <p className="h6-p">From one camera or ten, during the event or after it.</p>
            </article>

            <article>
              <div className="h6-panel h6-step-art">
                <div className="h6-card h6-qr">
                  <QrMark />
                  <div>
                    <p className="h6-card-sm">Scan to find your photos</p>
                    <p className="h6-k">ancular.com/e/TOLUDAMI</p>
                  </div>
                </div>
              </div>
              <p className="h6-step-n">2</p>
              <h3 className="h6-h3">Share one link</h3>
              <p className="h6-p">On the big screen, the tables or WhatsApp. Guests join with your name on the page.</p>
            </article>

            <article>
              <div className="h6-panel h6-step-art">
                <div className="h6-card h6-match">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={THUMBS[0]} alt="" className="h6-avatar" loading="lazy" />
                  <div className="flex-1">
                    <p className="h6-card-sm">Selfie matched</p>
                    <p className="h6-k">38 of 4,212 photos</p>
                  </div>
                  <span className="h6-chip">Done</span>
                </div>
              </div>
              <p className="h6-step-n">3</p>
              <h3 className="h6-h3">Guests take one selfie</h3>
              <p className="h6-p">They see only their photos and save them in full quality, free.</p>
            </article>
          </div>
        </section>

        {/* ---------- Every kind of event ---------- */}
        <section className="h6-wrap h6-sec">
          <div className="h6-head">
            <h2 className="h6-h2">From fifty guests to fifty thousand.</h2>
            <p className="h6-sub">The bigger the crowd, the harder it is to find yourself. Ancular finds everyone.</p>
          </div>
          <div className="h6-events">
            {EVENTS.map((e) => (
              <figure key={e.t}>
                <Img src={e.img} alt={e.t} className="h6-event-img" />
                <figcaption>
                  <p className="h6-h3">{e.t}</p>
                  <p className="h6-p">{e.d}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* ---------- Big crowds ---------- */}
        <section id="crowds" className="h6-wrap h6-sec scroll-mt-24">
          <div className="h6-split">
            <div>
              <h2 className="h6-h2">Built for 15,000 guests, not 50.</h2>
              <p className="h6-sub">
                Big crowds only pay off if people join while they&apos;re still there. Ancular gives your team a plan
                for the night and shows how it&apos;s going.
              </p>
              <ul className="h6-list">
                <li>
                  <b>A guide for the night.</b> What to put on screens, a script for your MC, and print ideas.
                </li>
                <li>
                  <b>A coverage check.</b> Faces found against the crowd you expected.
                </li>
                <li>
                  <b>Join now, photos later.</b> Guests sign up on the night and get an email when photos are ready.
                </li>
                <li>
                  <b>Your brand on every page.</b> Your logo, colours and a verified badge on paid plans.
                </li>
              </ul>
            </div>

            <div className="h6-panel h6-panel-tall">
              <div className="h6-card h6-dash">
                <div className="h6-row">
                  <div>
                    <p className="h6-k">
                      Grace Studios <span className="h6-chip">Verified</span>
                    </p>
                    <p className="h6-card-title">TechFest Lagos · Day 2</p>
                  </div>
                  <span className="h6-dot-label">
                    <i className="h6-dot" /> Live
                  </span>
                </div>
                <div className="h6-stats">
                  {[
                    ["4,212", "photos uploaded"],
                    ["2,904", "guests joined"],
                    ["1,906", "found their photos"],
                    ["6,311", "photos saved"],
                  ].map(([v, l]) => (
                    <div key={l} className="h6-stat">
                      <p className="h6-stat-v">{v}</p>
                      <p className="h6-k">{l}</p>
                    </div>
                  ))}
                </div>
                <div className="h6-cover">
                  <div className="h6-row">
                    <p className="h6-card-sm">Coverage</p>
                    <p className="h6-k">2,890 faces · 3,500 expected</p>
                  </div>
                  <div className="h6-bar">
                    <span style={{ width: "83%" }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Library ---------- */}
        <section id="library" className="h6-wrap h6-sec scroll-mt-24">
          <div className="h6-split h6-split-rev">
            <div>
              <h2 className="h6-h2">Every shoot in one place.</h2>
              <p className="h6-sub">
                Keep your work in collections and albums instead of Google Drive, then add the photos you choose to
                any event. No re-uploading.
              </p>
              <p className="h6-meta">
                500 GB on Pro, 1 TB on Premium, 3 TB on Enterprise. Photos added to events don&apos;t use extra space.
              </p>
            </div>

            <div className="h6-panel h6-panel-tall">
              <div className="h6-card h6-lib">
                <p className="h6-k">Library › Tolu &amp; Dami</p>
                <p className="h6-card-title">Tolu &amp; Dami</p>
                <div className="h6-albums">
                  {[
                    ["Ceremony", "412", `${L}/weddings-700.webp`],
                    ["Reception", "1,086", `${L}/party-700.webp`],
                    ["Portraits", "164", `${L}/selfie-guest-900.webp`],
                  ].map(([name, count, img]) => (
                    <div key={name}>
                      <Img src={img} className="h6-album" />
                      <p className="h6-card-sm mt-2">{name}</p>
                      <p className="h6-k">{count} photos</p>
                    </div>
                  ))}
                </div>
                <div className="h6-lib-bar">
                  <span>24 selected</span>
                  <span className="h6-ui-btn h6-ui-btn-sm">Add to event</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Privacy ---------- */}
        <section id="privacy" className="h6-wrap h6-sec scroll-mt-24">
          <div className="h6-head">
            <h2 className="h6-h2">Private by default.</h2>
          </div>
          <div className="h6-facts">
            <div>
              <h3 className="h6-h3">Only your photos</h3>
              <p className="h6-p">Guests only ever see the photos they&apos;re in.</p>
            </div>
            <div>
              <h3 className="h6-h3">Selfies aren&apos;t kept</h3>
              <p className="h6-p">The selfie is used for the search and isn&apos;t stored, by us or by AWS.</p>
            </div>
            <div>
              <h3 className="h6-h3">Face data is deleted</h3>
              <p className="h6-p">After the event, and guests can delete theirs at any time.</p>
            </div>
            <div>
              <h3 className="h6-h3">Invite only</h3>
              <p className="h6-p">No public gallery. Approve each guest yourself if you like.</p>
            </div>
          </div>
          <p className="h6-meta mt-8">
            Read the{" "}
            <Link href="/privacy" className="h6-link">
              privacy policy
            </Link>
            .
          </p>
        </section>

        {/* ---------- Pricing ---------- */}
        <section id="pricing" className="h6-wrap h6-sec scroll-mt-24">
          <div className="h6-head">
            <h2 className="h6-h2">Hosts pay. Guests never do.</h2>
            <p className="h6-sub">
              Your first event is free for {TRIAL_DAYS} days, up to {n(TRIAL_PHOTOS)} photos.
            </p>
          </div>
          <div className="h6-prices">
            <div className="h6-price">
              <p className="h6-card-sm">Event pass</p>
              <p className="h6-price-amt">
                {money(price.pass)}
                <span> once</span>
              </p>
              <p className="h6-p">One event, up to {n(PASS_UPLOADS)} photos. No subscription.</p>
            </div>
            <div className="h6-price h6-price-hi">
              <p className="h6-card-sm">Pro</p>
              <p className="h6-price-amt">
                {money(price.pro.month)}
                <span> a month</span>
              </p>
              <p className="h6-p">
                {LIMITS.pro.eventsPerMonth} events a month, your branding, a verified badge and a 500 GB library.
              </p>
            </div>
            <div className="h6-price">
              <p className="h6-card-sm">Premium</p>
              <p className="h6-price-amt">
                {money(price.premium.month)}
                <span> a month</span>
              </p>
              <p className="h6-p">{LIMITS.premium.eventsPerMonth} events a month for busy studios, with a 1 TB library.</p>
            </div>
          </div>
          <p className="h6-meta mt-6">
            Enterprise for large organisations.{" "}
            <Link href="/pricing" className="h6-link">
              See all plans
            </Link>
          </p>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" className="h6-wrap h6-sec scroll-mt-24">
          <div className="h6-split h6-split-top">
            <div>
              <h2 className="h6-h2">Questions</h2>
              <p className="h6-sub">
                More on{" "}
                <Link href="/pricing#faq" className="h6-link">
                  pricing
                </Link>
                , or email{" "}
                <a href="mailto:hello@ancular.com" className="h6-link">
                  hello@ancular.com
                </a>
                .
              </p>
            </div>
            <FaqList items={HOME_FAQS} />
          </div>
        </section>

        {/* ---------- Closing ---------- */}
        <section className="h6-wrap h6-sec">
          <div className="h6-panel h6-close">
            <h2 className="h6-h2">Give every guest their photos tonight.</h2>
            <div className="h6-ctas">
              <Link href="/signup" className="h6-btn h6-btn-ink">
                Start free
              </Link>
              <a href="mailto:hello@ancular.com?subject=Ancular%20for%20our%20events" className="h6-btn h6-btn-white">
                Talk to us
              </a>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

/** A small decorative QR-style mark (not a real code). */
function QrMark() {
  const cells: [number, number][] = [];
  const on = (x: number, y: number) => {
    const finder = (cx: number, cy: number) =>
      x >= cx && x < cx + 7 && y >= cy && y < cy + 7 && (x === cx || x === cx + 6 || y === cy || y === cy + 6 || (x >= cx + 2 && x <= cx + 4 && y >= cy + 2 && y <= cy + 4));
    if (finder(0, 0) || finder(14, 0) || finder(0, 14)) return true;
    if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) return false;
    return ((x * 7 + y * 13 + x * y) % 5) < 2;
  };
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) if (on(x, y)) cells.push([x, y]);
  return (
    <svg viewBox="0 0 21 21" className="h6-qr-svg" aria-hidden="true" shapeRendering="crispEdges">
      <path fill="#000" d={cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("")} />
    </svg>
  );
}
