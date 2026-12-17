import Link from "next/link";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingHeader } from "@/components/landing/MarketingHeader";
import { FaqList } from "@/components/marketing/FaqList";
import { HOME_FAQS } from "@/components/marketing/faqs";
import { CircleField } from "@/components/landing/CircleField";
import { BlurWords, EventStory, FaqAsk, MorningAfter, StudioBento } from "@/components/landing/HomeStories";
import {
  IconApprove,
  IconAsk,
  IconBin,
  IconBrand,
  IconCard,
  IconEye,
  IconFaceScan,
  IconGift,
  IconLive,
  IconLock,
  IconNoCamera,
  IconPeople,
  IconPhone,
  IconPhotos,
  IconQr,
  IconSend,
  IconShare,
  IconTicket,
  IconUpload,
  IconVerified,
} from "@/components/landing/icons";
import { Count, HeroCursor, MotionRoot, Words } from "@/components/landing/motion";
import { LIMITS, PASS_UPLOADS, PRICES, TRIAL_DAYS, TRIAL_PHOTOS, formatMoney, n, type Currency } from "@/lib/plans";

/**
 * Homepage v5 (Dec 2026). One story: the photos from your event become the marketing for
 * your event. Serif headlines on paper, Ancular's own UI laid on the pattern library
 * (painted skies, flows, surfaces, stipple), and real photos only where a guest would see them.
 * "/" is in pounds; Nigerian visitors get naira at /ng (see proxy.ts).
 */

const V6 = "/landing/v6";
const HERO_THUMBS = ["tf-1", "tf-2", "tf-3", "tf-4"].map((n) => `/landing/v6/${n}.webp`);
const THUMBS = ["/landing/hero/32333369.webp", "/landing/hero/32333364.webp", "/landing/hero/32333376.webp", "/landing/hero/32333372.webp"];

