import { PhotoBrowser } from "@/components/library/PhotoBrowser";
import { DEMO_EVENTS, photosIn } from "@/lib/library-demo";

export default function Unsorted() {
  const photos = photosIn(null);
  return (
    <PhotoBrowser
      title="Unsorted uploads"
      crumbs={[{ href: "/library", label: "Library" }]}
      meta={`${photos.length} photos not in a folder yet. Select them and choose Move.`}
      photos={photos}
      events={DEMO_EVENTS}
      canUpload
    />
  );
}
