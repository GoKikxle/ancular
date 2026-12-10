/**
 * A band of square pixels that breaks one surface into the next, like a photo
 * dissolving into paper. Deterministic, so server and client agree.
 */
export function Pixels({
  colors,
  rows = 4,
  cols = 48,
  flip = false,
  className = "",
}: {
  /** Colours to scatter, strongest first. */
  colors: string[];
  rows?: number;
  cols?: number;
  /** Dense at the bottom instead of the top. */
  flip?: boolean;
  className?: string;
}) {
  const state = { seed: 7 };
  const rnd = () => {
    state.seed = (state.seed * 16807) % 2147483647;
    return state.seed / 2147483647;
  };
  const cells: { x: number; y: number; c: string }[] = [];
  for (let y = 0; y < rows; y++) {
    // Row 0 is next to the solid edge: nearly full. Later rows thin out.
    const keep = 0.92 - (y / rows) * 0.85;
    for (let x = 0; x < cols; x++) {
      if (rnd() < keep) cells.push({ x, y: flip ? rows - 1 - y : y, c: colors[Math.floor(rnd() * colors.length)] });
    }
  }
  return (
    <svg
      className={`sy-pixels ${className}`}
      viewBox={`0 0 ${cols} ${rows}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {cells.map((p, i) => (
        <rect key={i} x={p.x} y={p.y} width={1.01} height={1.01} fill={p.c} />
      ))}
    </svg>
  );
}
