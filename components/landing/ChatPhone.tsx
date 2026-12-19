"use client";

/**
 * Hero visual (19 Dec 2026): an iMessage-style chat between a guest and the host, played on a loop.
 * Phone styling follows beside.com's hero phone (340×739, 56px radius, frosted header pills,
 * Ancular-purple / #e9e9e9 bubbles, link-preview card). Messages glide in from the bottom and older ones
 * scroll up under the header. Runs only while on screen; reduced motion shows the finished chat.
 */
import { useEffect, useRef, useState } from "react";

type Msg =
  | { id: string; kind: "out" | "in"; text: string }
  | { id: string; kind: "card"; title: string; tag: string; grad: string; verified?: boolean }
  | { id: string; kind: "typing" };

const SCRIPT: { at: number; add?: Msg; drop?: string; read?: boolean }[] = [
  { at: 400, add: { id: "t1", kind: "typing" } },
  { at: 1600, drop: "t1", add: { id: "m1", kind: "in", text: "Thank you for coming to TedXLondon! 💛 We loved having you. Here are your photos from Day 1." } },
  { at: 2500, add: { id: "card", kind: "card", title: "TedXLondon Day 1 photos", tag: "Tedxlondon", grad: "grad-lilac", verified: true } },
  { at: 4200, add: { id: "m2", kind: "out", text: "Aww, thank you! Let me check it out 🙌" } },
  { at: 4800, read: true },
  { at: 6600, add: { id: "m3", kind: "out", text: "I found my photos instantly. This means so much, a memory I’ll keep of TedX." } },
  { at: 8400, add: { id: "m4", kind: "out", text: "Please let me know when early bird tickets for the next event go live!" } },
  { at: 9000, read: true },
  { at: 9800, add: { id: "t2", kind: "typing" } },
  { at: 11000, drop: "t2", add: { id: "m5", kind: "in", text: "We’re so glad you love them! 💜 Early bird tickets are live now:" } },
  { at: 11900, add: { id: "card2", kind: "card", title: "TedXLondon 2027 · Early bird", tag: "Tickets", grad: "grad-sky" } },
  { at: 14000, add: { id: "m6", kind: "out", text: "Got my tickets! 🎉" } },
  { at: 14600, read: true },
];
const LOOP_MS = 18500;
const FINAL: Msg[] = SCRIPT.reduce<Msg[]>((acc, s) => {
  let next = s.drop ? acc.filter((m) => m.id !== s.drop) : acc;
  if (s.add) next = [...next, s.add];
  return next;
}, []);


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
            else if (s.add?.kind === "out") setRead(false);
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
    <div className="cp" ref={ref} aria-label="The host thanks a guest and sends a private link to their photos; the guest replies" role="img">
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
            <svg width="12" height="20" viewBox="0 0 12 20"><path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span className="cp-badge">12</span>
          </span>
          <span className="cp-id">
            <span className="cp-av">TX</span>
            <span className="cp-name">
              TedXLondon <svg width="6" height="10" viewBox="0 0 6 10"><path d="m1 1 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
            </span>
          </span>
          <span className="cp-call">
            <svg width="26" height="17" viewBox="0 0 26 17"><rect x="1" y="1.5" width="16" height="14" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m18 6.2 6-3.6c.5-.3 1 0 1 .5v10.8c0 .5-.5.8-1 .5l-6-3.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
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
                      <div className={`cp-card-img grad ${m.grad}`} />
                      <div className="cp-card-cap">
                        <p className="cp-card-t">{m.title}</p>
                        <p className="cp-card-d">
                          {m.tag}
                          {m.verified && (
                            <>
                              <svg width="13" height="13" viewBox="0 0 24 24" aria-label="verified">
                                <path fill="#7b55ea" d="M12 1.5 14.6 3.4 17.8 3.2 18.8 6.3 21.4 8.2 20.4 11.3 21.4 14.4 18.8 16.3 17.8 19.4 14.6 19.2 12 21.1 9.4 19.2 6.2 19.4 5.2 16.3 2.6 14.4 3.6 11.3 2.6 8.2 5.2 6.3 6.2 3.2 9.4 3.4Z" />
                                <path d="m8.3 11.4 2.5 2.5 4.9-5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                              Verified
                            </>
                          )}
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
