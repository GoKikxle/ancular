/**
 * Animated inline tiles for the hero headline (Dec 2026), sitting between words like
 * calendly-style "word [picture] word" headlines. Pure SVG + CSS/SMIL, no JS, no images:
 *  - <ShapeTile/>  a brand-gradient shape morphing circle → triangle → square → star → circle
 *  - <CameraTile/> a retro instant camera: shutter, flash, a photo slides out
 *  - <LockTile/>   a padlock: the key turns, the shackle opens, then it locks again
 * Reduced motion: the CSS animations stop (see globals.css); SMIL morph is paused via a static fallback.
 */

const N = 72; // points per outline, so every shape morphs point-to-point
const C = 50; // centre of the 100×100 box

/** Distance from the centre to a polygon's edge along angle a (the polygon must be star-shaped). */
function rayToPolygon(a: number, pts: [number, number][]) {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const ex = x2 - x1;
    const ey = y2 - y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (x1 * ey - y1 * ex) / den; // distance along the ray
    const u = (x1 * dy - y1 * dx) / den; // position along the edge
    if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.min(best, t);
  }
  return best;
}

const polygon = (r: number, k: number, offset = -Math.PI / 2): [number, number][] =>
  Array.from({ length: k }, (_, i) => [r * Math.cos(offset + (i * 2 * Math.PI) / k), r * Math.sin(offset + (i * 2 * Math.PI) / k)]);

const star = (ro: number, ri: number): [number, number][] =>
  Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? ri : ro;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return [r * Math.cos(a), r * Math.sin(a)];
  });

function outline(radius: (a: number) => number, dy = 0) {
  const p: string[] = [];
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / N;
    const r = radius(a);
    p.push(`${(C + r * Math.cos(a)).toFixed(2)} ${(C + dy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${p.join("L")}Z`;
}

const TRI = polygon(46, 3);
const SQ = polygon(46, 4, -Math.PI / 4);
const STAR = star(46, 20);
const SHAPES = [
  outline(() => 38),
  outline((a) => rayToPolygon(a, TRI), 6),
  outline((a) => rayToPolygon(a, SQ)),
  outline((a) => rayToPolygon(a, STAR), 3),
];
// circle (hold) → triangle (hold) → square (hold) → star (hold) → circle
const VALUES = [SHAPES[0], SHAPES[0], SHAPES[1], SHAPES[1], SHAPES[2], SHAPES[2], SHAPES[3], SHAPES[3], SHAPES[0]].join(";");
const KEYS = "0;0.12;0.25;0.37;0.5;0.62;0.75;0.87;1";
const SPLINES = Array(8).fill(".6 0 .3 1").join(";");

export function ShapeTile() {
  return (
    <span className="ht ht-shape" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <defs>
          <linearGradient id="ht-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff3fe0" />
            <stop offset=".35" stopColor="#ff6a1f" />
            <stop offset=".65" stopColor="#8a3cff" />
            <stop offset="1" stopColor="#1557ff" />
            <animateTransform attributeName="gradientTransform" type="rotate" values="0 .5 .5;360 .5 .5" dur="10s" repeatCount="indefinite" />
          </linearGradient>
        </defs>
        <path d={SHAPES[0]} fill="url(#ht-grad)">
          <animate attributeName="d" dur="8s" repeatCount="indefinite" values={VALUES} keyTimes={KEYS} calcMode="spline" keySplines={SPLINES} />
        </path>
      </svg>
    </span>
  );
}

export function CameraTile() {
  return (
    <span className="ht ht-camera" aria-hidden="true">
      <svg viewBox="0 0 120 100">
        {/* the photo, sliding out of the slot */}
        <g className="ht-photo">
          <rect x="34" y="62" width="52" height="34" rx="2" fill="#fff" stroke="#e4e4e4" />
          <rect x="38" y="65" width="44" height="22" rx="1" fill="url(#ht-photo-g)" />
        </g>
        <defs>
          <linearGradient id="ht-photo-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffa35a" />
            <stop offset=".5" stopColor="#c9b8ff" />
            <stop offset="1" stopColor="#6fb6ff" />
          </linearGradient>
        </defs>
        {/* body */}
        <rect x="14" y="22" width="92" height="46" rx="10" fill="#1a1a1a" />
        <rect x="16.5" y="24.5" width="87" height="31.5" rx="8" fill="#f4efe6" />
        <rect x="16.5" y="40" width="87" height="16" fill="#f4efe6" />
        {/* rainbow stripe */}
        <rect x="54" y="22" width="4" height="34" fill="#ff6a1f" />
        <rect x="58" y="22" width="4" height="34" fill="#ff3fe0" />
        <rect x="62" y="22" width="4" height="34" fill="#8a3cff" />
        <rect x="66" y="22" width="4" height="34" fill="#1557ff" />
        {/* viewfinder hump, flash and shutter */}
        <rect x="24" y="14" width="24" height="10" rx="3" fill="#1a1a1a" />
        <rect x="80" y="27" width="16" height="9" rx="2" fill="#fff" stroke="#1a1a1a" strokeWidth="2" className="ht-flash-glass" />
        <rect x="88" y="15" width="10" height="8" rx="2" fill="#ff3b3b" className="ht-button" />
        {/* lens */}
        <circle cx="40" cy="44" r="15" fill="#1a1a1a" />
        <circle cx="40" cy="44" r="10" fill="#2e2e33" />
        <circle cx="40" cy="44" r="6" fill="#0b0b0e" className="ht-iris" />
        <circle cx="36.5" cy="40.5" r="2.2" fill="#fff" opacity=".8" />
        {/* the flash burst */}
        <circle cx="88" cy="31" r="22" fill="url(#ht-burst)" className="ht-burst" />
        <defs>
          <radialGradient id="ht-burst">
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset=".4" stopColor="#fffbe8" stopOpacity=".9" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
    </span>
  );
}

export function LockTile() {
  return (
    <span className="ht ht-lock" aria-hidden="true">
      <svg viewBox="0 0 80 100">
        <path className="ht-shackle" d="M24 48 V32 a16 16 0 0 1 32 0 V48" fill="none" stroke="#1a1a1a" strokeWidth="8" strokeLinecap="round" />
        <rect x="12" y="44" width="56" height="46" rx="12" fill="url(#ht-lock-g)" />
        <defs>
          <linearGradient id="ht-lock-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9a7bff" />
            <stop offset="1" stopColor="#6a3fe0" />
          </linearGradient>
        </defs>
        <g className="ht-key">
          <circle cx="40" cy="63" r="6" fill="#fff" />
          <rect x="37.5" y="64" width="5" height="12" rx="2.5" fill="#fff" />
        </g>
      </svg>
    </span>
  );
}
