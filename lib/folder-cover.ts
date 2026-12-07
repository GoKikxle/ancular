/**
 * Generated covers for library folders: soft gradients and monotones in Ancular's
 * colours, chosen from the folder's id so a folder always keeps the same cover.
 * Calmer than a collage of photos; a chosen cover photo can replace it later.
 */

export type CoverLook = { background: string; ink: string };

export const COVERS: CoverLook[] = [
  // gradients
  { background: "linear-gradient(135deg, #cdc5fb 0%, #f4b8d6 100%)", ink: "#2d1a6e" }, // lavender → pink
  { background: "linear-gradient(135deg, #f6d06b 0%, #f4a77e 100%)", ink: "#5a2a07" }, // yellow → apricot
  { background: "linear-gradient(135deg, #c2ecda 0%, #9fd3f0 100%)", ink: "#0d3b3a" }, // mint → sky
  { background: "linear-gradient(160deg, #7b55ea 0%, #4a86f7 100%)", ink: "#ffffff" }, // purple → blue
  { background: "linear-gradient(160deg, #1b1530 0%, #4b2a8a 100%)", ink: "#e9e3ff" }, // night → violet
  { background: "linear-gradient(135deg, #f4b8d6 0%, #f6d06b 100%)", ink: "#5a1f3a" }, // pink → yellow
  { background: "radial-gradient(120% 90% at 20% 15%, #e9fff4 0%, #c2ecda 45%, #7fc8a9 100%)", ink: "#0d3b2c" }, // mint glow
  { background: "radial-gradient(120% 90% at 80% 10%, #fff4d6 0%, #f6d06b 50%, #e8a93c 100%)", ink: "#4a2a00" }, // sun
  // monotones
  { background: "#cdc5fb", ink: "#2d1a6e" },
  { background: "#c2ecda", ink: "#0d3b2c" },
  { background: "#f4b8d6", ink: "#5a1f3a" },
  { background: "#111111", ink: "#f2f2f2" },
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The generated look for a collection or album, stable for its id. */
export function folderCover(id: string): CoverLook {
  return COVERS[hash(id) % COVERS.length];
}

/** What an album card shows: a picked preset, a photo, or the generated look. */
export function coverStyle(f: { id: string; cover?: import("./library-demo").FolderCover }): {
  look: CoverLook;
  image: string | null;
} {
  if (f.cover?.kind === "preset") return { look: COVERS[f.cover.index % COVERS.length], image: null };
  if (f.cover?.kind === "photo") return { look: folderCover(f.id), image: f.cover.src };
  return { look: folderCover(f.id), image: null };
}

/** Up to two letters for the cover: "Tolu & Femi" → "TF", "Main stage" → "MS". */
export function folderMonogram(name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "").slice(0, 2)).toUpperCase();
}
