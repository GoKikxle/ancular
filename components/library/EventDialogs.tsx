"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { coverStyle, folderCover } from "@/lib/folder-cover";
import { childrenOf, formatShootDate, type LibraryEvent, type LibraryPhoto } from "@/lib/library";
import { useLibrary, type AddProgress, type AddResult } from "./store";
import { Modal } from "./ui";

/**
 * Step 2 of "Add to event": choose the event, see what will happen, confirm.
 * Photos already in that event are skipped, not doubled.
 */
export function AddToEventDialog({
  photos,
  onClose,
  onDone,
}: {
  photos: LibraryPhoto[];
  onClose: () => void;
  onDone: (event: LibraryEvent, result: AddResult) => void;
}) {
  const { state, actions } = useLibrary();
  const [q, setQ] = useState("");
  const [choice, setChoice] = useState<string | null>(state.events[0]?.id ?? null);
  const [progress, setProgress] = useState<AddProgress | null>(null);
  const events = state.events.filter((e) => e.name.toLowerCase().includes(q.toLowerCase()));
  const target = state.events.find((e) => e.id === choice);
  const already = target ? photos.filter((p) => p.events.includes(target.id)).length : 0;
  const adding = photos.length - already;
  const working = progress !== null;

  return (
    <Modal
      title={`Add ${photos.length} ${photos.length === 1 ? "photo" : "photos"} to an event`}
      sub="Guests of the event can then find themselves in them with a selfie."
      onClose={working ? () => undefined : onClose}
    >
      {state.events.length === 0 ? (
        <div className="mt-5 rounded-[8px] bg-fill p-4">
          <p className="t-ui font-semibold">You don&apos;t have an event to add these to yet.</p>
          <p className="t-meta mt-1">Create the event first, then come back and add photos from your library.</p>
          <Link href="/events/new" className="btn btn-primary btn-sm mt-3">
            Create an event
          </Link>
        </div>
      ) : (
        <>
          {state.events.length > 4 && (
            <input className="field mt-5" placeholder="Search events" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
          )}
          <fieldset className="mt-4 grid max-h-[320px] gap-2 overflow-y-auto" disabled={working}>
            <legend className="sr-only">Event</legend>
            {events.map((e) => {
              const inIt = photos.filter((p) => p.events.includes(e.id)).length;
              return (
                <label key={e.id} className="choice-card flex cursor-pointer items-center gap-3 px-4 py-3">
                  <input type="radio" name="event" checked={choice === e.id} onChange={() => setChoice(e.id)} className="h-[18px] w-[18px]" />
                  <span className="min-w-0 flex-1">
                    <span className="t-item block truncate">{e.name}</span>
                    <span className="hint">
                      {formatShootDate(e.date) ?? "No date"}
                      {inIt > 0 && ` · ${inIt === photos.length ? "all" : inIt} already in it`}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          <p className="t-meta mt-3">
            Not listed? <Link href="/events/new" className="underline underline-offset-4">Create an event</Link> first.
          </p>

          <div className="mt-5 rounded-[8px] bg-fill p-4">
            <p className="t-ui font-semibold">
              {working
                ? `Adding ${progress.done} of ${progress.total}… finding faces as they go.`
                : adding === 0
                  ? "These photos are all in this event already."
                  : `${adding} will be added${already ? `. ${already} already there will be skipped` : ""}.`}
            </p>
            {working ? (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[rgba(0,0,0,0.08)]">
                <div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 100}%` }} />
              </div>
            ) : (
              <ul className="t-meta mt-2 grid gap-1">
                <li>· No re-uploading: the photos are copied across from your library.</li>
                <li>· Faces are found as they&apos;re added, so guests can match straight away.</li>
                <li>· They count towards the event&apos;s uploads and your face scans.</li>
                <li>· Removing them from the event later keeps them in your library.</li>
              </ul>
            )}
          </div>
        </>
      )}

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-quiet" onClick={onClose} disabled={working}>
          Cancel
        </button>
        {target && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={adding === 0 || working}
            onClick={async () => {
              setProgress({ done: 0, total: adding });
              const r = await actions.addToEvent(photos.map((p) => p.id), target, setProgress);
              onDone(target, r);
            }}
          >
            {working ? "Adding…" : `Add ${adding} to event`}
          </button>
        )}
      </div>
    </Modal>
  );
}

/** Move selected photos to another album. */
export function MoveDialog({ count, currentAlbum, onClose, onMove }: { count: number; currentAlbum: string | null; onClose: () => void; onMove: (albumId: string) => void }) {
  const { state } = useLibrary();
  const collections = childrenOf(state, null);
  const [choice, setChoice] = useState<string | null>(null);
  const albumCount = useMemo(() => state.folders.filter((f) => f.parentId).length, [state.folders]);
  return (
    <Modal title={`Move ${count} ${count === 1 ? "photo" : "photos"}`} sub="Choose the album they should go to." onClose={onClose}>
      {albumCount === 0 ? (
        <p className="t-meta mt-4">Create an album first.</p>
      ) : (
        <ul className="mt-4 max-h-[360px] space-y-3 overflow-y-auto">
          {collections.map((c) => (
            <li key={c.id}>
              <p className="t-meta flex items-center gap-2">
                <span className="lib-swatch" style={{ background: folderCover(c.id).background }} aria-hidden="true" />
                {c.name}
              </p>
              <ul className="mt-1.5 grid gap-1">
                {childrenOf(state, c.id).map((a) => (
                  <li key={a.id}>
                    <button
                      type="button"
                      className="lib-menu-item"
                      aria-pressed={choice === a.id}
                      disabled={a.id === currentAlbum}
                      onClick={() => setChoice(a.id)}
                    >
                      <span className="lib-swatch" style={{ background: coverStyle(a).look.background }} aria-hidden="true" />
                      <span className="truncate">{a.name}</span>
                      {a.id === currentAlbum && <span className="t-meta ml-auto">Current</span>}
                    </button>
                  </li>
                ))}
                {childrenOf(state, c.id).length === 0 && <li className="t-meta pl-3">No albums yet</li>}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary" disabled={!choice} onClick={() => choice && onMove(choice)}>
          Move here
        </button>
      </div>
    </Modal>
  );
}
