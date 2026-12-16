"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { deletePhotos } from "@/app/(app)/events/actions";
import { canvasToJpeg, drawScaled, loadBitmap, PREVIEW_MAX, THUMB_MAX } from "@/lib/image";
import { EMPTY, type FolderCover, type LibraryEvent, type LibraryPhoto, type LibraryState } from "@/lib/library";
import { createClient } from "@/lib/supabase/client";
import { ToastBar, type Toast } from "./ui";

/**
 * The host's library, read from the database (GET /api/library) and changed with their
 * own permissions. Changes show straight away; if saving fails, the library reloads and
 * a message explains.
 */

const today = () => new Date().toISOString().slice(0, 10);
/** Copy sent to the face finder: big enough for faces in crowd shots, under 5 MB. */
const RK_MAX = 2560;
const UPLOADS_AT_ONCE = 3;
const ADDS_AT_ONCE = 3;

export type UploadItem = { key: string; name: string; albumId: string; state: "waiting" | "working" | "done" | "failed"; error?: string };
export type AddProgress = { done: number; total: number };
export type AddResult = { added: number; already: number; failed: number; error?: string };

type Actions = {
  reload: () => Promise<void>;
  /** Show another library: the user's own (their id) or a team's. */
  switchLibrary: (ownerId: string) => void;
  createCollection: (name: string) => string;
  createAlbum: (collectionId: string, name: string, date: string | null) => string;
  rename: (id: string, name: string) => void;
  setCover: (id: string, cover: FolderCover) => void;
  /** Uploads an image as an album's cover and returns the cover to save. */
  uploadCover: (albumId: string, image: Blob) => Promise<FolderCover>;
  deleteFolder: (id: string) => void;
  movePhotos: (ids: string[], albumId: string) => void;
  trashPhotos: (ids: string[]) => void;
  restorePhotos: (ids: string[]) => void;
  purgePhotos: (ids: string[]) => void;
  toggleStar: (ids: string[]) => void;
  uploadPhotos: (albumId: string, files: File[]) => void;
  retryUploads: () => void;
  clearUploads: () => void;
  /** Adds photos to an event: files are copied and faces found, a few at a time. */
  addToEvent: (ids: string[], event: LibraryEvent, onProgress?: (p: AddProgress) => void) => Promise<AddResult>;
  removeFromEvent: (ids: string[], eventId: string) => Promise<void>;
};

/** canAdd: false on free accounts, which can't add to the library (Pro and up only). */
type Ctx = { state: LibraryState; actions: Actions; ready: boolean; uploads: UploadItem[]; canAdd: boolean };
const LibraryCtx = createContext<Ctx | null>(null);

async function put(target: { url: string; headers: Record<string, string> }, body: Blob) {
  const res = await fetch(target.url, { method: "PUT", headers: target.headers, body });
  if (!res.ok) throw new Error("Upload failed");
}

