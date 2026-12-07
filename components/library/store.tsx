"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { EMPTY, SEED, isSampleMode, type FolderCover, type LibraryEvent, type LibraryFolder, type LibraryState } from "@/lib/library-demo";

/**
 * Library state for the scaffold. Kept in this browser (localStorage) so creating,
 * renaming, moving and deleting work while we design; the real version swaps these
 * actions for database calls with the same names.
 */

const KEY = "ancular-library-preview-v2";
const today = () => new Date().toISOString().slice(0, 10);
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;

type Actions = {
  createCollection: (name: string) => string;
  createAlbum: (collectionId: string, name: string, date: string | null) => string;
  rename: (id: string, name: string) => void;
  setCover: (id: string, cover: FolderCover) => void;
  deleteFolder: (id: string) => void;
  movePhotos: (ids: string[], albumId: string) => void;
  trashPhotos: (ids: string[]) => void;
  restorePhotos: (ids: string[]) => void;
  purgePhotos: (ids: string[]) => void;
  /** Adds photos to an event; returns how many were new and how many were already there. */
  addToEvent: (ids: string[], event: LibraryEvent) => { added: number; already: number };
  removeFromEvent: (ids: string[], eventId: string) => void;
  toggleStar: (ids: string[]) => void;
  reset: () => void;
};

const Ctx = createContext<{ state: LibraryState; actions: Actions; ready: boolean } | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LibraryState>(EMPTY);
  const [ready, setReady] = useState(false);

  // Load what this browser saved, and follow changes made in other tabs.
  useEffect(() => {
    const load = () => {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) setState(JSON.parse(raw) as LibraryState);
        else setState(isSampleMode() ? SEED : EMPTY);
      } catch {
        setState(isSampleMode() ? SEED : EMPTY);
      }
    };
    // Run after the first paint so the page renders the same on server and client.
    queueMicrotask(() => {
      load();
      setReady(true);
    });
    const onStorage = (e: StorageEvent) => e.key === KEY && load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((next: (s: LibraryState) => LibraryState) => {
    setState((s) => {
      const n = next(s);
      try {
        localStorage.setItem(KEY, JSON.stringify(n));
      } catch {
        /* full or blocked: the change still shows until reload */
      }
      return n;
    });
  }, []);

  const actions = useMemo<Actions>(() => {
    const touch = (s: LibraryState, ids: string[]) =>
      s.folders.map((f) => (ids.includes(f.id) ? { ...f, updatedAt: today() } : f));
    return {
      createCollection(name) {
        const id = uid("c");
        commit((s) => ({ ...s, folders: [...s.folders, { id, parentId: null, name, date: null, updatedAt: today() }] }));
        return id;
      },
      createAlbum(collectionId, name, date) {
        const id = uid("a");
        commit((s) => ({
          ...s,
          folders: [
            ...touch(s, [collectionId]),
            { id, parentId: collectionId, name, date, updatedAt: today(), cover: { kind: "auto" } },
          ],
        }));
        return id;
      },
      rename(id, name) {
        commit((s) => ({ ...s, folders: s.folders.map((f) => (f.id === id ? { ...f, name, updatedAt: today() } : f)) }));
      },
      setCover(id, cover) {
        commit((s) => ({ ...s, folders: s.folders.map((f) => (f.id === id ? { ...f, cover } : f)) }));
      },
      deleteFolder(id) {
        commit((s) => {
          const gone = new Set([id, ...s.folders.filter((f) => f.parentId === id).map((f) => f.id)]);
          const now = new Date().toISOString();
          return {
            ...s,
            folders: s.folders.filter((f) => !gone.has(f.id)),
            // Photos go to Trash. Ones already in events stay in those events.
            photos: s.photos.map((p) => (gone.has(p.folderId) && !p.deletedAt ? { ...p, deletedAt: now } : p)),
          };
        });
      },
      movePhotos(ids, albumId) {
        commit((s) => ({
          ...s,
          folders: touch(s, [albumId]),
          photos: s.photos.map((p) => (ids.includes(p.id) ? { ...p, folderId: albumId } : p)),
        }));
      },
      trashPhotos(ids) {
        const now = new Date().toISOString();
        commit((s) => ({ ...s, photos: s.photos.map((p) => (ids.includes(p.id) ? { ...p, deletedAt: now } : p)) }));
      },
      restorePhotos(ids) {
        commit((s) => {
          // A photo whose album was deleted comes back into a "Restored" album in its old collection, or the first collection.
          const folderIds = new Set(s.folders.map((f) => f.id));
          let folders = s.folders;
          const photos = s.photos.map((p) => {
            if (!ids.includes(p.id)) return p;
            if (folderIds.has(p.folderId)) return { ...p, deletedAt: null };
            let restored = folders.find((f) => f.parentId && f.name === "Restored");
            if (!restored) {
              const home = folders.find((f) => f.parentId === null);
              if (!home) return p;
              restored = { id: uid("a"), parentId: home.id, name: "Restored", date: null, updatedAt: today(), cover: { kind: "auto" } };
              folders = [...folders, restored];
              folderIds.add(restored.id);
            }
            return { ...p, folderId: restored.id, deletedAt: null };
          });
          return { ...s, folders, photos };
        });
      },
      purgePhotos(ids) {
        commit((s) => ({ ...s, photos: s.photos.filter((p) => !ids.includes(p.id)) }));
      },
      addToEvent(ids, event) {
        let added = 0;
        let already = 0;
        for (const p of state.photos) if (ids.includes(p.id)) p.events.includes(event.id) ? already++ : added++;
        commit((s) => ({
          ...s,
          events: s.events.some((e) => e.id === event.id) ? s.events : [...s.events, event],
          photos: s.photos.map((p) =>
            ids.includes(p.id) && !p.events.includes(event.id) ? { ...p, events: [...p.events, event.id] } : p
          ),
        }));
        return { added, already };
      },
      removeFromEvent(ids, eventId) {
        commit((s) => ({
          ...s,
          photos: s.photos.map((p) => (ids.includes(p.id) ? { ...p, events: p.events.filter((e) => e !== eventId) } : p)),
        }));
      },
      toggleStar(ids) {
        commit((s) => {
          const allStarred = s.photos.filter((p) => ids.includes(p.id)).every((p) => p.starred);
          return { ...s, photos: s.photos.map((p) => (ids.includes(p.id) ? { ...p, starred: !allStarred } : p)) };
        });
      },
      reset() {
        try {
          localStorage.removeItem(KEY);
        } catch {
          /* ignore */
        }
        setState(isSampleMode() ? SEED : EMPTY);
      },
    };
  }, [commit, state.photos]);

  return <Ctx.Provider value={{ state, actions, ready }}>{children}</Ctx.Provider>;
}

export function useLibrary() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLibrary needs <LibraryProvider>");
  return v;
}

/** Folder lookups bound to the current state. */
export function useFolder(id: string): LibraryFolder | null {
  const { state } = useLibrary();
  return state.folders.find((f) => f.id === id) ?? null;
}
