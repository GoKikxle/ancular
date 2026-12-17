"use client";

/**
 * Homepage motion (Dec 2026). Small, library-free helpers so each piece of UI on the
 * homepage "acts out" what the product does when it comes into view, in the spirit of
 * getroutely.co.uk. Everything is visible without JavaScript and with reduced motion.
 *
 *  - <MotionRoot/>  marks [data-m] elements with data-in once they are in view.
 *                   Elements already on screen when the page loads are shown at once.
 *                   [data-loop="ms"] blocks replay their animations every few seconds
 *                   while on screen (cards fade out softly, then play again).
 *                   Add data-loop-soft to replay without the fade (counters only).
 *  - <Count/>       counts a number up when it comes into view, and on every loop.
 *  - <Words/>       brightens a paragraph word by word, on a loop while it is on screen.
 *  - <HeroCursor/>  a cursor that taps "Find my photos", then "Save all 38", synced to the
 *                   CSS timeline of the hero cards. Loops with the hero, on desktop only.
 */

import { useEffect, useRef, useState } from "react";

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Opens the FAQ question named in the address (#faq-…), on load and when the link changes. */
function useFaqHash() {
  useEffect(() => {
    const open = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (!h.startsWith("faq-")) return;
      const el = document.getElementById(h);
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView({ block: "start" });
      }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
}

export function MotionRoot() {
  useFaqHash();
  useEffect(() => {
    if (reduced()) return;
    const root = document.documentElement;
    const wide = window.innerWidth >= 900;
    // On wide screens the pinned story drives its own panels.
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-m]")).filter(
      (el) => !(wide && el.hasAttribute("data-story-panel")),
    );
    const vh = window.innerHeight;

    // Stagger children: [data-m="kids"] gives each direct child a delay.
    for (const el of els) {
      if (el.dataset.m === "kids") {
        const step = Number(el.dataset.step || 90);
        Array.from(el.children).forEach((c, i) => (c as HTMLElement).style.setProperty("--d", `${i * step}ms`));
      }
    }

    // Anything already on screen stays as it is: no flash, no replay.
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) el.dataset.in = "1";
    }
    root.classList.add("m-on");

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.in = "1";
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.15 },
    );
    for (const el of els) if (!el.dataset.in) io.observe(el);

    // Slow parallax for [data-parallax] backgrounds.
    const par = Array.from(document.querySelectorAll<HTMLElement>("[data-parallax]"));
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        for (const el of par) {
          const r = el.getBoundingClientRect();
          const p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight; // -1..1 around centre
          el.style.setProperty("--py", `${Math.max(-1, Math.min(1, p)) * -40}px`);
        }
      });
    };
    if (par.length) {
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    // Pinned stories: scrolling through [data-story] swaps the active step and panel (wide screens).
    const stories = Array.from(document.querySelectorAll<HTMLElement>("[data-story]"));
    let sraf = 0;
    const onStory = () => {
      cancelAnimationFrame(sraf);
      sraf = requestAnimationFrame(() => {
        if (window.innerWidth < 900) return;
        for (const st of stories) {
          const steps = Array.from(st.querySelectorAll<HTMLElement>("[data-story-step]"));
          const panels = Array.from(st.querySelectorAll<HTMLElement>("[data-story-panel]"));
          const r = st.getBoundingClientRect();
          const span = Math.max(1, r.height - window.innerHeight);
          const p = Math.min(0.999, Math.max(0, -r.top / span));
          const i = Math.floor(p * steps.length);
          if (st.dataset.active === String(i)) continue;
          st.dataset.active = String(i);
          steps.forEach((el, k) => el.toggleAttribute("data-on", k === i));
          panels.forEach((el, k) => {
            el.toggleAttribute("data-on", k === i);
            if (k === i) el.dataset.in = "1";
            else delete el.dataset.in;
          });
        }
      });
    };
    if (stories.length) {
      onStory();
      window.addEventListener("scroll", onStory, { passive: true });
      window.addEventListener("resize", onStory);
    }

    // Loops: replay a block's animations every data-loop ms while it is on screen.
    const timers = new Map<Element, number>();
    const replay = (el: HTMLElement) => {
      const restart = () => {
        for (const a of el.getAnimations({ subtree: true })) {
          if ((a as Animation & { _mFade?: boolean })._mFade) continue;
          a.currentTime = 0;
          a.play();
        }
        el.dispatchEvent(new CustomEvent("m-replay"));
      };
      if (el.hasAttribute("data-loop-soft")) return restart();
      const cards = Array.from(el.querySelectorAll<HTMLElement>(".h5-card"));
      const fades = cards.map((c) => {
        const f = c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease", fill: "forwards" });
        (f as Animation & { _mFade?: boolean })._mFade = true;
        return f;
      });
      window.setTimeout(() => {
        restart();
        fades.forEach((f) => f.cancel());
      }, 500);
    };
    const loopIo = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          const ms = Number(el.dataset.loop) || 8000;
          if (e.isIntersecting && !timers.has(el)) timers.set(el, window.setInterval(() => replay(el), ms));
          if (!e.isIntersecting && timers.has(el)) {
            window.clearInterval(timers.get(el));
            timers.delete(el);
          }
        }
      },
      { threshold: 0.25 },
    );
    document.querySelectorAll<HTMLElement>("[data-loop]").forEach((el) => loopIo.observe(el));

    return () => {
      io.disconnect();
      loopIo.disconnect();
      timers.forEach((t) => window.clearInterval(t));
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onStory);
      window.removeEventListener("resize", onStory);
      root.classList.remove("m-on");
    };
  }, []);
  return null;
}