/** owner: show this account's library (an event's owner, from Add from library); else the remembered choice. */
export function LibraryProvider({ children, owner = null }: { children: React.ReactNode; owner?: string | null }) {
  const [state, setState] = useState<LibraryState>(EMPTY);
  const ownerRef = useRef<string | null>(owner);
  const [ready, setReady] = useState(false);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [toast, setToast] = useState<Toast>(null);
  const files = useRef(new Map<string, File>());
  const albumOf = useRef(new Map<string, string>());
  const failedKeys = useRef(new Set<string>());
  const queue = useRef<string[]>([]);
  const running = useRef(0);
  const pumpRef = useRef<() => void>(() => undefined);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
    if (state.owner) ownerRef.current = state.owner.id;
  }, [state]);

  const reload = useCallback(async () => {
    try {
      const owner = ownerRef.current;
      const res = await fetch(owner ? `/api/library?owner=${encodeURIComponent(owner)}` : "/api/library", { cache: "no-store" });
      if (res.ok) setState((await res.json()) as LibraryState);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void reload());
  }, [reload]);

  /** Show the change now; save it; if saving fails, reload and say so. */
  const apply = useCallback(
    (change: (s: LibraryState) => LibraryState, save: () => PromiseLike<{ error: unknown } | void>, failText = "Couldn't save that change. Try again.") => {
      setState(change);
      Promise.resolve(save()).then(
        (r) => {
          if (r && r.error) {
            setToast({ text: failText });
            void reload();
          }
        },
        () => {
          setToast({ text: failText });
          void reload();
        }
      );
    },
    [reload]
  );

  const db = useMemo(() => createClient(), []);

  // Upload queue: a few photos at a time.
  const pump = useCallback(() => {
    while (running.current < UPLOADS_AT_ONCE && queue.current.length) {
      const key = queue.current.shift()!;
      running.current++;
      void uploadOne(key).finally(() => {
        running.current--;
        pumpRef.current();
      });
    }

    async function uploadOne(key: string) {
      const file = files.current.get(key);
      const albumId = albumOf.current.get(key);
      if (!file || !albumId) return;
      const item = { albumId };
      const mark = (patch: Partial<UploadItem>) => setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...patch } : u)));
      mark({ state: "working", error: undefined });
      let photoId: string | null = null;
      try {
        const bitmap = await loadBitmap(file);
        const [preview, thumb, detect] = await Promise.all([
          canvasToJpeg(drawScaled(bitmap, PREVIEW_MAX), 0.82),
          canvasToJpeg(drawScaled(bitmap, THUMB_MAX), 0.78),
          canvasToJpeg(drawScaled(bitmap, RK_MAX), 0.88),
        ]);
        const { width, height } = bitmap;
        bitmap.close();
        const res = await fetch("/api/library/photos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ albumId: item.albumId, name: file.name, width, height, bytes: file.size, originalType: file.type || "image/jpeg" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "The upload failed. Try again.");
        photoId = data.photoId as string;
        const u = data.uploads;
        await Promise.all([put(u.thumb, thumb), put(u.preview, preview), put(u.detect, detect), put(u.original, file)]);
        const done = await fetch(`/api/library/photos/${photoId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ready" }),
        });
        if (!done.ok) throw new Error("The upload failed. Try again.");
        const photo: LibraryPhoto = {
          id: photoId,
          folderId: item.albumId,
          name: file.name,
          src: `/api/library/photos/${photoId}/thumb`,
          bytes: file.size,
          events: [],
          eventPhotos: {},
          starred: false,
          deletedAt: null,
        };
        setState((s) => ({
          ...s,
          photos: [...s.photos, photo],
          folders: s.folders.map((f) => (f.id === item.albumId ? { ...f, updatedAt: today() } : f)),
          usage: { ...s.usage, used: s.usage.used + file.size },
        }));
        files.current.delete(key);
        failedKeys.current.delete(key);
        mark({ state: "done" });
      } catch (err) {
        if (photoId) {
          void fetch(`/api/library/photos/${photoId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "failed" }),
          }).catch(() => undefined);
        }
        const msg = err instanceof Error ? err.message : "";
        failedKeys.current.add(key);
        mark({
          state: "failed",
          error: /decode|source image/i.test(msg)
            ? "This file type can't be read. Export it as JPEG and try again."
            : msg || "The upload failed. Try again.",
        });
      }
    }
  }, []);

  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  const busy = uploads.some((u) => u.state === "waiting" || u.state === "working");
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const actions = useMemo<Actions>(() => {
    const touch = (s: LibraryState, ids: (string | null)[]) =>
      s.folders.map((f) => (ids.includes(f.id) ? { ...f, updatedAt: today() } : f));
    const now = () => new Date().toISOString();

    const ownerId = () => stateRef.current.owner?.id;
    return {
      reload,
      switchLibrary(id) {
        ownerRef.current = id;
        try {
          document.cookie = `ancular-library-owner=${encodeURIComponent(id)}; path=/; max-age=31536000; samesite=lax`;
        } catch {
          /* cookies blocked: the choice lasts for this page only */
        }
        setReady(false);
        void reload();
      },
      createCollection(name) {
        const id = crypto.randomUUID();
        apply(
          (s) => ({ ...s, folders: [...s.folders, { id, parentId: null, name, date: null, updatedAt: today() }] }),
          () => db.from("library_folders").insert({ id, name, ...(ownerId() ? { owner_id: ownerId() } : {}) }),
          "Couldn't create that collection. Try again."
        );
        return id;
      },
      createAlbum(collectionId, name, date) {
        const id = crypto.randomUUID();
        apply(
          (s) => ({
            ...s,
            folders: [...touch(s, [collectionId]), { id, parentId: collectionId, name, date, updatedAt: today(), cover: { kind: "auto" } }],
          }),
          () =>
            db
              .from("library_folders")
              .insert({ id, parent_id: collectionId, name, shoot_date: date, ...(ownerId() ? { owner_id: ownerId() } : {}) }),
          "Couldn't create that album. Try again."
        );
        return id;
      },
      rename(id, name) {
        apply(
          (s) => ({ ...s, folders: s.folders.map((f) => (f.id === id ? { ...f, name, updatedAt: today() } : f)) }),
          () => db.from("library_folders").update({ name, updated_at: now() }).eq("id", id)
        );
      },
      setCover(id, cover) {
        apply(
          (s) => ({ ...s, folders: s.folders.map((f) => (f.id === id ? { ...f, cover } : f)) }),
          () => db.from("library_folders").update({ cover, updated_at: now() }).eq("id", id)
        );
      },
      async uploadCover(albumId, image) {
        const res = await fetch(`/api/library/folders/${albumId}/cover`, { method: "POST" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "Couldn't upload that image.");
        await put(data.upload, image);
        return { kind: "photo", src: data.src as string };
      },
      deleteFolder(id) {
        const s0 = stateRef.current;
        const gone = [id, ...s0.folders.filter((f) => f.parentId === id).map((f) => f.id)];
        const stamp = now();
        apply(
          (s) => ({
            ...s,
            folders: s.folders.filter((f) => !gone.includes(f.id)),
            // Photos go to Trash. Ones already in events stay in those events.
            photos: s.photos.map((p) => (p.folderId && gone.includes(p.folderId) ? { ...p, folderId: null, deletedAt: p.deletedAt ?? stamp } : p)),
          }),
          async () => {
            const t = await db.from("library_photos").update({ deleted_at: stamp }).in("folder_id", gone).is("deleted_at", null);
            if (t.error) return t;
            return db.from("library_folders").delete().eq("id", id);
          },
          "Couldn't delete that. Try again."
        );
      },
      movePhotos(ids, albumId) {
        apply(
          (s) => ({ ...s, folders: touch(s, [albumId]), photos: s.photos.map((p) => (ids.includes(p.id) ? { ...p, folderId: albumId } : p)) }),
          () => db.from("library_photos").update({ folder_id: albumId }).in("id", ids)
        );
      },
      trashPhotos(ids) {
        const stamp = now();
        apply(
          (s) => ({ ...s, photos: s.photos.map((p) => (ids.includes(p.id) ? { ...p, deletedAt: stamp } : p)) }),
          () => db.from("library_photos").update({ deleted_at: stamp }).in("id", ids)
        );
      },
      restorePhotos(ids) {
        const s0 = stateRef.current;
        const albumIds = new Set(s0.folders.filter((f) => f.parentId).map((f) => f.id));
        const homeless = s0.photos.filter((p) => ids.includes(p.id) && (!p.folderId || !albumIds.has(p.folderId))).map((p) => p.id);
        const back = ids.filter((id) => !homeless.includes(id));
        // Photos whose album was deleted come back into a "Restored" album.
        let restored = s0.folders.find((f) => f.parentId && f.name === "Restored");
        let createRestored: { id: string; parent_id: string } | null = null;
        if (homeless.length && !restored) {
          const home = s0.folders.find((f) => f.parentId === null);
          if (home) {
            restored = { id: crypto.randomUUID(), parentId: home.id, name: "Restored", date: null, updatedAt: today(), cover: { kind: "auto" } };
            createRestored = { id: restored.id, parent_id: home.id };
          }
        }
        if (homeless.length && !restored) {
          setToast({ text: "Make a collection first, then restore these photos into it." });
          if (!back.length) return;
        }
        const target = restored?.id ?? null;
        apply(
          (s) => ({
            ...s,
            folders: createRestored && restored ? [...s.folders, restored] : s.folders,
            photos: s.photos.map((p) =>
              back.includes(p.id) ? { ...p, deletedAt: null } : target && homeless.includes(p.id) ? { ...p, folderId: target, deletedAt: null } : p
            ),
          }),
          async () => {
            if (createRestored) {
              const c = await db
                .from("library_folders")
                .insert({ ...createRestored, name: "Restored", ...(ownerId() ? { owner_id: ownerId() } : {}) });
              if (c.error) return c;
            }
            if (back.length) {
              const r = await db.from("library_photos").update({ deleted_at: null }).in("id", back);
              if (r.error) return r;
            }
            if (target && homeless.length) return db.from("library_photos").update({ deleted_at: null, folder_id: target }).in("id", homeless);
          }
        );
      },
      purgePhotos(ids) {
        const bytes = stateRef.current.photos.filter((p) => ids.includes(p.id)).reduce((a, p) => a + p.bytes, 0);
        apply(
          (s) => ({ ...s, photos: s.photos.filter((p) => !ids.includes(p.id)), usage: { ...s.usage, used: Math.max(0, s.usage.used - bytes) } }),
          async () => {
            const res = await fetch("/api/library/purge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
            return { error: res.ok ? null : "failed" };
          },
          "Couldn't delete those photos. Try again."
        );
      },
      toggleStar(ids) {
        const allStarred = stateRef.current.photos.filter((p) => ids.includes(p.id)).every((p) => p.starred);
        apply(
          (s) => ({ ...s, photos: s.photos.map((p) => (ids.includes(p.id) ? { ...p, starred: !allStarred } : p)) }),
          () => db.from("library_photos").update({ starred: !allStarred }).in("id", ids)
        );
      },
      uploadPhotos(albumId, list) {
        const picked = list.filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(f.name));
        if (!picked.length) return;
        const items: UploadItem[] = picked.map((f) => {
          const key = crypto.randomUUID();
          files.current.set(key, f);
          albumOf.current.set(key, albumId);
          return { key, name: f.name, albumId, state: "waiting" };
        });
        setUploads((u) => [...u, ...items]);
        queue.current.push(...items.map((i) => i.key));
        pump();
      },
      retryUploads() {
        const keys = [...failedKeys.current].filter((k) => files.current.has(k));
        if (!keys.length) return;
        failedKeys.current.clear();
        setUploads((list) => list.map((u) => (keys.includes(u.key) ? { ...u, state: "waiting", error: undefined } : u)));
        queue.current.push(...keys);
        pump();
      },
      clearUploads() {
        setUploads((list) => list.filter((u) => u.state === "waiting" || u.state === "working"));
      },
      async addToEvent(ids, event, onProgress) {
        const s0 = stateRef.current;
        const todo = s0.photos.filter((p) => ids.includes(p.id) && !p.events.includes(event.id));
        const result: AddResult = { added: 0, already: ids.length - todo.length, failed: 0 };
        let done = 0;
        let stop = false;
        onProgress?.({ done, total: todo.length });
        const next = [...todo];
        const worker = async () => {
          while (next.length && !stop) {
            const p = next.shift()!;
            try {
              const res = await fetch(`/api/events/${event.id}/library`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ libraryPhotoId: p.id }),
              });
              const data = (await res.json().catch(() => ({}))) as { status?: string; photoId?: string; error?: string; code?: string };
              if (data.status === "added" || data.status === "already") {
                if (data.status === "added") result.added++;
                else result.already++;
                setState((s) => ({
                  ...s,
                  events: s.events.some((e) => e.id === event.id) ? s.events : [...s.events, event],
                  photos: s.photos.map((x) =>
                    x.id === p.id
                      ? { ...x, events: [...new Set([...x.events, event.id])], eventPhotos: { ...x.eventPhotos, [event.id]: data.photoId! } }
                      : x
                  ),
                }));
              } else {
                result.failed++;
                result.error = data.error ?? "Some photos couldn't be added. Try again.";
                // Out of uploads or scans: the rest would fail the same way.
                if (data.code === "insert" || data.code === "scan_limit") stop = true;
              }
            } catch {
              result.failed++;
              result.error = "Some photos couldn't be added. Check your connection and try again.";
            }
            onProgress?.({ done: ++done, total: todo.length });
          }
        };
        await Promise.all(Array.from({ length: ADDS_AT_ONCE }, worker));
        result.failed += next.length;
        return result;
      },
      async removeFromEvent(ids, eventId) {
        const photoIds = stateRef.current.photos.filter((p) => ids.includes(p.id)).map((p) => p.eventPhotos[eventId]).filter(Boolean);
        setState((s) => ({
          ...s,
          photos: s.photos.map((p) => {
            if (!ids.includes(p.id)) return p;
            const rest = { ...p.eventPhotos };
            delete rest[eventId];
            return { ...p, events: p.events.filter((e) => e !== eventId), eventPhotos: rest };
          }),
        }));
        if (!photoIds.length) return;
        const r = await deletePhotos(eventId, photoIds).catch(() => ({ deleted: 0, error: "failed" }));
        if (r.error) {
          setToast({ text: "Couldn't take those out of the event. Try again." });
          void reload();
        }
      },
    };
  }, [apply, db, pump, reload]);

  return (
    <LibraryCtx.Provider
      value={{ state, actions, ready, uploads, canAdd: !ready || (state.usage.quota > 0 && state.owner?.role !== "viewer") }}
    >
      {children}
      <ToastBar toast={toast} onDone={() => setToast(null)} />
    </LibraryCtx.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryCtx);
  if (!ctx) throw new Error("useLibrary must be used inside LibraryProvider");
  return ctx;
}
