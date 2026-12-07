# Photo library: information architecture (draft 3)

Hosts want to keep their photos in Ancular instead of Google Drive, then choose which go into events.

## Structure
**Library › Collections › Albums.** A collection groups albums (e.g. "Tolu & Femi's wedding" › Ceremony, Reception, Portraits). Photos live in albums.

- Top navigation: **Events · Library · Organisation · Settings**.
- Plans: Pro 500 GB, Premium 1 TB, Enterprise 3 TB (+1 TB for £30/mo). Free trial and Event pass see an upgrade page.
- **Every upload lands somewhere:** an album, or an event. There is no "unsorted".

## Pages
| Route | What it is |
|---|---|
| `/library` | Home: totals, search, collections (cards + "New collection"), recently updated albums |
| `/library/f/[id]` | A collection (its albums + "New album", then all their photos) or an album (its photos) |
| `/library/trash` | Deleted photos, 30 days, Restore or Delete forever |

Sidebar: Library home, Trash (with count), collections (albums open under the current one), storage used.

## Names and covers
- **Collections:** title editable (pencil next to the heading). Colour is generated automatically from the collection and shown as a swatch.
- **Albums:** title editable. Cover is chosen in "Change cover": Auto, 12 gradients and tones, a photo from the album, or an uploaded image. Optional "date taken".
- Covers show the album's initials and photo count; real photos only appear inside the album.

## Creating and deleting
- New collection: home ("New collection" button or the "+" card) → name → opens the new collection.
- New album: inside a collection ("New album" button or "+" card) → name, optional date → opens the album.
- Delete collection / album: confirm dialog states what happens: albums inside go too, photos go to Trash for 30 days, photos already in events stay in those events.

## Photos
- Grid of square thumbnails. Filters: All · Not in an event · In an event · Starred.
- "In event" is a small round calendar-tick mark on the photo (number when in several events; names on hover).
- Select: click, shift-click for a range, "Select all".
- Selection bar: Star · Move · Delete · Clear · **Add to event**.
- Move: pick another album (grouped by collection). Toast with Undo.
- Delete: to Trash, with Undo.

## Library → event ("Add to event")
1. Select photos in an album or collection.
2. **Add to event** → choose an existing event (shows how many of the selection are already in it) or **Create a new event** (name, date).
3. Summary before confirming: "N will be added. M already there will be skipped." Stored once; faces found as they're added; removing from the event keeps them in the library.
4. Toast: "N added to <event>. Finding faces now." with **Undo**.

## Event → library ("Add from your library")
On an event's Photos tab, two ways to add photos: **Upload new photos** (the existing upload box) or **Add from your library**. The second opens a panel from the right: collections and albums on the left, photos on the right, "Hide photos already in this event" on by default, select, then **Add N to <event>**.

## Not built yet
Real uploads into albums, storage limits and billing, search, download (zip), team seats and roles, importing from Google Drive. The scaffold keeps sample data in the browser; the real version swaps the store's actions for database calls.

## Data (draft: `supabase/drafts/0020_library.sql`)
`library_folders` (collections and albums; cover, date), `library_photos` (originals, star, trash), `photos.library_photo_id` linking event photos to the library original, `library_usage()` for the storage meter.
