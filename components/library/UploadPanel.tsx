"use client";

import { useState } from "react";
import { useLibrary } from "./store";

/** Upload progress, bottom left, on every Library page while photos go up. */
export function UploadPanel() {
  const { uploads, actions, state } = useLibrary();
  const [open, setOpen] = useState(false);
  if (!uploads.length) return null;
  const done = uploads.filter((u) => u.state === "done").length;
  const failed = uploads.filter((u) => u.state === "failed");
  const active = uploads.some((u) => u.state === "waiting" || u.state === "working");
  const albums = [...new Set(uploads.map((u) => u.albumId))].map((id) => state.folders.find((f) => f.id === id)?.name).filter(Boolean);

  return (
    <div className="lib-uploads" role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <p className="t-ui font-semibold">
          {active ? `Uploading ${done + failed.length + 1 > uploads.length ? uploads.length : done + 1} of ${uploads.length}` : `${done} uploaded`}
          {albums.length === 1 && <span className="t-meta font-normal"> to {albums[0]}</span>}
        </p>
        {!active && (
          <button type="button" className="t-meta hover:text-ink" onClick={actions.clearUploads} aria-label="Close">
            ✕
          </button>
        )}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[rgba(0,0,0,0.08)]">
        <div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${((done + failed.length) / uploads.length) * 100}%` }} />
      </div>
      {active && <p className="t-meta mt-2">Keep this tab open until it finishes.</p>}
      {failed.length > 0 && (
        <div className="mt-2">
          <p className="t-ui !text-danger">
            {failed.length} didn&apos;t upload.{" "}
            <button type="button" className="underline" onClick={() => setOpen((o) => !o)}>
              {open ? "Hide" : "Why?"}
            </button>
            {" · "}
            <button type="button" className="underline" onClick={actions.retryUploads}>
              Try again
            </button>
          </p>
          {open && (
            <ul className="t-meta mt-1 max-h-32 space-y-0.5 overflow-y-auto">
              {failed.map((u) => (
                <li key={u.key} className="truncate">
                  {u.name}: {u.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
