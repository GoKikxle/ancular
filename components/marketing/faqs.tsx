import Link from "next/link";
import {
  LIMITS,
  PASS_UPLOADS,
  PRICES,
  SUB_GRACE_DAYS,
  TRIAL_DAYS,
  TRIAL_PHOTOS,
  formatMoney,
  n,
  type Currency,
} from "@/lib/plans";

export type Faq = { q: string; a: React.ReactNode };

/** Pricing questions, with prices in the visitor's currency. */
export const pricingFaqs = (currency: Currency): Faq[] => {
  const money = (x: number) => formatMoney(x, currency);
  const price = PRICES[currency];
  return [
  {
    q: "Do guests pay anything?",
    a: "Never. Hosts pay for the event. Guests join with the invite link, take a selfie and get their photos for free.",
  },
  {
    q: "Can I try Ancular for free?",
    a: `Yes. Your first event comes with a free ${TRIAL_DAYS}-day trial: up to ${n(TRIAL_PHOTOS)} photos, unlimited guests, and no card. After that, keep it open with an Event pass or a plan.`,
  },
  {
    q: "What counts as an event?",
    a: "One album with its own invite link: a wedding, a conference, a block party, a weekend trip. You can upload to it over several days.",
  },
  {
    q: "How long can guests find their photos?",
    a: `With an Event pass, for one month from when you put the photos live (untick “Hold photos”), and ${money(price.extend)} for each extra month. On Pro and Premium, for as long as your plan is active, and ${SUB_GRACE_DAYS} days after it ends.`,
  },
  {
    q: "Is the Event pass a subscription?",
    a: `No. It's one payment of ${money(price.pass)} for one event, up to ${n(PASS_UPLOADS)} photos. Hosting two or more events a month? Pro will usually work out cheaper.`,
  },
  {
    q: "What happens if I reach a limit?",
    a: `Nothing already uploaded is lost. At an event's photo limit, uploads pause. If your plan's events for the month are used, a new event can still go ahead with an Event pass. If you run out of face scans, add ${n(5000)} more for ${money(price.scans)}.`,
  },
  {
    q: "Do deleted photos free up space?",
    a: "Only a little. Every upload counts towards the event's limit, even if you delete it later, with a small allowance for mistakes. That keeps prices low for everyone.",
  },
  {
    q: "What's the photo library?",
    a: "Somewhere to keep every shoot, sorted into collections and albums, so you don't need Google Drive or Dropbox alongside Ancular. When you're ready, add the photos you choose to any event without uploading them again. Pro includes 500 GB, Premium 1 TB and Enterprise 3 TB. Photos you add to events don't use extra space.",
  },
  {
    q: "Can I cancel?",
    a: `Any time, from Settings. Your events stay open to guests for ${SUB_GRACE_DAYS} days after your plan ends. Subscribe again and they reopen.`,
  },

  {
    q: `My event has more than ${n(LIMITS.premium.uploadsPerEvent)} photos. What then?`,
    a: (
      <>
        Festivals, conventions and large conferences can go well past that.
        Email us at{" "}
        <a
          href="mailto:hello@ancular.com"
          className="font-semibold text-ink underline underline-offset-4"
        >
          hello@ancular.com
        </a>{" "}
        and we&apos;ll set it up with you.
      </>
    ),
  },
  {
    q: "Who owns the photos?",
    a: "You do, along with whoever took them. We only use them to run your event, and you can delete an event and everything in it at any time.",
  },
  {
    q: "Is face matching private?",
    a: (
      <>
        Yes. Events are invite only, guests only see photos they&apos;re in, a
        guest&apos;s selfie is only used for their search and never stored,
        and face data is deleted after the event.{" "}
        <Link
          href="/privacy"
          className="font-semibold text-ink underline underline-offset-4"
        >
          Read how we handle data
        </Link>
        .
      </>
    ),
  },
  ];
};

/** The homepage FAQ: what organisers and their clients ask before an event. */
export const HOME_FAQS: Faq[] = [
  {
    q: "How does Ancular work?",
    a: "The host creates an event and uploads the photos. Ancular finds the faces as the photos go up. Guests open the invite link, take one selfie, and see only the photos they're in.",
  },
  {
    q: "Do guests need to download an app?",
    a: "No. Guests use the invite link in their phone's browser. They create a quick account so their collection is saved if they lose signal, switch phones or come back the next day.",
  },
  {
    q: "Can guests see other people's photos?",
    a: "No. Each guest sees only the photos they appear in. There is no public gallery to scroll through, and nobody can open an event without the host's invite link.",
  },
  {
    q: "What happens to face data?",
    a: (
      <>
        A guest&apos;s selfie is used only for their search and isn&apos;t
        stored by us or by AWS.
        Face data for an event is deleted after the event, 30 days by default,
        and guests can delete theirs at any time.{" "}
        <Link
          href="/privacy"
          className="font-semibold text-ink underline underline-offset-4"
        >
          Read how we handle data
        </Link>
        .
      </>
    ),
  },
  {
    q: "Who is Ancular for?",
    a: "Event organisers and agencies, photographers and studios, conferences and brands, and festivals and big community events. Anyone delivering photos to more guests than a group chat can handle.",
  },
  pricingFaqs("GBP")[0], // no prices in these two
  pricingFaqs("GBP")[1],
  {
    q: "Does it work for big events, like festivals and block parties?",
    a: (
      <>
        Yes. At a big event, photographers capture many guests but never all
        of them, so two things matter: guests joining while they&apos;re
        there (we give you a QR code for the big screens, print ideas and an
        MC script), and photos that get close to the crowd. Every guest who
        was photographed finds their photos. Festivals, concerts and
        conferences can go well past {n(LIMITS.premium.uploadsPerEvent)}{" "}
        photos, and our Enterprise plan is built for them. Email{" "}
        <a
          href="mailto:hello@ancular.com"
          className="font-semibold text-ink underline underline-offset-4"
        >
          hello@ancular.com
        </a>{" "}
        and we&apos;ll set it up with you.
      </>
    ),
  },
];
