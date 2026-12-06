import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brandUrl } from "@/lib/events";
import { inviteQr, loadHostedEvent } from "@/lib/hosted-event";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: "Print cards and posters", robots: { index: false } };

const STEPS = ["Scan the code", "Take one selfie", "See only the photos you're in"];

/** A4 poster for walls and tables, then a sheet of 8 cards to hand out or leave on seats. */
export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await loadHostedEvent(id);
  if (!event) notFound();
  const { short, svg } = await inviteQr(event.invite_code);
  const logo = brandUrl(event.brand_logo_path);
  const qr = (cls: string) => <div className={cls} role="img" aria-label="QR code" dangerouslySetInnerHTML={{ __html: svg }} />;

  return (
    <main className="print-root">
      <div className="print-bar">
        <div>
          <p className="t-item">Print cards and posters</p>
          <p className="t-meta">Page 1 is an A4 poster. Page 2 is 8 cards to cut out. Print on A4, at 100% size.</p>
        </div>
        <PrintButton />
      </div>

      <section className="print-page print-poster">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="poster-logo" />
        ) : (
          <p className="poster-kicker">{event.name}</p>
        )}
        <h1 className="poster-title">Get your photos from today</h1>
        {qr("poster-qr")}
        <ol className="poster-steps">
          {STEPS.map((s, i) => (
            <li key={s}>
              <span>{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <p className="poster-link">{short}</p>
        <p className="poster-foot">Join now and you&apos;ll get a message when your photos are ready. Private: you only see photos of you.</p>
      </section>

      <section className="print-page print-cards">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="print-card">
            {qr("card-qr")}
            <div>
              <p className="card-title">Get your photos</p>
              <p className="card-event">{event.name}</p>
              <p className="card-body">Scan, take one selfie, and see only the photos you&apos;re in.</p>
              <p className="card-link">{short}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
