"use client";

import Link from "next/link";
import { coverStyle, folderCover, folderMonogram } from "@/lib/folder-cover";
import { childrenOf, formatBytes, formatShootDate, photosUnder, type LibraryFolder } from "@/lib/library-demo";
import { useLibrary } from "./store";

/**
 * A collection or album card. Collections use their generated colour; albums show the
 * cover the host chose (a colour, a photo or an upload), or the generated one.
 */
export function FolderCard({ folder }: { folder: LibraryFolder }) {
  const { state } = useLibrary();
  const photos = photosUnder(state, folder.id);
  const collection = folder.parentId === null;
  const { look, image } = collection ? { look: folderCover(folder.id), image: null } : coverStyle(folder);
  const inEvents = photos.filter((p) => p.events.length).length;
  const bytes = photos.reduce((a, p) => a + p.bytes, 0);
  const albums = collection ? childrenOf(state, folder.id).length : 0;
  return (
    <Link href={`/library/f/${folder.id}`} className="lib-folder">
      <div className="lib-cover" style={{ background: look.background, color: look.ink }}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="lib-cover-img" />
        ) : (
          <>
            <span className="lib-cover-grain" aria-hidden="true" />
            <span className="lib-cover-mono" aria-hidden="true">
              {folderMonogram(folder.name)}
            </span>
          </>
        )}
        <span className="lib-cover-count">{photos.length} photos</span>
      </div>
      <p className="t-item mt-3 truncate">{folder.name}</p>
      <p className="t-meta mt-0.5">
        {[collection ? `${albums} ${albums === 1 ? "album" : "albums"}` : formatShootDate(folder.date), formatBytes(bytes)]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {inEvents > 0 && <p className="t-meta mt-0.5 !text-success">{inEvents} in events</p>}
    </Link>
  );
}
