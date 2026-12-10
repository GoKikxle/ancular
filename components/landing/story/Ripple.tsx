import { InView } from "@/components/landing/story/InView";

const THREAD = [
  { who: "Jordan K.", at: "@jordank", t: "wait how did you get yours??" },
  { who: "Maya R.", at: "@maya.r", t: "scan the QR at the entrance, take one selfie. that's it" },
  { who: "Priya", at: "@priya.jpg", t: "I didn't go and I'm genuinely upset about it" },
  { who: "Rooftop Sessions", at: "@rooftopsessions", t: "Next one is 14 Feb. Early tickets are live 👀", org: true },
  { who: "Priya", at: "@priya.jpg", t: "booked." },
];

const STORIES = [
  { img: "/landing/match/m2.webp", cap: "last night 💜", rot: -9, x: "-38%" },
  { img: "/landing/match/m5.webp", cap: "the girls 🫶", rot: 0, x: "0%" },
  { img: "/landing/match/m0.webp", cap: "best night of the year", rot: 9, x: "38%" },
];

function Avatar({ name, org }: { name: string; org?: boolean }) {
  return (
    <span className={`sy-av ${org ? "sy-av-org" : ""}`} aria-hidden="true">
      {org ? "RS" : name.slice(0, 1)}
    </span>
  );
}

function Verified() {
  return (
    <svg className="sy-tick" viewBox="0 0 16 16" aria-label="Verified organiser">
      <path
        d="M8 0l2 1.6 2.5-.2.8 2.4 2.1 1.4-.8 2.4.8 2.4-2.1 1.4-.8 2.4-2.5-.2L8 16l-2-1.6-2.5.2-.8-2.4L.6 10.8l.8-2.4-.8-2.4 2.1-1.4.8-2.4 2.5.2z"
        fill="#7b55ea"
      />
      <path d="M4.8 8.2l2.1 2.1 4.3-4.5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * "The ripple": what happens after guests get their photos. A post, the replies it
 * starts, the stories it spreads to, and what that does for the next event.
 */
export function Ripple() {
  return (
    <section className="sy-ripple" aria-labelledby="ripple-h">
      <div className="v3-wrap">
        <div className="sy-head">
          <p className="sy-eyebrow">The ripple</p>
          <h2 id="ripple-h" className="sy-h2">
            One night out. <em>Then everyone&apos;s talking.</em>
          </h2>
          <p className="sy-lead">
            Guests post the photos they got. Their friends see the night they missed. And the question
            under every post is the same: when&apos;s the next one?
          </p>
        </div>

        <InView className="sy-rip-grid">
          {/* The post and the conversation it starts */}
          <div className="sy-thread">
            <article className="sy-post">
              <header className="sy-post-h">
                <Avatar name="Maya" />
                <div>
                  <p className="sy-name">Maya R.</p>
                  <p className="sy-handle">@maya.r · 9h</p>
                </div>
              </header>
              <p className="sy-post-t">
                found 38 photos of myself from Rooftop Sessions in like ten seconds. one selfie. I look
                too good 😭
              </p>
              <div className="sy-post-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/match/m1.webp" alt="" loading="lazy" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/landing/match/m4.webp" alt="" loading="lazy" />
              </div>
              <p className="sy-post-stats">
                <span>
                  <b>86</b> replies
                </span>
                <span>
                  <b>412</b> reposts
                </span>
                <span>
                  <b>3.1K</b> likes
                </span>
              </p>
            </article>
            <ol className="sy-replies">
              {THREAD.map((r, i) => (
                <li key={i} className={`sy-reply ${r.org ? "sy-reply-org" : ""}`} style={{ ["--i" as string]: i }}>
                  <Avatar name={r.who} org={r.org} />
                  <div>
                    <p className="sy-name">
                      {r.who}
                      {r.org && <Verified />} <span className="sy-handle">{r.at}</span>
                    </p>
                    <p className="sy-reply-t">{r.t}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* The same photos, spreading */}
          <div className="sy-spread" aria-hidden="true">
            <span className="sy-ring" style={{ ["--r" as string]: 0 }} />
            <span className="sy-ring" style={{ ["--r" as string]: 1 }} />
            <span className="sy-ring" style={{ ["--r" as string]: 2 }} />
            <div className="sy-stories">
              {STORIES.map((s, i) => (
                <figure
                  key={i}
                  className="sy-story"
                  style={{ ["--rot" as string]: `${s.rot}deg`, ["--x" as string]: s.x, ["--i" as string]: i }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.img} alt="" loading="lazy" />
                  <span className="sy-story-bar">
                    <i />
                    <i />
                    <i />
                  </span>
                  <figcaption>
                    {s.cap}
                    <span className="sy-story-tag">@rooftopsessions</span>
                  </figcaption>
                </figure>
              ))}
            </div>
            <span className="sy-chip sy-chip-1">Shared to 6 group chats</span>
            <span className="sy-chip sy-chip-2">“who’s going to the next one?”</span>
            <span className="sy-chip sy-chip-3">Tagged @rooftopsessions</span>
          </div>
        </InView>
        <p className="sy-note">Example. The names, posts and numbers are made up.</p>

        <ul className="sy-why">
          <li>
            <h3>Free reach</h3>
            <p>Every post puts your event in front of people who weren&apos;t there. You don&apos;t pay for any of it.</p>
          </li>
          <li>
            <h3>Real FOMO</h3>
            <p>Friends see the night they missed, with faces they know. That beats any ad.</p>
          </li>
          <li>
            <h3>The next sale</h3>
            <p>The replies ask when the next one is. Your answer is a ticket link.</p>
          </li>
        </ul>
      </div>
    </section>
  );
}
