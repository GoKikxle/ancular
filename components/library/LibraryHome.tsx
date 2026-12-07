"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { coverStyle } from "@/lib/folder-cover";
import { childrenOf, formatBytes, isSampleMode, photosUnder } from "@/lib/library-demo";
import { FolderCard } from "./FolderCard";
import { useLibrary } from "./store";
import { NameDialog } from "./ui";
import { UploadTo } from "./UploadTo";

/** Library home: collections first, then recently updated albums. */
export function LibraryHome() {
  const { state, actions, ready } = useLibrary();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const collections = childrenOf(state, null);
  const live = state.photos.filter((p) => !p.deletedAt);
  const inEvents = live.filter((p) => p.events.length).length;
  const recent = state.folders.filter((f) => f.parentId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="lib-title">Library</h1>
          <p className="t-meta mt-1.5">
            {live.length.toLocaleString()} photos in {collections.length} {collections.length === 1 ? "collection" : "collections"} · {inEvents} in events
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-quiet" onClick={() => setCreating(true)}>
            New collection
          </button>
          <UploadTo />
        </div>
      </div>

      <label className="lib-search mt-6">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="9" cy="9" r="5.5" />
          <path d="m13 13 4 4" strokeLinecap="round" />
        </svg>
        <input placeholder="Search collections, albums and file names" aria-label="Search the library" />
      </label>

      <section className="mt-10" aria-labelledby="collections">
        <h2 id="collections" className="t-title">
          Collections
        </h2>
        <div className="lib-folders mt-4">
          {collections.map((c) => (
            <FolderCard key={c.id} folder={c} />
          ))}
          <button type="button" className="lib-new" onClick={() => setCreating(true)}>
            <span aria-hidden="true" className="text-[28px] leading-none">
              +
            </span>
            New collection
          </button>
        </div>
      </section>

      {recent.length > 0 && (
        <section className="mt-12" aria-labelledby="recent">
          <h2 id="recent" className="t-title">
            Recently updated albums
          </h2>
          <table className="mt-4 w-full text-left text-[0.9375rem]">
            <thead className="t-meta">
              <tr className="border-b border-hairline">
                <th className="py-2 pr-4 font-medium">Album</th>
                <th className="py-2 pr-4 font-medium">Collection</th>
                <th className="py-2 pr-4 text-right font-medium">Photos</th>
                <th className="py-2 pr-4 text-right font-medium">In events</th>
                <th className="py-2 text-right font-medium">Size</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {recent.map((f) => {
                const ps = photosUnder(state, f.id);
                const { look, image } = coverStyle(f);
                return (
                  <tr key={f.id} className="border-b border-hairline">
                    <td className="py-3 pr-4">
                      <Link href={`/library/f/${f.id}`} className="inline-flex items-center gap-2.5 font-semibold hover:underline">
                        <span className="lib-swatch" style={{ background: image ? `center/cover url(${image})` : look.background }} aria-hidden="true" />
                        {f.name}
                      </Link>
                    </td>
                    <td className="t-meta py-3 pr-4">{state.folders.find((c) => c.id === f.parentId)?.name}</td>
                    <td className="py-3 pr-4 text-right">{ps.length}</td>
                    <td className="py-3 pr-4 text-right">{ps.filter((p) => p.events.length).length}</td>
                    <td className="t-meta py-3 text-right">{formatBytes(ps.reduce((a, p) => a + p.bytes, 0))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {ready && isSampleMode() && (
        <p className="t-meta mt-12">
          Preview data lives in this browser.{" "}
          <button type="button" className="underline" onClick={actions.reset}>
            Reset sample data
          </button>
        </p>
      )}

      {creating && (
        <NameDialog
          title="New collection"
          label="Collection name"
          confirm="Create collection"
          onClose={() => setCreating(false)}
          onSave={(name) => {
            const id = actions.createCollection(name);
            setCreating(false);
            router.push(`/library/f/${id}`);
          }}
        />
      )}
    </div>
  );
}
