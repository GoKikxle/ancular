import { LibraryRail } from "@/components/library/LibraryRail";
import { LibraryNote } from "@/components/library/LibraryNote";
import { UploadPanel } from "@/components/library/UploadPanel";
import { LibraryProvider } from "@/components/library/store";

export const metadata = { title: "Library" };

/**
 * Library › Collections › Albums. Photos are stored here and added to events when ready.
 * Data: library_folders and library_photos; files in storage under library/<owner>/.
 */
export default function LibraryLayout({ children }: { children: React.ReactNode }) {
  return (
    <LibraryProvider>
      <div className="lib-shell">
        <LibraryRail />
        <div className="min-w-0">
          <LibraryNote />
          {children}
          <UploadPanel />
        </div>
      </div>
    </LibraryProvider>
  );
}
