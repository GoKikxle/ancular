import Link from "next/link";
import { formatBytes, formatShootDate, photosUnder, type LibraryFolder } from "@/lib/library-demo";

/** A folder (client or shoot) with a 4-photo cover, counts and how much is in events. */
export function FolderCard({ folder, query = "" }: { folder: LibraryFolder; query?: string }) {
  const photos = photosUnder(folder.id);
  const cover = photos.slice(0, 4);
  const inEvents = photos.filter((p) => p.events.length).length;
  const bytes = photos.reduce((a, p) => a + p.bytes, 0);
  return (
    <Link href={`/library/f/${folder.id}${query}`} className="lib-folder">
      <div className="lib-cover">
        {cover.map((p) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={p.id} src={p.src} alt="" loading="lazy" />
        ))}
        {cover.length === 0 && <span className="t-meta m-auto">Empty</span>}
      </div>
      <p className="t-item mt-3 truncate">{folder.name}</p>
      <p className="t-meta mt-0.5">
        {[formatShootDate(folder.date), `${photos.length} photos`, formatBytes(bytes)].filter(Boolean).join(" · ")}
      </p>
      {inEvents > 0 && <p className="t-meta mt-0.5 !text-success">{inEvents} in events</p>}
    </Link>
  );
}
