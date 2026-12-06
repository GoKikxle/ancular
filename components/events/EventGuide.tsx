"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";

type Props = {
  eventId: string;
  eventName: string;
  /** Invite link as the server knows it (ancular.com/e/CODE). */
  inviteUrl: string;
  bigEvent: boolean;
  /** Button style: the main call to action, or a quieter one. */
  variant?: "primary" | "quiet";
  label?: string;
};

type Snippet = { where: string; text: string };
type Step = {
  id: string;
  title: string;
  lead: string;
  when?: string;
  snippets?: Snippet[];
  tips?: { title: string; body: string }[];
  actions?: "qr"[];
};

const noSubscribe = () => () => undefined;

/**
 * "See how to get the best out of this event": a step-by-step guide in a drawer from
 * the right. Everything a host needs to get guests joining while they're at the event,
 * with wording ready to copy for each place it's used.
 */
export function EventGuide({ eventId, eventName, inviteUrl, bigEvent, variant = "primary", label }: Props) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const short = inviteUrl.replace(/^https?:\/\//, "");
  const steps = buildSteps(eventName, short, bigEvent);

  // Open from links like ?tab=share#guide (the coverage panel links here).
  useEffect(() => {
    const check = () => {
      if (window.location.hash === "#guide") {
        setOpen(true);
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);

  return (
    <>
      <button
        type="button"
        className={`btn ${variant === "primary" ? "btn-primary btn-glow" : "btn-quiet"}`}
        onClick={() => setOpen(true)}
      >
        {label ?? "See how to get the best out of this event"}
      </button>
      {mounted &&
        open &&
        createPortal(
          <Drawer
            steps={steps}
            step={step}
            setStep={setStep}
            onClose={() => setOpen(false)}
            eventId={eventId}
            eventName={eventName}
            inviteUrl={inviteUrl}
          />,
          document.body
        )}
    </>
  );
}

function Drawer({
  steps,
  step,
  setStep,
  onClose,
  eventId,
  eventName,
  inviteUrl,
}: {
  steps: Step[];
  step: number;
  setStep: (n: number) => void;
  onClose: () => void;
  eventId: string;
  eventName: string;
  inviteUrl: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const s = steps[step];

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [step]);

  return (
    <div className="guide-root" role="presentation">
      <div className="guide-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={panel} className="guide-panel" role="dialog" aria-modal="true" aria-labelledby="guide-title" tabIndex={-1}>
        <header className="guide-head">
          <div>
            <p className="t-meta">{eventName}</p>
            <h2 id="guide-title" className="t-title mt-0.5">
              Get the best out of this event
            </h2>
          </div>
          <button type="button" className="btn btn-quiet btn-sm" onClick={onClose} aria-label="Close guide">
            Close
          </button>
        </header>

        <div className="guide-cols">
          <nav className="guide-nav" aria-label="Steps">
            <ol>
              {steps.map((x, i) => (
                <li key={x.id}>
                  <button
                    type="button"
                    className="guide-step"
                    aria-current={i === step ? "step" : undefined}
                    onClick={() => setStep(i)}
                  >
                    <span className="guide-num">{i + 1}</span>
                    {x.title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <div ref={body} className="guide-body">
            <p className="t-meta">
              Step {step + 1} of {steps.length}
            </p>
            <h3 className="guide-title mt-1">{s.title}</h3>
            <p className="t-lead t-muted mt-3 max-w-2xl">{s.lead}</p>
            {s.when && (
              <p className="t-ui mt-4 rounded-[4px] bg-fill px-3 py-2.5">
                <span className="font-semibold">When: </span>
                {s.when}
              </p>
            )}

            {s.actions && <Actions actions={s.actions} eventId={eventId} eventName={eventName} inviteUrl={inviteUrl} />}

            {s.snippets && (
              <ul className="mt-8 space-y-5">
                {s.snippets.map((sn) => (
                  <li key={sn.where}>
                    <SnippetCard snippet={sn} />
                  </li>
                ))}
              </ul>
            )}

            {s.tips && (
              <ul className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {s.tips.map((t) => (
                  <li key={t.title} className="border-t border-hairline pt-4">
                    <p className="t-item">{t.title}</p>
                    <p className="t-item-sub mt-1">{t.body}</p>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-10 flex items-center justify-between gap-3 border-t border-hairline pt-6">
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => setStep(step - 1)}
                disabled={step === 0}
              >
                Back
              </button>
              {step < steps.length - 1 ? (
                <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>
                  Next: {steps[step + 1].title}
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={onClose}>
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SnippetCard({ snippet }: { snippet: Snippet }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(snippet.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="t-ui font-semibold">{snippet.where}</p>
        <button type="button" className="btn btn-quiet btn-sm" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="mt-2 whitespace-pre-line rounded-[4px] bg-fill p-4 text-[0.9375rem] leading-[1.5]">{snippet.text}</p>
    </div>
  );
}

function Actions({
  actions,
  eventId,
  eventName,
  inviteUrl,
}: {
  actions: "qr"[];
  eventId: string;
  eventName: string;
  inviteUrl: string;
}) {
  const base = `ancular-qr-${eventName.toLowerCase().replace(/[^\w]+/g, "-")}`;
  async function downloadSvg() {
    const svg = await QRCode.toString(inviteUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = `${base}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function downloadPng() {
    const a = document.createElement("a");
    a.href = await QRCode.toDataURL(inviteUrl, { width: 2400, margin: 2, errorCorrectionLevel: "M" });
    a.download = `${base}.png`;
    a.click();
  }
  return (
    <div className="mt-6 flex flex-wrap gap-2">
      {actions.includes("qr") && (
        <>
          <button type="button" className="btn btn-quiet" onClick={downloadPng}>
            Download QR code (PNG)
          </button>
          <button type="button" className="btn btn-quiet" onClick={downloadSvg}>
            SVG for designers
          </button>
        </>
      )}
    </div>
  );
}

export const COVERAGE_TIPS = [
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

function buildSteps(eventName: string, link: string, bigEvent: boolean): Step[] {
  return [
    {
      id: "tell",
      title: "Tell guests",
      lead: "Let guests know before and on the day that photos are shared privately with face matching, and that they get theirs by scanning a QR code while they're there.",
      when: "On the invitation or ticket, in your pre-event posts, and in the printed programme.",
      snippets: [
        {
          where: "Invitation, ticket or confirmation email",
          text: `Photos from ${eventName} will be shared privately on Ancular. On the day, scan the QR code and take one selfie to get the photos you're in. Face matching only runs if you agree to it.`,
        },
        {
          where: "WhatsApp, Instagram or X before the event",
          text: `Coming to ${eventName}? This time you can get every photo you're in, privately. Look for the QR code on the screens and scan it while you're there.`,
        },
        {
          where: "Printed programme or table card (short)",
          text: "Get your photos: scan the QR code and take one selfie. Private: you only see photos of you.",
        },
      ],
    },
    {
      id: "screen",
      title: "Projection",
      lead: "The QR code on the big screens is how most guests join. Send it to whoever runs the screens and stage graphics, so it goes into the event's own slides and LED loops, in the event's branding.",
      when: bigEvent
        ? "As guests arrive, during every break or changeover, and for at least 2 minutes before the end."
        : "As guests arrive, and again before the end.",
      actions: ["qr"],
      snippets: [
        {
          where: "Message to the screens or design team",
          text: `Hi! For ${eventName}, guests will get their photos by scanning a QR code (attached). Could you add it to the screen loop, as large as possible with a clear white square around it, with the line “Get your photos from today: scan, take one selfie”? Please keep it up during breaks and changeovers, and on screen whenever the MC mentions it.`,
        },
        {
          where: "Lower third or LED ticker",
          text: `Get your photos from today → scan the QR code · ${link}`,
        },
        {
          where: "Slide loop between sponsor slides",
          text: "Get your photos from today\nScan the code · take one selfie · see only the photos you're in",
        },
      ],
      tips: [
        {
          title: "Leave it up while it's announced",
          body: "Keep the QR code on screen for the whole announcement and a minute after. People need time to get their phones out.",
        },
        {
          title: "Big and high contrast",
          body: "Dark code on white, at least a quarter of the screen's height. Test it from the back of the room with your own phone before doors open.",
        },
        {
          title: "PNG or SVG",
          body: "PNG works in PowerPoint, Keynote and Canva. Designers will prefer the SVG, which stays sharp at any size.",
        },
      ],
    },
    {
      id: "print",
      title: "Print",
      lead: "Put the QR code where guests' hands and eyes already are, so they can scan it in a quiet moment. Download it and add it to your own designs, in your event's style.",
      when: bigEvent
        ? "Order prints a week ahead. Give the QR code a clear white square around it, at least 3 cm wide on small items and 15 cm on banners."
        : "Give the QR code a clear white square around it, at least 3 cm wide.",
      actions: ["qr"],
      tips: [
        { title: "Hand fans", body: "Outdoor events and halls get hot. A fan with the QR code on the back stays in guests' hands all day." },
        { title: "Cards on seats or tables", body: "A small card on every seat or table, read while people wait for things to start." },
        { title: "Roll-up banners", body: "Beside the stage, at the entrance and by the photo spot. Big enough to scan from a few metres away." },
        { title: "Wristbands, badges and lanyards", body: "For festivals and conferences: the QR code travels with every guest." },
        { title: "Bar, food and toilet queues", body: "Posters where people stand still with their phones out anyway." },
        { title: "Drinks coasters and table tents", body: "For dinners and galas: on every table, right next to the phones." },
        { title: "Label it “Your photos”", body: "If tickets already carry a QR code, label yours clearly (“Your photos”) so guests don't scan the wrong one." },
        { title: "Photo spot backdrop", body: "Add the QR code to the backdrop. Guests pose, then scan to get that exact photo." },
      ],
      snippets: [
        { where: "Headline next to the QR code", text: "Get your photos from today" },
        { where: "Line under the QR code", text: "Scan, take one selfie, and see only the photos you're in." },
        { where: "Small print", text: `Private: you only see photos of you. ${link}` },
      ],
    },
    {
      id: "mc",
      title: "Host or MC to read",
      lead: "An announcement is what gets phones out. Read it twice: once early on, and again near the end, with the QR code on screen.",
      when: bigEvent ? "Early in the event, after a big moment when everyone's watching, and before the last act." : "Early on, and before the end.",
      snippets: [
        {
          where: "Main announcement",
          text: "Quick one: everyone in today's photos can get their own pictures, privately. Scan the QR code on the screen, take one selfie, and you'll only see the photos you're in. Do it now while you're here. It takes 30 seconds, and you'll get a message as soon as your photos are ready.",
        },
        {
          where: "Closing reminder",
          text: "Before you leave: if you haven't scanned the code yet, do it now. One selfie, and we'll message you the moment your photos are ready.",
        },
        {
          where: "Short version for the DJ or hype man",
          text: "Photos! Scan the code on the screen, take one selfie, and you'll get every picture you're in. Do it now!",
        },
      ],
    },
    {
      id: "photos",
      title: "Photographers",
      lead: bigEvent
        ? "Photographers can't capture everyone at a big event, so how they shoot decides how many guests find themselves. Share these with them before the event."
        : "A few habits make sure more guests find themselves. Share these with your photographer.",
      tips: COVERAGE_TIPS,
      snippets: [
        {
          where: "Brief to send your photographers",
          text: "Guests will find their photos by face matching, so please: set up a photo spot at the entrance or exit, take roaming shots among the guests (not just the stage), get close shots of small groups, and upload during the event if you can.",
        },
      ],
    },
    {
      id: "after",
      title: "After the event",
      lead: "Guests who joined during the event get an email when you tell them photos are ready. Then catch anyone who missed the QR code.",
      when: "As soon as the photos are uploaded, ideally the same day.",
      snippets: [
        {
          where: "WhatsApp groups and socials",
          text: `Photos from ${eventName} are ready. Open this link, take one selfie, and you'll only see the pictures you're in: ${link}`,
        },
      ],
      tips: [
        {
          title: "Email everyone who joined",
          body: "Once photos are up, use “Email guests” at the top of the event page. Everyone who joined gets a message with their link.",
        },
        {
          title: "Post the link once, everywhere",
          body: "Share it in the event's WhatsApp groups and on your socials for anyone who didn't scan on the day.",
        },
      ],
    },
  ];
}
