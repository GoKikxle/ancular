# Photo library: information architecture (draft)

Hosts want to keep their photos in Ancular instead of Google Drive, then choose which photos go into events.

## Where it lives
- Top navigation: **Events · Library · Organisation · Settings**.
- Plans: Pro 500 GB, Premium 1 TB, Enterprise 3 TB (+1 TB for £30/mo). Free trial and Event pass see an upgrade page.

## Pages
| Route | What it is |
|---|---|
| `/library` | Home: search, recent folders, collections table, "uploads not in a folder" nudge |
| `/library/f/[id]` | A collection (shows its folders, then all their photos) or a folder (its photos) |
| `/library/all` | Every photo |
| `/library/unsorted` | Uploads without a folder, to move into a collection or folder |
| `/library/published` | Photos already in events, grouped by event |
| `/library/trash` | Deleted photos, kept 30 days |

Sidebar on every library page: the places above, the collections tree (folders open under the current collection), and storage used.

## Collections and folders
Collection › Folder, a plain folder and subfolder setup (e.g. "Tolu & Femi › Ceremony"). Deeper nesting is allowed, but the UI leads with two levels. Folders can carry a date.

## Working with photos
- Grid of square thumbnails. Filters: All · Not in an event · In an event · Starred.
- Select: click, shift-click for a range, "Select all".
- Selection bar (bottom): Move · Download · Delete · Clear · **Publish to event**.
- Badges: "In event" (with the event names on hover), star.

## Publish to event
Dialog: pick an existing event or name a new one, then publish. Rules shown in the dialog:
1. Stored once: publishing doesn't use extra storage (the event photo points at the library original).
2. Faces are found only when photos are added to an event, never while they sit in the library (keeps AWS costs down).
3. Removing a photo from an event keeps it in the library.

## From an event
Event › Photos tab › **Add from library** opens the library in picking mode (`?for=<event>`): a banner says which event, and the selection bar's main button becomes "Add N to <event>".

## Not in this step
Uploading to the library, moving, downloading (zip), deleting, team seats and roles, search, importing from Google Drive, storage limits and billing.

## Data (draft: `supabase/drafts/0020_library.sql`)
`library_folders` (tree per owner), `library_photos` (originals, EXIF date, star, trash), `photos.library_photo_id` linking event photos to the library original, `library_usage()` for the storage meter.
