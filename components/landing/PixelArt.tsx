"use client";

import { useEffect, useRef } from "react";

/**
 * Square-pixel clusters from the pattern library, drawn in code so they stay sharp at any
 * size. Each square is a photo: ink and greys for the event, purple for the ones that are you.
 */
const INK = "#211e26", G1 = "#5b5663", G2 = "#a39fab", G3 = "#d6d3dc", P = "#7b55ea", P2 = "#b7a3ff";
type Ctx = CanvasRenderingContext2D;

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const gauss = (r: () => number) => (r() + r() + r() + r() - 2) / 2;

// While a pattern is drawn, every square is noted here so the animation can light them up later.
type Sq = { x: number; y: number; s: number; c: string; a: number; ox: number; oy: number; vx: number; vy: number; ph: number };
let REC: Sq[] | null = null;

function sq(x: Ctx, cs: number, gx: number, gy: number, col: string, a = 1) {
  if (REC) {
    REC.push({ x: gx * cs, y: gy * cs, s: cs - (cs <= 4 ? 1 : 2), c: col, a, ox: 0, oy: 0, vx: 0, vy: 0, ph: Math.random() * 6.28 });
    return;
  }
  x.globalAlpha = a;
  x.fillStyle = col;
  const gap = cs <= 4 ? 1 : 2;
  x.fillRect(gx * cs, gy * cs, cs - gap, cs - gap);
  x.globalAlpha = 1;
}

const DRAW: Record<string, (x: Ctx, W: number, H: number) => void> = {
  crowd(x, W, H) {
    const r = rng(5), cs = W < 560 ? 6 : 9, cx = W / cs / 2, cy = H / cs / 2, seen = new Set<string>();
    const lobes = [[0, 0, 7], [-12, -2, 6], [11, 3, 6], [-5, 6, 5], [17, -4, 4], [-19, 5, 4], [4, -7, 4]];
    for (let i = 0; i < 4200; i++) {
      const L = lobes[Math.floor(r() * lobes.length)], sx = L[2] * (r() < 0.15 ? 3 : 1.5);
      const gx = Math.round(cx + L[0] * 1.5 + gauss(r) * sx), gy = Math.round(cy + L[1] + gauss(r) * sx * 0.6);
      const k = gx + "," + gy;
      if (seen.has(k)) continue;
      seen.add(k);
      const dd = Math.hypot((gx - cx - L[0] * 1.5) / 1.5, gy - cy - L[1]) / L[2];
      if (dd > 0.9 && r() < 0.35) continue;
      sq(x, cs, gx, gy, dd < 0.6 ? INK : dd < 1.1 ? G1 : dd < 1.7 ? G2 : G3, dd > 2 ? 0.7 : 1);
    }
    for (let i = 0; i < 16; i++) {
      const L = lobes[Math.floor(r() * lobes.length)];
      sq(x, cs, Math.round(cx + L[0] * 1.5 + gauss(r) * L[2]), Math.round(cy + L[1] + gauss(r) * L[2] * 0.5), i % 3 ? P : P2);
    }
  },
  merge(x, W, H) {
    const r = rng(17), cs = 9, cols = W / cs, rows = H / cs, seen = new Set<string>();
    const starts = [rows * 0.18, rows * 0.5, rows * 0.82];
    for (let i = 0; i < 3000; i++) {
      const s = starts[i % 3], t = r(), gx = Math.round(t * cols);
      const mid = s + (rows / 2 - s) * Math.min(1, t / 0.6) ** 1.6, sp = t < 0.6 ? 2.2 : 2.2 + (t - 0.6) * 6;
      const gy = Math.round(mid + gauss(r) * sp), k = gx + "," + gy;
      if (seen.has(k)) continue;
      seen.add(k);
      let col = t < 0.6 ? [INK, G1, G2][i % 3] : r() < 0.5 ? INK : G1;
      if (t > 0.72 && Math.abs(gy - rows / 2) < 1.5 && r() < 0.5) col = P;
      sq(x, cs, gx, gy, col);
    }
  },
  share(x, W, H) {
    const r = rng(29), cs = 9, cols = W / cs, rows = H / cs, ox = Math.round(cols * 0.2), oy = Math.round(rows / 2);
    for (let gx = ox - 3; gx <= ox + 3; gx++) for (let gy = oy - 3; gy <= oy + 3; gy++) if (r() < 0.92) sq(x, cs, gx, gy, (gx + gy) % 4 ? P : P2);
    const ends = [[0.62, 0.18], [0.85, 0.42], [0.7, 0.75], [0.9, 0.85]];
    for (const [ex, ey] of ends) {
      const tx = ex * cols, ty = ey * rows;
      for (let s = 0; s < 1; s += 0.045) {
        const gx = Math.round(ox + 4 + (tx - ox - 4) * s), gy = Math.round(oy + (ty - oy) * s + Math.sin(s * Math.PI) * -2);
        if (r() < 0.6) sq(x, cs, gx, gy, s < 0.5 ? P2 : G2, 0.8);
      }
      for (let i = 0; i < 7; i++) sq(x, cs, Math.round(tx + gauss(r) * 1.3), Math.round(ty + gauss(r) * 1.3), i < 3 ? P : INK);
    }
  },
  gather(x, W, H) {
    const r = rng(23), cs = 9, cols = Math.floor(W / cs), rows = Math.floor(H / cs), tx = Math.floor(cols * 0.8), ty = Math.floor(rows / 2);
    for (let gx = 0; gx < cols; gx++)
      for (let gy = 0; gy < rows; gy++) {
        const t = gx / cols, dy = Math.abs(gy - ty), band = (1 - t) * rows * 0.5 + 3;
        if (dy > band || r() > 0.55 - t * 0.25 || gx > tx - 1) continue;
        sq(x, cs, gx, gy, t < 0.4 ? INK : t < 0.65 ? G1 : G2, t < 0.15 ? 0.6 : 1);
      }
    for (let gx = tx; gx < tx + 6; gx++) for (let gy = ty - 3; gy < ty + 3; gy++) sq(x, cs, gx, gy, (gx + gy) % 5 ? P : P2);
  },
};

