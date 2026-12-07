"use client";

import { useState } from "react";
import { useLibrary } from "./store";
import { ConfirmDialog } from "./ui";

/** Deleted photos, kept 30 days. Restore puts them back in their album. */
export function TrashView() {
  const { state, actions } = useLibrary();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const trashed = state.photos.filter((p) => p.deletedAt).sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
  const ids = sel.size ? [...sel] : trashed.map((p) => p.id);
  const [now] = useState(() => Date.now());
  const days = (iso: string) => Math.max(0, 30 - Math.floor((now - new Date(iso).getTime()) / 86_400_000));

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="lib-title">Trash</h1>
          <p className="t-meta mt-1.5">Deleted photos stay here for 30 days, then they&apos;re gone for good.</p>
        </div>
        {trashed.length > 0 && (
          <div className="flex gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => setConfirm(true)}>
              Delete {sel.size ? sel.size : "all"} forever
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                actions.restorePhotos(ids);
                setSel(new Set());
              }}
            >
              Restore {sel.size ? sel.size : "all"}
            </button>
          </div>
        )}
      </div>
      {trashed.length === 0 ? (
        <div className="lib-empty">
          <p className="t-item">Trash is empty</p>
          <p className="t-item-sub mt-1">Photos you delete from the library show up here first.</p>
        </div>
      ) : (
        <ul className="lib-grid" aria-label="Deleted photos">
          {trashed.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="lib-tile"
                aria-pressed={sel.has(p.id)}
                onClick={() => {
                  const n = new Set(sel);
                  if (n.has(p.id)) n.delete(p.id);
                  else n.add(p.id);
                  setSel(n);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt={p.name} loading="lazy" style={{ opacity: 0.7 }} />
                <span className="lib-check" aria-hidden="true">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                </span>
                <span className="lib-days">{p.deletedAt ? `${days(p.deletedAt)} days left` : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {confirm && (
        <ConfirmDialog
          title={`Delete ${ids.length} ${ids.length === 1 ? "photo" : "photos"} forever?`}
          body={<p>This can&apos;t be undone. Photos already in events stay in those events.</p>}
          confirm="Delete forever"
          danger
          onClose={() => setConfirm(false)}
          onConfirm={() => {
            actions.purgePhotos(ids);
            setSel(new Set());
            setConfirm(false);
          }}
        />
      )}
    </div>
  );
}
