import { LibraryRail } from "@/components/library/LibraryRail";
import { LibraryProvider } from "@/components/library/store";

export const metadata = { title: "Library" };

/**
 * Library › Collections › Albums. Photos are stored here and added to events when ready.
 * Scaffold: sample data kept in this browser until storage and the tables are built.
 */
export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  return (
    <LibraryProvider>
      <div className="lib-shell">
        <LibraryRail />
        <div className="min-w-0">
          <p className="lib-preview-note">Preview: sample photos, saved in this browser. Uploading isn&apos;t connected yet.</p>
          {children}
        </div>
      </div>
    </LibraryProvider>
  );
}