/** Scale: a close gathering, a full room, a field of thousands. Purple squares are the guests finding themselves. */
function scaleDraw(kind: "small" | "room" | "field") {
  return (x: Ctx, W: number, H: number) => {
    const r = rng(kind === "small" ? 7 : kind === "room" ? 13 : 19);
    if (kind === "small") {
      // A few dozen photos: a loose round gathering, like guests around one table.
      const cs = 12, cx = Math.floor(W / cs / 2), cy = Math.floor(H / cs / 2);
      for (let gy = cy - 6; gy <= cy + 6; gy++)
        for (let gx = cx - 9; gx <= cx + 9; gx++) {
          const d = Math.hypot((gx - cx) / 1.45, gy - cy);
          if (d > 6.2 || r() < (d > 4.6 ? 0.55 : 0.18)) continue;
          const v = r();
          sq(x, cs, gx, gy, v < 0.1 ? P : v < 0.14 ? P2 : d < 2.5 ? INK : d < 4.4 ? G1 : G2);
        }
      return;
    }
    if (kind === "room") {
      // Hundreds, in rows: an audience facing a stage.
      const cs = 8, cols = Math.floor(W / cs), rows = Math.floor(H / cs), top = 4;
      for (let gx = Math.floor(cols * 0.3); gx < Math.floor(cols * 0.7); gx++) sq(x, cs, gx, 1, INK);
      for (let gy = top; gy < rows - 1; gy++) {
        const row = gy - top, half = Math.floor(cols * 0.22 + row * 0.9);
        for (let gx = Math.floor(cols / 2 - half); gx < Math.floor(cols / 2 + half); gx++) {
          if (gx < 0 || gx >= cols || (gx === Math.floor(cols / 2) && row % 2 === 0) || r() < 0.12) continue;
          const v = r();
          sq(x, cs, gx, gy, v < 0.045 ? P : v < 0.06 ? P2 : v < 0.35 ? INK : v < 0.7 ? G1 : G2);
        }
      }
      return;
    }
    // Tens of thousands: a field to the edges, thinning into the distance.
    const cs = 4, cols = Math.floor(W / cs), rows = Math.floor(H / cs);
    for (let gy = 0; gy < rows; gy++) {
      const depth = gy / rows;
      for (let gx = 0; gx < cols; gx++) {
        if (r() > 0.35 + depth * 0.6) continue;
        const v = r();
        sq(x, cs, gx, gy, v < 0.018 ? P : v < 0.024 ? P2 : depth < 0.3 ? (v < 0.5 ? G2 : G3) : depth < 0.65 ? (v < 0.5 ? G1 : G2) : v < 0.55 ? INK : G1, 1);
      }
    }
  };
}
DRAW.small = scaleDraw("small");
DRAW.room = scaleDraw("room");
DRAW.field = scaleDraw("field");

export type PixelVariant = "crowd" | "merge" | "share" | "gather" | "small" | "room" | "field";

