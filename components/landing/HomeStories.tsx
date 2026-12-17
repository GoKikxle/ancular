/**
 * New homepage sections (17 Dec), in the spirit of usedance.com: a "morning after" comparison,
 * a pinned scroll-driven scenario of one event, and a bento grid for studios and teams.
 * Only live features are shown: guest approval, team uploads with roles, the coverage check,
 * the photos-ready email, Teams (Premium 5, Enterprise 10), the account switcher, and owner-only billing.
 * Motion hooks ([data-m], [data-in], [data-story], [data-loop]) are driven by ./motion.tsx.
 */

import { LogoMark } from "@/components/brand/Logo";

const T = "/landing/hero";
const THUMBS = ["32333369", "32333364", "32333376", "32333372"].map((id) => `${T}/${id}.webp`);

/* ---------------------------------------------------------------- The morning after */
export function MorningAfter() {
  return (
    <section className="h5-wrap h5-sec">
      <div className="h5-center" data-m>
        <p className="h5-eyebrow">The morning after</p>
        <h2 className="h5-h2">Same event. Two very different mornings.</h2>
      </div>

      <div className="h5-vs" data-m data-loop="9000">
        <div className="h5-vs-col">
          <p className="h5-vs-label">A gallery link</p>
          <div className="h5-canvas h5-vs-canvas h5-vs-dull">
            <div className="h5-card h5-chat">
              <p className="h5-k">Wedding guests · 214 members</p>
              <div className="h5-bubble">
                Hi all! Photos from Saturday 📸
                <span className="h5-file">
                  <b>Tolu-Dami-ALL.zip</b> 4,212 files · 18.6 GB
                </span>
              </div>
              <div className="h5-bubble h5-bubble-in">which folder am I in? 😩</div>
              <div className="h5-bubble h5-bubble-in">link says request access</div>
              <div className="h5-bubble h5-bubble-in">still scrolling…</div>
            </div>
          </div>
          <p className="h5-vs-t">
            <b>4,212 photos to scroll.</b> <span>Most guests give up before they find themselves.</span>
          </p>
        </div>

        <div className="h5-vs-col">
          <p className="h5-vs-label h5-vs-label-on">Ancular</p>
          <div className="h5-canvas h5-vs-canvas grad grad-sky">
            <div className="h5-card h5-vs-result">
              <p className="h5-k">Tolu &amp; Dami&apos;s wedding</p>
              <p className="h5-card-title">38 photos of you</p>
              <div className="h5-thumbs h5-vs-thumbs">
                {THUMBS.map((t) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={t} src={t} alt="" loading="lazy" />
                ))}
              </div>
              <span className="h5-ui-btn">Save all 38</span>
            </div>
          </div>
          <p className="h5-vs-t">
            <b>38 photos, only theirs.</b> <span>Saved and shared the same night.</span>
          </p>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- One event, start to finish */
const STEPS = [
  {
    time: "Before doors",
    t: "Set up in minutes",
    d: "Name, date, your logo and colours. Put one QR code on the big screen, the seat cards and the programme.",
    grad: "grad-cream",
  },
  {
    time: "Doors open",
    t: "Guests join in the room",
    d: "They scan and sign up while they're still there. Approve each guest yourself, or let everyone in.",
    grad: "grad-sky",
  },
  {
    time: "During the night",
    t: "Your team uploads",
    d: "Each photographer uploads from their own login. Faces are found as photos land, and the coverage check shows when you've shot enough.",
    grad: "grad-sage",
  },
  {
    time: "Photos go live",
    t: "Every guest hears first",
    d: "Guests who joined get an email the moment their photos are ready, with a link straight to their own album.",
    grad: "grad-lilac",
  },
] as const;

export function EventStory() {
  return (
    <section className="h5-wrap h5-sec" id="story">
      <div className="h5-story-head" data-m>
        <div>
          <p className="h5-eyebrow">One event, start to finish</p>
          <h2 className="h5-h2 h5-left">Everything around the photos, handled.</h2>
        </div>
      </div>

      <div className="h5-saga" data-story style={{ ["--n" as string]: STEPS.length }}>
        <div className="h5-story-pin">
          <ol className="h5-story-steps">
            {STEPS.map((s, i) => (
              <li key={s.t} className="h5-story-step" data-story-step={i}>
                <p className="h5-story-time">{s.time}</p>
                <h3 className="h5-story-t">{s.t}</h3>
                <p className="h5-story-d">{s.d}</p>
              </li>
            ))}
          </ol>

          <div className="h5-story-stage" data-loop="8000">
            {STEPS.map((s, i) => (
              <div key={s.t} className={`h5-story-panel grad ${s.grad}`} data-story-panel={i} data-m>
                {/* mobile: each panel carries its own step text */}
                <div className="h5-story-mtext">
                  <p className="h5-story-time">{s.time}</p>
                  <h3 className="h5-story-t">{s.t}</h3>
                  <p className="h5-story-d">{s.d}</p>
                </div>
                <div className="h5-story-ui">{PANELS[i]}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const PANELS = [
  /* Before doors: the event branches out to where the QR code goes */
  <div key="p0" className="h5-tree">
    <div className="h5-card h5-tree-root">
      <span className="h5-tree-ic" aria-hidden="true">
        <i style={{ background: "#c9b6ff" }} />
      </span>
      <div>
        <p className="h5-card-sm">Futurr Tech Fest</p>
        <p className="h5-k">Thu 12 Mar · ExCeL London</p>
      </div>
    </div>
    <svg className="h5-tree-lines" viewBox="0 0 120 240" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 120 H40 Q60 120 60 100 V40 Q60 20 80 20 H120" />
      <path d="M0 120 H40 Q60 120 60 120 H120" />
      <path d="M0 120 H40 Q60 120 60 140 V200 Q60 220 80 220 H120" />
    </svg>
    <div className="h5-tree-leaves">
      {["Big screen", "Seat cards", "Programme"].map((l) => (
        <div key={l} className="h5-card h5-tree-leaf">
          <span className="h5-qr-mini" aria-hidden="true" />
          {l}
        </div>
      ))}
    </div>
  </div>,

  /* Doors open: join requests, then approve all */
  <div key="p1" className="h5-card h5-guests">
    <div className="flex items-center justify-between">
      <p className="h5-card-sm">Guests</p>
      <span className="h5-k">Asked to join</span>
    </div>
    {[
      ["Amaka O.", "#f3cf8c"],
      ["Tobi K.", "#bfe6d6"],
      ["Ruth A.", "#c9d8ff"],
      ["Kemi B.", "#f6c7d6"],
    ].map(([n, c]) => (
      <div key={n} className="h5-guest">
        <span className="h5-avatar" style={{ background: c }}>
          {n[0]}
        </span>
        <span className="flex-1 text-[13.5px] font-medium">{n}</span>
        <span className="h5-guest-ok">Approved</span>
      </div>
    ))}
    <span className="h5-ui-btn h5-guests-btn">Approve all</span>
  </div>,

  /* During the night: uploads by the team, coverage check */
  <div key="p2" className="h5-card h5-team-up">
    <p className="h5-card-sm">Uploads</p>
    {[
      ["Dami", "Contributor", "88%", "1,240"],
      ["Kunle", "Contributor", "64%", "980"],
      ["Grace", "Event admin", "40%", "612"],
    ].map(([n, r, w, c]) => (
      <div key={n} className="h5-up-row">
        <div className="flex items-baseline justify-between">
          <p className="text-[13.5px]">
            <b className="font-semibold">{n}</b> <span className="h5-k">· {r}</span>
          </p>
          <p className="h5-k">{c}</p>
        </div>
        <div className="h5-bar">
          <span style={{ width: w }} />
        </div>
      </div>
    ))}
    <div className="h5-cover-row">
      <div className="h5-gauge" aria-hidden="true">
        <svg viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="15.5" />
          <circle cx="18" cy="18" r="15.5" className="h5-gauge-v" />
        </svg>
      </div>
      <div>
        <p className="h5-card-sm">Coverage</p>
        <p className="h5-k">2,890 faces · 3,500 expected</p>
      </div>
    </div>
  </div>,

  /* Photos go live: the email lands */
  <div key="p3" className="h5-inbox">
    {[
      ["Your photos are ready", "Futurr Tech Fest · Day 1 morning session", "Thu 11:40"],
      ["Your photos are ready", "Futurr Tech Fest · Day 2 noon session", "Fri 14:20"],
      ["Your photos are ready", "Futurr Tech Fest · Day 2 closing & dinner", "now"],
    ].map(([t, d, when], i) => (
      <div key={i} className="h5-card h5-mail">
        <span className="h5-mail-ic" aria-hidden="true">
          <LogoMark size={16} solid />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="h5-card-sm">Ancular</p>
            <p className="h5-k">{when}</p>
          </div>
          <p className="truncate text-[13.5px] font-medium">{t}</p>
          <p className="h5-k truncate">{d}</p>
        </div>
      </div>
    ))}
  </div>,
];

/* ---------------------------------------------------------------- Studios and teams */
export function StudioBento() {
  return (
    <section id="teams" className="h5-wrap h5-sec scroll-mt-24">
      <div className="h5-center" data-m>
        <p className="h5-eyebrow">For studios and teams</p>
        <h2 className="h5-h2">Built for the way studios actually work.</h2>
        <p className="h5-sub">
          Bring your photographers, editors and planners into one account. Everyone gets the access they need, and
          nothing more.
        </p>
      </div>

      <div className="h5-bento" data-m="kids" data-step="110">
        {/* Teams */}
        <article className="h5-tile h5-tile-wide">
          <div className="h5-tile-art grad grad-sky" data-m data-loop="8000">
            <span className="h5-tag h5-tag-sky">Teams</span>
            <div className="h5-card h5-team">
              <div className="h5-invite-row">
                <span className="h5-input">
                  <span className="h5-type">kunle@gracestudios.com</span>
                </span>
                <span className="h5-ui-btn h5-ui-btn-sm">Invite</span>
              </div>
              {[
                ["Grace O.", "Owner", "owner"],
                ["Dami A.", "Event admin", "admin"],
                ["Tolu B.", "Contributor", "contrib"],
                ["Kunle F.", "Contributor", "contrib"],
              ].map(([n, r, k], i) => (
                <div key={n} className={`h5-member ${i === 3 ? "h5-member-new" : ""}`}>
                  <span className="h5-avatar">{n[0]}</span>
                  <span className="flex-1 text-[13.5px] font-medium">{n}</span>
                  <span className={`h5-role h5-role-${k}`}>{r}</span>
                </div>
              ))}
            </div>
          </div>
          <p className="h5-tile-t">
            <b>Your whole crew, one account.</b> <span>Invite by email and pick each person&apos;s role.</span>
          </p>
        </article>

        {/* Switch accounts */}
        <article className="h5-tile">
          <div className="h5-tile-art grad grad-cream" data-m data-loop="7000">
            <span className="h5-tag h5-tag-cream">Switch accounts</span>
            <div className="h5-card h5-switch">
              <p className="h5-k px-2 pb-1">Switch account</p>
              {[
                ["Your account", "Owner"],
                ["Grace Studios", "Team · Contributor"],
                ["Lagos Weddings Co.", "Team · Event admin"],
              ].map(([n, r], i) => (
                <div key={n} className={`h5-acct h5-acct-${i}`}>
                  <span className="h5-avatar">{n[0]}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{n}</span>
                    <span className="h5-k block">{r}</span>
                  </span>
                  <i className="h5-acct-tick" aria-hidden="true" />
                </div>
              ))}
            </div>
          </div>
          <p className="h5-tile-t">
            <b>Shoot for more than one studio?</b> <span>Switch accounts in the header. Your dashboard and Library follow.</span>
          </p>
        </article>

        {/* Roles */}
        <article className="h5-tile">
          <div className="h5-tile-art grad grad-sage" data-m data-loop="7000">
            <span className="h5-tag h5-tag-sage">Roles</span>
            <div className="h5-roles">
              {[
                ["Viewer", "Sees events, photos and guests. Changes nothing.", "viewer"],
                ["Contributor", "Uploads photos. Removes only their own.", "contrib"],
                ["Event admin", "Runs events and guests. No billing.", "admin"],
              ].map(([r, d, k]) => (
                <div key={r} className="h5-card h5-role-card">
                  <span className={`h5-role h5-role-${k}`}>{r}</span>
                  <p className="h5-k mt-2">{d}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="h5-tile-t">
            <b>The right access for each person.</b> <span>Nobody sees billing unless they own the account.</span>
          </p>
        </article>

        {/* Seats */}
        <article className="h5-tile h5-tile-wide">
          <div className="h5-tile-art grad grad-lilac" data-m data-loop="7000">
            <span className="h5-tag h5-tag-lilac">Seats</span>
            <div className="h5-card h5-seats">
              <div className="flex items-baseline justify-between">
                <p className="h5-card-sm">Premium · Team</p>
                <p className="h5-k">3 of 5 seats used</p>
              </div>
              <div className="h5-seat-row">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className={`h5-seat ${i < 3 ? "h5-seat-on" : ""}`} />
                ))}
              </div>
              <p className="h5-k">Billed to the owner only</p>
            </div>
          </div>
          <p className="h5-tile-t">
            <b>Only the owner pays.</b> <span>5 team members on Premium, 10 on Enterprise.</span>
          </p>
        </article>
      </div>
    </section>
  );
}

/** Splits a heading into words that un-blur into place when it comes into view. */
export function BlurWords({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((w, i) => (
        <span key={i} className="h5-bw" style={{ ["--i" as string]: i }}>
          {w}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- Privacy */
/** Nine framed tiles: the guest (one purple figure) in three of them, other people in the rest. */
const PRIV_TILES: { yours: boolean; people: number; tint: string }[] = [
  { yours: false, people: 3, tint: "sky" },
  { yours: true, people: 1, tint: "peach" },
  { yours: false, people: 2, tint: "lilac" },
  { yours: false, people: 1, tint: "sage" },
  { yours: false, people: 3, tint: "peach" },
  { yours: true, people: 1, tint: "sky" },
  { yours: false, people: 2, tint: "sky" },
  { yours: false, people: 3, tint: "lilac" },
  { yours: true, people: 1, tint: "lilac" },
];

/** A guest's view: everyone else's photos blur and lock, theirs stay. Then the selfie is deleted. */
export function PrivacyVisual() {
  return (
    <div className="h5-canvas h5-priv-art grad grad-sky" data-m data-loop="9000">
      <div className="h5-card h5-priv-card">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className="h5-card-sm">Futurr Tech Fest</p>
            <p className="h5-k">4,212 photos · searching for you</p>
          </div>
          <span className="h5-chip h5-priv-count">3 of 9 are yours</span>
        </div>
        <div className="h5-priv-grid">
          {PRIV_TILES.map((t, i) => (
            <div key={i} className={`h5-priv-ph h5-tint-${t.tint} ${t.yours ? "is-yours" : "is-other"}`}>
              <div className={`h5-frame h5-people-${t.people}`} aria-hidden="true">
                {Array.from({ length: t.people }, (_, k) => (
                  <span key={k} className="h5-person">
                    <i />
                    <b />
                  </span>
                ))}
              </div>
              <i className="h5-priv-mark" aria-hidden="true" />
            </div>
          ))}
          <span className="h5-priv-scan" aria-hidden="true" />
        </div>
      </div>
      <div className="h5-card h5-priv-toast">
        <span className="h5-priv-toast-ic" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 6.5h15M9.5 6.5V4.8a.8.8 0 0 1 .8-.8h3.4a.8.8 0 0 1 .8.8v1.7M6.5 6.5 7.3 19a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12.5" />
          </svg>
        </span>
        <div>
          <p className="h5-card-sm">Selfie deleted</p>
          <p className="h5-k">Right after your search</p>
        </div>
      </div>
    </div>
  );
}
