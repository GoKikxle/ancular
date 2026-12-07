import { Suspense } from "react";
import { LibraryRail } from "@/components/library/LibraryRail";
import { PickingBanner } from "@/components/library/PickingBanner";
import { DEMO_USED_BYTES, LIBRARY_QUOTA_BYTES, childrenOf } from "@/lib/library-demo";

export const metadata = { title: "Library" };

/**
 * The photo library: photos stored in Ancular, organised in collections and folders, and published to
 * events when ready. Scaffold: sample data until storage and the tables are built.
 */
export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lib-shell">
      <Suspense>
        <LibraryRail used={DEMO_USED_BYTES} quota={LIBRARY_QUOTA_BYTES} clients={childrenOf(null)} />
      </Suspense>
      <div className="min-w-0">
        <p className="lib-preview-note">Preview: sample photos. Uploading and publishing aren&apos;t connected yet.</p>
        <Suspense>
          <PickingBanner />
        </Suspense>
        {children}
      </div>
    </div>
  );
}
