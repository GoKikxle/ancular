import Link from "next/link";
import { PhotoBrowser } from "@/components/library/PhotoBrowser";
import { DEMO_EVENTS, DEMO_PHOTOS } from "@/lib/library-demo";

export default function Published() {
  const photos = DEMO_PHOTOS.filter((p) => p.events.length);
  return (
    <PhotoBrowser
      title="Published to events"
      crumbs={[{ href: "/library", label: "Library" }]}
      meta={`${photos.length} photos are in ${DEMO_EVENTS.length} events`}
      photos={photos}
      events={DEMO_EVENTS}
    >
      <ul className="mt-6 flex flex-wrap gap-2">
        {DEMO_EVENTS.map((e) => (
          <li key={e.id}>
            <Link href="/dashboard" className="btn btn-quiet btn-sm">
              {e.name} · {photos.filter((p) => p.events.includes(e.id)).length}
            </Link>
          </li>
        ))}
      </ul>
    </PhotoBrowser>
  );
}
