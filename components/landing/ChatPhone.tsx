"use client";

/**
 * Hero visual (19 Dec 2026): an iMessage-style chat between a guest and the host, played on a loop.
 * Phone styling follows beside.com's hero phone (340×739, 56px radius, frosted header pills,
 * #009dff / #e9e9e9 bubbles, link-preview card). Messages glide in from the bottom and older ones
 * scroll up under the header. Runs only while on screen; reduced motion shows the finished chat.
 */
import { useEffect, useRef, useState } from "react";

type Msg =
  | { id: string; kind: "out" | "in"; text: string }
  | { id: string; kind: "card" }
  | { id: string; kind: "typing" };

const SCRIPT: { at: number; add?: Msg; drop?: string; read?: boolean }[] = [
  { at: 500, add: { id: "m1", kind: "out", text: "Hi! Are today’s photos up yet?" } },
  { at: 1300, read: true },
  { at: 1500, add: { id: "t1", kind: "typing" } },
  { at: 2900, drop: "t1", add: { id: "m2", kind: "in", text: "Yes! Tap the link and take one selfie. You’ll only see the photos you’re in." } },
  { at: 3500, add: { id: "t2", kind: "typing" } },
  { at: 4500, drop: "t2", add: { id: "card", kind: "card" } },
  { at: 6600, add: { id: "m3", kind: "out", text: "Found 38 of me in seconds 😍" } },
  { at: 7400, add: { id: "t3", kind: "typing" } },
  { at: 8600, drop: "t3", add: { id: "m4", kind: "in", text: "Only you can see them. Post your faves and tag us!" } },
];
const LOOP_MS = 12500;
const FINAL: Msg[] = SCRIPT.reduce<Msg[]>((acc, s) => {
  let next = s.drop ? acc.filter((m) => m.id !== s.drop) : acc;
  if (s.add) next = [...next, s.add];
  return next;
}, []);

const CARD_PHOTOS = ["/landing/v6/tf-1.webp", "/landing/v6/tf-2.webp", "/landing/v6/tf-3.webp", "/landing/v6/tf-4.webp"];

export function ChatPhone() {
  const ref = useRef<HTMLDivElement>(null);
  const [msgs, setMsgs] = useState<Msg[]>(FINAL);
  const [read, setRead] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timers: number[] = [];
    let running = false;
    const clear = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
    const play = () => {
      clear();
      setFading(false);
      setMsgs([]);
      setRead(false);
      for (const s of SCRIPT) {
        timers.push(
          window.setTimeout(() => {
            if (s.read) setRead(true);
            setMsgs((cur) => {
              let next = s.drop ? cur.filter((m) => m.id !== s.drop) : cur;
              if (s.add) next = [...next, s.add];
              return next;
            });
          }, s.at),
        );
      }
      timers.push(window.setTimeout(() => setFading(true), LOOP_MS - 600));
      timers.push(window.setTimeout(play, LOOP_MS));
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !running) {
          running = true;
          play();
        } else if (!e.isIntersecting && running) {
          running = false;
          clear();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clear();
    };
  }, []);

  const lastOut = [...msgs].reverse().find((m) => m.kind === "out")?.id;

  return (
    <div className="cp" ref={ref} aria-label="A guest messages the host and gets a private link to their photos" role="img">
      <div className="cp-canvas">
        <div className="cp-status" aria-hidden="true">
          <span>9:41</span>
          <span className="cp-status-r">
            <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
            <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 2.4c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .6C5.2.6 2.7 1.7.8 3.5L2 4.8a8.6 8.6 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.2-1.3A6.7 6.7 0 0 0 8 4.2c-1.8 0-3.4.7-4.6 1.8l1.2 1.3C5.5 6.5 6.7 6 8 6Zm0 3.6c-.5 0-1 .2-1.3.5L8 11.5l1.3-1.4c-.3-.3-.8-.5-1.3-.5Z" /></svg>
            <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="22" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4" /><rect x="2" y="2" width="19" height="9" rx="2" /><path d="M24.5 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" opacity=".5" /></svg>
          </span>
        </div>

        <div className="cp-head" aria-hidden="true">
          <span className="cp-back">
            <svg width="10" height="17" viewBox="0 0 10 17"><path d="M8.5 1.5 1.5 8.5l7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span className="cp-badge">12</span>
          </span>
          <span className="cp-id">
            <span className="cp-av">TX</span>
            <span className="cp-name">
              TedXLondon <svg width="6" height="10" viewBox="0 0 6 10"><path d="m1 1 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
            </span>
          </span>
          <span className="cp-call">
            <svg width="22" height="15" viewBox="0 0 22 15"><rect x="1" y="1.5" width="13.5" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="m15 6 5.2-3.2c.4-.2.8 0 .8.4v8.6c0 .4-.4.6-.8.4L15 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          </span>
        </div>

        <div className={`cp-msgs${fading ? " is-fading" : ""}`}>
          <div className="cp-stack">
            <p className="cp-time">
              iMessage
              <span>Today 9:41 AM</span>
            </p>
            {msgs.map((m) => (
              <div key={m.id} className={`cp-row cp-row-${m.kind === "out" ? "out" : "in"}`}>
                <div className="cp-grow">
                  {m.kind === "typing" ? (
                    <span className="cp-typing">
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : m.kind === "card" ? (
                    <div className="cp-card">
                      <div className="cp-card-img">
                        {CARD_PHOTOS.map((src) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={src} src={src} alt="" />
                        ))}
                      </div>
                      <div className="cp-card-cap">
                        <p className="cp-card-t">TedXLondon Day 1 photos</p>
                        <p className="cp-card-d">
                          Tedxlondon
                          <svg width="13" height="13" viewBox="0 0 24 24" aria-label="verified">
                            <path fill="#7b55ea" d="M12 1.5 14.6 3.4 17.8 3.2 18.8 6.3 21.4 8.2 20.4 11.3 21.4 14.4 18.8 16.3 17.8 19.4 14.6 19.2 12 21.1 9.4 19.2 6.2 19.4 5.2 16.3 2.6 14.4 3.6 11.3 2.6 8.2 5.2 6.3 6.2 3.2 9.4 3.4Z" />
                            <path d="m8.3 11.4 2.5 2.5 4.9-5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          Verified
                        </p>
                      </div>
                    </div>
                  ) : (
                    <span className={`cp-bub cp-bub-${m.kind}`}>{m.text}</span>
                  )}
                  {m.id === lastOut && <span className="cp-read">{read ? "Read" : "Delivered"}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="cp-compose" aria-hidden="true">
          <span className="cp-plus">
            <svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 1.5v13M1.5 8h13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </span>
          <span className="cp-input">
            iMessage
            <svg width="14" height="12" viewBox="0 0 14 12"><path d="M1 5v2M4 3v6M7 1v10M10 3v6M13 5v2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
          </span>
        </div>
        <span className="cp-home" aria-hidden="true" />
      </div>
    </div>
  );
}
