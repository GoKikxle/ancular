"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { coverStyle, folderCover } from "@/lib/folder-cover";
import { childrenOf, photosIn, photosUnder } from "@/lib/library-demo";
import { LibraryProvider, useLibrary } from "./store";
import { InEventMark } from "./ui";

/**
 * On an event's Photos tab: add photos you already have in your library, without
 * uploading them again. Opens a picker: albums on the left, photos on the right.
 */
export function AddFromLibrary({ eventId, eventName }: { eventId: string; eventName: string }) {
  return (
    <LibraryProvider>
      <Picker eventId={eventId} eventName={eventName} />
    </LibraryProvider>
  );
}

function Picker({ eventId, eventName }: { eventId: string; eventName: string }) {
  const { state, actions } = useLibrary();
  const [open, setOpen] = useState(false);
  const [album, setAlbum] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [hideAdded, setHideAdded] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const collections = childrenOf(state, null);
  const firstAlbum = state.folders.find((f) => f.parentId)?.id ?? null;
  const current = album ?? firstAlbum;
  const photos = useMemo(() => {
    const ps = current ? (state.folders.find((f) => f.id === current)?.parentId ? photosIn(state, current) : photosUnder(state, current)) : [];
    return hideAdded ? ps.filter((p) => !p.events.includes(eventId)) : ps;
  }, [state, current, hideAdded, eventId]);
  const alreadyHere = state.photos.filter((p) => !p.deletedAt && p.events.includes(eventId)).length;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="lib-source">
          <p className="t-item">Upload new photos</p>
          <p className="t-item-sub mt-0.5">From your computer or phone, using the box below.</p>
        </div>
        <button type="button" className="lib-source lib-source-btn" onClick={() => setOpen(true)}>
          <p className="t-item">Add from your library</p>
          <p className="t-item-sub mt-0.5">
            Pick photos you&apos;ve already stored. No re-uploading{alreadyHere ? ` · ${alreadyHere} added so far` : ""}.
          </p>
        </button>
      </div>
      {note && <p className="t-ui mt-3 !text-success">{note}</p>}

      {open &&
        createPortal(
          <div className="guide-root" role="presentation">
            <div className="guide-scrim" onClick={() => setOpen(false)} aria-hidden="true" />
            <div className="guide-panel" role="dialog" aria-modal="true" aria-label={`Add photos to ${eventName}`}>
              <header className="guide-head">
                <div>
                  <p className="t-meta">Add from your library</p>
                  <h2 className="t-title mt-0.5">{eventName}</h2>
                </div>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setOpen(false)}>
                  Close
                </button>
              </header>
              <div className="guide-cols">
                <nav className="guide-nav" aria-label="Albums">
                  {collections.map((c) => (
                    <div key={c.id} className="mb-3">
                      <button type="button" className="guide-step" aria-current={current === c.id ? "step" : undefined} onClick={() => setAlbum(c.id)}>
                        <span className="lib-swatch" style={{ background: folderCover(c.id).background }} aria-hidden="true" />
                        <span className="truncate">{c.name}</span>
                      </button>
                      {childrenOf(state, c.id).map((a) => (
                        <button key={a.id} type="button" className="guide-step pl-8" aria-current={current === a.id ? "step" : undefined} onClick={() => setAlbum(a.id)}>
                          <span className="lib-swatch lib-swatch-sm" style={{ background: coverStyle(a).look.background }} aria-hidden="true" />
                          <span className="truncate font-normal">{a.name}</span>
                        </button>
                      ))}
                    </div>
                  ))}
                </nav>
                <div className="guide-body !pb-28">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="t-ui flex items-center gap-2">
                      <input type="checkbox" checked={hideAdded} onChange={(e) => setHideAdded(e.target.checked)} />
                      Hide photos already in this event
                    </label>
                    {photos.length > 0 && (
                      <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSel(new Set([...sel, ...photos.map((p) => p.id)]))}>
                        Select all {photos.length}
                      </button>
                    )}
                  </div>
                  {photos.length === 0 ? (
                    <div className="lib-empty">
                      <p className="t-item">Nothing to add here</p>
                      <p className="t-item-sub mt-1">Every photo in this album is already in the event, or it&apos;s empty.</p>
                    </div>
                  ) : (
                    <ul className="lib-grid !pb-0" aria-label="Photos">
                      {photos.map((p) => (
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
                            <img src={p.src} alt={p.name} loading="lazy" />
                            <span className="lib-check" aria-hidden="true">
                              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3.5 8.5l3 3 6-7" />
                              </svg>
                            </span>
                            {p.events.includes(eventId) && <InEventMark names={[eventName]} />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              {sel.size > 0 && (
                <div className="lib-picker-bar">
                  <p className="t-ui">
                    <span className="font-semibold">{sel.size} selected</span>
                    <span className="t-meta ml-2">Faces are found as they&apos;re added.</span>
                  </p>
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSel(new Set())}>
                      Clear
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const r = actions.addToEvent([...sel], { id: eventId, name: eventName, date: "" });
                        setNote(`${r.added} photos added from your library.${r.already ? ` ${r.already} were already here.` : ""}`);
                        setSel(new Set());
                        setOpen(false);
                      }}
                    >
                      Add {sel.size} to {eventName}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
