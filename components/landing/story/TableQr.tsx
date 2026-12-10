import QRCode from "qrcode";

/** A real, scannable QR code drawn as SVG squares. */
export function TableQr({ url, className }: { url: string; className?: string }) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const n = modules.size;
  const rects: string[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (modules.get(y, x)) rects.push(`M${x} ${y}h1v1h-1z`);
  return (
    <svg className={className} viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges" aria-hidden="true">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" />
      <path d={rects.join("")} fill="#111" />
    </svg>
  );
}
