"use client";

import { useRef, useState } from "react";
import { COVERS, coverStyle, folderCover, folderMonogram } from "@/lib/folder-cover";
import { photosIn, previewSrc, type FolderCover, type LibraryFolder } from "@/lib/library";
import { useLibrary } from "./store";
import { Modal } from "./ui";

/** Downscale an uploaded image to a small JPEG for the cover. */
function shrink(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that image."))), "image/jpeg", 0.82);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** Album cover: pick a gradient or tone, a photo from the album, or upload an image. */
export function CoverDialog({ album, onClose }: { album: LibraryFolder; onClose: () => void }) {
  const { state, actions } = useLibrary();
  const [choice, setChoice] = useState<FolderCover>(album.cover ?? { kind: "auto" });
  const [tab, setTab] = useState<"colour" | "photo">(choice.kind === "photo" ? "photo" : "colour");
  const file = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<{ blob: Blob; url: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photos = photosIn(state, album.id).slice(0, 24);
  const preview = coverStyle({ id: album.id, cover: choice });

  return (
    <Modal title="Album cover" sub="Pick a colour, a photo from this album, or upload your own." onClose={onClose} wide>
      <div className="mt-5 grid gap-6 md:grid-cols-[220px_1fr]">
        <div>
          <div className="lib-cover" style={{ background: preview.look.background, color: preview.look.ink }}>
            {preview.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview.image} alt="" className="lib-cover-img" />
            ) : (
              <>
                <span className="lib-cover-grain" aria-hidden="true" />
                <span className="lib-cover-mono">{folderMonogram(album.name)}</span>
              </>
            )}
          </div>
          <p className="t-ui mt-2 font-semibold">{album.name}</p>
        </div>

        <div>
          <div className="flex gap-1.5" role="tablist">
            <button type="button" role="tab" className="pill" aria-current={tab === "colour" ? "page" : undefined} onClick={() => setTab("colour")}>
              Colours
            </button>
            <button type="button" role="tab" className="pill" aria-current={tab === "photo" ? "page" : undefined} onClick={() => setTab("photo")}>
              Photo
            </button>
          </div>

          {tab === "colour" ? (
            <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
              <button
                type="button"
                className="lib-swatch-lg"
                aria-pressed={choice.kind === "auto"}
                style={{ background: folderCover(album.id).background }}
                onClick={() => setChoice({ kind: "auto" })}
                title="Automatic"
              >
                <span className="lib-swatch-auto">Auto</span>
              </button>
              {COVERS.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  className="lib-swatch-lg"
                  aria-pressed={choice.kind === "preset" && choice.index === i}
                  aria-label={`Colour ${i + 1}`}
                  style={{ background: c.background }}
                  onClick={() => setChoice({ kind: "preset", index: i })}
                />
              ))}
            </div>
          ) : (
            <div className="mt-4">
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => file.current?.click()}>
                Upload an image
              </button>
              <input
                ref={file}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const blob = await shrink(f);
                    const url = URL.createObjectURL(blob);
                    setUpload({ blob, url });
                    setChoice({ kind: "photo", src: url });
                  } catch {
                    setError("Couldn't read that image. Try a JPEG or PNG.");
                  }
                }}
              />
              <p className="t-meta mt-4">Or choose one from this album</p>
              {photos.length === 0 ? (
                <p className="t-meta mt-2">No photos in this album yet.</p>
              ) : (
                <ul className="mt-2 grid max-h-[260px] grid-cols-4 gap-1.5 overflow-y-auto sm:grid-cols-6">
                  {photos.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className="lib-tile"
                        aria-pressed={choice.kind === "photo" && choice.src === previewSrc(p.id)}
                        onClick={() => setChoice({ kind: "photo", src: previewSrc(p.id) })}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.src} alt={p.name} loading="lazy" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
      {error && <p className="t-ui mt-4 !text-danger">{error}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={saving}
          onClick={async () => {
            try {
              setSaving(true);
              const cover = upload && choice.kind === "photo" && choice.src === upload.url ? await actions.uploadCover(album.id, upload.blob) : choice;
              actions.setCover(album.id, cover);
              onClose();
            } catch {
              setError("Couldn't upload that image. Try again.");
              setSaving(false);
            }
          }}
        >
          {saving ? "Saving…" : "Save cover"}
        </button>
      </div>
    </Modal>
  );
}
