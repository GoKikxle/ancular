# Ancular: handover for a new session

Paste this into the new session. Start the session on claude.ai/code with the **Default** environment and the **GoKikxle/ancular** repository. Only that environment can reach Gemini; see section 6.

## 1. What Ancular is
Ancular (ancular.com) is a photo-sharing app for events. Guests open an invite link (`/e/<code>`), create an account, take one selfie, and see only the photos they're in. AWS Rekognition does the face matching. Hosts are photographers, churches, festivals, agencies and venues. Big crowds are a key market: Mainland Block Party (10k+ people), and CCI/RBC with about 15k.

## 2. Stack
- Next.js 16 App Router with Turbopack. `proxy.ts` is the middleware.
- Supabase: Postgres, RLS, RPCs and auth. Project `dacfglddftdtzxyypsqy`.
- Vercel. Production is ancular.com. Previews are at `ancular-git-<branch>-iyehkennedy-5569s-projects.vercel.app`. Preview builds **don't** have the service-role, R2 or AWS keys (they're Production-only), so uploads fail on previews.
- Cloudflare R2 for photo storage, through `lib/storage.ts`.
- Stripe: GBP and NGN. Nigerian visitors (`x-vercel-ip-country`) see naira only.
- Resend for email.

## 3. How we work (the user's rules)
- Make a branch, push with `git -c push.negotiate=true push`, and open a PR with `gh api`.
- **Merge only when the user says "merge".** Squash-merge through `gh api -X PUT repos/:owner/:repo/pulls/<n>/merge -f merge_method=squash`, then wait for the Vercel status on the merge commit.
- **Database migrations:** paste the SQL into the Supabase SQL editor in the user's Chrome with `window.monaco.editor.getModels().slice(-1)[0].setValue(...)`, then ask the user to click **Run**. Don't run changes to production yourself. Read-only `select`s are fine to run.
- Never type API keys or passwords; the user pastes them. Don't commit secrets.
- Testing locally: `NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=x npx next dev -p 3100`, with Playwright screenshots. Locally, sample events come from `data/preview-events.json`. Set the cookie banner key `ancular-consent-v1` in localStorage to hide the banner.
- "Continue as a guest" on invites is **local dev only** (`previewEnabled()` = development). Hide it in screenshots meant for the user.
- Copy style: plain, short sentences, no jargon. The user dislikes bland or "low taste" visuals.

## 4. Shipped recently (all live)
- **Email links work in any browser:** `/auth/confirm` shows a tap-to-continue page, then `/auth/verify` calls `verifyOtp`. The Supabase templates for Confirm sign up, Magic link, Reset password and Change email link to `{{ .SiteURL }}/auth/confirm?token_hash=...&type=...&redirect_to={{ .RedirectTo }}`.
- **Password fields** have a Show/Hide button. After a reset, the user is signed out and sent to `/login?reset=1` with their email filled in (from sessionStorage).
- **Sign-up** has an optional, unticked marketing opt-in, stored in user metadata (`marketing_opt_in`, `_at`, `_wording`). The privacy page has a "Marketing emails" section.
- **Library** (Library › Collections › Albums) is real:
  - Tables `library_folders` and `library_photos`, plus `photos.library_photo_id` (migration 0021).
  - Uploads go to R2 under `library/<owner>/<photo>/{original,preview,thumb,detect}.jpg`.
  - "Add to event" copies the files and indexes faces (`/api/events/[id]/library`). Only events with face model v3 can use it.
  - There's a viewer, search, and Trash that empties itself after 30 days (cron `/api/cron/purge-library-trash`).
  - **Paid plans only** (migration 0022): quotas are Pro 500 GB, Premium 1 TB, Enterprise 3 TB. Free accounts get 0 and see an upgrade banner.
  - The user's account (parisgad@gmail.com) was set to Enterprise manually, like CCI.
- **Pricing page:** the Library is listed as included, with an FAQ. The selfie FAQs were corrected: selfies go to AWS for the search and aren't stored.
- **Invite landing** (signed out) was redesigned in `components/guest/InviteLanding.tsx`. The first screen is calm: host and Verified badge, event name, date, and **Find my photos** with the purple `btn-glow` animation, plus Sign in. "How it works" and the privacy points sit below. A cover or logo shows if the host set one.
- **Cookie banner:** Reject all and Accept all.

## 5. Open items and ideas
- **Gemini / Nano Banana 3 for design**, which is the reason for the new session:
  1. Redesign the home page hero with real generated images. Plan: write three visual directions, generate them, and the user picks one.
  2. Later: default event covers for hosts with no cover, branded print designs in the guide drawer (fans, seat cards, banners) with a real QR laid on top, and cleaned-up host logos.
  - **Never send guest photos or selfies to Gemini.** We promise guests that faces only go to AWS.
- **Other ideas:** a Settings switch for marketing emails; emailing the 66 accounts that confirmed their email but never signed in (the email-link bug) to ask them to try again. Team seats and custom domains are still "coming soon" on pricing.
- **Esther (fejiokwu.esther@gmail.com)** had the sign-in bug. A short reply was drafted for the user to send.

## 6. Gemini setup
- Google Cloud project **"ancular"**, ID `gen-lang-client-0383258415`, with the API key **"ancular-design"**.
- The key is stored as a **network secret** on the claude.ai/code **Default** environment: host `generativelanguage.googleapis.com`, header `x-goog-api-key`, no prefix. Sessions started after 9 Dec 2026, 20:27 can call the API without seeing the key. Older sessions can't.
- Model: `gemini-nano-banana-3`. Costs on the paid tier: 1K $0.0336, 2K $0.0504, 4K $0.113; batch is half price. It can make transparent backgrounds, layers and SVG output.
- **Blocker:** the billing account is **prepaid**, and the first test failed with **HTTP 402: credits used up**. The user needs to top up (or claim the AI Pro $10/month credit onto that billing account) before images will generate.
- First step in the new session: generate one 1K test image (a plain purple circle on white) to confirm billing works.
