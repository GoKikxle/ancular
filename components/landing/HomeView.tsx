import Link from "next/link";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingHeader } from "@/components/landing/MarketingHeader";
import { FaqList } from "@/components/marketing/FaqList";
import { HOME_FAQS } from "@/components/marketing/faqs";
import { HeroMatch } from "@/components/landing/HeroMatch";
import { InView } from "@/components/landing/story/InView";
import { OnScreen } from "@/components/landing/story/OnScreen";
import { Pixels } from "@/components/landing/story/Pixels";
import { Ripple } from "@/components/landing/story/Ripple";
import { TableQr } from "@/components/landing/story/TableQr";
import { LIMITS, PASS_UPLOADS, PRICES, TRIAL_DAYS, TRIAL_PHOTOS, formatMoney, n, type Currency } from "@/lib/plans";

const EVENT = "Rooftop Sessions";
const M = (i: number) => `/landing/match/m${i}.webp`;

/** The phone's "found" screen: the real guest result, used in the hero and on the morning-after photo. */
function FoundScreen({ count = 8 }: { count?: number }) {
  return (
    <div className="sy-found">
      <p className="sy-found-ev">
        <span className="sy-dot" />
        {EVENT}
      </p>
      <p className="sy-found-k">Only you can see these</p>
      <p className="sy-found-h">38 photos of you</p>
      <div className="sy-found-grid">
        {Array.from({ length: count }, (_, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={M(i)} alt="" />
        ))}
        <span className="sy-found-more">+{38 - count}</span>
      </div>
      <span className="sy-found-save">Save all</span>
    </div>
  );
}

const NOTES = [
  { t: "Ava found 38 photos of herself", s: "just now" },
  { t: "Tomás saved 12 photos", s: "2 min ago" },
  { t: "214 guests have their photos", s: EVENT },
];

const EVENTS = [
  { img: "/landing/wedding-1200.webp", t: "Weddings", s: "Every table, every aunt, every dance." },
  { img: "/landing/festival-1200.webp", t: "Concerts and festivals", s: "Thousands of faces. Each one finds theirs." },
  { img: "/landing/conference-1200.webp", t: "Conferences", s: "Speakers, panels and the people in the room." },
  { img: "/landing/graduation-1200.webp", t: "Graduations", s: "The walk, the hug, the family photo." },
  { img: "/landing/rave-1200.webp", t: "Parties and club nights", s: "The photos they'll actually post." },
];

