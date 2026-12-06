import Link from "next/link";
import { expectedGuestsOf, isBigEvent, type ExpectedGuests } from "@/lib/events";

type Props = {
  eventId: string;
  expected: ExpectedGuests | null | undefined;
  photos: number;
  faces: number;
  guests: number;
};

/** Faces found per expected guest at which most guests should find themselves. */
const GOOD = 1.5;
const FAIR = 0.5;

const n = (x: number) => Math.round(x).toLocaleString("en-GB");

/**
 * How well the photos cover the crowd, and how many guests have joined.
 * At big events photographers can't capture everyone, so this coaches the host
 * while there's still time: more close shots, and guests joining on the spot.
 */
export function CoveragePanel({ eventId, expected, photos, faces, guests }: Props) {
  const size = expectedGuestsOf(expected);
  if (!size) return null;
  const big = isBigEvent(expected);
  const perGuest = faces / size.estimate;
  const level = photos === 0 ? "none" : perGuest >= GOOD ? "good" : perGuest >= FAIR ? "fair" : "low";
  const fill = Math.min(1, perGuest / GOOD);
  const joinedShare = guests / size.estimate;

  const headline = {
    none: "No photos yet",
    low: "Many guests won't be in a photo yet",
    fair: "Coverage is building",
    good: "Good coverage",
  }[level];
  const advice = {
    none: big
      ? "Before the photos arrive, get guests to join while they're in the room. They'll be told when their photos are ready."
      : "Upload photos and guests can start finding themselves.",
    low: "Ask your photographers for more close shots of guests, not just the stage.",
    fair: "More close shots of guests will help more people find themselves.",
    good: "Most guests who were here should find photos of themselves.",
  }[level];

  return (
    <section aria-labelledby="coverage" className="rounded-[6px] border border-hairline p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="coverage" className="t-item">
          {headline}
        </h2>
        <span className="t-meta">{size.label} guests expected</span>
      </div>

      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-fill"
        role="meter"
        aria-label="Photo coverage"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fill * 100)}
      >
        <div
          className={`h-full rounded-full ${level === "good" ? "bg-success" : level === "low" ? "bg-danger" : "bg-ink"}`}
          style={{ width: `${Math.max(fill * 100, photos ? 3 : 0)}%` }}
        />
      </div>
      <p className="t-item-sub mt-3">
        {photos ? `About ${n(faces)} faces in ${n(photos)} photos, for around ${n(size.estimate)} guests. ` : ""}
        {advice}
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-hairline pt-4 sm:max-w-md">
        <div className="flex flex-col-reverse">
          <dt className="t-meta">Guests joined</dt>
          <dd className="t-title tabular-nums">
            {n(guests)}
            {guests > 0 && <span className="t-meta ml-1.5 font-normal">{`${Math.max(1, Math.round(joinedShare * 100))}% of expected`}</span>}
          </dd>
        </div>
        <div className="flex flex-col-reverse">
          <dt className="t-meta">Faces per guest</dt>
          <dd className="t-title tabular-nums">{!photos ? "–" : perGuest < 0.1 ? "Under 0.1" : perGuest.toFixed(1)}</dd>
        </div>
      </dl>

      {big && (
        <>
          <div className="mt-6 border-t border-hairline pt-5">
            <h3 className="t-item">Get guests to join while they&apos;re here</h3>
            <p className="t-item-sub mt-1 max-w-xl">
              At a big event, a link shared on WhatsApp afterwards misses most of the people in your photos. Put the QR code
              on screen and have it announced during the event. Guests join in 30 seconds and get their photos when
              they&apos;re ready.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`/screen/${eventId}`} target="_blank" rel="noopener" className="btn btn-primary btn-sm">
                Show QR on screen
              </a>
              <a href={`/print/${eventId}`} target="_blank" rel="noopener" className="btn btn-quiet btn-sm">
                Print cards and posters
              </a>
              <Link href={`/events/${eventId}?tab=share#join-live`} className="btn btn-quiet btn-sm">
                Announcement script
              </Link>
            </div>
          </div>

          <div className="mt-6 border-t border-hairline pt-5">
            <h3 className="t-item">Get more guests into photos</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {TIPS.map((t) => (
                <li key={t.title}>
                  <p className="t-ui font-semibold">{t.title}</p>
                  <p className="t-meta mt-0.5">{t.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

const TIPS = [
  {
    title: "Set up a photo spot",
    body: "At the entrance or exit, with your logo behind it. Faces there are close and well lit, so they match best.",
  },
  {
    title: "Shoot the crowd, not just the stage",
    body: "Roaming shots from among the guests reach people a stage camera never will.",
  },
  {
    title: "Get close",
    body: "Groups of 2 to 6 people match well. In wide crowd shots, faces are too small to find.",
  },
  {
    title: "Upload during the event",
    body: "Guests who've joined get their photos while they're still at the event or on the way home.",
  },
];
