/**
 * Library › Collections › Albums. A collection is a top-level folder (parentId null);
 * an album sits inside a collection and holds the photos. Tables: library_folders,
 * library_photos (supabase/migrations/0021_library.sql).
 */

/** Album covers: a generated look (auto), one the host picked, a photo from the album, or an upload. */
export type FolderCover =
  | { kind: "auto" }
  | { kind: "preset"; index: number }
  | { kind: "photo"; src: string };

export type LibraryFolder = {
  id: string;
  /** null for a collection; the collection's id for an album. */
  parentId: string | null;
  name: string;
  /** Albums can carry the date the photos were taken. */
  date: string | null;
  updatedAt: string;
  /** Albums only; collections always use their generated colour. */
  cover?: FolderCover;
};

export type LibraryPhoto = {
  id: string;
  /** The album it's in; null only in Trash, after its album was deleted. */
  folderId: string | null;
  name: string;
  src: string;
  bytes: number;
  /** Events this photo has been added to. */
  events: string[];
  /** The event photo made for each of those events: { eventId: photoId }. */
  eventPhotos: Record<string, string>;
  starred: boolean;
  /** Set when moved to Trash; kept 30 days. */
  deletedAt?: string | null;
};

export type LibraryEvent = { id: string; name: string; date: string | null };

/** The whole library at a moment in time: what the store holds and pages read. */
export type LibraryState = {
  folders: LibraryFolder[];
  photos: LibraryPhoto[];
  /** The host's events that can take library photos. */
  events: LibraryEvent[];
  usage: { used: number; quota: number };
  /** Whose library this is, and what the signed-in user may do in it. */
  owner?: { id: string; name: string | null; role: "owner" | "viewer" | "contributor" | "event_admin" };
  /** Teams the user is on, whose libraries they can switch to. */
  teams?: { id: string; name: string; role: "viewer" | "contributor" | "event_admin" }[];
};

export const EMPTY: LibraryState = { folders: [], photos: [], events: [], usage: { used: 0, quota: 0 } };

export const thumbSrc = (id: string) => `/api/library/photos/${id}/thumb`;
export const previewSrc = (id: string) => `/api/library/photos/${id}/preview`;

export const isCollection = (f: LibraryFolder) => f.parentId === null;
export const childrenOf = (s: LibraryState, id: string | null) => s.folders.filter((f) => f.parentId === id);
export const folderById = (s: LibraryState, id: string) => s.folders.find((f) => f.id === id) ?? null;
const live = (p: LibraryPhoto) => !p.deletedAt;

/** Photos directly in a folder (not in Trash). */
export const photosIn = (s: LibraryState, id: string) => s.photos.filter((p) => p.folderId === id && live(p));

/** Photos in a folder and everything under it (not in Trash). */
export function photosUnder(s: LibraryState, id: string): LibraryPhoto[] {
  const ids = new Set<string>([id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const f of s.folders) if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) ids.add(f.id), (grew = true);
  }
  return s.photos.filter((p) => p.folderId !== null && ids.has(p.folderId) && live(p));
}

export function trail(s: LibraryState, id: string): LibraryFolder[] {
  const out: LibraryFolder[] = [];
  for (let f = folderById(s, id); f; f = f.parentId ? folderById(s, f.parentId) : null) out.unshift(f);
  return out;
}

export function formatBytes(b: number) {
  if (b >= 1e12) return `${(b / 1e12).toFixed(1)} TB`;
  if (b >= 1e9) return `${(b / 1e9).toFixed(b >= 1e10 ? 0 : 1)} GB`;
  return `${Math.round(b / 1e6)} MB`;
}

export function formatShootDate(d: string | null) {
  if (!d) return null;
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