const nf = new Intl.NumberFormat("en-GB");

/** Counts up to `to` the first time it scrolls into view. Renders the final value on the server. */
export function Count({ to, ms = 1400, delay = 0 }: { to: number; ms?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(to);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    let raf = 0;
    let t0 = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      t0 = 0;
      setV(0);
      raf = requestAnimationFrame(tick);
    };
    const loop = el.closest("[data-loop]");
    loop?.addEventListener("m-replay", run);
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) {
      return () => {
        loop?.removeEventListener("m-replay", run);
        cancelAnimationFrame(raf);
      };
    }
    setV(0);
    const tick = (t: number) => {
      if (!t0) t0 = t + delay;
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      const e = 1 - Math.pow(1 - k, 3);
      setV(Math.round(to * e));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          raf = requestAnimationFrame(tick);
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      loop?.removeEventListener("m-replay", run);
      cancelAnimationFrame(raf);
    };
  }, [to, ms, delay]);

  return (
    <span ref={ref} className="tabular-nums">
      {nf.format(v)}
    </span>
  );
}

/**
 * Splits text into words that brighten one after another while the paragraph is on screen,
 * hold, then dim and go again.
 */
export function Words({ text, ms = 3200, hold = 4500 }: { text: string; ms?: number; hold?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const words = Array.from(el.querySelectorAll<HTMLElement>(".mw"));
    el.classList.add("mw-on");
    let raf = 0;
    let timer = 0;
    let running = false;
    const light = (n: number) => words.forEach((w, i) => w.classList.toggle("mw-lit", i < n));
    const cycle = () => {
      if (!running) return;
      light(0);
      let t0 = 0;
      const tick = (t: number) => {
        if (!t0) t0 = t + 400;
        const k = Math.min(1, Math.max(0, (t - t0) / ms));
        light(Math.round(k * words.length));
        if (k < 1) raf = requestAnimationFrame(tick);
        else timer = window.setTimeout(cycle, hold);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !running) {
          running = true;
          cycle();
        } else if (!e.isIntersecting && running) {
          running = false;
          cancelAnimationFrame(raf);
          window.clearTimeout(timer);
          light(words.length);
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [ms, hold]);

  const parts = text.split(" ");
  return (
    <span ref={ref}>
      {parts.map((w, i) => (
        <span key={i} className="mw">
          {w}
          {i < parts.length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}

/**
 * The hero cursor. Timeline (seconds after the hero cards start):
 *   0.5 fades in · 1.3 over "Find my photos" · 1.45 taps · 2.8 over "Save all 38" · 3.0 taps · 3.9 fades out.
 * The CSS side (.h5-hero-ui …) uses the same times for the cards, presses and thumbnails.
 */
export function HeroCursor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cur = ref.current;
    const ui = cur?.parentElement;
    if (!cur || !ui || reduced() || window.innerWidth < 900) return;

    const b1 = ui.querySelector<HTMLElement>(".h5-invite .h5-ui-btn");
    const b2 = ui.querySelector<HTMLElement>(".h5-result .h5-ui-btn");
    if (!b1 || !b2) return;

    const box = ui.getBoundingClientRect();
    const at = (el: HTMLElement, fx: number, fy: number) => {
      const r = el.getBoundingClientRect();
      return `translate(${r.left - box.left + r.width * fx}px, ${r.top - box.top + r.height * fy}px)`;
    };
    const start = `translate(${box.width * 0.62}px, ${box.height + 60}px)`;
    const p1 = at(b1, 0.62, 0.55);
    const p2 = at(b2, 0.55, 0.55);
    const end = `translate(${box.width * 0.9}px, ${box.height * 0.8}px)`;

    const T = 4200;
    const k = (s: number) => (s * 1000) / T;
    const anim = cur.animate(
      [
        { offset: 0, transform: `${start} scale(1)`, opacity: 0 },
        { offset: k(0.5), transform: `${start} scale(1)`, opacity: 0 },
        { offset: k(0.7), opacity: 1, easing: "cubic-bezier(.3,.7,.2,1)" },
        { offset: k(1.3), transform: `${p1} scale(1)` },
        { offset: k(1.45), transform: `${p1} scale(.82)` },
        { offset: k(1.6), transform: `${p1} scale(1)`, easing: "cubic-bezier(.45,0,.2,1)" },
        { offset: k(2.8), transform: `${p2} scale(1)` },
        { offset: k(3.0), transform: `${p2} scale(.82)` },
        { offset: k(3.15), transform: `${p2} scale(1)`, opacity: 1, easing: "cubic-bezier(.4,0,.6,1)" },
        { offset: k(3.9), transform: `${end} scale(1)`, opacity: 0 },
        { offset: 1, transform: `${end} scale(1)`, opacity: 0 },
      ],
      { duration: T, fill: "forwards" },
    );

    // Line the cursor up with the CSS animation on the invite card.
    const cssAnim = ui.querySelector<HTMLElement>(".h5-invite")?.getAnimations()[0];
    const cssStart = cssAnim?.startTime;
    if (typeof cssStart === "number") anim.startTime = cssStart;

    return () => anim.cancel();
  }, []);

  return (
    <div ref={ref} className="h5-cursor" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22">
        <path
          d="M5 3.2v15.1c0 .5.6.8 1 .4l3.6-3.4 2.4 5.5c.2.4.6.6 1 .4l1.9-.8c.4-.2.6-.6.4-1l-2.4-5.4 5-.4c.5 0 .7-.6.4-1L6 2.8c-.4-.3-1-.1-1 .4Z"
          fill="#000"
          stroke="#fff"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
