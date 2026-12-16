"use client";

import Link from "next/link";
import { useEffect } from "react";
import { markSeen } from "@/components/layout/NewDot";
import { useLibrary } from "./store";

/** Stops the "new" dot on the nav, and on free accounts explains the library is a plan feature. */
export function LibraryNote() {
  const { canAdd, state, ready } = useLibrary();
  useEffect(() => markSeen("library"), []);
  if (canAdd || !ready) return null;
  if (state.owner && state.owner.role !== "owner") {
    return (
      <div className="mb-8 rounded-[10px] bg-fill px-5 py-4">
        <p className="t-ui font-semibold">You&apos;re viewing {state.owner.name ?? "your team"}&apos;s library</p>
        <p className="t-meta mt-1">
          {state.owner.role === "viewer"
            ? "You're a Viewer on this team, so you can look but not upload or change anything."
            : "This team's plan doesn't include the photo library right now."}
        </p>
      </div>
    );
  }
  const hasStuff = state.folders.length > 0;
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-[10px] bg-fill px-5 py-4">
      <div>
        <p className="t-ui font-semibold">The photo library comes with Pro, Premium and Enterprise</p>
        <p className="t-meta mt-1">
          {hasStuff
            ? "You can still see what's here. Choose a plan to upload and add more."
            : "Keep every shoot in collections and albums, and add the photos you choose to any event. Pro includes 500 GB."}
        </p>
      </div>
      <Link href="/settings#plan" className="btn btn-primary btn-sm">
        See plans
      </Link>
    </div>
  );
}
