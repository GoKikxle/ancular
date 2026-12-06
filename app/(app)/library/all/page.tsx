import { PhotoBrowser } from "@/components/library/PhotoBrowser";
import { DEMO_EVENTS, DEMO_PHOTOS } from "@/lib/library-demo";

export default function AllPhotos() {
  return <PhotoBrowser title="All photos" crumbs={[{ href: "/library", label: "Library" }]} meta={`${DEMO_PHOTOS.length} photos`} photos={DEMO_PHOTOS} events={DEMO_EVENTS} />;
}
