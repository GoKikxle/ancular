"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getCollectionPeople } from "@/app/(app)/profile/team-actions";
import { PeoplePanel } from "@/components/team/PeoplePanel";
import type { Person } from "@/lib/team";
import { coverStyle, folderCover } from "@/lib/folder-cover";
import { childrenOf, formatBytes, formatShootDate, photosIn, photosUnder, trail } from "@/lib/library";
import { CoverDialog } from "./CoverDialog";
import { FolderCard } from "./FolderCard";
import { PhotoBrowser } from "./PhotoBrowser";
import { useLibrary } from "./store";
import { UploadTo } from "./UploadTo";
import { ConfirmDialog, EditableTitle, Modal, NameDialog, ToastBar, type Toast } from "./ui";

/** A collection (its albums, then all their photos) or an album (its photos). */
export function FolderView({ id }: { id: string }) {
  const { state, actions, ready, canAdd } = useLibrary();
  const router = useRouter();
  const [dialog, setDialog] = useState<"album" | "cover" | "delete" | "people" | null>(null);
  // Who on the team can see this collection: the owner and event admins manage it.
  const myRole = state.owner?.role ?? "owner";
  const [people, setPeople] = useState<Person[] | null>(null);
  const isCollection = state.folders.find((f) => f.id === id)?.parentId === null;
  useEffect(() => {
    if (!isCollection || (myRole !== "owner" && myRole !== "event_admin")) return;
    let live = true;
    getCollectionPeople(id)
      .then((p) => live && setPeople(p))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [id, isCollection, myRole, dialog]);
  const [toast, setToast] = useState<Toast>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const folder = state.folders.find((f) => f.id === id);

  if (!folder) {
    if (!ready) return null;
    return (
      <div className="lib-empty">
        <p className="t-item">This collection or album isn&apos;t here any more</p>
        <Link href="/library" className="btn btn-quiet btn-sm mt-4">
          Back to the library
        </Link>
      </div>
    );
  }

  const collection = folder.parentId === null;
  const albums = collection ? childrenOf(state, id) : [];
  const photos = collection ? photosUnder(state, id) : photosIn(state, id);
  const inEvents = photos.filter((p) => p.events.length).length;
  const crumbs = trail(state, id).slice(0, -1);
  const look = collection ? folderCover(id) : coverStyle(folder).look;
  const kind = collection ? "collection" : "album";

  return (
    <div
      className={dragging ? "lib-dropping" : undefined}
      onDragOver={(e) => {
        if (collection || !canAdd || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        if (collection || !canAdd) return;
        e.preventDefault();
        setDragging(false);
        actions.uploadPhotos(id, Array.from(e.dataTransfer.files));
      }}
    >
      <nav className="t-meta flex flex-wrap items-center gap-1.5" aria-label="Breadcrumb">
        <Link href="/library" className="hover:text-ink">
          Library
        </Link>
        {crumbs.map((c) => (
          <span key={c.id} className="flex items-center gap-1.5">
            <span aria-hidden="true">›</span>
            <Link href={`/library/f/${c.id}`} className="hover:text-ink">
              {c.name}
            </Link>
          </span>
        ))}
      </nav>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="lib-head-swatch" style={{ background: coverStyle(folder).image && !collection ? `center/cover url(${coverStyle(folder).image})` : look.background }} aria-hidden="true" />
          <div>
            <EditableTitle value={folder.name} onSave={(v) => actions.rename(id, v)} />
            <p className="t-meta mt-1.5">
              {[
                collection ? `${albums.length} ${albums.length === 1 ? "album" : "albums"}` : formatShootDate(folder.date),
                `${photos.length} photos`,
                inEvents ? `${inEvents} in events` : null,
                formatBytes(photos.reduce((a, p) => a + p.bytes, 0)),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {collection && people && people.length > 0 && (
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setDialog("people")}>
              People · {people.filter((p) => p.onIt).length}
            </button>
          )}
          <IconButton label={`Delete ${kind}`} onClick={() => setDialog("delete")}>
            <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
          </IconButton>
          {collection ? (
            canAdd && <IconButton label="New album" onClick={() => setDialog("album")}>
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <path d="M12 10v6M9 13h6" />
            </IconButton>
          ) : (
            <IconButton label="Change cover" onClick={() => setDialog("cover")}>
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <circle cx="9" cy="10" r="2" />
              <path d="m21 16-5-5-9 9" />
            </IconButton>
          )}
          {!canAdd ? null : collection ? (
            <UploadTo collectionId={id} />
          ) : (
            <>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  if (e.target.files?.length) actions.uploadPhotos(id, Array.from(e.target.files));
                  e.target.value = "";
                }}
              />
              <button type="button" className="btn btn-primary" onClick={() => fileInput.current?.click()}>
                Upload photos
              </button>
            </>
          )}
        </div>
      </div>

      {collection && (
        <section className="mt-8" aria-label="Albums">
          <div className="lib-folders">
            {albums.map((a) => (
              <FolderCard key={a.id} folder={a} />
            ))}
{canAdd && (
            <button type="button" className="lib-new" onClick={() => setDialog("album")}>
              <span aria-hidden="true" className="text-[28px] leading-none">
                +
              </span>
              New album
            </button>
)}
          </div>
          {photos.length > 0 && <h2 className="t-title mt-10">All photos in {folder.name}</h2>}
        </section>
      )}

      {(!collection || photos.length > 0) && <PhotoBrowser key={id} photos={photos} albumId={collection ? null : id} />}

      {dialog === "album" && (
        <NameDialog
          title={`New album in ${folder.name}`}
          label="Album name"
          withDate
          confirm="Create album"
          onClose={() => setDialog(null)}
          onSave={(name, date) => {
            const newId = actions.createAlbum(id, name, date);
            setDialog(null);
            router.push(`/library/f/${newId}`);
          }}
        />
      )}
      {dialog === "cover" && <CoverDialog album={folder} onClose={() => setDialog(null)} />}
      {dialog === "people" && people && (
        <Modal title={`Who can see ${folder.name}?`} sub="Everyone here sees every album in this collection." onClose={() => setDialog(null)} wide>
          <div className="mt-5">
            <PeoplePanel kind="collection" targetId={id} people={people} me={myRole} />
          </div>
        </Modal>
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={`Delete ${folder.name}?`}
          body={
            <>
              {collection && albums.length > 0 && (
                <p>
                  Its {albums.length} {albums.length === 1 ? "album" : "albums"} will be deleted too.
                </p>
              )}
              <p>
                {photos.length
                  ? `The ${photos.length} ${photos.length === 1 ? "photo goes" : "photos go"} to Trash for 30 days, then they're deleted for good.`
                  : `This ${kind} is empty.`}
              </p>
              {inEvents > 0 && <p>{inEvents} already in events stay in those events.</p>}
            </>
          }
          confirm={`Delete ${kind}`}
          danger
          onClose={() => setDialog(null)}
          onConfirm={() => {
            const back = folder.parentId ? `/library/f/${folder.parentId}` : "/library";
            actions.deleteFolder(id);
            router.push(back);
          }}
        />
      )}
      <ToastBar toast={toast} onDone={() => setToast(null)} />
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className="lib-icon-btn" onClick={onClick} aria-label={label} data-tip={label}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </button>
  );
}
