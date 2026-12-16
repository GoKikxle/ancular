"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { coverStyle } from "@/lib/folder-cover";
import { childrenOf, formatBytes, photosUnder } from "@/lib/library";
import { FolderCard } from "./FolderCard";
import { PhotoBrowser } from "./PhotoBrowser";
import { useLibrary } from "./store";
import { NameDialog } from "./ui";
import { UploadTo } from "./UploadTo";

/** Library home: collections first, then recently updated albums. */
export function LibraryHome() {
  const { state, actions, ready, canAdd } = useLibrary();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const found = useMemo(() => {
    if (!term) return null;
    const has = (s: string) => s.toLowerCase().includes(term);
    return {
      folders: state.folders.filter((f) => has(f.name)),
      photos: state.photos.filter((p) => !p.deletedAt && has(p.name)),
    };
  }, [term, state.folders, state.photos]);
  const collections = childrenOf(state, null);
  // Team members see only the collections the owner added them to, and can't make new ones.
  const member = !!state.owner && state.owner.role !== "owner";
  const canMakeCollection = canAdd && !member;
  const live = state.photos.filter((p) => !p.deletedAt);
  const inEvents = live.filter((p) => p.events.length).length;
  const recent = state.folders.filter((f) => f.parentId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="lib-title">{member ? `${state.owner?.name ?? "Team"} library` : "Library"}</h1>
          <p className="t-meta mt-1.5">
            {live.length.toLocaleString()} photos in {collections.length} {collections.length === 1 ? "collection" : "collections"} · {inEvents} in events
          </p>
        </div>
        <div className="flex gap-2">
          {canAdd && (
            <>
              {canMakeCollection && (
                <button type="button" className="btn btn-quiet" onClick={() => setCreating(true)}>
                  New collection
                </button>
              )}
              {collections.length > 0 && <UploadTo />}
            </>
          )}
        </div>
      </div>

      <label className="lib-search mt-6">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="9" cy="9" r="5.5" />
          <path d="m13 13 4 4" strokeLinecap="round" />
        </svg>
        <input
          placeholder="Search collections, albums and file names"
          aria-label="Search the library"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQ("")}
        />
      </label>

      {found ? (
        <section className="mt-10" aria-label="Search results">
          {found.folders.length === 0 && found.photos.length === 0 ? (
            <div className="lib-empty">
              <p className="t-item">Nothing matches &ldquo;{q.trim()}&rdquo;</p>
              <p className="t-item-sub mt-1">Search looks at collection and album names, and photo file names.</p>
            </div>
          ) : (
            <>
              {found.folders.length > 0 && (
                <>
                  <h2 className="t-title">Collections and albums</h2>
                  <div className="lib-folders mt-4">
                    {found.folders.map((f) => (
                      <FolderCard key={f.id} folder={f} />
                    ))}
                  </div>
                </>
              )}
              {found.photos.length > 0 && (
                <div className={found.folders.length ? "mt-10" : ""}>
                  <h2 className="t-title">
                    {found.photos.length} {found.photos.length === 1 ? "photo" : "photos"}
                  </h2>
                  <PhotoBrowser key={term} photos={found.photos} albumId={null} />
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        <>
        {member && ready && collections.length === 0 ? (
          <div className="lib-empty mt-10">
            <p className="t-item">You haven&apos;t been added to any collections yet</p>
            <p className="t-item-sub mt-1">
              Collections the account owner adds you to appear here, with every album inside them.
            </p>
          </div>
        ) : (
        <section className="mt-10" aria-labelledby="collections">
          <h2 id="collections" className="t-title">
            Collections
          </h2>
          <div className="lib-folders mt-4">
            {collections.map((c) => (
              <FolderCard key={c.id} folder={c} />
            ))}
  {canMakeCollection && (
          <button type="button" className="lib-new" onClick={() => setCreating(true)}>
              <span aria-hidden="true" className="text-[28px] leading-none">
                +
              </span>
              New collection
            </button>
)}
          </div>
        </section>
        )}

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



        </>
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
