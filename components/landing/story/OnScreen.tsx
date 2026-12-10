"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

type Pt = [number, number];

/** 3×3 homography taking the unit square's corners to four points (TL, TR, BR, BL). */
function squareTo([p0, p1, p2, p3]: Pt[]) {
  const [x0, y0] = p0, [x1, y1] = p1, [x2, y2] = p2, [x3, y3] = p3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const h = (dx1 * sy - sx * dy1) / den;
  return [
    x1 - x0 + g * x1, x3 - x0 + h * x3, x0,
    y1 - y0 + g * y1, y3 - y0 + h * y3, y0,
    g, h, 1,
  ];
}

/**
 * Lays real UI onto a blank screen or card in a photo. `quad` is the four corners
 * (top-left, top-right, bottom-right, bottom-left) as percentages of the photo box;
 * the child is drawn at `w`×`h` and warped onto them, so it stays put at any size.
 */
export function OnScreen({
  quad,
  w,
  h,
  className,
  children,
}: {
  quad: Pt[];
  w: number;
  h: number;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(quad);

  useLayoutEffect(() => {
    const b = box.current;
    const el = inner.current;
    if (!b || !el) return;
    const fit = () => {
      const W = b.clientWidth, H = b.clientHeight;
      const pts = (JSON.parse(key) as Pt[]).map(([x, y]) => [(x / 100) * W, (y / 100) * H] as Pt);
      const m = squareTo(pts);
      // Pre-scale the w×h element to the unit square, then apply the homography.
      const [a, b1, c, d, e, f, g, hh] = m;
      const A = [a / w, d / w, 0, g / w, b1 / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
      el.style.transform = `matrix3d(${A.join(",")})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    return () => ro.disconnect();
  }, [key, w, h]);

  return (
    <div ref={box} className="sy-on" aria-hidden="true">
      <div ref={inner} className={className} style={{ width: w, height: h }}>
        {children}
      </div>
    </div>
  );
}