/** The homepage. "/" serves it in pounds; visitors in Nigeria get the naira copy at /ng (see proxy.ts). */
export function HomeView({ currency }: { currency: Currency }) {
  const price = PRICES[currency];
  const money = (x: number) => formatMoney(x, currency);
  return (
    <div className="lp v3 sy">
      <MarketingHeader />

      <main>
        {/* ---------- 1. Hero: the night, with the real product standing in it ---------- */}
        <section className="sy-hero" aria-labelledby="hero-h">
          <div className="sy-hero-copy">
            <h1 id="hero-h" className="sy-hero-h">
              Every guest leaves <em>with their photos.</em>
            </h1>
            <p className="sy-hero-lead">
              Guests take one selfie and get every photo they&apos;re in. Then they post them, and your event
              keeps going.
            </p>
            <div className="sy-hero-ctas">
              <Link href="/signup" className="lp-btn sy-btn-light btn-glow">
                Start free
              </Link>
              <a href="#ripple" className="lp-btn sy-btn-ghost">
                See what happens next
              </a>
            </div>
          </div>
          <div className="sy-hero-scene">
            <picture>
              <source media="(max-width: 700px)" srcSet="/landing/story/hero-m-900.webp" />
              <source media="(max-width: 1500px)" srcSet="/landing/story/hero-1400.webp" />
              { }
              <img
                src="/landing/story/hero-2400.webp"
                alt="A rooftop party at dusk above a city, with string lights and confetti"
                className="sy-hero-img"
                fetchPriority="high"
              />
            </picture>
            <div className="sy-phone sy-hero-phone" aria-hidden="true">
              <span className="sy-phone-isl" />
              <FoundScreen />
            </div>
            <ul className="sy-notes" aria-label="What guests are doing">
              {NOTES.map((x, i) => (
                <li key={i} className="sy-note-card" style={{ ["--i" as string]: i }}>
                  <span className="sy-note-ic" aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={M(i + 2)} alt="" />
                  </span>
                  <span>
                    <b>{x.t}</b>
                    <small>{x.s}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <Pixels className="sy-pix-hero" colors={["#f6f4ef", "#f6f4ef", "#ece8f7", "#dcd3f6"]} rows={5} cols={56} flip />
        </section>

        {/* ---------- 2. The moment: what a guest sees ---------- */}
        <section className="v3-wrap sy-sec" aria-labelledby="moment-h">
          <div className="sy-head sy-head-c">
            <p className="sy-eyebrow">For guests</p>
            <h2 id="moment-h" className="sy-h2">
              One selfie. <em>Every photo you&apos;re in.</em>
            </h2>
            <p className="sy-lead">
              No app, no scrolling through thousands of strangers. Ancular finds you in every photo from the night and
              shows you only those.
            </p>
          </div>
          <div className="sy-moment">
            <HeroMatch />
          </div>
          <ul className="sy-three">
            <li>
              <b>No app.</b> Works in any phone browser, from a link or a QR code.
            </li>
            <li>
              <b>Only yours.</b> Guests only see photos they&apos;re in. There&apos;s no public gallery.
            </li>
            <li>
              <b>Private.</b> The selfie goes to AWS for the search and isn&apos;t stored.
            </li>
          </ul>
        </section>

        {/* ---------- 3. The night in three parts: real UI on real-looking scenes ---------- */}
        <section className="v3-wrap sy-sec" aria-labelledby="night-h">
          <div className="sy-head">
            <p className="sy-eyebrow">For organisers</p>
            <h2 id="night-h" className="sy-h2">
              You share one link. <em>Everyone&apos;s sorted.</em>
            </h2>
          </div>
          <InView as="ol" className="sy-chapters">
            <li className="sy-chap">
              <div className="sy-chap-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/story/before-900.webp" alt="A wedding table with a card in a gold stand" loading="lazy" />
                <OnScreen
                  quad={[
                    [37.6, 58.6],
                    [48.8, 58.6],
                    [48.8, 69.4],
                    [37.6, 69.4],
                  ]}
                  w={200}
                  h={250}
                  className="sy-card-ui"
                >
                  <p className="sy-card-k">Your photos</p>
                  <TableQr url="https://ancular.com" className="sy-card-qr" />
                  <p className="sy-card-s">Scan, take a selfie</p>
                </OnScreen>
              </div>
              <p className="sy-chap-n">01 · Before</p>
              <h3 className="sy-chap-t">Put one QR code everywhere.</h3>
              <p className="sy-chap-s">
                On tables, screens, wristbands and the invite. A guide tells you where it works best and what the MC
                should say.
              </p>
            </li>
            <li className="sy-chap">
              <div className="sy-chap-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/story/during-900.webp" alt="A phone held up in a concert crowd" loading="lazy" />
                <OnScreen
                  quad={[
                    [44.6, 41.9],
                    [55.6, 41.9],
                    [55.9, 60.2],
                    [44.5, 60.2],
                  ]}
                  w={240}
                  h={500}
                  className="sy-screen-ui sy-scan-ui"
                >
                  <p className="sy-found-ev">
                    <span className="sy-dot" />
                    {EVENT}
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/landing/match/selfie.webp" alt="" className="sy-scan-face" />
                  <p className="sy-scan-t">You&apos;re in</p>
                  <p className="sy-scan-s">We&apos;ll tell you when your photos are ready.</p>
                </OnScreen>
              </div>
              <p className="sy-chap-n">02 · During</p>
              <h3 className="sy-chap-t">Guests join on the spot.</h3>
              <p className="sy-chap-s">
                While they&apos;re still in the room, not a week later in a group chat. They&apos;re told when their
                photos land.
              </p>
            </li>
            <li className="sy-chap">
              <div className="sy-chap-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/story/after-900.webp" alt="Breakfast the morning after, a phone on the table" loading="lazy" />
                <OnScreen
                  quad={[
                    [75.25, 70.99],
                    [90.08, 74.07],
                    [74.1, 86.8],
                    [59.45, 82.9],
                  ]}
                  w={300}
                  h={600}
                  className="sy-screen-ui"
                >
                  <FoundScreen />
                </OnScreen>
              </div>
              <p className="sy-chap-n">03 · After</p>
              <h3 className="sy-chap-t">Everyone wakes up to their photos.</h3>
              <p className="sy-chap-s">
                Upload once, during or after. Ancular sorts every face, and each guest gets their own set.
              </p>
            </li>
          </InView>
        </section>

        {/* ---------- 4. The ripple ---------- */}
        <div id="ripple" className="scroll-mt-20">
          <Ripple />
        </div>

        {/* ---------- 5. Everything your event needs: real UI on painted skies ---------- */}
        <section className="v3-wrap sy-sec" aria-labelledby="kit-h">
          <div className="sy-head">
            <p className="sy-eyebrow">The kit</p>
            <h2 id="kit-h" className="sy-h2">
              Everything a big night needs. <em>Nothing it doesn&apos;t.</em>
            </h2>
          </div>
          <div className="sy-bento">
            <article className="sy-tile sy-tile-wide">
              <div className="sy-tile-copy">
                <h3>Your invite, your look</h3>
                <p>Your logo, colours and cover on the invite guests open. Pro and above.</p>
              </div>
              <div className="sy-tile-art" style={{ backgroundImage: "url(/landing/story/sky-dusk.webp)" }}>
                <div className="sy-mini sy-invite">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/landing/festival-600.webp" alt="" className="sy-invite-cover" loading="lazy" />
                  <span className="sy-invite-logo">RS</span>
                  <p className="sy-invite-t">{EVENT}</p>
                  <p className="sy-invite-s">Saturday · Find the photos you&apos;re in</p>
                  <span className="sy-invite-btn">Find my photos</span>
                </div>
              </div>
            </article>
            <article className="sy-tile">
              <div className="sy-tile-copy">
                <h3>Know who&apos;s found theirs</h3>
                <p>See how many guests have joined, and whether your photos cover them.</p>
              </div>
              <div className="sy-tile-art" style={{ backgroundImage: "url(/landing/story/sky-day.webp)" }}>
                <div className="sy-mini sy-cov">
                  <p className="sy-cov-h">Good coverage</p>
                  <span className="sy-cov-bar">
                    <i />
                  </span>
                  <dl>
                    <div>
                      <dt>Guests joined</dt>
                      <dd>
                        1,240 <small>62% of expected</small>
                      </dd>
                    </div>
                    <div>
                      <dt>Faces per guest</dt>
                      <dd>3.4</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </article>
            <article className="sy-tile">
              <div className="sy-tile-copy">
                <h3>A guide for the day</h3>
                <p>What to print, what to put on screen, what the MC says, and how to brief photographers.</p>
              </div>
              <div className="sy-tile-art" style={{ backgroundImage: "url(/landing/story/sky-night.webp)" }}>
                <ul className="sy-mini sy-guide">
                  <li data-done="1">Cards on every table</li>
                  <li data-done="1">QR on the big screen</li>
                  <li data-done="1">MC reads it out</li>
                  <li>Shoot the crowd, not just the stage</li>
                </ul>
              </div>
            </article>
            <article className="sy-tile">
              <div className="sy-tile-copy">
                <h3>Verified organisers</h3>
                <p>A badge on your events, so guests know who&apos;s behind them.</p>
              </div>
              <div className="sy-tile-art" style={{ backgroundImage: "url(/landing/story/sky-day.webp)" }}>
                <div className="sy-mini sy-verified">
                  <span className="sy-av sy-av-org">RS</span>
                  <span>
                    <b>
                      {EVENT}
                      <svg className="sy-tick" viewBox="0 0 16 16" aria-hidden="true">
                        <path
                          d="M8 0l2 1.6 2.5-.2.8 2.4 2.1 1.4-.8 2.4.8 2.4-2.1 1.4-.8 2.4-2.5-.2L8 16l-2-1.6-2.5.2-.8-2.4L.6 10.8l.8-2.4-.8-2.4 2.1-1.4.8-2.4 2.5.2z"
                          fill="#7b55ea"
                        />
                        <path d="M4.8 8.2l2.1 2.1 4.3-4.5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
                      </svg>
                    </b>
                    <small>Verified organiser</small>
                  </span>
                </div>
              </div>
            </article>
            <article className="sy-tile">
              <div className="sy-tile-copy">
                <h3>Every event, kept</h3>
                <p>A photo library that keeps every event in one place. Pro and above.</p>
              </div>
              <div className="sy-tile-art" style={{ backgroundImage: "url(/landing/story/sky-night.webp)" }}>
                <ul className="sy-mini sy-lib">
                  {[
                    [EVENT, "4,212 photos", "/landing/festival-600.webp"],
                    ["Ana & Leo's wedding", "1,980 photos", "/landing/wedding-600.webp"],
                    ["Product Summit", "6,045 photos", "/landing/conference-600.webp"],
                  ].map(([t, s, img]) => (
                    <li key={t}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img} alt="" loading="lazy" />
                      <span>
                        <b>{t}</b>
                        <small>{s}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </div>
        </section>

        {/* ---------- 6. The nights it's for ---------- */}
        <section className="sy-sec" aria-labelledby="for-h">
          <div className="v3-wrap">
            <div className="sy-head">
              <p className="sy-eyebrow">Anywhere people gather</p>
              <h2 id="for-h" className="sy-h2">
                Built for the nights <em>people talk about.</em>
              </h2>
            </div>
          </div>
          <ul className="sy-events">
            {EVENTS.map((e) => (
              <li key={e.t} className="sy-event">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.img} alt="" loading="lazy" />
                <span>
                  <b>{e.t}</b>
                  <small>{e.s}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- 7. Trust ---------- */}
        <section className="v3-wrap sy-sec" aria-labelledby="trust-h">
          <div className="sy-trust">
            <h2 id="trust-h" className="sy-h2">
              Private <em>by design.</em>
            </h2>
            <ul>
              <li>Guests only ever see photos they&apos;re in.</li>
              <li>Face matching only runs if the guest agrees to it.</li>
              <li>The selfie goes to AWS for the search and isn&apos;t stored.</li>
              <li>Events are invite only. Organisers can approve each guest.</li>
            </ul>
          </div>
        </section>

        {/* ---------- 8. Pricing ---------- */}
        <section className="v3-wrap sy-sec" aria-labelledby="price-h">
          <div className="v3-card v3-price">
            <div>
              <h2 id="price-h" className="v3-h3">
                Start free. Pay per event or by the month.
              </h2>
              <p className="v3-small mt-4">Hosts pay for the event. Guests never pay.</p>
              <div className="mt-8 flex flex-wrap gap-2">
                <Link href="/signup" className="lp-btn lp-btn-ink">
                  Start free
                </Link>
                <Link href="/pricing" className="lp-btn lp-btn-quiet">
                  See pricing
                </Link>
              </div>
            </div>
            <ul className="v3-price-points">
              <li>
                <strong>Free trial</strong> · {TRIAL_DAYS} days, one event, up to {n(TRIAL_PHOTOS)} photos
              </li>
              <li>
                <strong>Event pass</strong> · {money(price.pass)} once, up to {n(PASS_UPLOADS)} photos
              </li>
              <li>
                <strong>Pro</strong> · {money(price.pro.month)} a month, {LIMITS.pro.eventsPerMonth} events a month
              </li>
              <li>
                <strong>Premium</strong> · {money(price.premium.month)} a month, for studios
              </li>
              <li>
                <strong>Enterprise</strong> · custom pricing for large organisations
              </li>
            </ul>
          </div>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" className="v3-wrap sy-sec scroll-mt-24">
          <div className="v3-split v3-split-top">
            <div>
              <h2 className="v3-h2">Questions</h2>
              <p className="v3-small mt-5">
                More in{" "}
                <Link href="/pricing#faq" className="font-medium text-ink underline underline-offset-4">
                  pricing
                </Link>
                , or email{" "}
                <a href="mailto:hello@ancular.com" className="font-medium text-ink underline underline-offset-4">
                  hello@ancular.com
                </a>
                .
              </p>
            </div>
            <FaqList items={HOME_FAQS} />
          </div>
        </section>

        {/* ---------- 9. Last call, over the city at night ---------- */}
        <section className="sy-close" aria-labelledby="close-h">
          <Pixels className="sy-pix-close" colors={["#f6f4ef", "#f6f4ef", "#ece8f7", "#dcd3f6"]} rows={5} cols={56} />
          <picture>
            <source media="(max-width: 900px)" srcSet="/landing/story/night-1200.webp" />
            { }
            <img src="/landing/story/night-2400.webp" alt="" className="sy-close-img" loading="lazy" />
          </picture>
          <div className="sy-close-copy">
            <h2 id="close-h" className="sy-close-h">
              Your next event <em>deserves to be seen.</em>
            </h2>
            <div className="sy-hero-ctas sy-close-ctas">
              <Link href="/signup" className="lp-btn sy-btn-light btn-glow">
                Start free
              </Link>
              <a href="mailto:hello@ancular.com?subject=Ancular%20for%20our%20events" className="lp-btn sy-btn-ghost">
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
