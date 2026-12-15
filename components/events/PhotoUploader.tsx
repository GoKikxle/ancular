"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { plainError } from "@/lib/errors";
import { detectAllFaces, faceColumn, preloadFaces, toVectorLiteral, type FaceModel } from "@/lib/face";
import { DETECT_MAX, PREVIEW_MAX, THUMB_MAX, canvasToJpeg, drawScaled, loadBitmap } from "@/lib/image";

type Item = {
  id: string;
  file: File;
  state: "waiting" | "working" | "done" | "failed";
  faces?: number;
  error?: string;
};

type UploadTarget = { url: string; headers: Record<string, string> };

/**
 * Uploads run as a pipeline so big batches move fast:
 * - faces are found one photo at a time (the graphics chip does one job well at a time),
 * - while up to UPLOADS photos are uploading in the background.
 * PREPARED_AHEAD caps how many scanned photos wait for upload, to keep memory in check.
 */
const UPLOADS = 4;
const PREPARED_AHEAD = 6;

/** v3: the copy sent to Rekognition to find faces (big enough for faces in crowd shots, under 5 MB). */
const RK_MAX = 2560;

type Prepared = {
  item: Item;
  faces: { embedding: number[]; box: unknown }[];
  /** v3 only: JPEG for server-side face finding. */
  detect?: Blob;
  preview: Blob;
  thumb: Blob;
  width: number;
  height: number;
};

async function put(target: UploadTarget, body: Blob) {
  const res = await fetch(target.url, { method: "PUT", headers: target.headers, body });
  if (!res.ok) throw new Error("Upload failed");
}

