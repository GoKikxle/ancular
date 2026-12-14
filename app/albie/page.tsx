import Link from "next/link";
import { Avatar } from "@/components/albie/kit";

export default function AlbieLanding() {
  return (
    <div>
      <header className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-5 md:px-10">
        <Link href="/albie" className="al-display text-[24px]">
          Albie
        </Link>
        <nav className="hidden items-center gap-8 text-sm md:flex" aria-label="Page">
          <a href="#couples" className="al-muted hover:text-[var(--al-ink)]">
            For couples
          </a>
          <a href="#suppliers" className="al-muted hover:text-[var(--al-ink)]">
            For suppliers
          </a>
          <a href="#pricing" className="al-muted hover:text-[var(--al-ink)]">
            Pricing
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/albie/supplier" className="al-btn al-btn-light hidden sm:inline-flex">
            I’m a supplier
          </Link>
          <Link href="/albie/wedding" className="al-btn al-btn-dark">
            Open the wedding
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-[940px] px-5 pb-8 pt-14 text-center md:pt-24">
          <p className="al-chip mx-auto bg-white text-[13px] shadow-[var(--al-shadow-soft)]">From Ancular · demo</p>
          <h1 className="al-display al-rise mt-6 text-[46px] md:text-[76px]">
            Enjoy your day.
            <br />
            I’ll look after your guests.
          </h1>
          <p className="mx-auto mt-6 max-w-[580px] text-lg leading-relaxed al-muted">
            I’m Albie. I answer your guests, collect RSVPs and dietary needs, and send the updates you approve. After the day, I send everyone their photos.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/albie/wedding" className="al-btn al-btn-dark">
              See Ada & Tom’s wedding
            </Link>
            <Link href="/albie/wedding/guest" className="al-btn al-btn-light">
              Message Albie as a guest
            </Link>
          </div>
        </section>

        <section className="relative mx-auto mt-4 max-w-[1120px] px-5 pb-20" aria-label="Example conversation">
          <div className="pointer-events-none absolute inset-x-6 top-10 hidden h-[460px] md:block" aria-hidden>
            <div className="al-arch absolute left-[4%] top-16 h-72 w-28 bg-[var(--al-blue)] opacity-85" />
            <div className="al-arch absolute left-[15%] top-2 h-[360px] w-24 bg-[var(--al-yellow)]" />
            <div className="al-arch absolute right-[15%] top-8 h-80 w-32 bg-[var(--al-green)] opacity-75" />
            <div className="al-arch absolute right-[4%] top-24 h-60 w-20 bg-[var(--al-pink)] opacity-80" />
          </div>
          <div className="al-card relative mx-auto max-w-[620px] p-6 md:p-8">
            <div className="flex items-center gap-3 border-b al-hair pb-4">
              <Avatar />
              <div>
                <p className="font-medium">Albie</p>
                <p className="text-xs al-muted">Ada & Tom’s wedding concierge</p>
              </div>
            </div>
            <div className="mt-5 space-y-3">
              <p className="al-bubble-me ml-auto w-fit max-w-[85%] px-4 py-2.5">Can I bring my daughter to the wedding?</p>
              <p className="al-bubble-agent w-fit max-w-[85%] px-4 py-2.5">
                Hi Sarah! Ada and Tom have reserved two places for your household. Let me check with them before adding anyone.
              </p>
              <p className="al-bubble-me ml-auto w-fit max-w-[85%] px-4 py-2.5">No problem. Also, is there parking?</p>
              <p className="al-bubble-agent w-fit max-w-[85%] px-4 py-2.5">Yes — free parking at the venue. The ceremony begins at 1pm, so aim to arrive by 12:30.</p>
            </div>
          </div>
        </section>

        <section id="couples" className="mx-auto max-w-[1100px] px-5 pb-20">
          <h2 className="al-display max-w-[640px] text-[36px] md:text-[48px]">Text me the way you’d text your best man.</h2>
          <p className="mt-4 max-w-[620px] text-lg al-muted">
            “Remind everyone who hasn’t RSVP’d.” “Let everyone know the reception starts 30 minutes later.” I draft it, you say yes, I send it — and I tell you who it reached.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              ["I know each guest’s invitation.", "Who’s invited to what, how many places they have. I never share the guest list or anyone else’s details."],
              ["I ask before anything big.", "Extra guests, timing changes and messages to everyone wait for your yes. I don’t guess."],
              ["Photos, after the day.", "Everyone who came gets a thank-you and their Ancular link. One selfie, and they see every photo they’re in."],
            ].map(([title, body]) => (
              <article key={title} className="rounded-[24px] bg-[var(--al-surface)] p-6">
                <h3 className="text-[17px] font-medium">{title}</h3>
                <p className="mt-2 al-muted">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="suppliers" className="mx-auto max-w-[1100px] px-5 pb-20">
          <div className="al-card grid gap-8 overflow-hidden p-6 md:grid-cols-[1.1fr_1fr] md:p-10">
            <div>
              <p className="text-sm al-muted">For wedding suppliers</p>
              <h2 className="al-display mt-3 text-[34px] md:text-[44px]">You make the day happen. I’ll answer the enquiries.</h2>
              <p className="mt-4 text-lg al-muted">
                I check your diary for their date, quote your packages, and book the viewing, tasting, trial or call. Holds, deposits and bespoke quotes stay with you.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {[
                  ["venue", "Venues"],
                  ["photographer", "Photographers"],
                  ["caterer", "Caterers"],
                  ["mua", "Hair & make-up"],
                  ["dj", "DJs"],
                  ["planner", "Planners"],
                ].map(([kind, label]) => (
                  <Link key={kind} href={`/albie/supplier?k=${kind}`} className="al-chip bg-[var(--al-surface)] text-[13px] hover:bg-[var(--al-tint-cream)]">
                    {label}
                  </Link>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/albie/supplier?k=venue" className="al-btn al-btn-dark">
                  See a wedding venue
                </Link>
                <Link href="/albie/supplier/client" className="al-btn al-btn-light">
                  Enquire as a couple
                </Link>
              </div>
            </div>
            <div className="space-y-3 self-center">
              <p className="al-bubble-me ml-auto w-fit max-w-[90%] px-4 py-2.5">Is Saturday 4 September 2027 free? About 120 for the meal.</p>
              <p className="al-bubble-agent w-fit max-w-[90%] px-4 py-2.5">
                Congratulations! It’s free at Elmstone Barn right now. Saturday exclusive use is £9,800, with the barn, gardens and 12 bedrooms. Would you like a viewing with Hannah?
              </p>
            </div>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-[1100px] px-5 pb-20">
          <h2 className="al-display text-[36px] md:text-[48px]">Simple ways to keep me.</h2>
          <p className="mt-3 max-w-[560px] al-muted">Prices we’re testing. Nothing here takes payment.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              ["Wedding Concierge", "£49", "per wedding", "Up to 150 guests. RSVPs, guest questions, reminders and your photo thank-yous."],
              ["Concierge Plus", "£129", "per wedding", "Up to 500 guests, several ceremonies, travel details and announcements."],
              ["Wedding Professional", "£39", "a month", "For venues and suppliers. Enquiries, packages, viewings, tastings and follow-ups."],
            ].map(([name, price, per, body]) => (
              <article key={name} className="al-card p-7">
                <p className="text-sm al-muted">{name}</p>
                <p className="al-display mt-3 text-[40px]">{price}</p>
                <p className="text-sm al-muted">{per}</p>
                <p className="mt-4">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[820px] px-5 pb-24 text-center">
          <h2 className="al-display text-[36px] md:text-[48px]">Let me meet your guests.</h2>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/albie/wedding" className="al-btn al-btn-dark">
              Open the wedding
            </Link>
            <Link href="/albie/supplier" className="al-btn al-btn-light">
              Open the supplier demo
            </Link>
          </div>
          <p className="mx-auto mt-6 max-w-[520px] text-sm al-muted">
            This demo runs in your browser. WhatsApp, Google and card payments aren’t connected, and no real guest is contacted. Guests are always told they’re talking to an automated assistant.
          </p>
        </section>
      </main>
    </div>
  );
}
