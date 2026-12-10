"use client";

import { useState } from "react";

const TABS = [
  { id: "guests", label: "For guests" },
  { id: "hosts", label: "For hosts" },
  { id: "library", label: "Photo library" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const GUEST_PHOTOS = [
  "/landing/hero/32333369.webp",
  "/landing/hero/32333364.webp",
  "/landing/hero/32333376.webp",
  "/landing/hero/32333361.webp",
  "/landing/hero/32333372.webp",
  "/landing/hero/32333377.webp",
  "/landing/hero/32333365.webp",
  "/landing/hero/32333373.webp",
];

/** The product, shown working: three views built from Ancular's own UI, not screenshots. */
export function ProductTabs() {
  const [tab, setTab] = useState<Tab>("guests");
  return (
    <div className="h4-tabs">
      <div className="h4-tablist" role="tablist" aria-label="Product views">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            id={`tab-${t.id}`}
            className="h4-tab"
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="h4-frame" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "guests" && <Guests />}
        {tab === "hosts" && <Hosts />}
        {tab === "library" && <Library />}
      </div>
      <p className="h4-tab-cap">
        {tab === "guests" && "One selfie, then only the photos they're in. Save one, or all of them in full quality."}
        {tab === "hosts" && "See uploads, guests and downloads live, with a coverage check for big crowds."}
        {tab === "library" &&
          "Keep every shoot in collections and albums, then add the photos you choose to any event. No Google Drive needed."}
      </p>
    </div>
  );
}

function Guests() {
  return (
    <div className="h4-ui h4-ui-guest">
      <div className="h4-phone">
        <p className="h4-ui-meta">Mainland Block Party 2026</p>
        <p className="h4-ui-title">38 photos of you</p>
        <div className="h4-ui-grid">
          {GUEST_PHOTOS.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" loading="lazy" />
          ))}
        </div>
        <span className="h4-ui-btn">Save all 38</span>
      </div>
    </div>
  );
}

function Hosts() {
  return (
    <div className="h4-ui h4-ui-host">
      <div className="h4-dash">
        <div className="h4-dash-top">
          <div>
            <p className="h4-ui-meta">Grace Studios · Verified</p>
            <p className="h4-ui-title">RBC Day 3 Vigil</p>
          </div>
          <span className="h4-pill">Live</span>
        </div>
        <div className="h4-stats">
          {[
            ["4,212", "photos uploaded"],
            ["2,904", "guests joined"],
            ["1,906", "found their photos"],
            ["6,311", "photos saved"],
          ].map(([v, l]) => (
            <div key={l} className="h4-stat">
              <p className="h4-stat-v">{v}</p>
              <p className="h4-stat-l">{l}</p>
            </div>
          ))}
        </div>
        <div className="h4-cover">
          <div className="flex items-baseline justify-between">
            <p className="h4-ui-sm">Coverage for about 5,000 guests</p>
            <p className="h4-ui-sm font-semibold text-ink">Good</p>
          </div>
          <div className="h4-bar">
            <span style={{ width: "78%" }} />
          </div>
          <p className="h4-ui-xs">1.6 faces per expected guest. Keep shooting the back rows.</p>
        </div>
      </div>
    </div>
  );
}

function Library() {
  const albums = [
    { name: "Main stage", n: 1240, bg: "linear-gradient(135deg,#c9b6ff,#7b55ea)" },
    { name: "Photo booth", n: 386, bg: "linear-gradient(135deg,#ffd9a8,#e9b44c)" },
    { name: "Backstage", n: 212, bg: "#1d1d1f" },
    { name: "Day 2", n: 954, bg: "linear-gradient(135deg,#bfe6d6,#5fae8d)" },
  ];
  return (
    <div className="h4-ui h4-ui-lib">
      <aside className="h4-lib-side">
        <p className="h4-ui-xs uppercase tracking-wide">Collections</p>
        <p className="h4-lib-c h4-lib-on">
          <i style={{ background: "#c9b6ff" }} /> Mainland Block Party
        </p>
        <p className="h4-lib-a">Main stage</p>
        <p className="h4-lib-a">Photo booth</p>
        <p className="h4-lib-c">
          <i style={{ background: "#ffd9a8" }} /> Tolu &amp; Dami
        </p>
        <p className="h4-lib-c">
          <i style={{ background: "#bfe6d6" }} /> TechFest Lagos
        </p>
        <div className="h4-lib-store">
          <div className="h4-bar">
            <span style={{ width: "36%" }} />
          </div>
          <p className="h4-ui-xs">182 GB of 500 GB</p>
        </div>
      </aside>
      <div className="h4-lib-main">
        <p className="h4-ui-meta">Library › Mainland Block Party</p>
        <p className="h4-ui-title">Mainland Block Party</p>
        <div className="h4-albums">
          {albums.map((a) => (
            <div key={a.name}>
              <div className="h4-album" style={{ background: a.bg }} />
              <p className="h4-ui-sm mt-2 font-semibold text-ink">{a.name}</p>
              <p className="h4-ui-xs">{a.n.toLocaleString("en-GB")} photos</p>
            </div>
          ))}
        </div>
        <div className="h4-lib-bar">
          <span>24 selected</span>
          <span className="h4-ui-btn h4-ui-btn-sm">Add to event</span>
        </div>
      </div>
    </div>
  );
}
