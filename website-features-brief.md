# Ancular website redesign: handover notes

Everything the public website (home, pricing, FAQ) needs to cover. It reflects what is live on ancular.com as of 10 Dec 2026. Use it as the source of truth for copy and sections. If the repo and this brief disagree, check the code: plans are in `lib/plans.ts` and `components/pricing/Plans.tsx`, FAQs in `components/marketing/faqs.tsx`.

---

## 1. The one-line idea
Guests take one selfie and see every photo they're in, and only those photos. Hosts upload once and share one link or QR code.

## 2. Who it's for (current audience tabs)
- **Event organisers:** give every client's guests their own album.
- **Photographers and studios:** deliver the whole shoot without the back-and-forth.
- **Conferences and brands:** turn attendees into your best promotion.
- **Festivals and big crowds:** "10,000 guests. One QR code on the big screen." (Mainland Block Party, church conferences of about 15k.)
- **Marathons and sports:** thousands of participants, each found in seconds.

Use neutral words ("events", "gatherings", "crowds"), not church-specific ones.

## 3. Guest experience
- **Invite link and QR** (`ancular.com/e/<code>`). The first screen is calm: host name with **Verified** badge, event name, date, and one **Find my photos** button with the purple flow animation. "How it works" and the privacy points are further down.
- **Free account**, with email and password or a magic link. Email links work in any browser, so signing up in WhatsApp and opening the email in Gmail is fine.
- **One selfie**, matched with AWS face matching. The selfie is used for the search and **never stored**.
- **Only your photos:** guests never see anyone else's.
- **Save in full quality,** one at a time or all at once, free.
- **Join before photos are ready:** guests can join during the event and get an email when photos go live.
- **Show/hide password** on every password field. After a password reset, guests sign in again with the new password.
- **Optional marketing emails** at sign-up, unticked by default.

## 4. Host features
- **Events:** create an event and set its type, date, cover, logo and brand colour, plus **expected crowd size** (under 100, up to 10,000+).
- **Uploads:** drag in photos and faces are found as each one lands. Guests can match the same evening.
- **Sharing:** link, QR code (downloadable as PNG or SVG) and share card.
- **Getting guests to join on the spot** (key for big events): a "See how to get the best of this event" guide drawer with step-by-step help for:
  - Telling guests
  - Projection on screens
  - Print ideas: hand fans, seat cards, roll-up banners, posters
  - A script for the host or MC to read
  - Briefing photographers
  - What to do after the event
- **Coverage gauge** for big events: faces found per expected guest, so hosts can see whether they've shot enough.
- **Host dashboard:** photos uploaded, guests joined, guests who found photos, downloads.
- **Guest approval (optional):** the host turns on "I approve each guest". People who open the link ask to join, and the host approves them on the Guests tab, one by one or all at once.
- **Private by default:** events are invite-only and there's no public gallery.
- **Verified organiser badge:** paid plans only. It shows on invite pages.
- **Branding:** your logo, colours and verified badge on guest pages (Pro and up).

## 5. Photo library (new: a Google Drive replacement)
- **Library › Collections › Albums.** Keep every shoot in one place instead of Google Drive or Dropbox.
- **Uploads** into albums: drag and drop, with a progress card and retry for failed files.
- **Album covers:** pick a gradient or colour, a photo from the album, or upload your own. Names can be edited.
- **Select photos, then Add to event:** no re-uploading. Faces are found as photos are added, and a small icon marks photos that are already in an event.
- **"Add from library"** straight from an event's Photos tab.
- **Search** across collection, album and file names.
- **Full-size viewer** with arrow keys, star and download.
- **Star, move, delete,** with undo. **Trash** keeps photos for 30 days, then empties automatically.
- **Storage:** Pro 500 GB, Premium 1 TB, Enterprise 3 TB. **Paid plans only.** Photos added to events don't use extra space.

