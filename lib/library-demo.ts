/**
 * Sample data for the Library scaffold. Shapes match the planned tables
 * (supabase/drafts/0020_library.sql) so pages can switch to real queries later.
 */

export type LibraryFolder = {
  id: string;
  parentId: string | null;
  name: string;
  /** Folders can carry a date (when the photos were taken); collections usually don't. */
  date: string | null;
  updatedAt: string;
};

export type LibraryPhoto = {
  id: string;
  folderId: string | null;
  name: string;
  src: string;
  bytes: number;
  /** Events this photo has been published to. */
  events: string[];
  starred: boolean;
};

export type LibraryEvent = { id: string; name: string; date: string };

const IMAGES = [
  "/landing/uc/festivals-600.webp",
  "/landing/uc/raves-600.webp",
  "/landing/uc/conferences-600.webp",
  "/landing/uc/weddings-600.webp",
  "/landing/uc/graduations-600.webp",
  "/landing/uc/tech-600.webp",
  "/landing/uc/travel-600.webp",
  "/landing/v3/16313530.webp",
  "/landing/v3/18148376.webp",
  "/landing/v3/30215324.webp",
  "/landing/v3/31236825.webp",
  "/landing/v3/31236829.webp",
  "/landing/v3/31236832.webp",
  "/landing/v3/31236836.webp",
  "/landing/v3/31236839.webp",
  "/landing/v3/31236864.webp",
  "/landing/v3/35755225.webp",
  "/landing/v3/38446275.webp",
  "/landing/v3/41134458.webp",
  "/landing/v3/6265966.webp",
  "/landing/v3/8761637.webp",
];

export const DEMO_EVENTS: LibraryEvent[] = [
  { id: "ev-mbp", name: "Mainland Block Party 2026", date: "20 Dec 2026" },
  { id: "ev-tolu", name: "Tolu & Femi's wedding", date: "14 Nov 2026" },
  { id: "ev-tech", name: "TechFest Lagos · Day 1", date: "28 Nov 2026" },
];

export const DEMO_FOLDERS: LibraryFolder[] = [
  { id: "c-mbp", parentId: null, name: "Mainland Block Party", date: null, updatedAt: "2026-12-05" },
  { id: "s-mbp-main", parentId: "c-mbp", name: "Main stage", date: "2026-12-20", updatedAt: "2026-12-05" },
  { id: "s-mbp-booth", parentId: "c-mbp", name: "Photo spot", date: "2026-12-20", updatedAt: "2026-12-05" },
  { id: "c-tolu", parentId: null, name: "Tolu & Femi", date: null, updatedAt: "2026-11-16" },
  { id: "s-tolu-cer", parentId: "c-tolu", name: "Ceremony", date: "2026-11-14", updatedAt: "2026-11-16" },
  { id: "s-tolu-rec", parentId: "c-tolu", name: "Reception", date: "2026-11-14", updatedAt: "2026-11-16" },
  { id: "s-tolu-port", parentId: "c-tolu", name: "Portraits", date: "2026-11-13", updatedAt: "2026-11-15" },
  { id: "c-tech", parentId: null, name: "TechFest Lagos", date: null, updatedAt: "2026-11-29" },
  { id: "s-tech-d1", parentId: "c-tech", name: "Day 1", date: "2026-11-28", updatedAt: "2026-11-29" },
  { id: "s-tech-d2", parentId: "c-tech", name: "Day 2", date: "2026-11-29", updatedAt: "2026-11-30" },
];

/** How many sample photos each shoot gets, and which event its published ones went to. */
const SHOOTS: Record<string, { count: number; event?: string; published: number }> = {
  "s-mbp-main": { count: 36, event: "ev-mbp", published: 14 },
  "s-mbp-booth": { count: 24, published: 0 },
  "s-tolu-cer": { count: 28, event: "ev-tolu", published: 28 },
  "s-tolu-rec": { count: 32, event: "ev-tolu", published: 20 },
  "s-tolu-port": { count: 12, published: 0 },
  "s-tech-d1": { count: 30, event: "ev-tech", published: 18 },
  "s-tech-d2": { count: 20, published: 0 },
};

function build(): LibraryPhoto[] {
  const out: LibraryPhoto[] = [];
  let n = 0;
  for (const [folderId, s] of Object.entries(SHOOTS)) {
    for (let i = 0; i < s.count; i++, n++) {
      out.push({
        id: `${folderId}-${i + 1}`,
        folderId,
        name: `DSC_${String(4100 + n).padStart(5, "0")}.jpg`,
        src: IMAGES[(n * 5 + Math.floor(n / IMAGES.length)) % IMAGES.length],
        bytes: 7_400_000 + ((n * 7919) % 5_200_000),
        events: s.event && i < s.published ? [s.event] : [],
        starred: n % 9 === 0,
      });
    }
  }
  for (let i = 0; i < 9; i++, n++) {
    out.push({
      id: `unsorted-${i + 1}`,
      folderId: null,
      name: `IMG_${String(8800 + i)}.jpg`,
      src: IMAGES[(n * 8 + 3) % IMAGES.length],
      bytes: 4_800_000 + ((n * 3571) % 3_000_000),
      events: [],
      starred: false,
    });
  }
  return out;
}

export const DEMO_PHOTOS = build();

/** Plan allowances, from the pricing table. */
export const LIBRARY_QUOTA_BYTES = 500 * 1e9; // Pro
/** Sample usage: what a busy season looks like, not just the demo files. */
export const DEMO_USED_BYTES = 182.4 * 1e9;

export const childrenOf = (id: string | null) => DEMO_FOLDERS.filter((f) => f.parentId === id);
export const folderById = (id: string) => DEMO_FOLDERS.find((f) => f.id === id) ?? null;
export const photosIn = (id: string | null) => DEMO_PHOTOS.filter((p) => p.folderId === id);

/** Photos in a folder and everything under it. */
export function photosUnder(id: string): LibraryPhoto[] {
  const ids = new Set<string>([id]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const f of DEMO_FOLDERS) if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) ids.add(f.id), (grew = true);
  }
  return DEMO_PHOTOS.filter((p) => p.folderId && ids.has(p.folderId));
}

export function trail(id: string): LibraryFolder[] {
  const out: LibraryFolder[] = [];
  for (let f = folderById(id); f; f = f.parentId ? folderById(f.parentId) : null) out.unshift(f);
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
