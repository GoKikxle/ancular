"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { detectAllFaces, preloadFaces, toVectorLiteral } from "@/lib/face";
import { DETECT_MAX, drawScaled, loadBitmap } from "@/lib/image";
import { rescanV3 } from "@/lib/rescan-v3";

type State =
  | { step: "idle" }
  | { step: "loading" }
  | { step: "scanning"; done: number; total: number }
  | { step: "finished"; photos: number }
  | { step: "error"; message: string };

/**
 * Scan every photo in the event again with the current face finder, so guests can be
 * found in photos that an earlier upload missed (for example, uploads from a phone whose
 * graphics chip read faces wrongly). Runs in the host's browser like uploads do.
 */
export function RescanPhotos({ eventId, faceModel = "v2" }: { eventId: string; faceModel?: "v2" | "v3" }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ step: "idle" });
  const stopped = useRef(false);

  async function run() {
    stopped.current = false;
    setState({ step: "loading" });
    const supabase = createClient();
    try {
      if (faceModel === "v3") {
        const { data: photos, error } = await supabase
          .from("photos")
          .select("id")
          .eq("event_id", eventId)
          .eq("status", "ready")
          .order("created_at");
        if (error) throw new Error("load");
        const list = (photos ?? []).map((p) => ({ id: p.id as string, url: `/api/photos/${p.id}/original` }));
        setState({ step: "scanning", done: 0, total: list.length });
        const { failed } = await rescanV3(
          eventId,
          list,
          (done) => setState({ step: "scanning", done, total: list.length }),
          () => stopped.current
        );
        if (stopped.current) {
          setState({ step: "idle" });
        } else if (failed) {
          setState({ step: "error", message: `${failed} photos couldn't be scanned. Run the re-scan again to retry them.` });
        } else {
          setState({ step: "finished", photos: list.length });
        }
        router.refresh();
        return;
      }
      await preloadFaces("v2", "host");
      const { data: photos, error } = await supabase
        .from("photos")
        .select("id")
        .eq("event_id", eventId)
        .eq("status", "ready")
        .order("created_at");
      if (error) throw new Error("load");
      const list = (photos ?? []).map((p) => p.id as string);
      setState({ step: "scanning", done: 0, total: list.length });

      let count = 0;
      for (const photoId of list) {
        if (stopped.current) {
          setState({ step: "idle" });
          router.refresh();
          return;
        }
        const res = await fetch(`/api/photos/${photoId}/preview`);
        if (res.ok) {
          const bitmap = await loadBitmap(await res.blob());
          const canvas = drawScaled(bitmap, DETECT_MAX);
          bitmap.close();
          const faces = await detectAllFaces(canvas, "v2");
          const { error: delErr } = await supabase.from("faces").delete().eq("photo_id", photoId);
          if (delErr) throw new Error("save");
          if (faces.length) {
            const { error: insErr } = await supabase.from("faces").insert(
              faces.map((f) => ({
                event_id: eventId,
                photo_id: photoId,
                embedding_v2: toVectorLiteral(f.embedding),
                box: f.box,
              }))
            );
            if (insErr) throw new Error("save");
          }
          await supabase
            .from("photos")
            .update({ face_count: faces.length, indexed_at: new Date().toISOString() })
            .eq("id", photoId);
        }
        count += 1;
        setState({ step: "scanning", done: count, total: list.length });
      }
      setState({ step: "finished", photos: list.length });
      router.refresh();
    } catch (err) {
      setState({
        step: "error",
        message:
          err instanceof Error && err.message === "FACE_CHECK_FAILED"
            ? "This device can't scan faces reliably. Please run the re-scan from a computer."
            : "The re-scan stopped. Check your connection and try again.",
      });
    }
  }

  const busy = state.step === "loading" || state.step === "scanning";
  const pct = state.step === "scanning" && state.total ? Math.round((state.done / state.total) * 100) : 0;

  return (
    <section className="border-t border-hairline pt-8">
      <h2 className="t-title">Re-scan photos</h2>
      {state.step === "finished" ? (
        <p className="t-item-sub mt-2 max-w-md">
          Done. All {state.photos.toLocaleString("en-GB")} photos were scanned again. Guests who search now will find
          them; anyone who searched before should take their selfie again.
        </p>
      ) : (
        <>
          <p className="t-item-sub mt-2 max-w-md">
            If guests can&apos;t find photos they&apos;re in, scan the event&apos;s photos again with the latest face
            finder. Best on a computer. Keep this page open while it runs.
          </p>
          {state.step === "scanning" && (
            <div className="mt-4 max-w-md" aria-live="polite">
              <p className="t-ui tabular-nums">
                {state.done.toLocaleString("en-GB")} of {state.total.toLocaleString("en-GB")} photos
              </p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-fill">
                <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
          {state.step === "error" && (
            <p role="alert" className="t-ui mt-4 max-w-md rounded-[4px] bg-danger-soft px-3 py-2.5 !text-danger">
              {state.message}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            {busy ? (
              <button type="button" className="btn btn-quiet btn-lg" onClick={() => (stopped.current = true)}>
                {state.step === "loading" ? "Getting ready…" : "Stop"}
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" onClick={run}>
                Re-scan photos
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
