/**
 * Small line icons for the homepage (20px, 1.5px stroke, currentColor), drawn for Ancular
 * in the quiet style of beside.com: no boxes, no colour, sitting beside a title.
 */
import type { ReactNode } from "react";

function I({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h5-icon"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {children}
    </svg>
  );
}

/** Upload: an arrow rising out of a tray. */
export const IconUpload = () => (
  <I>
    <path d="M12 15V4" />
    <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
    <path d="M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" />
  </I>
);

/** QR code. */
export const IconQr = () => (
  <I>
    <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
    <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
    <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
    <path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM18 14h2.5M14 18v2.5" />
  </I>
);

/** Face scan: corners around a face. */
export const IconFaceScan = () => (
  <I>
    <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
    <circle cx="12" cy="10.5" r="2.5" />
    <path d="M8 17c.9-1.6 2.3-2.4 4-2.4s3.1.8 4 2.4" />
  </I>
);

/** Share: an arrow leaving a box. */
export const IconShare = () => (
  <I>
    <path d="M12 3.5v11" />
    <path d="m8 7.5 4-4 4 4" />
    <path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H16" />
  </I>
);

/** Photos: two stacked frames with a mountain. */
export const IconPhotos = () => (
  <I>
    <rect x="3.5" y="6.5" width="14" height="13" rx="1.5" />
    <path d="M7 3.5h12A1.5 1.5 0 0 1 20.5 5v11" />
    <path d="m3.5 16 4-4 3.5 3.5 2-2 4.5 4.5" />
    <circle cx="13" cy="10.5" r="1.25" />
  </I>
);

/** Send: a paper plane. */
export const IconSend = () => (
  <I>
    <path d="M20.5 3.5 10 14" />
    <path d="m20.5 3.5-6.5 17-4-6.5-6.5-4z" />
  </I>
);

/** Message: a speech bubble with a question. */
export const IconAsk = () => (
  <I>
    <path d="M20 12a8 8 0 0 1-11.7 7.1L4 20l.9-4.3A8 8 0 1 1 20 12Z" />
    <path d="M10 10a2 2 0 1 1 2.8 1.8c-.5.2-.8.7-.8 1.2" />
    <path d="M12 15.5h.01" />
  </I>
);

/** Ticket. */
export const IconTicket = () => (
  <I>
    <g transform="translate(0 1)">
    <path d="M3.5 8.5V7A1.5 1.5 0 0 1 5 5.5h14A1.5 1.5 0 0 1 20.5 7v1.5a2.5 2.5 0 0 0 0 5V15a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 15v-1.5a2.5 2.5 0 0 0 0-5Z" />
    <path d="M14 5.5v11" strokeDasharray="1.5 2" />
    </g>
  </I>
);
