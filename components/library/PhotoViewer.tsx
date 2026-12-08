"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { formatBytes, previewSrc, type LibraryPhoto } from "@/lib/library";
import { useLibrary } from "./store";

/** One photo, large. Arrow keys move through the list; Escape closes. */
export function PhotoViewer({ photos, index, onIndex, onClose }: { photos: LibraryPhoto[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const { state, actions } = useLibrary();
  const p = photos[index];
  const prev = index > 0 ? index - 1 : null;
  const next = index < photos.length - 1 ? index + 1 : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && prev !== null) onIndex(prev);
      else if (e.key === "ArrowRight" && next !== null) onIndex(next);
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [prev, next, onIndex, onClose]);

  // Load the neighbours so arrowing is instant.
  useEffect(() => {
    for (const i of [prev, next]) if (i !== null) new Image().src = previewSrc(photos[i].id);
  }, [prev, next, photos]);

  if (!p) return null;
  const events = p.events.map((id) => state.events.find((e) => e.id === id)?.name ?? "an event");

  return createPortal(
    <div className="lib-viewer" role="dialog" aria-modal="true" aria-label={p.name}>
      <header className="lib-viewer-bar">
        <div className="min-w-0">
          <p className="truncate font-semibold">{p.name}</p>
          <p className="lib-viewer-meta">
            {index + 1} of {photos.length} · {formatBytes(p.bytes)}
            {events.length > 0 && ` · In ${events.join(", ")}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" className="lib-viewer-btn" onClick={() => actions.toggleStar([p.id])} aria-pressed={p.starred}>
            {p.starred ? "★ Starred" : "☆ Star"}
          </button>
          <a className="lib-viewer-btn" href={`/api/library/photos/${p.id}/original?download`}>
            Download
          </a>
          <button type="button" className="lib-viewer-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
      </header>
      <div className="lib-viewer-stage" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={p.id} src={previewSrc(p.id)} alt={p.name} />
        {prev !== null && (
          <button type="button" className="lib-viewer-nav left-3" onClick={() => onIndex(prev)} aria-label="Previous photo">
            ‹
          </button>
        )}
        {next !== null && (
          <button type="button" className="lib-viewer-nav right-3" onClick={() => onIndex(next)} aria-label="Next photo">
            ›
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
