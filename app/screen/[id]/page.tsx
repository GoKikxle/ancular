import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brandUrl } from "@/lib/events";
import { inviteQr, loadHostedEvent } from "@/lib/hosted-event";
import { FullscreenButton } from "./FullscreenButton";

export const metadata: Metadata = { title: "Show on screen", robots: { index: false } };

/**
 * For the big screen at the event: the QR code and three steps, readable from the back
 * of the room. Hosts open it in a new tab and go full screen.
 */
export default async function ScreenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await loadHostedEvent(id);
  if (!event) notFound();
  const { short, svg } = await inviteQr(event.invite_code);
  const logo = brandUrl(event.brand_logo_path);

  return (
    <main className="screen-slide">
      <div className="screen-copy">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="screen-logo" />
        ) : (
          <p className="screen-kicker">{event.name}</p>
        )}
        <h1 className="screen-title">Get your photos from today</h1>
        <ol className="screen-steps">
          <li>
            <span>1</span>Scan the code with your camera
          </li>
          <li>
            <span>2</span>Take one selfie
          </li>
          <li>
            <span>3</span>See only the photos you&apos;re in
          </li>
        </ol>
        <p className="screen-note">Join now. You&apos;ll get a message when your photos are ready.</p>
      </div>
      <div className="screen-qr-wrap">
        <div className="screen-qr" role="img" aria-label="QR code for the invite link" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="screen-link">{short}</p>
      </div>
      <p className="screen-brand">ancular</p>
      <FullscreenButton />
    </main>
  );
}
