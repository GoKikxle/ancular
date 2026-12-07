import Link from "next/link";
import { folderCover, folderMonogram } from "@/lib/folder-cover";
import { formatBytes, formatShootDate, photosUnder, type LibraryFolder } from "@/lib/library-demo";

/** A collection or folder with a generated cover, counts and how much is in events. */
export function FolderCard({ folder, query = "" }: { folder: LibraryFolder; query?: string }) {
  const photos = photosUnder(folder.id);
  const look = folderCover(folder.id);
  const inEvents = photos.filter((p) => p.events.length).length;
  const bytes = photos.reduce((a, p) => a + p.bytes, 0);
  return (
    <Link href={`/library/f/${folder.id}${query}`} className="lib-folder">
      <div className="lib-cover" style={{ background: look.background, color: look.ink }}>
        <span className="lib-cover-grain" aria-hidden="true" />
        <span className="lib-cover-mono" aria-hidden="true">
          {folderMonogram(folder.name)}
        </span>
        <span className="lib-cover-count">{photos.length} photos</span>
      </div>
      <p className="t-item mt-3 truncate">{folder.name}</p>
      <p className="t-meta mt-0.5">
        {[formatShootDate(folder.date), formatBytes(bytes)].filter(Boolean).join(" · ")}
      </p>
      {inEvents > 0 && <p className="t-meta mt-0.5 !text-success">{inEvents} in events</p>}
    </Link>
  );
}
