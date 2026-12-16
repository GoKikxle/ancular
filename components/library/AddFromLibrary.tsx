"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { coverStyle, folderCover } from "@/lib/folder-cover";
import { childrenOf, photosIn, photosUnder } from "@/lib/library";
import { LibraryProvider, useLibrary, type AddProgress } from "./store";
import { InEventMark, ToastBar, type Toast } from "./ui";

/**
 * On an event's Photos tab: add photos you already have in your library, without
 * uploading them again. Opens a picker: albums on the left, photos on the right.
 */
export function AddFromLibrary({ eventId, eventName, ownerId }: { eventId: string; eventName: string; ownerId?: string }) {
  return (
    <LibraryProvider owner={ownerId ?? null}>
      <Picker eventId={eventId} eventName={eventName} />
    </LibraryProvider>
  );
}

function Picker({ eventId, eventName }: { eventId: string; eventName: string }) {
  const { state, actions, ready } = useLibrary();
  const [open, setOpen] = useState(false);
  const [album, setAlbum] = useState<string | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [hideAdded, setHideAdded] = useState(true);
  const [note, setNote] = useState<Toast>(null);
  const [progress, setProgress] = useState<AddProgress | null>(null);
  const router = useRouter();
  const collections = childrenOf(state, null);
  const firstAlbum = state.folders.find((f) => f.parentId)?.id ?? null;
  const current = album ?? firstAlbum;
  const photos = useMemo(() => {
    const ps = current ? (state.folders.find((f) => f.id === current)?.parentId ? photosIn(state, current) : photosUnder(state, current)) : [];
    return hideAdded ? ps.filter((p) => !p.events.includes(eventId)) : ps;
  }, [state, current, hideAdded, eventId]);
  const alreadyHere = state.photos.filter((p) => !p.deletedAt && p.events.includes(eventId)).length;

  // Nothing in the library yet: just the uploader, no empty picker.
  if (!ready || !state.photos.some((p) => !p.deletedAt)) return null;

  return (
    <>
      <button type="button" className="btn btn-quiet btn-sm" onClick={() => setOpen(true)} title={alreadyHere ? `${alreadyHere} added from your library so far` : undefined}>
        Add from library
      </button>
      {createPortal(<ToastBar toast={note} onDone={() => setNote(null)} />, document.body)}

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
                  <p className="t-meta px-2.5">Collections</p>
                  <ul className="mt-1.5 grid gap-0.5">
                    {collections.map((c) => (
                      <li key={c.id}>
                        <button type="button" className="lib-nav w-full" aria-current={current === c.id ? "page" : undefined} onClick={() => setAlbum(c.id)}>
                          <span className="lib-swatch" style={{ background: folderCover(c.id).background }} aria-hidden="true" />
                          <span className="truncate">{c.name}</span>
                          <span className="t-meta ml-auto pl-2 font-normal">{photosUnder(state, c.id).length}</span>
                        </button>
                        <ul className="ml-5 mt-0.5 mb-2 grid gap-0.5 border-l border-hairline pl-2">
                          {childrenOf(state, c.id).map((a) => {
                            const { look, image } = coverStyle(a);
                            return (
                              <li key={a.id}>
                                <button type="button" className="lib-nav lib-nav-sub w-full" aria-current={current === a.id ? "page" : undefined} onClick={() => setAlbum(a.id)}>
                                  <span className="lib-swatch lib-swatch-sm" style={{ background: image ? `center/cover url(${image})` : look.background }} aria-hidden="true" />
                                  <span className="truncate">{a.name}</span>
                                  <span className="t-meta ml-auto pl-2 font-normal">{photosIn(state, a.id).length}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </li>
                    ))}
                  </ul>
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
                      disabled={progress !== null}
                      onClick={async () => {
                        setProgress({ done: 0, total: sel.size });
                        const r = await actions.addToEvent([...sel], { id: eventId, name: eventName, date: null }, setProgress);
                        setProgress(null);
                        setNote({
                          text: r.failed
                            ? `${r.added} added. ${r.failed} couldn't be added: ${r.error}`
                            : `${r.added} ${r.added === 1 ? "photo" : "photos"} added from your library.${r.already ? ` ${r.already} were already here.` : ""}`,
                        });
                        setSel(new Set());
                        setOpen(false);
                        router.refresh();
                      }}
                    >
                      {progress ? `Adding ${progress.done} of ${progress.total}…` : `Add ${sel.size} to ${eventName}`}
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
