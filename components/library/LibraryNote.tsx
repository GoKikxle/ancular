"use client";

import { useEffect, useState } from "react";
import { isSampleMode } from "@/lib/library-demo";
import { markSeen } from "@/components/layout/NewDot";

/** The line above every Library page: sample-data note on previews, an early-access note on ancular.com. */
export function LibraryNote() {
  const [sample, setSample] = useState<boolean | null>(null);
  useEffect(() => {
    markSeen("library");
    queueMicrotask(() => setSample(isSampleMode()));
  }, []);
  if (sample === null) return <p className="lib-preview-note">&nbsp;</p>;
  return (
    <p className="lib-preview-note">
      {sample
        ? "Preview: sample photos, saved in this browser. Uploading isn't connected yet."
        : "New: set up your collections and albums. Uploading into albums is coming soon."}
    </p>
  );
}
