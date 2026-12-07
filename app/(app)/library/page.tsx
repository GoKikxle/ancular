import Link from "next/link";
import { FolderCard } from "@/components/library/FolderCard";
import { folderCover } from "@/lib/folder-cover";
import {
  DEMO_FOLDERS,
  DEMO_PHOTOS,
  childrenOf,
  formatBytes,
  photosIn,
  photosUnder,
} from "@/lib/library-demo";

/** Library home: recent folders, collections, and anything uploaded without a folder. */
export default async function LibraryHome({ searchParams }: { searchParams: Promise<{ for?: string; name?: string }> }) {
  const sp = await searchParams;
  const query = sp.for ? `?${new URLSearchParams({ for: sp.for, name: sp.name ?? "" })}` : "";
  const shoots = DEMO_FOLDERS.filter((f) => f.date).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const clients = childrenOf(null);
  const unsorted = photosIn(null);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="lib-title">Library</h1>
          <p className="t-meta mt-1.5">
            {DEMO_PHOTOS.length.toLocaleString()} photos in {clients.length} collections. Publish any of them to an event when
            you&apos;re ready.
          </p>
        </div>
        {!sp.for && (
          <div className="flex gap-2">
            <span className="btn btn-quiet">New collection</span>
            <span className="btn btn-primary">Upload photos</span>
          </div>
        )}
      </div>

      <label className="lib-search mt-6">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="9" cy="9" r="5.5" /><path d="m13 13 4 4" strokeLinecap="round" /></svg>
        <input placeholder="Search collections, folders and file names" aria-label="Search the library" />
      </label>

      <section className="mt-10" aria-labelledby="recent">
        <h2 id="recent" className="t-title">Recent folders</h2>
        <div className="lib-folders mt-4">
          {shoots.map((f) => (
            <FolderCard key={f.id} folder={f} query={query} />
          ))}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="clients">
        <h2 id="clients" className="t-title">Collections</h2>
        <table className="mt-4 w-full text-left text-[0.9375rem]">
          <thead className="t-meta">
            <tr className="border-b border-hairline">
              <th className="py-2 pr-4 font-medium">Collection</th>
              <th className="py-2 pr-4 font-medium">Folders</th>
              <th className="py-2 pr-4 text-right font-medium">Photos</th>
              <th className="py-2 pr-4 text-right font-medium">In events</th>
              <th className="py-2 text-right font-medium">Size</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {clients.map((c) => {
              const ps = photosUnder(c.id);
              return (
                <tr key={c.id} className="border-b border-hairline">
                  <td className="py-3 pr-4">
                    <Link href={`/library/f/${c.id}${query}`} className="inline-flex items-center gap-2.5 font-semibold hover:underline">
                      <span className="lib-swatch" style={{ background: folderCover(c.id).background }} aria-hidden="true" />
                      {c.name}
                    </Link>
                  </td>
                  <td className="t-meta py-3 pr-4">{childrenOf(c.id).map((s) => s.name).join(", ")}</td>
                  <td className="py-3 pr-4 text-right">{ps.length}</td>
                  <td className="py-3 pr-4 text-right">{ps.filter((p) => p.events.length).length}</td>
                  <td className="t-meta py-3 text-right">{formatBytes(ps.reduce((a, p) => a + p.bytes, 0))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {unsorted.length > 0 && (
        <section className="mt-12 flex items-center justify-between gap-4 rounded-[8px] bg-fill p-5">
          <div>
            <p className="t-item">{unsorted.length} uploads aren&apos;t in a folder</p>
            <p className="t-item-sub mt-0.5">Move them into a collection or folder so they&apos;re easy to find later.</p>
          </div>
          <Link href={`/library/unsorted${query}`} className="btn btn-quiet btn-sm">
            Sort them
          </Link>
        </section>
      )}
    </div>
  );
}
