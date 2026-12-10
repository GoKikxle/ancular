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
let REC: { x: number; y: number; s: number }[] | null = null;

function sq(x: Ctx, cs: number, gx: number, gy: number, col: string, a = 1) {
  if (REC) REC.push({ x: gx * cs, y: gy * cs, s: cs - (cs <= 4 ? 1 : 2) });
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
const LIVE: Record<string, number> = { small: 8, room: 30, field: 140, crowd: 20, merge: 16, share: 12, gather: 12 };

export function PixelArt({ variant, height = 240, label }: { variant: PixelVariant; height?: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const x = c.getContext("2d");
    if (!x) return;
    const base = document.createElement("canvas");
    let squares: { x: number; y: number; s: number }[] = [];
    let W = 0, d = 1;
    const draw = () => {
      W = c.clientWidth;
      d = window.devicePixelRatio > 1 ? 2 : 1;
      c.width = base.width = W * d;
      c.height = base.height = height * d;
      const b = base.getContext("2d");
      if (!b) return;
      b.scale(d, d);
      REC = [];
      DRAW[variant](b, W, height);
      squares = REC;
      REC = null;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(base, 0, 0);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(c);

    // Faces being found: squares across the pattern turn purple, hold, and fade back.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, visible = false, last = 0;
    const lit: { i: number; t0: number; dur: number; col: string }[] = [];
    const frame = (now: number) => {
      raf = 0;
      if (!visible || !squares.length) return;
      const want = LIVE[variant] ?? 6;
      while (lit.length < want && now - last > 1200 / want) {
        last += 1200 / want;
        if (now - last > 1200) last = now;
        lit.push({ i: Math.floor(Math.random() * squares.length), t0: now, dur: 1100 + Math.random() * 1300, col: Math.random() < 0.7 ? P : P2 });
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(base, 0, 0);
      x.scale(d, d);
      for (let k = lit.length - 1; k >= 0; k--) {
        const l = lit[k], p = (now - l.t0) / l.dur;
        if (p >= 1) { lit.splice(k, 1); continue; }
        const q = squares[l.i];
        if (!q) continue;
        x.globalAlpha = Math.sin(p * Math.PI);
        x.fillStyle = l.col;
        x.fillRect(q.x, q.y, q.s, q.s);
      }
      // A search sweep: a soft band moves across the pattern, and the squares it passes flash purple.
      const period = 4200, band = Math.max(18, W * 0.07), sx = ((now % period) / period) * (W + band * 4) - band * 2;
      for (const q of squares) {
        const dx = Math.abs(q.x - sx);
        if (dx > band) continue;
        const k = 1 - dx / band;
        x.globalAlpha = k * k * 0.85;
        x.fillStyle = (q.x * 7 + q.y * 13) % 5 < 1 ? P2 : P;
        x.fillRect(q.x, q.y, q.s, q.s);
      }
      x.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduce && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(c);
    return () => {
      ro.disconnect();
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [variant, height]);
  return <canvas ref={ref} role="img" aria-label={label} style={{ width: "100%", height, display: "block" }} />;
}
