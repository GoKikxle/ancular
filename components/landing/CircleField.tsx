"use client";

/**
 * Brand-gradient circle grids that fill up one circle at a time, hold, fade and loop while on
 * screen. Draws the gradient once to an offscreen canvas, then reveals it through circles.
 * The CSS version (mask on ::before) stays as the fallback without JS or with reduced motion;
 * the parent gets .has-field so that fallback is hidden while the canvas runs.
 */

import { useEffect, useRef } from "react";

type Blob = { x: number; y: number; rx: number; ry: number; c: string };
type Spec = { cell: number; mobileCell?: number; base: string; blobs: Blob[]; fade?: boolean; bottom?: boolean };

// Mirrors the CSS gradients (positions and radii as fractions of the box).
const SPECS: Record<string, Spec> = {
  small: {
    cell: 110,
    base: "#ffa35a",
    blobs: [
      { x: 0.2, y: 0.2, rx: 0.6, ry: 0.6, c: "#ff3fe0" },
      { x: 0.75, y: 0.4, rx: 0.6, ry: 0.6, c: "#ff6a1f" },
      { x: 0.4, y: 1, rx: 0.7, ry: 0.6, c: "#c9b8ff" },
    ],
  },
  room: {
    cell: 44,
    base: "#b9a6ff",
    blobs: [
      { x: 0.15, y: 0.25, rx: 0.5, ry: 0.6, c: "#ff6a1f" },
      { x: 0.6, y: 0.3, rx: 0.55, ry: 0.6, c: "#c9b8ff" },
      { x: 0.85, y: 0.9, rx: 0.6, ry: 0.7, c: "#1557ff" },
    ],
  },
  field: {
    cell: 14,
    base: "#6fb6ff",
    blobs: [
      { x: 0.2, y: 0.2, rx: 0.5, ry: 0.55, c: "#8a3cff" },
      { x: 0.8, y: 0.3, rx: 0.55, ry: 0.6, c: "#ff3fe0" },
      { x: 0.5, y: 1, rx: 0.7, ry: 0.7, c: "#1557ff" },
    ],
  },
  close: {
    cell: 120,
    mobileCell: 84,
    base: "#7db9ff",
    fade: true,
    bottom: true,
    blobs: [
      { x: 0.18, y: 0.62, rx: 0.38, ry: 0.22, c: "#ff3fe0" },
      { x: 0.08, y: 0.78, rx: 0.34, ry: 0.24, c: "#ff6a1f" },
      { x: 0.4, y: 0.7, rx: 0.3, ry: 0.2, c: "#ffa35a" },
      { x: 0.92, y: 0.6, rx: 0.4, ry: 0.3, c: "#8a3cff" },
      { x: 0.66, y: 0.92, rx: 0.4, ry: 0.28, c: "#1557ff" },
      { x: 0.3, y: 1, rx: 0.36, ry: 0.26, c: "#b38cff" },
    ],
  },
};

const FILL_MS = 3200; // time to fill every circle
const POP_MS = 420; // each circle's grow-in
const HOLD_MS = 2600;
const FADE_MS = 700;

function paintGradient(g: CanvasRenderingContext2D, w: number, h: number, spec: Spec) {
  g.fillStyle = spec.base;
  g.fillRect(0, 0, w, h);
  // CSS radial-gradient(rx ry at x y, c 0%, transparent 70%), layered bottom-up like CSS.
  for (const b of [...spec.blobs].reverse()) {
    g.save();
    g.translate(b.x * w, b.y * h);
    g.scale(b.rx * w, b.ry * h);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    rg.addColorStop(0, b.c);
    rg.addColorStop(0.7, b.c + "00");
    g.fillStyle = rg;
    g.fillRect(-2, -2, 4, 4);
    g.restore();
  }
}

export function CircleField({ variant }: { variant: keyof typeof SPECS }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    if (!cv || !host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const spec = SPECS[variant];
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let grad: HTMLCanvasElement | null = null;
    let cells: { x: number; y: number; r: number; a: number; t: number }[] = [];
    let raf = 0;
    let t0 = 0;
    let visible = false;

    const layout = () => {
      const r = host.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width));
      h = Math.max(1, Math.round(r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;

      grad = document.createElement("canvas");
      grad.width = w * dpr;
      grad.height = h * dpr;
      const g = grad.getContext("2d")!;
      g.scale(dpr, dpr);
      paintGradient(g, w, h, spec);

      const s = spec.mobileCell && w < 640 ? spec.mobileCell : spec.cell;
      const cols = Math.ceil(w / s) + 1;
      const rows = Math.ceil(h / s) + 1;
      const x0 = (w - cols * s) / 2;
      const y0 = spec.bottom ? h - rows * s : (h - rows * s) / 2;
      cells = [];
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const cx = x0 + i * s + s / 2;
          const cy = y0 + j * s + s / 2;
          let a = 1;
          if (spec.fade) a = Math.min(1, Math.max(0, (cy / h - 0.46) / 0.54)); // matches the CSS fade
          if (a <= 0.01 || cx < -s || cx > w + s || cy < -s || cy > h + s) continue;
          cells.push({ x: cx, y: cy, r: s / 2, a, t: 0 });
        }
      }
      // A gentle, scattered order: mostly left to right, with some shuffle, like a crowd arriving.
      const n = cells.length;
      cells
        .map((c) => ({ c, k: c.x / w + (c.y / h) * 0.25 + Math.random() * 0.45 }))
        .sort((p, q) => p.k - q.k)
        .forEach(({ c }, idx) => (c.t = (idx / Math.max(1, n - 1)) * FILL_MS));
    };

    const draw = (now: number) => {
      if (!grad) return;
      if (!t0) t0 = now;
      const cycle = FILL_MS + POP_MS + HOLD_MS + FADE_MS;
      const t = (now - t0) % cycle;
      const fadeOut = t > FILL_MS + POP_MS + HOLD_MS ? 1 - (t - FILL_MS - POP_MS - HOLD_MS) / FADE_MS : 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const c of cells) {
        const k = Math.min(1, Math.max(0, (t - c.t) / POP_MS));
        if (k <= 0) continue;
        const e = 1 - Math.pow(1 - k, 3);
        const r = c.r * (0.4 + 0.6 * e) * 0.985;
        ctx.globalAlpha = c.a * e * fadeOut;
        ctx.save();
        ctx.beginPath();
        ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
        ctx.clip();
        const sx = Math.max(0, (c.x - c.r) * dpr);
        const sy = Math.max(0, (c.y - c.r) * dpr);
        const sw = Math.min(grad.width - sx, c.r * 2 * dpr);
        const sh = Math.min(grad.height - sy, c.r * 2 * dpr);
        if (sw > 0 && sh > 0) ctx.drawImage(grad, sx, sy, sw, sh, sx / dpr, sy / dpr, sw / dpr, sh / dpr);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (visible) raf = requestAnimationFrame(draw);
    };

    layout();
    host.classList.add("has-field");

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        cancelAnimationFrame(raf);
        if (visible) {
          t0 = 0; // start a fresh fill each time it comes into view
          raf = requestAnimationFrame(draw);
        }
      },
      { threshold: 0.15 },
    );
    io.observe(host);

    let rt = 0;
    const onResize = () => {
      window.clearTimeout(rt);
      rt = window.setTimeout(layout, 150);
    };
    window.addEventListener("resize", onResize);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      host.classList.remove("has-field");
    };
  }, [variant]);

  return <canvas ref={ref} className="h5-field" aria-hidden="true" />;
}
