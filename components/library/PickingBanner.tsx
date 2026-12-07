"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

/** Shown when the library was opened from an event's "Add from library" button. */
export function PickingBanner() {
  const params = useSearchParams();
  const eventId = params.get("for");
  if (!eventId) return null;
  const name = params.get("name") || "your event";
  return (
    <div className="lib-picking" role="status">
      <p>
        <span className="font-semibold">Choosing photos for {name}.</span> Open a folder, select photos, then add them.
      </p>
      <Link href={eventId.startsWith("ev-") ? "/library" : `/events/${eventId}?tab=photos`} className="btn btn-quiet btn-sm">
        Cancel
      </Link>
    </div>
  );
}
