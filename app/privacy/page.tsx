import type { Metadata } from "next";
import { MarketingFooter } from "@/components/landing/MarketingFooter";
import { MarketingHeader } from "@/components/landing/MarketingHeader";

export const metadata: Metadata = { title: "Privacy" };

const sections = [
  {
    title: "What Ancular does",
    body: [
      "Hosts (organisers, community groups, photographers, couples) upload photos from an event. Guests who have the host's invite link can join the event and find the photos they appear in by taking a selfie.",
      "Ancular is available in the United Kingdom and Nigeria. This page covers both: the UK GDPR and the Data Protection Act 2018 in the UK, and the Nigeria Data Protection Act 2023 (NDPA) in Nigeria.",
      "Ancular is registered with the UK Information Commissioner's Office as a data controller, registration reference ZC297871. Questions about your data go to hello@ancular.com.",
    ],
  },
  {
    title: "Face data and how it's made",
    body: [
      "To match a selfie to event photos, Ancular turns each face into a face code: a list of numbers that describes the shape of a face. Face codes are biometric data. UK GDPR treats them as special category data, and the Nigeria Data Protection Act 2023 treats them as sensitive personal data.",
      "For new events, faces are read and matched by our face matching provider, Amazon Web Services (Amazon Rekognition), in its London (UK) region. When a host uploads a photo, a copy is sent to AWS, which stores a face code for each face in it in a collection that belongs only to that event.",
      "When you search, your selfie is sent securely to AWS, compared with that event's face codes, and not stored by us or by AWS. Only the list of matching photos is saved, so you can see your results.",
      "Some older events read faces in the browser instead: there, your selfie is read on your own phone and only its face code is sent to search.",
    ],
  },
  {
    title: "Your consent",
    body: [
      "Ancular only searches for you after you tick the face matching box for that event. That tick is your explicit consent, which is the legal basis we rely on for face matching under the UK GDPR (Article 9) and the NDPA. We record when you agreed and the wording you agreed to.",
      "Saying no is fine. You can still be in the event; you just won't be able to search by selfie.",
      "You can withdraw at any time from the event page. That deletes your search results for the event straight away.",
      "Face search is only for people aged 18 or over. Guests confirm their age before taking a selfie, and we record that confirmation with their consent. If you're under 18, ask the host or a parent or guardian to share your photos with you.",
    ],
  },
  {
    title: "Marketing emails",
    body: [
      "We only send news, tips and offers if you tick the box for them when you create your account. It's never ticked for you, and we record when you agreed and the wording you agreed to.",
      "Every marketing email has an unsubscribe link, or you can email hello@ancular.com. Emails about your account and your events, like sign-in links and photo notifications, aren't marketing and still come.",
    ],
  },
  {
    title: "Who can see what",
    body: [
      "Events are invite only. Nobody can open an event without the host's link, and hosts can choose to approve each guest.",
      "Guests only see photos they appear in. Hosts see all the photos they uploaded and the list of guests who joined.",
    ],
  },
  {
    title: "How long we keep it",
    body: [
      "Face codes for an event, including those held by AWS, are deleted automatically after the host's retention period, 30 days after the event by default. When a host deletes a photo or an event, its face codes are deleted too.",
    ],
  },
  {
    title: "People who didn't sign up",
    body: [
      "Event photos include people who never use Ancular. Their face codes are only ever compared against a guest's selfie; they are never named, tagged or shown to anyone else, and they are deleted with the rest of the event's face data. Hosts confirm that guests were told photos would be shared this way. If you'd like to be removed from an event, contact the host or us.",
    ],
  },
  {
    title: "Where your data is kept",
    body: [
      "Your account, event details and face codes are stored with Supabase in the European Union (Ireland). Face matching for new events runs on Amazon Web Services in London (UK). Photos are stored with our storage provider, and the website is served by Vercel. These providers only process data to run Ancular, under data processing agreements.",
      "For users in Nigeria this is a transfer outside Nigeria, and for users in the UK a transfer to the EU. Both are made with the safeguards the NDPA and the UK GDPR require.",
    ],
  },
  {
    title: "Your rights",
    body: [
      "Wherever you are, you can ask to see the data we hold about you, correct it, delete it, or get a copy, and you can withdraw consent at any time. Most of this you can do yourself: withdraw on the event page, or clear your search data or delete your account in Settings.",
      "For anything else, contact us at hello@ancular.com. We reply within one month.",
      "If you're unhappy with how we handle your data, you can complain to the regulator: the Information Commissioner's Office (ico.org.uk) in the UK, or the Nigeria Data Protection Commission (ndpc.gov.ng) in Nigeria.",
    ],
  },
  {
    id: "cookies",
    title: "Cookies",
    body: [
      "Ancular uses essential cookies only: small files that keep you signed in and keep your session secure (they start with \"sb-\" and come from our sign-in provider, Supabase). Without them you couldn't sign in, so they don't need your consent.",
      "We don't use advertising cookies, and we don't track you across other sites. Your cookie choice is saved on your device, and you can change it any time from \"Cookie settings\" at the bottom of the page.",
      'If you choose "Accept all", we load Vercel Web Analytics and Speed Insights: page views and how fast the site feels. No face or selfie data, no emails, and no custom events that name you. "Essential only" keeps those off.',
      "Separately, we count page views ourselves to see how Ancular is used: the page, the site you came from and your country. This uses no cookies, stores nothing on your device and keeps no IP address, so it can't identify you.",
    ],
  },
  {
    title: "Children",
    body: [
      "Only adults can create an account. Parents and guardians can search on behalf of their children.",
    ],
  },
];