function Check() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="#ededed" />
      <path d="m4.8 8.2 2.1 2.1 4.3-4.6" fill="none" stroke="#000" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HomeV5({ currency }: { currency: Currency }) {
  const price = PRICES[currency];
  const money = (x: number) => formatMoney(x, currency);

  return (
    <div className="lp h5">
      <MarketingHeader />

      <main>
        {/* ---------- Hero ---------- */}
        <section className="h5-hero">
          <div className="h5-wrap h5-hero-text">
            <h1 className="h5-display">
              Every guest. Every photo.
              <br /> Delivered privately.
            </h1>
            <p className="h5-lead">
              Every guest gets their photos the same night. They post them, and tag you.
            </p>
            <div className="h5-ctas">
              <Link href="/signup" className="h5-btn h5-btn-ink">
                Start free
              </Link>
              <a href="mailto:hello@ancular.com?subject=Ancular%20for%20our%20events" className="h5-btn h5-btn-line">
                Talk to us
              </a>
            </div>
            <ul className="h5-ticks">
              <li>
                <Check /> No card needed
              </li>
              <li>
                <Check /> Guests don&apos;t install anything
              </li>
              <li>
                <Check /> Ready the same night
              </li>
            </ul>
          </div>

          <div className="h5-wrap">
            <div className="h5-canvas h5-canvas-hero grad grad-sky">
              <div className="h5-hero-ui" data-loop="9000">
                <div className="h5-card h5-invite h5-rise" style={{ animationDelay: ".15s" }}>
                  <p className="h5-k">
                    Grace Studios <span className="h5-chip">Verified</span>
                  </p>
                  <p className="h5-card-title">Futurr Tech Fest</p>
                  <p className="h5-k">Thu 12 Mar · ExCeL London</p>
                  <span className="h5-ui-btn">Find my photos</span>
                </div>
                <div className="h5-card h5-result h5-rise" style={{ animationDelay: "1.7s" }}>
                  <p className="h5-k">Your photos</p>
                  <p className="h5-card-title">38 photos of you</p>
                  <div className="h5-thumbs">
                    {HERO_THUMBS.map((t) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={t} src={t} alt="" />
                    ))}
                  </div>
                  <span className="h5-ui-btn">Save all 38</span>
                </div>
                <div className="h5-card h5-toast h5-rise h5-toast-in" style={{ animationDelay: "3.3s" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="h5-toast-av" src="/landing/hero/selfie.webp" alt="" />
                  <div>
                    <p className="h5-toast-t">Ada shared 6 photos</p>
                    <p className="h5-k">Tagged @futurrtechfest · 9:48 PM</p>
                  </div>
                </div>
                <HeroCursor />
              </div>
            </div>
          </div>
        </section>

        {/* ---------- The gap ---------- */}
        <section className="h5-wrap h5-sec h5-center">
          <p className="h5-eyebrow" data-m>The gap</p>
          <h2 className="h5-h2" data-m>
            Thousands of great photos.
            <br /> Almost none of them seen.
          </h2>
          <p className="h5-sub h5-sub-words">
            <Words text="A gallery link goes out a week later. Guests won't scroll through 4,000 photos to find the six they're in, so they never post them, and the best marketing your event produced sits in a folder." />
          </p>
        </section>

        <MorningAfter />

        {/* ---------- The loop ---------- */}
        <section id="how-it-works" className="h5-wrap h5-sec scroll-mt-24">
          <div className="h5-center" data-m>
            <p className="h5-eyebrow">How it works</p>
            <h2 className="h5-h2">From the shutter to their feed, in one night.</h2>
          </div>

          <div className="h5-steps">
            <article className="h5-step" data-m>
              <div className="h5-canvas h5-canvas-step" data-loop="7000">
                <div className="h5-card h5-upload">
                  <div className="flex items-baseline justify-between">
                    <p className="h5-card-sm">Uploading · Main stage</p>
                    <p className="h5-k">
                      <Count to={4212} ms={1800} /> photos
                    </p>
                  </div>
                  <div className="h5-bar">
                    <span style={{ width: "72%" }} />
                  </div>
                  <p className="h5-k">Faces found as each photo lands</p>
                </div>
              </div>
              <div className="h5-step-body">
                <h3 className="h5-h3 h5-ic-t">
                  <IconUpload />
                  Upload as you shoot
                </h3>
                <p className="h5-p">
                  Your photographers upload through the night, from one camera or ten. Every face is found as each
                  photo arrives.
                </p>
              </div>
            </article>

            <article className="h5-step" data-m>
              <div className="h5-canvas h5-canvas-step" data-loop="7000">
                <div className="h5-card h5-qr">
                  <svg viewBox="0 0 25 25" className="h5-qr-svg" aria-hidden="true" shapeRendering="crispEdges"><path fill="#16141a" d="M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM8 0h1v1h-1zM11 0h1v1h-1zM14 0h1v1h-1zM18 0h1v1h-1zM19 0h1v1h-1zM20 0h1v1h-1zM21 0h1v1h-1zM22 0h1v1h-1zM23 0h1v1h-1zM24 0h1v1h-1zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM9 1h1v1h-1zM10 1h1v1h-1zM16 1h1v1h-1zM18 1h1v1h-1zM24 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM8 2h1v1h-1zM10 2h1v1h-1zM11 2h1v1h-1zM12 2h1v1h-1zM13 2h1v1h-1zM14 2h1v1h-1zM16 2h1v1h-1zM18 2h1v1h-1zM20 2h1v1h-1zM21 2h1v1h-1zM22 2h1v1h-1zM24 2h1v1h-1zM0 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM11 3h1v1h-1zM13 3h1v1h-1zM16 3h1v1h-1zM18 3h1v1h-1zM20 3h1v1h-1zM21 3h1v1h-1zM22 3h1v1h-1zM24 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM8 4h1v1h-1zM10 4h1v1h-1zM11 4h1v1h-1zM13 4h1v1h-1zM14 4h1v1h-1zM16 4h1v1h-1zM18 4h1v1h-1zM20 4h1v1h-1zM21 4h1v1h-1zM22 4h1v1h-1zM24 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM11 5h1v1h-1zM12 5h1v1h-1zM14 5h1v1h-1zM16 5h1v1h-1zM18 5h1v1h-1zM24 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM19 6h1v1h-1zM20 6h1v1h-1zM21 6h1v1h-1zM22 6h1v1h-1zM23 6h1v1h-1zM24 6h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1zM13 7h1v1h-1zM15 7h1v1h-1zM16 7h1v1h-1zM0 8h1v1h-1zM3 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM12 8h1v1h-1zM13 8h1v1h-1zM16 8h1v1h-1zM17 8h1v1h-1zM20 8h1v1h-1zM22 8h1v1h-1zM23 8h1v1h-1zM24 8h1v1h-1zM0 9h1v1h-1zM1 9h1v1h-1zM2 9h1v1h-1zM7 9h1v1h-1zM10 9h1v1h-1zM11 9h1v1h-1zM12 9h1v1h-1zM13 9h1v1h-1zM14 9h1v1h-1zM15 9h1v1h-1zM16 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM21 9h1v1h-1zM22 9h1v1h-1zM23 9h1v1h-1zM0 10h1v1h-1zM1 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM10 10h1v1h-1zM13 10h1v1h-1zM15 10h1v1h-1zM19 10h1v1h-1zM20 10h1v1h-1zM21 10h1v1h-1zM24 10h1v1h-1zM3 11h1v1h-1zM4 11h1v1h-1zM8 11h1v1h-1zM9 11h1v1h-1zM13 11h1v1h-1zM15 11h1v1h-1zM16 11h1v1h-1zM17 11h1v1h-1zM21 11h1v1h-1zM22 11h1v1h-1zM23 11h1v1h-1zM24 11h1v1h-1zM0 12h1v1h-1zM1 12h1v1h-1zM3 12h1v1h-1zM4 12h1v1h-1zM6 12h1v1h-1zM12 12h1v1h-1zM13 12h1v1h-1zM15 12h1v1h-1zM18 12h1v1h-1zM19 12h1v1h-1zM24 12h1v1h-1zM0 13h1v1h-1zM2 13h1v1h-1zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM10 13h1v1h-1zM13 13h1v1h-1zM14 13h1v1h-1zM15 13h1v1h-1zM16 13h1v1h-1zM20 13h1v1h-1zM23 13h1v1h-1zM0 14h1v1h-1zM1 14h1v1h-1zM2 14h1v1h-1zM3 14h1v1h-1zM5 14h1v1h-1zM6 14h1v1h-1zM7 14h1v1h-1zM9 14h1v1h-1zM11 14h1v1h-1zM12 14h1v1h-1zM13 14h1v1h-1zM15 14h1v1h-1zM18 14h1v1h-1zM20 14h1v1h-1zM21 14h1v1h-1zM22 14h1v1h-1zM23 14h1v1h-1zM24 14h1v1h-1zM0 15h1v1h-1zM5 15h1v1h-1zM7 15h1v1h-1zM10 15h1v1h-1zM11 15h1v1h-1zM16 15h1v1h-1zM17 15h1v1h-1zM19 15h1v1h-1zM21 15h1v1h-1zM22 15h1v1h-1zM24 15h1v1h-1zM0 16h1v1h-1zM2 16h1v1h-1zM3 16h1v1h-1zM4 16h1v1h-1zM5 16h1v1h-1zM6 16h1v1h-1zM7 16h1v1h-1zM8 16h1v1h-1zM9 16h1v1h-1zM10 16h1v1h-1zM14 16h1v1h-1zM15 16h1v1h-1zM16 16h1v1h-1zM17 16h1v1h-1zM18 16h1v1h-1zM19 16h1v1h-1zM20 16h1v1h-1zM22 16h1v1h-1zM23 16h1v1h-1zM8 17h1v1h-1zM9 17h1v1h-1zM10 17h1v1h-1zM11 17h1v1h-1zM12 17h1v1h-1zM13 17h1v1h-1zM14 17h1v1h-1zM16 17h1v1h-1zM20 17h1v1h-1zM22 17h1v1h-1zM23 17h1v1h-1zM0 18h1v1h-1zM1 18h1v1h-1zM2 18h1v1h-1zM3 18h1v1h-1zM4 18h1v1h-1zM5 18h1v1h-1zM6 18h1v1h-1zM8 18h1v1h-1zM11 18h1v1h-1zM16 18h1v1h-1zM18 18h1v1h-1zM20 18h1v1h-1zM24 18h1v1h-1zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h1v1h-1zM9 19h1v1h-1zM10 19h1v1h-1zM12 19h1v1h-1zM14 19h1v1h-1zM15 19h1v1h-1zM16 19h1v1h-1zM20 19h1v1h-1zM23 19h1v1h-1zM0 20h1v1h-1zM2 20h1v1h-1zM3 20h1v1h-1zM4 20h1v1h-1zM6 20h1v1h-1zM8 20h1v1h-1zM10 20h1v1h-1zM12 20h1v1h-1zM13 20h1v1h-1zM14 20h1v1h-1zM15 20h1v1h-1zM16 20h1v1h-1zM17 20h1v1h-1zM18 20h1v1h-1zM19 20h1v1h-1zM20 20h1v1h-1zM24 20h1v1h-1zM0 21h1v1h-1zM2 21h1v1h-1zM3 21h1v1h-1zM4 21h1v1h-1zM6 21h1v1h-1zM8 21h1v1h-1zM9 21h1v1h-1zM14 21h1v1h-1zM16 21h1v1h-1zM17 21h1v1h-1zM18 21h1v1h-1zM23 21h1v1h-1zM24 21h1v1h-1zM0 22h1v1h-1zM2 22h1v1h-1zM3 22h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM9 22h1v1h-1zM12 22h1v1h-1zM14 22h1v1h-1zM16 22h1v1h-1zM20 22h1v1h-1zM21 22h1v1h-1zM22 22h1v1h-1zM23 22h1v1h-1zM24 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM9 23h1v1h-1zM14 23h1v1h-1zM18 23h1v1h-1zM19 23h1v1h-1zM20 23h1v1h-1zM22 23h1v1h-1zM23 23h1v1h-1zM24 23h1v1h-1zM0 24h1v1h-1zM1 24h1v1h-1zM2 24h1v1h-1zM3 24h1v1h-1zM4 24h1v1h-1zM5 24h1v1h-1zM6 24h1v1h-1zM8 24h1v1h-1zM13 24h1v1h-1zM14 24h1v1h-1zM16 24h1v1h-1zM18 24h1v1h-1zM21 24h1v1h-1zM24 24h1v1h-1z" /></svg>
                  <div>
                    <p className="h5-card-sm">Scan to find your photos</p>
                    <p className="h5-k">On the screens, seats and programme</p>
                  </div>
                </div>
              </div>
              <div className="h5-step-body">
                <h3 className="h5-h3 h5-ic-t">
                  <IconQr />
                  Share one link
                </h3>
                <p className="h5-p">
                  Put the QR code on the big screen and the seat cards. Guests join while they&apos;re still in the
                  room, with your name on the page.
                </p>
              </div>
            </article>

            <article className="h5-step" data-m>
              <div className="h5-canvas h5-canvas-step" data-loop="7000">
                <div className="h5-card h5-match">
                  <div className="h5-match-face" aria-hidden="true">
                    <i className="h5-scan" />
                  </div>
                  <div className="flex-1">
                    <p className="h5-card-sm">Selfie matched</p>
                    <p className="h5-k">38 of 4,212 photos</p>
                  </div>
                  <span className="h5-chip h5-chip-green">Done</span>
                </div>
              </div>
              <div className="h5-step-body">
                <h3 className="h5-h3 h5-ic-t">
                  <IconFaceScan />
                  Guests take one selfie
                </h3>
                <p className="h5-p">
                  And see only the photos they&apos;re in. Nobody scrolls through strangers, and nobody else sees
                  theirs.
                </p>
              </div>
            </article>

            <article className="h5-step" data-m>
              <div className="h5-canvas h5-canvas-step" data-loop="7000">
                <div className="h5-card h5-shares">
                  {[
                    ["Amaka", "saved 12"],
                    ["Tobi", "shared 4"],
                    ["Ruth", "saved 21"],
                  ].map(([who, what]) => (
                    <div key={who} className="h5-share-row">
                      <span className="h5-avatar">{who[0]}</span>
                      <span className="flex-1 text-[13.5px]">
                        <b className="font-semibold">{who}</b> {what}
                      </span>
                      <span className="h5-k">now</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="h5-step-body">
                <h3 className="h5-h3 h5-ic-t">
                  <IconShare />
                  They post it for you
                </h3>
                <p className="h5-p">
                  Full-quality photos, saved and shared the same night. Every post is your event, seen by people who
                  weren&apos;t there.
                </p>
              </div>
            </article>
          </div>
        </section>

        <EventStory />

        {/* ---------- The ripple ---------- */}
        <section id="ripple" className="h5-wrap h5-sec scroll-mt-24">
          <div className="h5-center" data-m>
            <p className="h5-eyebrow">The ripple effect</p>
            <h2 className="h5-h2">One night out. Weeks of people talking about it.</h2>
            <p className="h5-sub">
              Every guest who finds their photos becomes a post. Every post starts a conversation with people who
              weren&apos;t there. That&apos;s the fear of missing out that sells your next event, and you didn&apos;t
              pay for a single impression.
            </p>
          </div>

          <div className="h5-ripple" data-m data-loop="10000">
            <div className="h5-ripple-grid">
              <div className="h5-card h5-post" style={{ gridArea: "a" }}>
                <div className="h5-post-head">
                  <span className="h5-avatar h5-av-1">A</span>
                  <div>
                    <p className="h5-card-sm">Ada O.</p>
                    <p className="h5-k">@ada.o · 11:02 PM</p>
                  </div>
                </div>
                <p className="h5-post-body">
                  found 38 photos of me before I even got home 😭 @foreverlandrave you lot are not serious
                </p>
                <div className="h5-post-imgs">
                  {THUMBS.slice(0, 3).map((t) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={t} src={t} alt="" />
                  ))}
                </div>
                <p className="h5-post-meta">
                  <span>♥ 1.2k</span>
                  <span>↻ 214</span>
                  <span>💬 86</span>
                </p>
              </div>

              <div className="h5-card h5-reply" style={{ gridArea: "b" }}>
                <span className="h5-avatar h5-av-2">T</span>
                <div>
                  <p className="h5-k">
                    <b className="text-[#1e1e1e]">Tobi K.</b> replied
                  </p>
                  <p className="h5-reply-t">wait how did you get them already??</p>
                </div>
              </div>

              <div className="h5-card h5-core" style={{ gridArea: "c" }}>
                <p className="h5-k">Foreverland Rave 2026</p>
                <p className="h5-card-title">
                  <Count to={2904} ms={1600} /> guests found their photos
                </p>
                <p className="h5-k">The night of the event</p>
              </div>

              <div className="h5-card h5-reply" style={{ gridArea: "d" }}>
                <span className="h5-avatar h5-av-3">R</span>
                <div>
                  <p className="h5-k">
                    <b className="text-[#1e1e1e]">Ruth A.</b> replied
                  </p>
                  <p className="h5-reply-t">not missing the next one. when do tickets drop?</p>
                </div>
              </div>

              <div className="h5-card h5-story" style={{ gridArea: "e" }}>
                <div className="h5-story-ring">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={THUMBS[3]} alt="" />
                </div>
                <div>
                  <p className="h5-card-sm">Shared to stories</p>
                  <p className="h5-k">6 photos · seen by 2.3k</p>
                </div>
              </div>

              <div className="h5-card h5-sale" style={{ gridArea: "f" }}>
                <p className="h5-k h5-k-light">Next event · Foreverland Rave 2027</p>
                <p className="h5-card-title">Early-bird tickets gone in 3 days</p>
                <div className="h5-bar h5-bar-light">
                  <span style={{ width: "100%" }} />
                </div>
                <p className="h5-k h5-k-light">Sold out</p>
              </div>
            </div>
          </div>

          <ol className="h5-chain" data-m="kids" data-step="140">
            <li>
              <p className="h5-h3 h5-ic-t">
                <IconPhotos />
                Photos delivered
              </p>
              <p className="h5-p">Every guest has their own photos the same night.</p>
            </li>
            <li>
              <p className="h5-h3 h5-ic-t">
                <IconSend />
                Guests post
              </p>
              <p className="h5-p">The best photos of their night, tagged with your event.</p>
            </li>
            <li>
              <p className="h5-h3 h5-ic-t">
                <IconAsk />
                Friends ask
              </p>
              <p className="h5-p">Replies, shares and &ldquo;next time I&apos;m coming&rdquo;.</p>
            </li>
            <li>
              <p className="h5-h3 h5-ic-t">
                <IconTicket />
                Your next event sells
              </p>
              <p className="h5-p">The fear of missing out turns into ticket sales and sign-ups.</p>
            </li>
          </ol>
        </section>

        {/* ---------- For brands: results ---------- */}
        <section className="h5-wrap h5-sec">
          <div className="h5-split">
            <div data-m>
              <p className="h5-eyebrow">For brands and organisers</p>
              <h2 className="h5-h2 h5-left">Know what your event actually reached.</h2>
              <p className="h5-sub h5-left">
                See how many guests joined, found their photos and saved them, live while the event is on. Your logo,
                colours and a verified badge on every guest page, so the credit comes back to you.
              </p>
              <ul className="h5-list">
                <li className="h5-li-ic">
                  <IconLive />
                  <span>Live numbers for uploads, guests, matches and saves</span>
                </li>
                <li className="h5-li-ic">
                  <IconBrand />
                  <span>Your brand on the invite and every guest&apos;s album</span>
                </li>
                <li className="h5-li-ic">
                  <IconVerified />
                  <span>Verified organiser badge, so guests trust the link</span>
                </li>
                <li className="h5-li-ic">
                  <IconApprove />
                  <span>Approve guests yourself for private events</span>
                </li>
              </ul>
            </div>
            <div className="h5-canvas h5-canvas-tall grad grad-sage" data-m data-loop="6000" data-loop-soft>
              <div className="h5-card h5-dash">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="h5-k">
                      Grace Studios <span className="h5-chip">Verified</span>
                    </p>
                    <p className="h5-card-title">Futurr Tech Fest · Day 2</p>
                  </div>
                  <span className="h5-chip h5-chip-green h5-live">Live</span>
                </div>
                <div className="h5-stats">
                  {(
                    [
                      [4212, "photos uploaded"],
                      [2904, "guests joined"],
                      [1906, "found their photos"],
                      [6311, "photos saved"],
                    ] as const
                  ).map(([v, l], i) => (
                    <div key={l} className="h5-stat">
                      <p className="h5-stat-v">
                        <Count to={v} ms={1600} delay={i * 120} />
                      </p>
                      <p className="h5-k">{l}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Big crowds ---------- */}
        <section id="crowds" className="h5-dark scroll-mt-24">
          <div className="h5-wrap h5-dark-in">
            <div className="h5-dark-head" data-m>
              <div>
                <p className="h5-eyebrow h5-eyebrow-light">Festivals, conferences, block parties</p>
                <h2 className="h5-h2 h5-left">Built for crowds of 15,000, too.</h2>
                <p className="h5-sub h5-left h5-sub-light">
                  Big crowds only pay off if people join while they&apos;re still there. Ancular gives your team a plan
                  for the night, and tells you when you&apos;ve shot enough.
                </p>
              </div>
            </div>
            <div className="h5-trio" data-m="kids" data-step="120">
              <div>
                <h3 className="h5-h3">A guide for the night</h3>
                <p className="h5-p">What to put on the screens, a script for your MC, and print ideas from hand fans to seat cards.</p>
              </div>
              <div>
                <h3 className="h5-h3">A coverage check</h3>
                <p className="h5-p">Faces found against the crowd you expected, so the back rows aren&apos;t forgotten.</p>
              </div>
              <div>
                <h3 className="h5-h3">Join now, photos later</h3>
                <p className="h5-p">Guests sign up on the night and get an email the moment their photos are ready.</p>
              </div>
            </div>
          </div>
        </section>

        <StudioBento />

        {/* ---------- Library ---------- */}
        <section id="library" className="h5-wrap h5-sec scroll-mt-24">
          <div className="h5-center" data-m>
            <p className="h5-eyebrow">Photo library</p>
            <h2 className="h5-h2">Every shoot in one place. Not scattered across Google Drive.</h2>
            <p className="h5-sub">
              Keep your work in collections and albums, then send the photos you choose to any event. No exporting, no
              re-uploading.
            </p>
          </div>
          <div className="h5-canvas h5-canvas-wide" data-m data-loop="7000">
            <div className="h5-card h5-lib">
              <aside className="h5-lib-side">
                <p className="h5-k uppercase tracking-wide">Collections</p>
                <p className="h5-lib-c h5-lib-on">
                  <i style={{ background: "#c9b6ff" }} /> Foreverland Rave
                </p>
                <p className="h5-lib-a">Main stage</p>
                <p className="h5-lib-a">Photo booth</p>
                <p className="h5-lib-c">
                  <i style={{ background: "#f3cf8c" }} /> Tolu &amp; Dami
                </p>
                <p className="h5-lib-c">
                  <i style={{ background: "#bfe6d6" }} /> Futurr Tech Fest
                </p>
                <div className="mt-7">
                  <div className="h5-bar">
                    <span style={{ width: "36%" }} />
                  </div>
                  <p className="h5-k">182 GB of 500 GB</p>
                </div>
              </aside>
              <div className="h5-lib-main">
                <p className="h5-k">Library › Foreverland Rave</p>
                <p className="h5-card-title">Foreverland Rave</p>
                <div className="h5-albums">
                  {[
                    ["Main stage", "1,240", `${V6}/festivals-700.webp`],
                    ["Photo booth", "386", `${V6}/party-700.webp`],
                    ["Backstage", "212", `/landing/uc/raves-600.webp`],
                    ["Day 2", "954", `/landing/v3/31236825.webp`],
                  ].map(([name, count, img]) => (
                    <div key={name}>
                      <div className="h5-album" style={{ backgroundImage: `url(${img})` }}>
                        <i className="h5-album-tick" aria-hidden="true" />
                      </div>
                      <p className="h5-card-sm mt-2">{name}</p>
                      <p className="h5-k">{count} photos</p>
                    </div>
                  ))}
                </div>
                <div className="h5-lib-bar">
                  <span>24 selected</span>
                  <span className="h5-ui-btn h5-ui-btn-light">Add to event</span>
                </div>
              </div>
            </div>
          </div>
          <div className="h5-trio h5-trio-light" data-m="kids" data-step="120">
            <div>
              <h3 className="h5-h3">Collections and albums</h3>
              <p className="h5-p">One collection per client, an album per day or set. Covers, names, search and a 30-day Trash.</p>
            </div>
            <div>
              <h3 className="h5-h3">Add to any event</h3>
              <p className="h5-p">Pick the best shots and add them to an event. Faces are found as they land.</p>
            </div>
            <div>
              <h3 className="h5-h3">Room to grow</h3>
              <p className="h5-p">500 GB on Pro, 1 TB on Premium, 3 TB on Enterprise. Event copies don&apos;t use extra space.</p>
            </div>
          </div>
        </section>

        {/* ---------- Who it's for ---------- */}
        <section className="h5-wrap h5-sec">
          <div className="h5-center" data-m>
            <p className="h5-eyebrow">Any size</p>
            <h2 className="h5-h2">From fifty guests to fifty thousand.</h2>
            <p className="h5-sub">
              The bigger the crowd, the harder it is to find yourself in the photos. Ancular finds everyone, every
              time, whether it&apos;s a garden party or a stadium.
            </p>
          </div>
          <div className="h5-who" data-m="kids" data-step="140">
            {(
              [
                ["Dozens", "Close gatherings", "Weddings, birthdays and family days. Every friend and every aunt leaves with the photos they're in, before the cake is cut.", "small", "A small cluster of squares, several in purple"],
                ["Hundreds to thousands", "Brands, organisations and conferences", "Launches, summits and staff events. A full room, every attendee with their own photos and your name on the page.", "room", "Rows of squares facing a stage, a few in purple"],
                ["Tens of thousands", "Festivals and big crowds", "Concerts, block parties and city-wide celebrations. One QR code on the big screen, and every face in the crowd is found.", "field", "A field of tiny squares stretching to the edges, with purple ones scattered through it"],
              ] as const
            ).map(([size, t, d, v]) => (
              <div key={t} className="h5-who-item">
                <div className={`h5-who-img h5-who-art h5-who-${v}`} role="img" aria-label={`${size}: ${t}`}>
                  <CircleField variant={v} />
                </div>
                <p className="h5-who-size">{size}</p>
                <h3 className="h5-who-t">{t}</h3>
                <p className="h5-p">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Privacy ---------- */}
        <section id="privacy" className="h5-wrap h5-sec scroll-mt-24">
          <div className="h5-privacy" data-m>
            <div className="h5-privacy-in">
              <p className="h5-eyebrow">Privacy</p>
              <h2 className="h5-h2 h5-left">Private by default, not by setting.</h2>
              <ul className="h5-list">
                <li className="h5-li-ic">
                  <IconEye />
                  <span>Guests only ever see photos they&apos;re in.</span>
                </li>
                <li className="h5-li-ic">
                  <IconNoCamera />
                  <span>A selfie is used for the search and never stored.</span>
                </li>
                <li className="h5-li-ic">
                  <IconBin />
                  <span>Face data is deleted after the event.</span>
                </li>
                <li className="h5-li-ic">
                  <IconLock />
                  <span>Invite-only events, with optional guest approval.</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* ---------- Pricing ---------- */}
        <section id="pricing" className="h5-wrap h5-sec scroll-mt-24">
          <div className="h5-center" data-m>
            <p className="h5-eyebrow">Pricing</p>
            <h2 className="h5-h2">Hosts pay for the event. Guests never pay.</h2>
            <p className="h5-sub">
              Your first event is free for {TRIAL_DAYS} days, up to {n(TRIAL_PHOTOS)} photos.
            </p>
          </div>
          <div className="h5-prices" data-m="kids" data-step="110">
            <div className="h5-price">
              <p className="h5-card-sm">Event pass</p>
              <p className="h5-price-amt">
                {money(price.pass)}
                <span> once</span>
              </p>
              <p className="h5-p">One event, up to {n(PASS_UPLOADS)} photos. No subscription.</p>
            </div>
            <div className="h5-price h5-price-hi">
              <p className="h5-card-sm">Pro</p>
              <p className="h5-price-amt">
                {money(price.pro.month)}
                <span> a month</span>
              </p>
              <p className="h5-p">
                {LIMITS.pro.eventsPerMonth} events a month, your branding, a verified badge and a 500 GB library.
              </p>
            </div>
            <div className="h5-price">
              <p className="h5-card-sm">Premium</p>
              <p className="h5-price-amt">
                {money(price.premium.month)}
                <span> a month</span>
              </p>
              <p className="h5-p">{LIMITS.premium.eventsPerMonth} events a month for busy studios, with a 1 TB library.</p>
            </div>
          </div>
          <p className="h5-sub mx-auto mt-6 text-center">
            Enterprise for large organisations.{" "}
            <Link href="/pricing" className="h5-link">
              See all plans
            </Link>
          </p>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" className="h5-wrap h5-sec scroll-mt-24">
          <div className="h5-split h5-split-top h5-faq" data-m>
            <div className="h5-faq-side">
              <p className="h5-eyebrow">Questions</p>
              <h2 className="h5-h2 h5-left">Good to know.</h2>
              <p className="h5-sub h5-left">
                More in{" "}
                <Link href="/pricing#faq" className="h5-link">
                  pricing
                </Link>
                , or email{" "}
                <a href="mailto:hello@ancular.com" className="h5-link">
                  hello@ancular.com
                </a>
                .
              </p>
              <FaqAsk />
            </div>
            <FaqList
              items={HOME_FAQS}
              icons={[
                <IconFaceScan key="a" />,
                <IconPhone key="b" />,
                <IconEye key="c" />,
                <IconNoCamera key="d" />,
                <IconPeople key="e" />,
                <IconCard key="f" />,
                <IconGift key="g" />,
                <IconQr key="h" />,
              ]}
            />
          </div>
        </section>

        {/* ---------- Closing ---------- */}
        <section className="h5-wrap h5-sec">
          <div className="h5-close grad grad-lilac" data-m>
            <CircleField variant="close" />
            <h2 className="h5-display h5-display-sm">
              <BlurWords text="Give every guest their photos tonight." />
            </h2>
            <div className="h5-ctas justify-center">
              <Link href="/signup" className="h5-btn h5-btn-ink">
                Start free
              </Link>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
      <MotionRoot />
    </div>
  );
}