## 6. Plans and pricing (GBP; Nigerian visitors see naira only)
| Plan | Price | Key limits |
|---|---|---|
| Trial | Free | First event: 7 days, 200 photos, no card |
| Event pass | £25 per event, once | 500 uploads; guests can search for 1 month after photos go live; no subscription. Extend for £10. |
| Pro | £35/month or £330/year | 10 new events a month, 1,000 uploads each, 5,000 face scans a month; your logo, colours and verified badge; Photo library 500 GB |
| Premium | £75/month or £790/year | 30 events a month, 3,000 uploads each, 12,000 scans a month; priority support; Photo library 1 TB |
| Enterprise | From £200/month | Unlimited events, limits to fit you, invoiced billing and a named contact; Photo library 3 TB |

- **Extra face scans:** £15 for 5,000.
- **Uploads, scans and new events count once,** even if deleted later. Each event has a 10% allowance.
- **Naira:** visitors in Nigeria see ₦ prices only, at about ₦1,850 to £1. The card note says Visa and Mastercard are accepted; Verve isn't yet.
- **Still "coming soon"** (don't present these as live): team seats (3 on Premium, 10 with roles on Enterprise), "Only your brand on guest pages", your own domain.

## 7. Trust and privacy (say these plainly)
- Guests only ever see photos they're in.
- Selfies go to AWS for the search and aren't stored by us or by AWS.
- Face data is deleted after the event, and guests can delete theirs at any time.
- Face search is for people aged 18 and over.
- Cookie banner: **Reject all** and **Accept all**, equally prominent. Analytics are anonymous, with no ads and no face data.
- Verified badges are only for checked organisers on paid plans.
- Privacy page: `/privacy`, including the marketing emails section.

## 8. FAQ topics already written (keep or rework)
Big events (festivals, block parties), the photo library, cancelling, pricing and naira, how matching works, selfie privacy, what happens when a pass ends, extra scans.

## 9. Design direction (agreed 10 Dec)
- **No AI-generated illustration.** We tried Nano Banana and it looked like slop.
- **Aim for sites like ElevenLabs and Cofounder:** restraint, strong typography, generous space, and **the product as the visual**: real UI, real event photos with permission, and motion (for example, a crowd of photos narrowing to "38 photos of you" after a selfie).
- Brand: ink #111, paper #F6F4EF, purple #7B55EA, which is also the `btn-glow` flow on the main buttons.
- Mobile first: most guests arrive from WhatsApp and QR codes on phones, often on Nigerian mobile data, so keep the pages fast.

---

## 10. What's on the site today (to redesign)

### Pages
| URL | File | Notes |
|---|---|---|
| `/` | `app/page.tsx` → `components/landing/HomeView.tsx` | Homepage, priced in £ |
| `/ng` | `app/ng/page.tsx` (same HomeView, naira) | Nigerian visitors are sent here automatically by `proxy.ts`; noindex |
| `/pricing` | `app/pricing/page.tsx` + `components/pricing/Plans.tsx` | Plans, yearly toggle, FAQ |
| `/privacy` | `app/privacy/page.tsx` | Legal; reword only with care |
| `/e/<code>` | `components/guest/InviteLanding.tsx` | Guest invite page before sign-up (redesigned 8 Dec) |
| `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/confirm` | `app/(auth)/…`, `components/auth/…` | Sign-in screens; keep the flows, restyle freely |
| `/waitlist` | redirects to `/signup` | The waitlist is closed |
| Header and footer | `components/landing/MarketingHeader.tsx`, `MarketingFooter.tsx` | |
| Social share images | `app/opengraph-image.tsx`, `app/twitter-image.tsx` | Generated in code |

### Homepage sections now (in order)
1. **Hero:** eyebrow "Ancular for events", headline **"Every guest. Every photo. Delivered privately."** Supporting line: "Ancular matches your event photos to the people in them, so every guest receives their own album and nobody sees a gallery of strangers." Buttons: **Start free** and **Talk to us** (mailto hello@ancular.com). Visual: `HeroOrbit` (photo orbit).
2. **The problem:** "Event photos are a promise most events don't keep." (guests won't scroll 4,000 photos to find their 6).
3. **Product demo:** `components/marketing/HeroProduct.tsx`.
4. **Features** (`#features`, accordion): Every guest gets only their photos · Private by default, not by setting · Upload once, matched automatically · Collections that survive the night.
5. **Solutions** (`#solutions`): "Built for the people who run events", the audience tabs in section 2.
6. **How it works** (`#how-it-works`): "Live in three steps": 01 Create the event and upload · 02 Share one invite link · 03 Take one selfie.
7. **Pricing summary**, in £ or ₦ by location.
8. **FAQ** (`#faq`).
9. **Closing call to action:** "Give every guest their photos."

**Missing from the homepage**, which the redesign should add: the **photo library**, **big-event tools** (guide drawer, coverage gauge, joining on the spot), and **verified organisers**.

### Metadata
- Site title and description: "Ancular: every photo of you, found with one selfie". "Private photo sharing for festivals, conferences, weddings and community gatherings."
- Pricing page has its own title and description (`app/pricing/page.tsx`).

## 11. Assets available

### Brand
- **Logo:** `components/brand/Logo.tsx` (an SVG mark plus the "ancular" wordmark, drawn in code). There's no separate logo file. Export one if the designer needs it.
- **Favicons:** `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`.
- **Colours:** ink #111, paper #F6F4EF, purple #7B55EA. The purple `btn-glow` animation is in `app/globals.css`.
- **Fonts** (self-hosted through @fontsource): **Inter Variable** for body, **Geist Variable** for display, **Geist Mono Variable** for numbers and code, **Instrument Serif** for accents. The redesign can change these; keep them self-hosted for speed.

### Photos in the repo (`public/landing/`)
These are all **stock photos from Pexels**, free to use, mostly WebP at 600, 1200 or 1400 px:
- `hero/`: 8 shots from one birthday shoot (Alexander Mass) plus `selfie.webp`, used by HeroOrbit.
- `v3/`: 16 photos named by Pexels ID, used in features, steps and the product demo.
- `uc/`: use-case images at 600 and 1400 px: church, conferences, festivals, graduations, raves, tech, travel, weddings.
- `hq/`: conferences, marathon, weddings.
- `steps/`: upload and selfie.
- Older sets in the root of `public/landing/` (church, conference, festival, etc., at 600 and 1200 px) may be unused. Check before deleting.

**Gaps:** there are no real Ancular event photos on the site yet. The best visual upgrade would be **real photos from Ancular events**, such as Mainland Block Party or RBC/CCI. Get **written permission from the host and photographer**, and avoid close-ups of identifiable guests without consent, because privacy is our main promise.

### Product UI to show (take fresh screenshots or rebuild in code)
- Guest: invite landing → selfie → "38 photos of you" results → save all.
- Host: event dashboard, Share panel with QR, guide drawer, coverage gauge.
- Library: collections grid, album with photos, "Add to event" dialog, full-size viewer.
- Pricing cards with ₦ and £ (location-based).

Use the sample events locally (`data/preview-events.json`, run the dev server without real Supabase) or a demo account on ancular.com. **Don't use real guests' photos or names in screenshots.**

## 12. Copy rules
- Plain, short sentences, no jargon. Talk to hosts as "you"; refer to guests as "guests".
- Use neutral event words: "events", "gatherings", "crowds". Don't use "church" or "worship" in general copy.
- Never claim "coming soon" features as live (see section 6).
- Selfie claims must match the privacy page: the selfie goes to AWS for the search and isn't stored. Don't say "never leaves your phone".
- Prices come from `lib/plans.ts` (`PRICES`), never hard-coded, so £ and ₦ stay right.

## 13. Working rules (repo)
- Make a branch, open a PR, and give the user a preview link. **Merge only when the user says "merge".**
- Database changes: the user runs SQL in Supabase. A website redesign shouldn't need any.
- Test on phone widths first (390 px). Most traffic is mobile, from WhatsApp and QR codes.
