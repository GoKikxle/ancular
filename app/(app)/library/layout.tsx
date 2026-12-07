import { LibraryRail } from "@/components/library/LibraryRail";
import { LibraryNote } from "@/components/library/LibraryNote";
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
          <LibraryNote />
          {children}
        </div>
      </div>
    </LibraryProvider>
  );
}