/** How many squares are lit at once: a handful at a table, a constant shimmer across a field. */
const LIVE: Record<string, number> = { small: 10, room: 40, field: 180, crowd: 24, merge: 18, share: 14, gather: 14 };
/** Colours a square can turn as it changes: purple most often, then the inks and greys. */
const SWAP = [P, P, P, P2, P2, INK, INK, G1, G2];

export function PixelArt({ variant, height = 240, label }: { variant: PixelVariant; height?: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const x = c.getContext("2d");
    if (!x) return;
    let squares: Sq[] = [];
    let W = 0, d = 1;
    const build = () => {
      W = c.clientWidth;
      d = window.devicePixelRatio > 1 ? 2 : 1;
      c.width = W * d;
      c.height = height * d;
      REC = [];
      DRAW[variant](x, W, height);
      squares = REC;
      REC = null;
    };

    // Each square is a guest. They breathe in place, change colour now and then, and scatter from the pointer.
    const lit: { i: number; t0: number; dur: number; col: string }[] = [];
    const pointer = { x: -1e4, y: -1e4, on: false };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, visible = false, last = 0, prev = 0;

    const paint = (now: number) => {
      x.setTransform(d, 0, 0, d, 0, 0);
      x.clearRect(0, 0, W, height);
      const litMap = new Map<number, { a: number; col: string }>();
      for (let k = lit.length - 1; k >= 0; k--) {
        const l = lit[k], p = (now - l.t0) / l.dur;
        if (p >= 1) { lit.splice(k, 1); continue; }
        litMap.set(l.i, { a: Math.sin(p * Math.PI), col: l.col });
      }
      for (let i = 0; i < squares.length; i++) {
        const q = squares[i], px = q.x + q.ox, py = q.y + q.oy;
        x.globalAlpha = q.a;
        x.fillStyle = q.c;
        x.fillRect(px, py, q.s, q.s);
        const l = litMap.get(i);
        if (l) {
          x.globalAlpha = l.a;
          x.fillStyle = l.col;
          x.fillRect(px, py, q.s, q.s);
        }
      }
      x.globalAlpha = 1;
    };

    const frame = (now: number) => {
      raf = 0;
      if (!visible || !squares.length) return;
      const dt = prev ? Math.min(0.033, (now - prev) / 1000) : 0.016;
      prev = now;
      const want = LIVE[variant] ?? 6;
      while (lit.length < want && now - last > 1200 / want) {
        last += 1200 / want;
        if (now - last > 1200) last = now;
        lit.push({ i: Math.floor(Math.random() * squares.length), t0: now, dur: 900 + Math.random() * 2200, col: SWAP[Math.floor(Math.random() * SWAP.length)] });
      }
      const R = Math.max(46, Math.min(90, W * 0.22));
      for (const q of squares) {
        // A little drift so the piece never sits still.
        const wx = Math.sin(now / 1300 + q.ph) * 0.9, wy = Math.cos(now / 1700 + q.ph * 1.3) * 0.9;
        let fx = (wx - q.ox) * 40, fy = (wy - q.oy) * 40;
        if (pointer.on) {
          const dx = q.x + q.s / 2 + q.ox - pointer.x, dy = q.y + q.s / 2 + q.oy - pointer.y, dist = Math.hypot(dx, dy);
          if (dist < R && dist > 0.01) {
            const push = (1 - dist / R) ** 2 * 9000;
            fx += (dx / dist) * push;
            fy += (dy / dist) * push;
          }
        }
        q.vx = (q.vx + fx * dt) * 0.86;
        q.vy = (q.vy + fy * dt) * 0.86;
        q.ox += q.vx * dt * 10;
        q.oy += q.vy * dt * 10;
      }
      paint(now);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (visible && !reduce && !raf) {
        prev = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    build();
    paint(performance.now());
    const ro = new ResizeObserver(() => {
      build();
      paint(performance.now());
    });
    ro.observe(c);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      start();
    });
    io.observe(c);
    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.on = true;
    };
    const leave = () => {
      pointer.on = false;
    };
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerdown", move);
    c.addEventListener("pointerleave", leave);
    c.addEventListener("pointerup", (e) => e.pointerType !== "mouse" && leave());
    return () => {
      ro.disconnect();
      io.disconnect();
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerdown", move);
      c.removeEventListener("pointerleave", leave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [variant, height]);
  return <canvas ref={ref} role="img" aria-label={label} style={{ width: "100%", height, display: "block", touchAction: "pan-y" }} />;
}
