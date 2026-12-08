"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { formatBytes, type LibraryPhoto } from "@/lib/library";
import { AddToEventDialog, MoveDialog } from "./EventDialogs";
import { PhotoViewer } from "./PhotoViewer";
import { useLibrary } from "./store";
import { ConfirmDialog, InEventMark, ToastBar, type Toast } from "./ui";

type Filter = "all" | "unpublished" | "published" | "starred";

/**
 * Photos in an album (or a whole collection): filter, select, then act.
 * Flow for events: select photos → "Add to event" → choose or create the event →
 * confirm → toast with Undo. Photos already in the event are skipped.
 */
export function PhotoBrowser({ photos, albumId }: { photos: LibraryPhoto[]; albumId: string | null }) {
  const { state, actions } = useLibrary();
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<"event" | "move" | "delete" | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const last = useRef<number | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  const shown = useMemo(
    () =>
      photos.filter((p) =>
        filter === "all" ? true : filter === "published" ? p.events.length > 0 : filter === "unpublished" ? p.events.length === 0 : p.starred
      ),
    [photos, filter]
  );
  const counts = {
    all: photos.length,
    unpublished: photos.filter((p) => !p.events.length).length,
    published: photos.filter((p) => p.events.length).length,
    starred: photos.filter((p) => p.starred).length,
  };
  const chosen = photos.filter((p) => selected.has(p.id));
  const eventName = (id: string) => state.events.find((e) => e.id === id)?.name ?? "an event";

  function toggle(i: number, shift: boolean) {
    const next = new Set(selected);
    if (shift && last.current !== null) {
      const [a, b] = [Math.min(last.current, i), Math.max(last.current, i)];
      for (let k = a; k <= b; k++) next.add(shown[k].id);
    } else {
      const id = shown[i].id;
      if (next.has(id)) next.delete(id);
      else next.add(id);
    }
    last.current = i;
    setSelected(next);
  }

  const allShownSelected = shown.length > 0 && shown.every((p) => selected.has(p.id));
  const done = () => {
    setSelected(new Set());
    setDialog(null);
  };

  return (
    <div>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter photos">
          {(
            [
              ["all", "All"],
              ["unpublished", "Not in an event"],
              ["published", "In an event"],
              ["starred", "Starred"],
            ] as [Filter, string][]
          ).map(([f, label]) => (
            <button key={f} type="button" role="tab" aria-selected={filter === f} className="pill" aria-current={filter === f ? "page" : undefined} onClick={() => setFilter(f)}>
              {label}
              <span className="count">{counts[f]}</span>
            </button>
          ))}
        </div>
        {shown.length > 0 && (
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSelected(allShownSelected ? new Set() : new Set(shown.map((p) => p.id)))}>
            {allShownSelected ? "Clear selection" : `Select all ${shown.length}`}
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="lib-empty">
          <p className="t-item">{photos.length === 0 ? "No photos yet" : "No photos match"}</p>
          <p className="t-item-sub mt-1">{photos.length === 0 ? "Upload photos to this album, or drag them here." : "Try another filter."}</p>
        </div>
      ) : (
        <ul className="lib-grid" aria-label="Photos">
          {shown.map((p, i) => {
            const on = selected.has(p.id);
            return (
              <li key={p.id} className="lib-cell">
                <button
                  type="button"
                  className="lib-tile"
                  aria-pressed={on}
                  aria-label={selected.size ? `Select ${p.name}` : `Open ${p.name}`}
                  onClick={(e) => (selected.size || e.shiftKey || e.metaKey || e.ctrlKey ? toggle(i, e.shiftKey) : setViewing(i))}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt="" loading="lazy" />
                  {p.events.length > 0 && <InEventMark names={p.events.map(eventName)} />}
                  {p.starred && (
                    <span className="lib-star" aria-label="Starred">
                      ★
                    </span>
                  )}
                </button>
                <button type="button" className="lib-check" aria-pressed={on} aria-label={on ? `Unselect ${p.name}` : `Select ${p.name}`} onClick={(e) => toggle(i, e.shiftKey)}>
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {viewing !== null && <PhotoViewer photos={shown} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />}

      {selected.size > 0 && (
        <div className="lib-actionbar" role="region" aria-label="Selection">
          <p className="t-ui whitespace-nowrap">
            <span className="font-semibold">{selected.size} selected</span>
            <span className="t-meta ml-2">{formatBytes(chosen.reduce((a, p) => a + p.bytes, 0))}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => actions.toggleStar([...selected])}>
              {chosen.every((p) => p.starred) ? "Unstar" : "Star"}
            </button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setDialog("move")}>
              Move
            </button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setDialog("delete")}>
              Delete
            </button>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSelected(new Set())}>
              Clear
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setDialog("event")}>
              Add to event
            </button>
          </div>
        </div>
      )}

      {dialog === "event" && (
        <AddToEventDialog
          photos={chosen}
          onClose={() => setDialog(null)}
          onDone={(event, r) => {
            const ids = chosen.filter((p) => !p.events.includes(event.id)).map((p) => p.id);
            done();
            setToast({
              text: r.failed
                ? `${r.added} added to ${event.name}. ${r.failed} couldn't be added: ${r.error}`
                : `${r.added} added to ${event.name}${r.already ? ` (${r.already} were already there)` : ""}.`,
              action: r.added ? { label: "Undo", run: () => void actions.removeFromEvent(ids, event.id) } : undefined,
            });
          }}
        />
      )}
      {dialog === "move" && (
        <MoveDialog
          count={selected.size}
          currentAlbum={albumId}
          onClose={() => setDialog(null)}
          onMove={(to) => {
            const from = new Map(chosen.map((p) => [p.id, p.folderId]));
            const ids = [...selected];
            actions.movePhotos(ids, to);
            done();
            setToast({
              text: `Moved ${ids.length} to ${state.folders.find((f) => f.id === to)?.name}.`,
              action: { label: "Undo", run: () => [...from].forEach(([id, f]) => f && actions.movePhotos([id], f)) },
            });
          }}
        />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={`Delete ${selected.size} ${selected.size === 1 ? "photo" : "photos"}?`}
          body={
            <>
              <p>They go to Trash for 30 days, then they&apos;re deleted for good.</p>
              {chosen.some((p) => p.events.length) && <p>Photos already in events stay in those events.</p>}
            </>
          }
          confirm="Move to Trash"
          danger
          onClose={() => setDialog(null)}
          onConfirm={() => {
            const ids = [...selected];
            actions.trashPhotos(ids);
            done();
            setToast({ text: `${ids.length} moved to Trash.`, action: { label: "Undo", run: () => actions.restorePhotos(ids) } });
          }}
        />
      )}

      <ToastBar toast={toast} onDone={clearToast} />
    </div>
  );
}
