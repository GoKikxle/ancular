"use client";

import { useEffect, useRef } from "react";

/** Specks of seed fluff drifting across a dark panel. Pauses off screen and for reduced motion. */
export function Drift({ count = 140 }: { count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext("2d");
    if (!c || !x) return;
    let W = 0, H = 0;
    const d = window.devicePixelRatio > 1 ? 2 : 1;
    // A still field of fine stipple across the whole panel, so the seed's texture runs behind the card.
    const field = document.createElement("canvas");
    const size = () => {
      W = c.clientWidth;
      H = c.clientHeight;
      c.width = field.width = W * d;
      c.height = field.height = H * d;
      const f = field.getContext("2d");
      if (!f) return;
      f.scale(d, d);
      const n = Math.round((W * H) / 260);
      for (let i = 0; i < n; i++) {
        f.globalAlpha = 0.08 + Math.random() * Math.random() * 0.5;
        f.fillStyle = Math.random() < 0.06 ? "#a58bff" : "#efe9dc";
        f.fillRect(Math.random() * W, Math.random() * H, Math.random() < 0.85 ? 0.8 : 1.4, Math.random() < 0.85 ? 0.8 : 1.4);
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(field, 0, 0);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(c);
    const specks = Array.from({ length: count }, () => ({
      x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.3,
      vx: 0.006 + Math.random() * 0.014, vy: -0.004 - Math.random() * 0.01,
      ph: Math.random() * Math.PI * 2, purple: Math.random() < 0.12,
    }));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, visible = false, prev = 0;
    const frame = (now: number) => {
      raf = 0;
      const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0;
      prev = now;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, c.width, c.height);
      x.drawImage(field, 0, 0);
      x.setTransform(d, 0, 0, d, 0, 0);
      for (const s of specks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt + Math.sin(now / 1400 + s.ph) * 0.0004;
        if (s.x > 1.02) s.x = -0.02;
        if (s.y < -0.02) s.y = 1.02;
        x.globalAlpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(now / 900 + s.ph));
        x.fillStyle = s.purple ? "#a58bff" : "#efe9dc";
        x.beginPath();
        x.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        x.fill();
      }
      x.globalAlpha = 1;
      if (visible && !reduce) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        prev = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(c);
    return () => {
      ro.disconnect();
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [count]);
  return <canvas ref={ref} aria-hidden className="h5-drift" />;
}
