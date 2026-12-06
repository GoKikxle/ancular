"use client";

import { useEffect, useState } from "react";

/** Full screen for projectors. Hidden once full screen, so it never shows on the slide. */
export function FullscreenButton() {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  if (full) return null;
  return (
    <button
      type="button"
      className="btn btn-quiet btn-sm screen-fs"
      onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
    >
      Full screen
    </button>
  );
}
