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

/** Live numbers: a rising line in a frame. */
export const IconLive = () => (
  <I>
    <path d="M4 19.5h16" />
    <path d="m4.5 15 4-4.5 3.5 3 6-7" />
    <path d="M15 6.5h3.5V10" />
  </I>
);

/** Brand: a palette. */
export const IconBrand = () => (
  <I>
    <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.9 1.4-1.9-.5-1.2.3-2.4 1.6-2.4h1.6a3.9 3.9 0 0 0 3.9-3.9c0-4.9-3.8-8.8-8.5-8.8Z" />
    <circle cx="7.8" cy="11" r="1" />
    <circle cx="10.5" cy="7.5" r="1" />
    <circle cx="15" cy="8" r="1" />
  </I>
);

/** Verified: a scalloped badge with a tick. */
export const IconVerified = () => (
  <I>
    <path d="M12 3.2 14.2 5l2.8-.3.9 2.7 2.4 1.5-.9 2.7.9 2.7-2.4 1.5-.9 2.7-2.8-.3L12 20.8 9.8 19l-2.8.3-.9-2.7-2.4-1.5.9-2.7-.9-2.7 2.4-1.5.9-2.7 2.8.3Z" />
    <path d="m8.8 12.2 2.2 2.2 4.2-4.6" />
  </I>
);

/** Approve: a person with a tick. */
export const IconApprove = () => (
  <I>
    <circle cx="9.5" cy="8" r="3.5" />
    <path d="M3.5 19.5c.9-3.1 3.2-4.8 6-4.8 1.3 0 2.5.3 3.5 1" />
    <path d="m15 17.5 2 2 4-4.5" />
  </I>
);

/** Only yours: an eye. */
export const IconEye = () => (
  <I>
    <path d="M2.8 12S6 5.5 12 5.5 21.2 12 21.2 12 18 18.5 12 18.5 2.8 12 2.8 12Z" />
    <circle cx="12" cy="12" r="2.8" />
  </I>
);

/** Not stored: a camera with a slash. */
export const IconNoCamera = () => (
  <I>
    <path d="M9 5.5h6l1.5 2h2A1.5 1.5 0 0 1 20 9v7.5" />
    <path d="M17.5 19H5.5A1.5 1.5 0 0 1 4 17.5V9a1.5 1.5 0 0 1 1.5-1.5h1" />
    <path d="M10 10.2a3 3 0 0 0 4 4.2" />
    <path d="m3.5 3.5 17 17" />
  </I>
);

/** Deleted: a bin. */
export const IconBin = () => (
  <I>
    <path d="M4.5 6.5h15" />
    <path d="M9.5 6.5V4.8a.8.8 0 0 1 .8-.8h3.4a.8.8 0 0 1 .8.8v1.7" />
    <path d="M6.5 6.5 7.3 19a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12.5" />
    <path d="M10.2 10.5v6M13.8 10.5v6" />
  </I>
);

/** Invite only: a padlock. */
export const IconLock = () => (
  <I>
    <rect x="5" y="10.5" width="14" height="10" rx="1.8" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    <path d="M12 14.5v2" />
  </I>
);

/** The app's verified seal (iconoir badge-check), in Ancular purple, as a chip. */
export function VerifiedChip() {
  return (
    <span className="h5-verified">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M10.521 2.624a2 2 0 0 1 2.958 0l1.02 1.12a2 2 0 0 0 1.572.651l1.514-.07a2 2 0 0 1 2.092 2.09l-.071 1.515a2 2 0 0 0 .651 1.572l1.12 1.02a2 2 0 0 1 0 2.958l-1.12 1.02a2 2 0 0 0-.651 1.572l.07 1.514a2 2 0 0 1-2.09 2.092l-1.515-.071a2 2 0 0 0-1.572.651l-1.02 1.12a2 2 0 0 1-2.958 0l-1.02-1.12a2 2 0 0 0-1.572-.651l-1.514.07a2 2 0 0 1-2.092-2.09l.071-1.515a2 2 0 0 0-.651-1.572l-1.12-1.02a2 2 0 0 1 0-2.958l1.12-1.02a2 2 0 0 0 .651-1.572l-.07-1.514a2 2 0 0 1 2.09-2.092l1.515.071a2 2 0 0 0 1.572-.651l1.02-1.12Z"
          fill="#7b55ea"
        />
        <path d="M9 12l2 2 4-4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Verified
    </span>
  );
}
