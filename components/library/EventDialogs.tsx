"use client";

import { useMemo, useState } from "react";
import { coverStyle, folderCover } from "@/lib/folder-cover";
import { childrenOf, type LibraryEvent, type LibraryPhoto } from "@/lib/library-demo";
import { useLibrary } from "./store";
import { Modal } from "./ui";

/**
 * Step 2 of "Add to event": choose the event (or make one), see what will happen, confirm.
 * Photos already in that event are skipped, not doubled.
 */
export function AddToEventDialog({
  photos,
  onClose,
  onDone,
}: {
  photos: LibraryPhoto[];
  onClose: () => void;
  onDone: (event: LibraryEvent, added: number, already: number) => void;
}) {
  const { state, actions } = useLibrary();
  const [q, setQ] = useState("");
  const [choice, setChoice] = useState<string>(state.events[0]?.id ?? "new");
  const [newName, setNewName] = useState("");
  const [newDate, setNewDate] = useState("");
  const events = state.events.filter((e) => e.name.toLowerCase().includes(q.toLowerCase()));
  const target = state.events.find((e) => e.id === choice);
  const already = target ? photos.filter((p) => p.events.includes(target.id)).length : 0;
  const adding = photos.length - already;
  const ready = choice === "new" ? newName.trim().length > 1 : adding > 0;

  return (
    <Modal title={`Add ${photos.length} ${photos.length === 1 ? "photo" : "photos"} to an event`} sub="Guests of the event can then find themselves in them with a selfie." onClose={onClose}>
      {state.events.length > 4 && (
        <input className="field mt-5" placeholder="Search events" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
      )}
      <fieldset className="mt-4 grid gap-2">
        <legend className="sr-only">Event</legend>
        {events.map((e) => {
          const inIt = photos.filter((p) => p.events.includes(e.id)).length;
          return (
            <label key={e.id} className="choice-card flex cursor-pointer items-center gap-3 px-4 py-3">
              <input type="radio" name="event" checked={choice === e.id} onChange={() => setChoice(e.id)} className="h-[18px] w-[18px]" />
              <span className="min-w-0 flex-1">
                <span className="t-item block truncate">{e.name}</span>
                <span className="hint">
                  {e.date}
                  {inIt > 0 && ` · ${inIt === photos.length ? "all" : inIt} already in it`}
                </span>
              </span>
            </label>
          );
        })}
        <label className="choice-card flex cursor-pointer items-center gap-3 px-4 py-3">
          <input type="radio" name="event" checked={choice === "new"} onChange={() => setChoice("new")} className="h-[18px] w-[18px]" />
          <span className="t-item">Create a new event</span>
        </label>
        {choice === "new" && (
          <div className="grid gap-2 sm:grid-cols-[1fr_170px]">
            <input className="field" autoFocus placeholder="Event name" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Event name" />
            <input className="field" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} aria-label="Event date" />
          </div>
        )}
      </fieldset>

      <div className="mt-5 rounded-[8px] bg-fill p-4">
        <p className="t-ui font-semibold">
          {choice === "new"
            ? `${photos.length} ${photos.length === 1 ? "photo" : "photos"} will start the new event.`
            : adding === 0
              ? "These photos are all in this event already."
              : `${adding} will be added${already ? `. ${already} already there will be skipped` : ""}.`}
        </p>
        <ul className="t-meta mt-2 grid gap-1">
          <li>· Stored once: adding to an event uses no extra storage.</li>
          <li>· Faces are found as they&apos;re added, so guests can match within minutes.</li>
          <li>· Removing them from the event later keeps them in your library.</li>
        </ul>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!ready}
          onClick={() => {
            const event: LibraryEvent =
              choice === "new"
                ? {
                    id: `ev-${Date.now()}`,
                    name: newName.trim(),
                    date: newDate ? new Date(`${newDate}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "No date",
                  }
                : target!;
            const r = actions.addToEvent(photos.map((p) => p.id), event);
            onDone(event, choice === "new" ? photos.length : r.added, r.already);
          }}
        >
          {choice === "new" ? "Create event and add" : `Add ${adding || ""} to event`.replace("  ", " ")}
        </button>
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
