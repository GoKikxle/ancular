"use client";

import { useEffect } from "react";
import { markSeen } from "@/components/layout/NewDot";

/** Opening the Library stops the "new" dot on the nav. */
export function LibraryNote() {
  useEffect(() => markSeen("library"), []);
  return null;
}
