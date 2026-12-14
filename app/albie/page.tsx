import Link from "next/link";
import { Avatar } from "@/components/albie/kit";

const SUPPLIERS = [
  ["venue", "Venues"],
  ["photographer", "Photographers"],
  ["caterer", "Caterers"],
  ["mua", "Hair & make-up"],
  ["dj", "DJs"],
];

export default function AlbieLanding() {
  return (
    <div>
      <header className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-5 md:px-10">
        <Link href="/albie" className="al-display text-[24px]">
          Albie
        </Link>
        <div className="flex items-center gap-2">
          <Link href="/albie/supplier" className="al-btn al-btn-light hidden sm:inline-flex">
            Run a business
          </Link>
          <Link href="/albie/wedding" className="al-btn al-btn-dark">
            Host an event
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-[880px] px-5 pb-10 pt-16 text-center md:pt-28">
          <h1 className="al-display al-rise text-[48px] md:text-[80px]">Agents for weddings.</h1>
          <p className="mx-auto mt-6 max-w-[560px] text-lg leading-relaxed al-muted">
            Albie does the busywork for wedding suppliers, and coordinates the day for planners and couples. You stay with the people.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/albie/wedding" className="al-btn al-btn-dark">
              Host an event
            </Link>
            <Link href="/albie/supplier" className="al-btn al-btn-light">
              Run a business
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-[640px] px-5 pb-24" aria-label="Albie at work">
          <div className="rounded-[28px] bg-white p-2 pl-3 shadow-[var(--al-shadow)]">
            <div className="flex items-center gap-3">
              <Avatar size={36} />
              <p className="flex-1 py-2 text-[16px]">Send the caterer our final numbers</p>
              <span className="al-btn al-btn-dark">Ask</span>
            </div>
          </div>
          <div className="mt-4 rounded-[24px] bg-[rgba(255,255,255,0.6)] p-5">
            {["Counting confirmed guests", "Collecting dietary notes", "Drafting a note to Ember & Oak"].map((step) => (
              <p key={step} className="flex items-center gap-2.5 py-1 text-[15px]">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--al-green)] text-[11px] text-white" aria-hidden>
                  ✓
                </span>
                {step}
              </p>
            ))}
            <p className="mt-3 border-t al-hair pt-3 text-[15px] leading-relaxed">
              “Hi Sam, numbers for Ada & Tom’s wedding: 14 for the wedding breakfast and 15 in the evening, 10 still to reply. Dietary needs: Mike, vegetarian; Grace, coeliac…” <span className="al-muted">Shall I send it?</span>
            </p>
          </div>
        </section>

        <section className="mx-auto grid max-w-[1000px] gap-12 px-5 pb-24 md:grid-cols-2 md:gap-10">
          <article>
            <p className="text-sm al-muted">For planners and couples</p>
            <h2 className="al-display mt-2 text-[32px] md:text-[40px]">Host your event.</h2>
            <ul className="mt-5 divide-y al-hair border-y al-hair">
              {["Answers every guest from their own invitation", "Collects RSVPs and dietary needs", "Sends updates once you’ve said yes", "Keeps suppliers in the loop: numbers, run sheets", "Shares everyone’s photos after the day"].map((item) => (
                <li key={item} className="py-3">
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/albie/wedding" className="al-btn al-btn-dark mt-6">
              See Ada & Tom’s wedding
            </Link>
          </article>
          <article>
            <p className="text-sm al-muted">For wedding suppliers</p>
            <h2 className="al-display mt-2 text-[32px] md:text-[40px]">Run your business.</h2>
            <ul className="mt-5 divide-y al-hair border-y al-hair">
              {["Checks your diary for their date", "Quotes only your packages and prices", "Books viewings, tastings, trials and calls", "Follows up when couples go quiet", "Leaves holds, deposits and quotes to you"].map((item) => (
                <li key={item} className="py-3">
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              {SUPPLIERS.map(([kind, label]) => (
                <Link key={kind} href={`/albie/supplier?k=${kind}`} className="al-chip border al-hair text-[13px] hover:bg-white">
                  {label}
                </Link>
              ))}
            </div>
          </article>
        </section>

        <section className="mx-auto max-w-[1000px] px-5 pb-24">
          <div className="grid gap-8 border-t al-hair pt-10 md:grid-cols-3">
            {[
              ["You give Albie a job", "In a sentence, the way you’d text an assistant."],
              ["Albie does it, and shows you how", "Every step is visible. Every message has a receipt."],
              ["You decide what matters", "Money, dates and anything sent to everyone waits for your yes."],
            ].map(([title, body], index) => (
              <div key={title}>
                <p className="al-display text-[28px] al-faint">{index + 1}</p>
                <p className="mt-2 font-medium">{title}</p>
                <p className="mt-1 al-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-[1000px] px-5 pb-24">
          <h2 className="al-display text-[32px] md:text-[40px]">Pricing we’re testing.</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {[
              ["For couples", "£49", "per wedding", "Up to 150 guests."],
              ["For planners", "£99", "a month", "Several weddings at once, with your team."],
              ["For suppliers", "£39", "a month", "Enquiries, bookings and follow-ups."],
            ].map(([name, price, per, body]) => (
              <article key={name} className="rounded-[24px] bg-white p-6 shadow-[var(--al-shadow-soft)]">
                <p className="text-sm al-muted">{name}</p>
                <p className="al-display mt-3 text-[36px]">
                  {price} <span className="text-base font-normal al-muted">{per}</span>
                </p>
                <p className="mt-2 al-muted">{body}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 text-sm al-muted">Nothing here takes payment.</p>
        </section>

        <footer className="mx-auto max-w-[1000px] border-t al-hair px-5 py-8 text-sm al-muted">
          A demo from Ancular. It runs in your browser: WhatsApp, email, Google and payments aren’t connected, and no real person is contacted. Guests and couples are always told they’re talking to an automated assistant.
        </footer>
      </main>
    </div>
  );
}