const short = [
  "Your selfie is only used to search, then discarded.",
  "Face matching only happens after you agree, per event.",
  "Guests only see photos they appear in.",
  "Face data is deleted after the event, 30 days by default.",
];

function slug(t: string) {
  return t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function PrivacyPage() {
  const items = sections.map((s) => ({
    ...s,
    anchor: "id" in s && s.id ? s.id : slug(s.title),
  }));
  return (
    <div className="lp">
      <MarketingHeader base="/" />
      <main>
        <section className="lp-wrap pb-14 pt-12 md:pb-20 md:pt-20">
          <h1
            className="lp-display reveal-up max-w-[15ch]"
            style={{ animationDelay: "60ms" }}
          >
            How Ancular handles your data.
          </h1>
          <p
            className="lp-lead reveal-up mt-8 max-w-lg"
            style={{ animationDelay: "120ms" }}
          >
            The plain-language version, for people in the United Kingdom and
            Nigeria. If anything here is unclear, ask us at{" "}
            <a
              href="mailto:hello@ancular.com"
              className="font-semibold text-ink underline underline-offset-4"
            >
              hello@ancular.com
            </a>{" "}
            and we&apos;ll explain.
          </p>
        </section>

        <section className="lp-wrap">
          <ul className="pv-short">
            {short.map((t, i) => (
              <li key={t}>
                <span className="lp-caps">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="pv-short-t">{t}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="lp-wrap py-20 md:py-28">
          <div className="grid gap-12 lg:grid-cols-[240px_1fr] lg:gap-20">
            <nav aria-label="On this page" className="lp-toc hidden lg:block">
              <div className="sticky top-24">
                <p className="lp-caps mb-4">On this page</p>
                {items.map((s) => (
                  <a key={s.anchor} href={`#${s.anchor}`}>
                    {s.title}
                  </a>
                ))}
              </div>
            </nav>
            <div>
              {items.map((s, i) => (
                <section
                  key={s.anchor}
                  id={s.anchor}
                  className="grid scroll-mt-24 gap-4 border-t border-hairline py-10 first:border-t-0 first:pt-0 md:grid-cols-[1fr_1.6fr] md:gap-10 md:py-12"
                >
                  <div>
                    <span className="lp-caps">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h2 className="mt-3 text-[1.5rem] font-normal leading-[1.1] tracking-[-0.035em]">
                      {s.title}
                    </h2>
                  </div>
                  <div className="lp-prose max-w-2xl text-[1rem] leading-[1.6] text-ink-2">
                    {s.body.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
