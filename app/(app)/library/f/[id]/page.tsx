import { notFound } from "next/navigation";
import { FolderCard } from "@/components/library/FolderCard";
import { PhotoBrowser } from "@/components/library/PhotoBrowser";
import { DEMO_EVENTS, childrenOf, folderById, formatBytes, formatShootDate, photosIn, photosUnder, trail } from "@/lib/library-demo";

/** A collection or folder: its subfolders, then its photos to select and publish. */
export default async function FolderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ for?: string; name?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const folder = folderById(id);
  if (!folder) notFound();
  const query = sp.for ? `?${new URLSearchParams({ for: sp.for, name: sp.name ?? "" })}` : "";
  const subs = childrenOf(id);
  const all = photosUnder(id);
  const own = photosIn(id);
  const crumbs = [{ href: "/library", label: "Library" }, ...trail(id).slice(0, -1).map((f) => ({ href: `/library/f/${f.id}`, label: f.name }))];
  const meta = [formatShootDate(folder.date), `${all.length} photos`, formatBytes(all.reduce((a, p) => a + p.bytes, 0))]
    .filter(Boolean)
    .join(" · ");

  return (
    <PhotoBrowser
      key={id}
      title={folder.name}
      crumbs={crumbs}
      meta={meta}
      photos={subs.length ? all : own}
      events={DEMO_EVENTS}
      canUpload
    >
      {subs.length > 0 && (
        <section className="mt-8" aria-label="Folders">
          <div className="lib-folders">
            {subs.map((f) => (
              <FolderCard key={f.id} folder={f} query={query} />
            ))}
          </div>
          <h2 className="t-title mt-10">All photos from {folder.name}</h2>
        </section>
      )}
    </PhotoBrowser>
  );
}
