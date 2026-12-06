"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { formatBytes, type LibraryEvent, type LibraryPhoto } from "@/lib/library-demo";

type Crumb = { href: string; label: string };
type Filter = "all" | "unpublished" | "published" | "starred";

type Props = {
  title: string;
  crumbs?: Crumb[];
  meta?: string;
  photos: LibraryPhoto[];
  events: LibraryEvent[];
  /** Folder views can take uploads and new subfolders. */
  canUpload?: boolean;
  children?: React.ReactNode;
};

/**
 * A grid of library photos: filter, select (click, shift-click for a range), then
 * publish the selection to an event. In "picking" mode (opened from an event),
 * the main action adds the selection straight to that event.
 */
export function PhotoBrowser({ title, crumbs, meta, photos: initial, events, canUpload, children }: Props) {
  const params = useSearchParams();
  const pickingFor = params.get("for");
  const pickingName = params.get("name") || events.find((e) => e.id === pickingFor)?.name || "this event";

  const [photos, setPhotos] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const last = useRef<number | null>(null);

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
  const selectedBytes = photos.filter((p) => selected.has(p.id)).reduce((a, p) => a + p.bytes, 0);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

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

  function publish(eventName: string, eventId: string) {
    setPhotos((ps) => ps.map((p) => (selected.has(p.id) && !p.events.includes(eventId) ? { ...p, events: [...p.events, eventId] } : p)));
    setToast(`${selected.size} ${selected.size === 1 ? "photo" : "photos"} added to ${eventName}. Faces are being found now.`);
    setSelected(new Set());
    setPublishing(false);
  }

  const allShownSelected = shown.length > 0 && shown.every((p) => selected.has(p.id));

  return (
    <div>
      {crumbs && (
        <nav className="t-meta flex flex-wrap items-center gap-1.5" aria-label="Breadcrumb">
          {crumbs.map((c, i) => (
            <span key={c.href} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden="true">›</span>}
              <Link href={c.href + (pickingFor ? `?${params}` : "")} className="hover:text-ink">
                {c.label}
              </Link>
            </span>
          ))}
        </nav>
      )}

      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="lib-title">{title}</h1>
          {meta && <p className="t-meta mt-1.5">{meta}</p>}
        </div>
        {canUpload && !pickingFor && (
          <div className="flex gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => setToast("New folders come in the next build step.")}>
              New folder
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setToast("Uploading comes in the next build step.")}>
              Upload photos
            </button>
          </div>
        )}
      </div>

      {children}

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
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            onClick={() => setSelected(allShownSelected ? new Set() : new Set(shown.map((p) => p.id)))}
          >
            {allShownSelected ? "Clear selection" : `Select all ${shown.length}`}
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="lib-empty">
          <p className="t-item">No photos here</p>
          <p className="t-item-sub mt-1">{filter === "all" ? "Upload a shoot to get started." : "Try another filter."}</p>
        </div>
      ) : (
        <ul className="lib-grid" aria-label="Photos">
          {shown.map((p, i) => {
            const on = selected.has(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className="lib-tile"
                  aria-pressed={on}
                  aria-label={`${p.name}${p.events.length ? ", in an event" : ""}`}
                  onClick={(e) => toggle(i, e.shiftKey)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt="" loading="lazy" />
                  <span className="lib-check" aria-hidden="true">
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3.5 8.5l3 3 6-7" />
                    </svg>
                  </span>
                  {p.events.length > 0 && (
                    <span className="lib-badge" title={`In ${p.events.map((id) => events.find((e) => e.id === id)?.name ?? "an event").join(", ")}`}>
                      In event
                    </span>
                  )}
                  {p.starred && <span className="lib-star" aria-label="Starred">★</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected.size > 0 && (
        <div className="lib-actionbar" role="region" aria-label="Selection">
          <p className="t-ui">
            <span className="font-semibold">{selected.size} selected</span>
            <span className="t-meta ml-2">{formatBytes(selectedBytes)}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {!pickingFor && (
              <>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setToast("Moving comes in the next build step.")}>
                  Move
                </button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setToast("Downloading comes in the next build step.")}>
                  Download
                </button>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setToast("Deleting comes in the next build step.")}>
                  Delete
                </button>
              </>
            )}
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setSelected(new Set())}>
              Clear
            </button>
            {pickingFor ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => publish(pickingName, pickingFor)}>
                Add {selected.size} to {pickingName}
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setPublishing(true)}>
                Publish to event
              </button>
            )}
          </div>
        </div>
      )}

      {publishing && (
        <PublishDialog count={selected.size} events={events} onClose={() => setPublishing(false)} onPublish={publish} />
      )}

      {toast && (
        <p className="lib-toast" role="status">
          {toast}
        </p>
      )}
    </div>
  );
}

function PublishDialog({
  count,
  events,
  onClose,
  onPublish,
}: {
  count: number;
  events: LibraryEvent[];
  onClose: () => void;
  onPublish: (name: string, id: string) => void;
}) {
  const [choice, setChoice] = useState<string>(events[0]?.id ?? "new");
  const [newName, setNewName] = useState("");
  const ready = choice !== "new" || newName.trim().length > 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="lib-modal-root">
      <div className="lib-modal-scrim" onClick={onClose} aria-hidden="true" />
      <div className="lib-modal" role="dialog" aria-modal="true" aria-labelledby="publish-title">
        <h2 id="publish-title" className="t-title">
          Publish {count} {count === 1 ? "photo" : "photos"}
        </h2>
        <p className="t-item-sub mt-1.5">Guests of the event can then find themselves in them with a selfie.</p>

        <fieldset className="mt-5 grid gap-2">
          <legend className="label">Add to</legend>
          {events.map((e) => (
            <label key={e.id} className="choice-card flex cursor-pointer items-center gap-3 px-4 py-3">
              <input type="radio" name="event" checked={choice === e.id} onChange={() => setChoice(e.id)} className="h-[18px] w-[18px]" />
              <span className="min-w-0">
                <span className="t-item block truncate">{e.name}</span>
                <span className="hint">{e.date}</span>
              </span>
            </label>
          ))}
          <label className="choice-card flex cursor-pointer items-center gap-3 px-4 py-3">
            <input type="radio" name="event" checked={choice === "new"} onChange={() => setChoice("new")} className="h-[18px] w-[18px]" />
            <span className="t-item">A new event</span>
          </label>
          {choice === "new" && (
            <input
              className="field"
              autoFocus
              placeholder="Event name, for example “Ade's 30th”"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          )}
        </fieldset>

        <ul className="t-meta mt-5 grid gap-1.5">
          <li>· Stored once: publishing doesn&apos;t use more of your storage.</li>
          <li>· Faces are found when photos are added to an event, not while they sit in your library.</li>
          <li>· Remove them from the event any time; they stay in your library.</li>
        </ul>

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!ready}
            onClick={() =>
              choice === "new"
                ? onPublish(newName.trim(), `new-${Date.now()}`)
                : onPublish(events.find((e) => e.id === choice)!.name, choice)
            }
          >
            Publish {count}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
