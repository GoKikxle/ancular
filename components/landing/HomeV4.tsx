import Link from "next/link";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingHeader } from "@/components/landing/MarketingHeader";
import { ProductTabs } from "@/components/landing/ProductTabs";
import { FaqList } from "@/components/marketing/FaqList";
import { HOME_FAQS } from "@/components/marketing/faqs";
import { LIMITS, PASS_UPLOADS, PRICES, TRIAL_DAYS, TRIAL_PHOTOS, formatMoney, n, type Currency } from "@/lib/plans";

/**
 * Homepage, v4 (Dec 2026). Product-led: real event photography with Ancular's own UI
 * laid over it, light type on paper, and the product shown working rather than drawn.
 * "/" is in pounds; Nigerian visitors get naira at /ng (see proxy.ts).
 */
export function HomeV4({ currency }: { currency: Currency }) {
  const price = PRICES[currency];
  const money = (x: number) => formatMoney(x, currency);

  return (
    <div className="lp h4">
      <MarketingHeader />

      <main>
        {/* ---------- Hero ---------- */}
        <section className="h4-wrap h4-hero">
          <h1 className="h4-display">
            Every guest finds
            <br /> their photos.
          </h1>
          <p className="h4-lead">
            One selfie, and each guest sees every photo they&apos;re in, and nobody else&apos;s. Upload once,
            share one link, and your whole crowd has their memories the same night.
          </p>
          <div className="h4-ctas">
            <Link href="/signup" className="h4-btn h4-btn-ink">
              Start free
            </Link>
            <a href="mailto:hello@ancular.com?subject=Ancular%20for%20our%20events" className="h4-btn h4-btn-line">
              Talk to us
            </a>
          </div>

          <figure className="h4-stage">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/uc/weddings-1400.webp" alt="Guests filming a couple's first dance at a wedding reception" />
            <div className="h4-feed" aria-hidden="true">
              <div className="h4-note" style={{ animationDelay: "0.4s" }}>
                <span className="h4-note-dot" />
                <div>
                  <p className="h4-note-t">Ada took a selfie</p>
                  <p className="h4-note-s">Tolu &amp; Dami&apos;s wedding</p>
                </div>
                <time>9:41 PM</time>
              </div>
              <div className="h4-note" style={{ animationDelay: "1.4s" }}>
                <span className="h4-note-dot h4-note-dot-purple" />
                <div>
                  <p className="h4-note-t">38 photos of you</p>
                  <p className="h4-note-s">Found in 4,212 photos</p>
                </div>
                <time>9:41 PM</time>
              </div>
              <div className="h4-note" style={{ animationDelay: "2.4s" }}>
                <span className="h4-note-dot h4-note-dot-green" />
                <div>
                  <p className="h4-note-t">Saved to Ada&apos;s phone</p>
                  <p className="h4-note-s">Full quality, free</p>
                </div>
                <time>9:42 PM</time>
              </div>
            </div>
          </figure>
        </section>

        {/* ---------- Points ---------- */}
        <section className="h4-wrap h4-sec h4-points">
          <p>
            <strong>Only your photos —</strong> guests never scroll through strangers, and nobody sees a public
            gallery.
          </p>
          <p>
            <strong>Ready the same night —</strong> faces are found as each photo is uploaded, so guests can search
            before they&apos;ve left the venue.
          </p>
          <p>
            <strong>Nothing to install —</strong> one link or QR code, a free account and a selfie, on any phone.
          </p>
        </section>

        {/* ---------- Product ---------- */}
        <section id="product" className="h4-wrap h4-sec scroll-mt-24">
          <div className="h4-head">
            <h2 className="h4-h2">One place for the photos, the guests and the hand-off.</h2>
            <p className="h4-sub">What your guests see, what you see, and where your shoots live.</p>
          </div>
          <ProductTabs />
        </section>

        {/* ---------- Big crowds ---------- */}
        <section id="crowds" className="h4-band scroll-mt-24">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/v3/30215324.webp" alt="" className="h4-band-bg" />
          <div className="h4-wrap h4-band-in">
            <p className="h4-eyebrow">Festivals, conferences, block parties</p>
            <h2 className="h4-h2 h4-band-h">10,000 guests. One QR code on the big screen.</h2>
            <p className="h4-band-lead">
              Big crowds only work if people join while they&apos;re still there. Ancular gives you everything to get
              them in on the night.
            </p>
            <div className="h4-band-grid">
              <div>
                <p className="h4-band-t">A guide for the night</p>
                <p className="h4-band-p">
                  What to put on the screens, what your MC should say, and print ideas from hand fans to seat cards.
                </p>
              </div>
              <div>
                <p className="h4-band-t">Know you&apos;ve shot enough</p>
                <p className="h4-band-p">
                  A live coverage gauge compares faces found to the crowd you expected, so there are no blind spots.
                </p>
              </div>
              <div>
                <p className="h4-band-t">Join now, photos later</p>
                <p className="h4-band-p">
                  Guests can sign up during the event and get an email the moment their photos are ready.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how-it-works" className="h4-wrap h4-sec scroll-mt-24">
          <div className="h4-head">
            <h2 className="h4-h2">Live in three steps.</h2>
          </div>
          <ol className="h4-steps">
            <li className="h4-step">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/v3/16313530.webp" alt="" />
              <div className="h4-step-cap">
                <span className="h4-step-n">1</span>
                <div>
                  <p className="h4-step-t">Upload</p>
                  <p className="h4-step-p">Add photos as they come in, over one day or several.</p>
                </div>
              </div>
            </li>
            <li className="h4-step">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/v3/38446275.webp" alt="" />
              <div className="h4-step-cap">
                <span className="h4-step-n">2</span>
                <div>
                  <p className="h4-step-t">Share one link</p>
                  <p className="h4-step-p">On the screens, the programme or your WhatsApp group.</p>
                </div>
              </div>
            </li>
            <li className="h4-step">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/landing/steps/selfie.webp" alt="" />
              <div className="h4-step-cap">
                <span className="h4-step-n">3</span>
                <div>
                  <p className="h4-step-t">Guests take a selfie</p>
                  <p className="h4-step-p">And see every photo they&apos;re in, on their own phone.</p>
                </div>
              </div>
            </li>
          </ol>
        </section>

        {/* ---------- Privacy ---------- */}
        <section id="privacy" className="h4-wrap h4-sec scroll-mt-24">
          <div className="h4-split">
            <h2 className="h4-h2">Private by default, not by setting.</h2>
            <ul className="h4-list">
              <li>Events are invite-only. You can approve every guest yourself.</li>
              <li>Guests only ever see photos they&apos;re in.</li>
              <li>A selfie is used for the search and never stored.</li>
              <li>Face data is deleted after the event, and anyone can delete theirs sooner.</li>
              <li>Verified badges for checked organisers, so guests know who they&apos;re trusting.</li>
            </ul>
          </div>
        </section>

        {/* ---------- Pricing ---------- */}
        <section id="pricing" className="h4-wrap h4-sec scroll-mt-24">
          <div className="h4-head">
            <h2 className="h4-h2">Hosts pay for the event. Guests never pay.</h2>
            <p className="h4-sub">
              Your first event is free for {TRIAL_DAYS} days, up to {n(TRIAL_PHOTOS)} photos. No card needed.
            </p>
          </div>
          <div className="h4-prices">
            <div className="h4-price">
              <p className="h4-price-name">Event pass</p>
              <p className="h4-price-amt">
                {money(price.pass)}
                <span> once</span>
              </p>
              <p className="h4-price-p">One event, up to {n(PASS_UPLOADS)} photos. No subscription.</p>
            </div>
            <div className="h4-price h4-price-hi">
              <p className="h4-price-name">Pro</p>
              <p className="h4-price-amt">
                {money(price.pro.month)}
                <span> a month</span>
              </p>
              <p className="h4-price-p">
                {LIMITS.pro.eventsPerMonth} events a month, your branding and verified badge, and a 500 GB photo
                library.
              </p>
            </div>
            <div className="h4-price">
              <p className="h4-price-name">Premium</p>
              <p className="h4-price-amt">
                {money(price.premium.month)}
                <span> a month</span>
              </p>
              <p className="h4-price-p">
                {LIMITS.premium.eventsPerMonth} events a month for busy studios, with a 1 TB photo library.
              </p>
            </div>
          </div>
          <p className="h4-sub mt-6">
            Enterprise for large organisations, with custom limits and invoiced billing.{" "}
            <Link href="/pricing" className="h4-link">
              See all plans
            </Link>
          </p>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" className="h4-wrap h4-sec scroll-mt-24">
          <div className="h4-split">
            <div>
              <h2 className="h4-h2">Questions</h2>
              <p className="h4-sub mt-4">
                More in{" "}
                <Link href="/pricing#faq" className="h4-link">
                  pricing
                </Link>
                , or email{" "}
                <a href="mailto:hello@ancular.com" className="h4-link">
                  hello@ancular.com
                </a>
                .
              </p>
            </div>
            <FaqList items={HOME_FAQS} />
          </div>
        </section>

        {/* ---------- Closing ---------- */}
        <section className="h4-wrap h4-close">
          <h2 className="h4-display h4-display-sm">Give every guest their photos.</h2>
          <div className="h4-ctas">
            <Link href="/signup" className="h4-btn h4-btn-ink">
              Start free
            </Link>
            <a href="mailto:hello@ancular.com?subject=Ancular%20for%20our%20events" className="h4-btn h4-btn-line">
              Talk to us
            </a>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
