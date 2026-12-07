"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { childrenOf, type LibraryFolder } from "@/lib/library-demo";
import { folderCover } from "@/lib/folder-cover";

/**
 * Uploads always land somewhere: a collection, one of its folders, or an event.
 * From the library home, "Upload photos" asks where first.
 */
export function UploadTo({ collections }: { collections: LibraryFolder[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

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

  return (
    <div ref={box} className="relative">
      <button type="button" className="btn btn-primary" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Upload photos
      </button>
      {open && (
        <div className="lib-menu" role="menu">
          <p className="t-meta px-3 pb-1 pt-2">Upload to</p>
          {collections.map((c) => (
            <div key={c.id}>
              <button type="button" role="menuitem" className="lib-menu-item" onClick={() => go(`/library/f/${c.id}`)}>
                <span className="lib-swatch" style={{ background: folderCover(c.id).background }} aria-hidden="true" />
                <span className="truncate font-semibold">{c.name}</span>
              </button>
              {childrenOf(c.id).map((f) => (
                <button key={f.id} type="button" role="menuitem" className="lib-menu-item pl-9" onClick={() => go(`/library/f/${f.id}`)}>
                  <span className="truncate">{f.name}</span>
                </button>
              ))}
            </div>
          ))}
          <div className="mt-1 border-t border-hairline pt-1">
            <button type="button" role="menuitem" className="lib-menu-item" onClick={() => go("/dashboard")}>
              <span className="truncate">An event instead…</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
