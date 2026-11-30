"use client";

import { useRef, useState } from "react";
import { rescanV3 } from "@/lib/rescan-v3";
import { moveEventToRekognition } from "@/app/(admin)/admin/actions";

/** Admin: switch an event to Amazon Rekognition matching and scan its photos there. */
export function MoveToRekognition() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stop = useRef(false);

  async function run() {
    setBusy(true);
    stop.current = false;
    setStatus("Switching the event…");
    const res = await moveEventToRekognition(code);
    if (res.error || !res.eventId) {
      setStatus(res.error ?? "Couldn't switch that event.");
      setBusy(false);
      return;
    }
    const list = await fetch(`/api/admin/events/${res.eventId}/photos`).then((r) => r.json()).catch(() => null);
    const photos = (list?.photos ?? []) as { id: string; url: string }[];
    setStatus(`Scanning 0 of ${photos.length} photos…`);
    const { failed } = await rescanV3(
      res.eventId,
      photos,
      (done, f) => setStatus(`Scanning ${done} of ${photos.length} photos${f ? ` (${f} failed)` : ""}…`),
      () => stop.current
    );
    setStatus(
      stop.current
        ? "Stopped."
        : `Done: ${photos.length - failed} of ${photos.length} photos scanned${failed ? `, ${failed} failed (run again to retry)` : ""}. Guests should search again.`
    );
    setBusy(false);
  }

  return (
    <section aria-labelledby="move-rk" className="max-w-2xl rounded-[4px] bg-fill p-5">
      <h2 id="move-rk" className="t-item">
        Move an event to Amazon face matching
      </h2>
      <p className="t-item-sub mt-1">
        Enter the event&apos;s invite code. Its photos are scanned again on AWS; guests then need to search again.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          className="field max-w-[220px]"
          placeholder="Invite code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          disabled={busy}
          aria-label="Invite code"
        />
        {busy ? (
          <button type="button" className="btn btn-quiet btn-lg" onClick={() => (stop.current = true)}>
            Stop
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-lg" onClick={run} disabled={code.trim().length < 6}>
            Move and scan
          </button>
        )}
      </div>
      {status && (
        <p className="t-ui mt-3" aria-live="polite">
          {status}
        </p>
      )}
    </section>
  );
}
