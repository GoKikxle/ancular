"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export type TourName = "dashboard" | "event" | "whats-new";

type Step = { target: string; title: string; body: string };

/** Each step points at an element marked data-tour="…". Steps whose element isn't on screen are skipped. */
const TOURS: Record<TourName, Step[]> = {
  dashboard: [
    {
      target: "create",
      title: "Start with an event",
      body: "Each event gets its own invite link and QR code. Create one for every wedding, party or conference you cover.",
    },
    {
      target: "get-started",
      title: "Your checklist",
      body: "Steps tick themselves as you go. Open any step to see how it's done.",
    },
    {
      target: "nav-library",
      title: "Library",
      body: "Keep all your photos here, outside events, in collections and albums. Add the best ones to any event in a few clicks.",
    },
    {
      target: "account-menu",
      title: "Organisation and Settings",
      body: "Open your avatar for Organisation (logo, website, verification and your team) and Settings (plan and billing).",
    },
  ],
  // For people who used Ancular before teams: what moved. Shown once.
  "whats-new": [
    {
      target: "account-switcher",
      title: "Switch between accounts",
      body: "You're on a team. Pick your own account or the team's here. Events, the Library and new events all follow what you pick.",
    },
    {
      target: "account-menu",
      title: "Organisation and Settings have moved",
      body: "Your logo, verification, team and plan now live under your avatar. They always belong to your own account, whichever one you're working in.",
    },
  ],
  event: [
    {
      target: "upload",
      title: "Upload photos",
      body: "Upload during or after the event, or drag photos onto the page. Faces are found as each photo lands.",
    },
    {
      target: "add-library",
      title: "Or add from your Library",
      body: "Already have the photos in your Library? Pick them here instead of uploading again.",
    },
    {
      target: "tab-share",
      title: "Share with guests",
      body: "Copy the invite link or show the QR code. Guests take one selfie and see only the photos they're in.",
    },
    {
      target: "tab-guests",
      title: "See who joined",
      body: "Everyone who opens your invite shows here. For invite-only events, approve guests here too.",
    },
    {
      target: "tab-settings",
      title: "Event settings",
      body: "Change the name, date and cover, who can join, and when photos go live.",
    },
  ],
};

const seenKey = (name: TourName) => `ancular-tour-${name}-v1`;
const EVENT = "ancular-tour";
/** The tour and checklist are for desktop only. */
export const DESKTOP = "(min-width: 1024px)";

/** Start a tour from anywhere, e.g. a "Take the tour" button. */
export function startTour(name: TourName) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: name }));
}

function visibleTarget(name: string) {
  const el = document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
}

/** Plays the first time someone lands on a page; mount once per page that has a tour. */
export function TourAuto({ name, delay = 600 }: { name: TourName; delay?: number }) {
  useEffect(() => {
    let seen = true;
    try {
      seen = localStorage.getItem(seenKey(name)) === "1";
    } catch {
      /* storage blocked: don't nag */
    }
    if (seen) return;
    const t = setTimeout(() => startTour(name), delay);
    return () => clearTimeout(t);
  }, [name, delay]);
  return null;
}

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 6;

/** The tour overlay. Mounted once in the app layout. */
export function Tour() {
  const [name, setName] = useState<TourName | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(180);
  const cardRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // "Take the tour again" from another page lands on /dashboard?tour=1.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("tour") !== "1") return;
    url.searchParams.delete("tour");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    const t = setTimeout(() => startTour("dashboard"), 600);
    return () => clearTimeout(t);
  }, [pathname]);

  const finish = useCallback(() => {
    if (name) {
      try {
        localStorage.setItem(seenKey(name), "1");
      } catch {
        /* storage blocked */
      }
    }
    setName(null);
    setRect(null);
  }, [name]);

  useEffect(() => {
    const onStart = (e: Event) => {
      if (!window.matchMedia(DESKTOP).matches) return;
      const n = (e as CustomEvent<TourName>).detail;
      const live = (TOURS[n] ?? []).filter((s) => visibleTarget(s.target));
      if (!live.length) return;
      setSteps(live);
      setI(0);
      setName(n);
    };
    window.addEventListener(EVENT, onStart);
    return () => window.removeEventListener(EVENT, onStart);
  }, []);

  // Point at the current step's element, and follow it on scroll and resize.
  useEffect(() => {
    if (!name) return;
    const el = visibleTarget(steps[i]?.target ?? "");
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
      });
    };
    measure();
    const t = setTimeout(measure, 350);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [name, steps, i]);

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [rect, i]);

  useEffect(() => {
    if (!name) return;
    cardRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setI((v) => Math.min(v + 1, steps.length - 1));
      if (e.key === "ArrowLeft") setI((v) => Math.max(v - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [name, steps.length, finish, i]);

  if (!name || !rect) return null;
  const step = steps[i];
  const last = i === steps.length - 1;

  // The card sits below the element if it fits, otherwise above; kept inside the screen.
  const vw = window.innerWidth, vh = window.innerHeight;
  const W = Math.min(340, vw - 24);
  const below = rect.top + rect.height + 12 + cardH < vh;
  const top = below ? rect.top + rect.height + 12 : Math.max(12, rect.top - 12 - cardH);
  const left = Math.min(Math.max(12, rect.left + rect.width / 2 - W / 2), vw - W - 12);

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="tour-catch" onClick={finish} />
      <div className="tour-spot" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />
      <div ref={cardRef} className="tour-card" tabIndex={-1} style={{ top, left, width: W }}>
        <p className="t-meta">
          {i + 1} of {steps.length}
        </p>
        <h2 id="tour-title" className="t-item mt-1">
          {step.title}
        </h2>
        <p className="t-item-sub mt-1">{step.body}</p>
        <div className="mt-4 flex items-center gap-2">
          {!last && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={finish}>
              Skip tour
            </button>
          )}
          <span className="ml-auto" />
          {i > 0 && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setI(i - 1)}>
              Back
            </button>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={() => (last ? finish() : setI(i + 1))}>
            {last ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