export function PhotoUploader({
  eventId,
  faceModel = "v1",
  locked: lockedAtLoad = null,
}: {
  eventId: string;
  faceModel?: FaceModel;
  /** Why photos can't be added right now (event not unlocked, trial or plan over). */
  locked?: string | null;
}) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [modelState, setModelState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [dragging, setDragging] = useState(false);
  const [allowance, setAllowance] = useState<string | null>(null);
  const [locked, setLocked] = useState<string | null>(lockedAtLoad);
  const running = useRef(0);
  const queue = useRef<Item[]>([]);
  const ready = useRef<Prepared[]>([]);

  /** The event can't take photos: drop everything still waiting and say why once. */
  const stopForLock = useCallback((message: string) => {
    queue.current = [];
    ready.current = [];
    setLocked(message);
    setItems((list) => list.filter((i) => i.state === "done"));
  }, []);

  const busy = items.some((i) => i.state === "waiting" || i.state === "working");
  const done = items.filter((i) => i.state === "done").length;
  const failed = items.filter((i) => i.state === "failed").length;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/events/${eventId}/photos`)
      .then((res) => res.json())
      .then((data: { allowance?: string | null }) => {
        if (!cancelled && data.allowance) setAllowance(data.allowance);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    // Keep the screen awake so a long upload doesn't stall when the computer dims.
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l), () => undefined);
    return () => {
      window.removeEventListener("beforeunload", warn);
      lock?.release().catch(() => undefined);
    };
  }, [busy]);

  const update = (id: string, patch: Partial<Item>) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const markFailed = useCallback(
    async (item: Item, err: unknown, photoId: string | null) => {
      if (photoId) {
        const failed = await fetch(`/api/events/${eventId}/photos/${photoId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "failed" }),
        }).catch(() => null);
        if (!failed?.ok) {
          await createClient()
            .from("photos")
            .update({ status: "failed" })
            .eq("id", photoId)
            .then(() => undefined, () => undefined);
        }
      }
      update(item.id, {
        state: "failed",
        error:
          err instanceof Error && /decode|source image/i.test(err.message)
            ? "This file type can't be read. Export it as JPEG and try again."
            : plainError(err instanceof Error ? err.message : null, "The upload failed. Try again."),
      });
    },
    [eventId]
  );

  /** Step 1, one at a time: read the photo, find faces, make the light copies. */
  const prepare = useCallback(
    async (item: Item): Promise<Prepared | null> => {
      update(item.id, { state: "working" });
      try {
        const bitmap = await loadBitmap(item.file);
        if (faceModel === "v3") {
          const [preview, thumb, detect] = await Promise.all([
            canvasToJpeg(drawScaled(bitmap, PREVIEW_MAX), 0.82),
            canvasToJpeg(drawScaled(bitmap, THUMB_MAX), 0.78),
            canvasToJpeg(drawScaled(bitmap, RK_MAX), 0.88),
          ]);
          const { width, height } = bitmap;
          bitmap.close();
          return { item, faces: [], preview, thumb, detect, width, height };
        }
        const faces = await detectAllFaces(drawScaled(bitmap, DETECT_MAX), faceModel);
        const [preview, thumb] = await Promise.all([
          canvasToJpeg(drawScaled(bitmap, PREVIEW_MAX), 0.82),
          canvasToJpeg(drawScaled(bitmap, THUMB_MAX), 0.78),
        ]);
        const { width, height } = bitmap;
        bitmap.close();
        return { item, faces, preview, thumb, width, height };
      } catch (err) {
        await markFailed(item, err, null);
        return null;
      }
    },
    [faceModel, markFailed]
  );

  /** Step 2, several at once: create the record, upload all three files together, save faces. */
  const send = useCallback(
    async (p: Prepared) => {
      const { item, faces } = p;
      let photoId: string | null = null;
      try {
        const res = await fetch(`/api/events/${eventId}/photos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: item.file.name,
            width: p.width,
            height: p.height,
            bytes: item.file.size,
            originalType: item.file.type || "image/jpeg",
          }),
        });
        const data = await res.json();
        // The event can't take photos (not unlocked, trial or plan over): stop the whole batch, say why once.
        if (res.status === 403 && data.code) {
          stopForLock(data.error ?? "This event can't take photos right now.");
          return;
        }
        if (!res.ok) throw new Error(data.error ?? "Upload failed");
        photoId = data.photoId as string;
        const uploads = data.uploads as Record<"original" | "preview" | "thumb", UploadTarget>;

        await Promise.all([put(uploads.thumb, p.thumb), put(uploads.preview, p.preview), put(uploads.original, item.file)]);

        if (data.local) {
          const done = await fetch(`/api/events/${eventId}/photos/${photoId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ faceCount: faces.length }),
          });
          const doneData = await done.json().catch(() => ({}));
          if (!done.ok) throw new Error(doneData.error ?? "Upload failed");
          update(item.id, { state: "done", faces: faces.length });
          return;
        }

        if (faceModel === "v3" && p.detect) {
          const found = await fetch(`/api/events/${eventId}/photos/${photoId}/faces`, {
            method: "POST",
            headers: { "Content-Type": "image/jpeg" },
            body: p.detect,
          });
          const foundData = await found.json().catch(() => ({}));
          if (!found.ok) throw new Error(foundData.error ?? "The upload failed. Try again.");
          update(item.id, { state: "done", faces: foundData.faces ?? 0 });
          return;
        }

        if (faces.length) {
          const { error } = await createClient().from("faces").insert(
            faces.map((f) => ({
              event_id: eventId,
              photo_id: photoId,
              [faceColumn(faceModel)]: toVectorLiteral(f.embedding),
              box: f.box,
            }))
          );
          if (error) throw new Error(plainError(error.message, "The upload failed. Try again."));
        }
        await createClient()
          .from("photos")
          .update({ status: "ready", face_count: faces.length, indexed_at: new Date().toISOString() })
          .eq("id", photoId);

        update(item.id, { state: "done", faces: faces.length });
      } catch (err) {
        await markFailed(item, err, photoId);
      }
    },
    [eventId, faceModel, markFailed, stopForLock]
  );

  const scanning = useRef(false);
  const pumpRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    pumpRef.current = () => {
      // Start uploads for anything already scanned.
      while (running.current < UPLOADS && ready.current.length) {
        const next = ready.current.shift()!;
        running.current++;
        send(next).finally(() => {
          running.current--;
          pumpRef.current();
        });
      }
      // Scan the next photo, unless enough are already waiting to upload.
      if (!scanning.current && queue.current.length && ready.current.length < PREPARED_AHEAD) {
        const next = queue.current.shift()!;
        scanning.current = true;
        prepare(next).then((p) => {
          scanning.current = false;
          if (p) ready.current.push(p);
          pumpRef.current();
        });
      }
      if (!scanning.current && running.current === 0 && !queue.current.length && !ready.current.length) {
        router.refresh();
      }
    };
  }, [prepare, send, router]);
  const pump = () => pumpRef.current();

  async function addFiles(fileList: FileList | File[]) {
    if (locked) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!files.length) return;
    const newItems: Item[] = files.map((file) => ({
      id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
      file,
      state: "waiting",
    }));
    setItems((list) => [...list, ...newItems]);

    if (modelState !== "ready" && faceModel === "v3") setModelState("ready");
    else if (modelState !== "ready") {
      setModelState("loading");
      try {
        await preloadFaces(faceModel, "host");
        setModelState("ready");
      } catch (err) {
        setModelState("error");
        const msg =
          err instanceof Error && err.message === "FACE_CHECK_FAILED"
            ? "This device can't scan faces reliably. Please upload from a computer."
            : "Face finder didn't load. Check your connection.";
        setItems((list) => list.map((i) => (i.state === "waiting" ? { ...i, state: "failed", error: msg } : i)));
        return;
      }
    }
    queue.current.push(...newItems);
    pump();
  }

  function retryFailed() {
    const retry = items.filter((i) => i.state === "failed");
    retry.forEach((i) => update(i.id, { state: "waiting", error: undefined }));
    queue.current.push(...retry);
    pump();
  }

  const total = items.length;
  const pct = total ? Math.round(((done + failed) / total) * 100) : 0;

  return (
    <div>
      {locked ? (
        <div className="flex flex-col items-center justify-center rounded-[4px] bg-fill px-6 py-12 text-center md:py-16" role="status">
          <span className="t-item">You can&apos;t add photos to this event yet</span>
          <span className="t-item-sub mt-2 max-w-md">{locked}</span>
        </div>
      ) : (
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-[4px] px-6 py-12 text-center transition-colors md:py-16 ${
          dragging ? "bg-[var(--fill-hover)] shadow-[inset_0_0_0_1.5px_var(--ink)]" : "bg-fill hover:bg-[var(--fill-hover)]"
        }`}
      >
        <input
          id="event-photo-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <span className="btn btn-primary btn-sm pointer-events-none">Add photos</span>
        <span className="t-item-sub mt-3">Drop JPEGs here or tap to choose. You can add hundreds at once.</span>
        {allowance && <span className="t-meta mt-1">{allowance}</span>}
      </label>
      )}

      {modelState === "loading" && (
        <p className="t-meta mt-3">Getting the face finder ready. This downloads once (about 12 MB).</p>
      )}

      {total > 0 && (
        <div className="mt-6 border-t border-hairline pt-5" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="t-item">
              {busy ? `Uploading: ${done + failed} of ${total} done` : `${done} of ${total} uploaded`}
            </p>
          </div>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-fill">
            <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>
          {busy && (
            <p className="t-meta mt-3">
              Keep this page open and in front until the upload finishes. Browsers slow down pages in background tabs.
            </p>
          )}
          {failed > 0 && (
            <div className="mt-4">
              <p className="t-ui !text-danger">{failed} didn&apos;t upload</p>
              <ul className="t-meta mt-1 max-h-32 space-y-1 overflow-auto">
                {items
                  .filter((i) => i.state === "failed")
                  .slice(0, 20)
                  .map((i) => (
                    <li key={i.id}>
                      {i.file.name}: {i.error}
                    </li>
                  ))}
              </ul>
              {!busy && (
                <button type="button" className="btn btn-quiet btn-sm mt-3" onClick={retryFailed}>
                  Try those again
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
