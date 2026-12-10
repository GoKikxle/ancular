"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The hero picture: the product doing its one job.
 * A wall of event photos, a guest's selfie, a scan across the wall. Every photo
 * she isn't in drops back to a plain square; the ones she's in stay lit in purple
 * and fill her phone: "38 photos of you".
 *
 * Plain CSS transitions driven by one phase state, so it is cheap to run.
 * Thumbnails are 128 px WebP (about 200 KB in all) for mobile data.
 * It pauses off screen and shows the finished state under reduced motion.
 *
 * Photos: Pexels (free to use). The guest in pink is from one birthday shoot by
 * Alexander Mass, the same set the old orbit used.
 */

const COLS = 26;
const ROWS = 7;
const CROWD = Array.from({ length: 22 }, (_, i) => `/landing/match/c${String(i + 2).padStart(2, "0")}.webp`);
// Where her photos sit on the wall (row, col), spread out so the scan finds them one by one.
const MATCHES: [number, number][] = [
  [1, 3], [4, 6], [2, 9], [5, 12], [0, 15], [3, 17], [6, 20], [1, 23],
];
const matchAt = new Map(MATCHES.map(([r, c], i) => [r * COLS + c, i]));

type Phase = "wall" | "scan" | "found";

export function HeroMatch() {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("wall");
  const [count, setCount] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // Show the finished state, without the animation.
      const t = window.setTimeout(() => {
        setPhase("found");
        setCount(4212);
      }, 0);
      return () => clearTimeout(t);
    }
    let timers: number[] = [];
    let raf = 0;
    let visible = false;
    const clear = () => {
      timers.forEach(clearTimeout);
      timers = [];
      cancelAnimationFrame(raf);
    };
    const run = () => {
      clear();
      setPhase("wall");
      setCount(0);
      timers.push(
        window.setTimeout(() => {
          setPhase("scan");
          const t0 = performance.now();
          const tick = (now: number) => {
            const k = Math.min(1, (now - t0) / 2600);
            setCount(Math.round(4212 * (1 - Math.pow(1 - k, 2))));
            if (k < 1) raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        }, 1400),
        window.setTimeout(() => setPhase("found"), 4200),
        window.setTimeout(() => visible && run(), 11500),
      );
    };
    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting;
      if (visible && !was) run();
      if (!visible) clear();
    });
    io.observe(el);
    return () => {
      io.disconnect();
      clear();
    };
  }, []);

  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const m = matchAt.get(i);
      const src = m !== undefined ? `/landing/match/m${m}.webp` : CROWD[(i * 7 + r * 3) % CROWD.length];
      tiles.push(
        <span
          key={i}
          className={m !== undefined ? "hm-tile hm-hit" : "hm-tile"}
          style={{ ["--d" as string]: (c / COLS).toFixed(3) }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" width={128} height={128} decoding="async" />
        </span>,
      );
    }
  }

  return (
    <div
      ref={ref}
      className="hm"
      data-phase={phase}
      role="img"
      aria-label="A wall of event photos. One guest's selfie is matched against them, and only the photos she is in stay, filling her phone: 38 photos of you."
    >
      <div className="hm-wall" aria-hidden="true">
        {tiles}
        <span className="hm-scan" />
      </div>

      <div className="hm-phone" aria-hidden="true">
        <div className="hm-phone-top">
          <span className="hm-dot" />
          Mainland Block Party
        </div>

        <div className="hm-screen hm-screen-scan">
          <div className="hm-selfie">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/match/selfie.webp" alt="" width={160} height={160} />
            <span className="hm-ring" />
          </div>
          <p className="hm-status">
            {phase === "wall" ? "Selfie taken" : "Finding you"}
          </p>
          <p className="hm-count">
            <span className="tabular-nums">{count.toLocaleString("en-GB")}</span> of 4,212 photos checked
          </p>
        </div>

        <div className="hm-screen hm-screen-found">
          <p className="hm-found-k">Only you can see these</p>
          <p className="hm-found">38 photos of you</p>
          <div className="hm-grid">
            {[0, 1, 2, 3, 4].map((i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={`/landing/match/m${i}.webp`} alt="" width={120} height={120} style={{ ["--i" as string]: i }} />
            ))}
            <span className="hm-more">+33</span>
          </div>
          <span className="hm-save btn-glow">Save all</span>
        </div>
      </div>
    </div>
  );
}
