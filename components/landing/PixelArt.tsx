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

function sq(x: Ctx, cs: number, gx: number, gy: number, col: string, a = 1) {
  x.globalAlpha = a;
  x.fillStyle = col;
  x.fillRect(gx * cs, gy * cs, cs - 2, cs - 2);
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

export type PixelVariant = "crowd" | "merge" | "share" | "gather";

export function PixelArt({ variant, height = 240, label }: { variant: PixelVariant; height?: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const draw = () => {
      const W = c.clientWidth, d = window.devicePixelRatio > 1 ? 2 : 1;
      c.width = W * d;
      c.height = height * d;
      const x = c.getContext("2d");
      if (!x) return;
      x.scale(d, d);
      x.clearRect(0, 0, W, height);
      DRAW[variant](x, W, height);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(c);
    return () => ro.disconnect();
  }, [variant, height]);
  return <canvas ref={ref} role="img" aria-label={label} style={{ width: "100%", height, display: "block" }} />;
}
