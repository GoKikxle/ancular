import { canvasToJpeg, drawScaled, loadBitmap } from "@/lib/image";

export type RescanItem = { id: string; url: string };

/**
 * Send each photo to the server to find its faces with Amazon Rekognition (v3).
 * Runs a few at a time in the browser; no face reading happens on this device.
 */
export async function rescanV3(
  eventId: string,
  items: RescanItem[],
  onProgress: (done: number, failed: number) => void,
  shouldStop: () => boolean
) {
  let done = 0;
  let failed = 0;
  let next = 0;
  async function worker() {
    while (next < items.length && !shouldStop()) {
      const item = items[next++];
      try {
        const res = await fetch(item.url);
        if (!res.ok) throw new Error("fetch");
        const bitmap = await loadBitmap(await res.blob());
        const jpeg = await canvasToJpeg(drawScaled(bitmap, 2560), 0.88);
        bitmap.close();
        const sent = await fetch(`/api/events/${eventId}/photos/${item.id}/faces`, {
          method: "POST",
          headers: { "Content-Type": "image/jpeg" },
          body: jpeg,
        });
        if (!sent.ok) throw new Error("faces");
      } catch {
        failed++;
      }
      done++;
      onProgress(done, failed);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return { done, failed };
}
