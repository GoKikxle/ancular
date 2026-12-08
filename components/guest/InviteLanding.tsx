import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { VerifiedBadge, type Verification } from "@/components/guest/VerifiedBadge";

/**
 * What a guest sees when they open an invite link and aren't signed in.
 * The first screen carries only what they need: whose event this is, which event,
 * and one button. How it works and the privacy points sit below, for those who scroll.
 */
export function InviteLanding({
  eventName,
  dateLine,
  hostName,
  logoUrl,
  coverUrl,
  verification,
  next,
  previewGuestHref,
}: {
  eventName: string;
  dateLine: string | null;
  hostName: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  verification: Verification | null;
  next: string;
  /** Local sample events only: carry on without an account. */
  previewGuestHref?: string;
}) {
  const signup = `/signup?next=${encodeURIComponent(next)}`;
  const login = `/login?next=${encodeURIComponent(next)}`;

  return (
    <div className="il">
      <header className="il-top">
        <Logo href="/" />
      </header>

      <section className="il-hero">
        {coverUrl ? (
          <div className="cs-hero il-cover" style={{ ["--cover" as string]: `url("${coverUrl}")` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="cs-cover" src={coverUrl} alt={eventName} />
          </div>
        ) : logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="il-logo" src={logoUrl} alt={verification?.name ?? hostName ?? eventName} />
        ) : null}

        <div className="il-body">
          <div className="il-host">
            {verification ? <VerifiedBadge v={verification} /> : hostName ? <span>Hosted by {hostName}</span> : null}
          </div>
          <h1 className="il-name">{eventName}</h1>
          {dateLine && <p className="il-date">{dateLine}</p>}

          <div className="il-cta">
            {previewGuestHref && (
              <Link href={previewGuestHref} className="btn btn-primary btn-lg w-full">
                Continue as a guest
              </Link>
            )}
            <Link href={signup} className={`btn btn-lg w-full ${previewGuestHref ? "btn-quiet" : "btn-primary btn-glow"}`}>
              Find my photos
            </Link>
            <p className="il-sub">
              One selfie, and you&apos;ll see only the photos you&apos;re in.
            </p>
            <p className="il-signin">
              Already joined?{" "}
              <Link href={login} className="font-semibold text-ink underline underline-offset-4">
                Sign in
              </Link>
            </p>
          </div>
        </div>
        <a href="#how" className="il-more" aria-label="How it works">
          How it works
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </section>

      <section id="how" className="il-how">
        <h2 className="il-h2">How it works</h2>
        <ol className="il-steps">
          <li>
            <span className="il-num">1</span>
            <div>
              <p className="t-item">Create a free account</p>
              <p className="t-item-sub">Your name and email. It takes a minute.</p>
            </div>
          </li>
          <li>
            <span className="il-num">2</span>
            <div>
              <p className="t-item">Take one selfie</p>
              <p className="t-item-sub">We look for your face in the event&apos;s photos.</p>
            </div>
          </li>
          <li>
            <span className="il-num">3</span>
            <div>
              <p className="t-item">Save your photos</p>
              <p className="t-item-sub">Download them in full quality, free.</p>
            </div>
          </li>
        </ol>

        <h2 className="il-h2 mt-12">Private by design</h2>
        <ul className="il-points">
          <li>You only ever see photos you&apos;re in, never anyone else&apos;s.</li>
          <li>Your selfie is used for the search and never kept.</li>
          <li>Face data is deleted after the event, and you can delete yours any time.</li>
        </ul>
        <p className="t-meta mt-4">
          <Link href="/privacy" className="underline underline-offset-4">
            How we handle your data
          </Link>
        </p>

        <Link href={signup} className="btn btn-primary btn-glow btn-lg mt-10 w-full sm:w-auto">
          Find my photos
        </Link>
      </section>

      <footer className="cs-foot">
        <span>Private photo finding by</span>
        <Logo href="/" />
      </footer>
    </div>
  );
}
