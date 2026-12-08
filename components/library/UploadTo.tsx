"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { coverStyle, folderCover } from "@/lib/folder-cover";
import { childrenOf } from "@/lib/library";
import { useLibrary } from "./store";

/**
 * Uploads always land somewhere: an album in a collection, or an event.
 * From the library home, "Upload photos" asks where first.
 */
export function UploadTo({ collectionId }: { collectionId?: string } = {}) {
  const { state, actions } = useLibrary();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<string | null>(null);
  const router = useRouter();
  const collections = childrenOf(state, null).filter((c) => !collectionId || c.id === collectionId);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  /** Choose files for an album, start uploading, and open the album to watch them arrive. */
  const pick = (albumId: string) => {
    setOpen(false);
    target.current = albumId;
    input.current?.click();
  };

  return (
    <div ref={box} className="relative">
      <button type="button" className="btn btn-primary" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Upload photos
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const albumId = target.current;
          if (albumId && e.target.files?.length) {
            actions.uploadPhotos(albumId, Array.from(e.target.files));
            router.push(`/library/f/${albumId}`);
          }
          e.target.value = "";
        }}
      />
      {open && (
        <div className="lib-menu" role="menu">
          <p className="t-meta px-3 pb-1 pt-2">Upload to an album</p>
          {collections.length === 0 && <p className="t-meta px-3 py-2">Create a collection and an album first.</p>}
          {collections.map((c) => (
            <div key={c.id} className="mt-1">
              <p className="t-meta flex items-center gap-2 px-3 py-1">
                <span className="lib-swatch" style={{ background: folderCover(c.id).background }} aria-hidden="true" />
                {c.name}
              </p>
              {childrenOf(state, c.id).map((a) => (
                <button key={a.id} type="button" role="menuitem" className="lib-menu-item pl-9" onClick={() => pick(a.id)}>
                  <span className="lib-swatch" style={{ background: coverStyle(a).look.background }} aria-hidden="true" />
                  <span className="truncate">{a.name}</span>
                </button>
              ))}
              <button type="button" role="menuitem" className="lib-menu-item pl-9 t-meta" onClick={() => go(`/library/f/${c.id}`)}>
                + New album in {c.name}
              </button>
            </div>
          ))}
          {!collectionId && (
            <div className="mt-1 border-t border-hairline pt-1">
              <button type="button" role="menuitem" className="lib-menu-item" onClick={() => go("/dashboard")}>
                To an event instead…
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
