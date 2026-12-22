@AGENTS.md

> **Read `PORTFOLIO-HANDOFF.md` in this repo first.** It carries the
> cross-site state as of 1 Oct 2026: the live deploy hold, open actions,
> and the things already ruled out so they are not re-proposed.
> Evidence lives in `docs/portfolio/`.

# High Street Shopfronts: agent notes

For the 2 November search-traffic investigation and future Google Ads work,
read `docs/search-traffic-and-google-ads-2026-11-02.md`. It records measured
traffic, authenticated Search Console findings, current live crawlability, keyword
intent and the existing conversion hooks with their remaining implementation
gaps. The October pre-launch handoff is historical; check current evidence.

Site for `highstreetshopfronts.co.uk`, a Birmingham shopfront and shutter
installer. **Installs are UK-wide; repairs cover Birmingham and up to `profile.repairRadiusMiles` (100, owner decision 21 Nov 2026) miles from it.** Next.js 16
(App Router), TypeScript, Tailwind v4, Prisma 6 + Postgres, Vercel.

Human setup, env vars and the launch checklist are in `README.md`.

## Why this site exists and why it is built this way

The same owner runs four other shopfront sites, listed with their full
fingerprints in `~/Projects/seo-plan/portfolio-registry.json`. Three of them
came from one template, shared most of their wording and the same
`services × cities` URL matrix, and on 21 Aug 2026 Google delisted one of
them's 574 programmatic pages. Google grouped them on shared content,
templates and page patterns, not URL names alone.

This site was written from scratch to be a genuinely separate business in
code, copy, URLs, design, photos, tracking and structured data. The standing
rules are in `~/Projects/seo-plan/PORTFOLIO-RULES.md`; they win over anything
here.

## Hard rules

1. **Other sites are read-only.** Never edit, build or deploy another repo.
   Report problems instead. The only shared files this repo may touch are its
   own entries in `seo-plan/portfolio-registry.json` and
   `shopfront-metrics/sites.mjs`, and `seo-plan/check-portfolio.mjs`.
2. **Name no other site anywhere in this repo**, comments and docs included.
   `npm run check:contamination` pulls every other site's markers from the
   registry and their repos at run time and fails on any hit.
3. **Business facts live only in `business/profile.ts`.** Anything unconfirmed
   is wrapped in `unconfirmed(...)` (`isPlaceholder: true`). While any
   placeholder remains, `indexable` must stay `false`; `engine/go-live.ts`
   fails the build otherwise. JSON-LD and `llms.txt` only ever emit confirmed
   facts (`known()`).
4. **Metadata and JSON-LD only in `engine/search-meta.ts`.** Never hand-write
   `<meta>` or canonical tags. `pageMeta()` returns the full object because
   Next merges metadata shallowly, and adds the brand to a title only when
   the result fits in 60 characters. Keep page titles keyword-first and
   descriptions 70 to 160 characters; `check:sanity` enforces both. Every
   page gets a `pageNode()` (WebPage with `dateModified` from
   `profile.copyReviewedOn`: update that date when you revise copy).
5. **Never fabricate.** No ratings, review counts, years trading,
   accreditations, guarantees, project counts or named clients. `sameAs`
   holds only profiles someone has fetched and seen live.
6. **Photos are the firm's own, from `public/work` only.** Never stock, never
   from another repo. Never guess a job's town from signage. `town`,
   `completed` and `jobSummary` in `copy/job-photos.ts` stay placeholders until
   the owner fills them in; only then does a job become a case study.
   Don't name clients (visible shop signs) in copy, alt text or schema.
7. **No services × locations matrix.** Location pages are hand-written:
   - `/repairs/[area]`: the nine areas in `copy/repair-areas.ts`.
     **Areas we never publish:** Smethwick, the Black Country, Coventry. Other
     businesses in the portfolio are based there.
   - `/nationwide/[city]`: at most six, from `profile.installCities`, noindex
     while that list is unconfirmed. Add a city only with a finished job there.
   - UK-wide installs rank through the service pages and `/nationwide`.
8. **Repairs never outside the radius.** Copy, the form and the API all say
   so. `profile.repairRadiusMiles` is the one number.
9. **Keep it separate:** own URL scheme, API paths, table names, storage keys
   (`hss.*`), JSON-LD `@id`s (`#hss-*`), tracking IDs, IndexNow key, database.
   No links to or from other sites. No "website by" credit.
10. **Ask the owner before** adding any dependency beyond Next, React,
    Tailwind and Prisma; creating a GitHub repo or Vercel project; pushing;
    deploying.
11. British English, in the voice of someone who fits shutters. No filler.
    FAQ headings phrased the way a shop owner asks.

## Hosting

Vercel project `hstreet` (team `team-rockstar`), deployed from the private repo
`hritikch24/hstreet`: **pushing `main` deploys to production**, so confirm with
the owner before pushing risky changes. Keep the repo private: the docs and
checks describe the portfolio. Build Command is `npm run vercel-build`;
`prisma db push` runs on production builds only. Secrets live in Vercel env
vars (Production, Sensitive), never in the repo.

## Before saying anything works

```bash
npm run lint
DATABASE_URL="postgresql://u:p@localhost:5432/noop" npm run build
npm run check        # contamination, overlap, photos, sanity
node ~/Projects/seo-plan/check-portfolio.mjs
```

Then review pages at 1440×800 and 390×844 (`npx next start -p 3240`).
The checks need the other repos beside this one in `~/Projects` and Pillow for
the photo check. They are dev tools; they don't run on Vercel.

| Check | Fails when |
|---|---|
| `check:contamination` | any other site's brand, domain, phone, postcode, address, email, ads tag, asset path, storage key or IndexNow key appears in this repo |
| `check:overlap` | built pages share over 0.5% of 8-word sequences with any other repo, or any question heading appears elsewhere (currently 0.00%, 0 headings) |
| `check:photos` | a `public/work` photo is within 40 bits (dHash) of any image in another repo, or of another photo here |
| `check:sanity` | dead internal links, not exactly one self-canonical, duplicate or over-long titles and descriptions, sitemap ≠ indexable pages, robots.txt letting a crawler into `/hq` or `/api` (or letting AI crawlers in before launch), placeholder phone in JSON-LD |

## Map

| Area | Files |
|---|---|
| Business facts, prices, lead times, radius, tracking IDs | `business/profile.ts` |
| Page copy | `copy/services.ts` (8 original service pages), `copy/more-services.ts` (7 added: glass doors, curtain walling, security grilles, canopies, automatic door repairs, servicing, emergency board-up), `copy/repair-areas.ts`, `copy/install-cities.ts`, `copy/guides.ts`, `copy/pages.ts` (hubs and standing pages) |
| Job photos and their data | `public/work/*.jpg`, `copy/job-photos.ts`, prepared by `tools/prepare-photos.py` |
| SEO / GEO | `engine/search-meta.ts` (metadata, title fitting, every JSON-LD node), `engine/route-plan.ts` (every public path + `mayIndex`), `engine/go-live.ts`, `app/sitemap.ts`, `app/robots.ts`, `app/llms.txt/route.ts`, `app/llms-full.txt/route.ts` |
| Public pages | `app/(public)/…`: `/`, `[service]` (the 15 flat service URLs), `nationwide`, `nationwide/[city]`, `repairs`, `repairs/[area]`, `our-work`, `prices`, `get-a-quote`, `guides/[slug]`, `the-firm`, `talk-to-us`, `privacy-notice` |
| Analytics | `ui/Beacon.tsx` → `/api/beacon`, `/api/beacon/tap`; `engine/visit-source.ts`, `engine/request-bits.ts` |
| Enquiries | `ui/QuoteForm.tsx` → `/api/enquiries` (+ `/api/enquiries/reach`); `engine/enquiry-shape.ts` (shared validation), `engine/coverage.ts` (postcodes.io + radius), `engine/mailer.ts` (Resend over fetch) |
| Metrics page | `app/metrics/*` (`/metrics?key=admin`, counts only, key checked per request), `engine/metrics-gate.ts` (`METRICS_KEY`, default `admin`) |
| Back office | `app/hq/*`, `app/api/hq/*`; `proxy.ts` + `engine/hq-gate.ts` (key → cookie, 404 otherwise), `engine/hq-session.ts` (second check in every handler), `engine/stats.ts` (metrics JSON), `engine/reply-writer.ts` (Claude over fetch), `engine/paperwork.ts` |
| Database | `prisma/schema.prisma`: `visits`, `phone_taps`, `enquiries`, `enquiry_photos`, `reply_drafts`, `clients`, `paperwork` |
| Shopfront preview (`/see-it-on-your-shop`) | `ui/visualiser/Visualiser.tsx` (photo, corner handles, loupe, controls, send), `ui/visualiser/draw-front.ts` (draws the shopfront or shutter flat), `ui/visualiser/warp.ts` (homography + WebGL2 shader), `copy/front-options.ts` (colours and options the firm supplies; TODO owner confirms). Hands off to the quote form through `sessionStorage['hss.preview']`. |
| Checks and tools | `tools/check-*.{mjs,py}`, `tools/portfolio.mjs` (reads the registry), `tools/indexnow.mjs`, `tools/prepare-photos.py` |

## Design system: architectural editorial

Chosen on 2026-10-26 from three mockups (editorial, refined signage, graphite).
The look is type, hairline rules, white space and the firm's own photographs.
No gradients, glows, glass or drop-shadow cards.

- **Type:** Newsreader (a text serif) for headings and the wordmark, Hanken
  Grotesk for everything else. Both through `next/font/google` in
  `app/layout.tsx`. Headings are weight 400 with tight tracking; figures are
  lining so prices and phone numbers read cleanly.
- **Colour** (`app/shop.css`, `@theme`): `stone` (warm paper) / `stone-deep`,
  `paper` (cards), `ink` / `ink-deep` / `ink-soft`, `slate` (muted text),
  `rule` (hairlines), one deep ultramarine `accent` / `accent-deep` /
  `accent-soft` (on dark), `wa` green only on WhatsApp buttons. Taken by other
  sites and never used here: dark with gold, cyan, violet, amber, bottle green
  with brick. Red is not used.
- **Pieces:** `SiteHeader` (quiet bar, a Services panel as a `Disclosure`,
  native `<details>` menu on phones), `SiteFooter` (ink, four ruled columns, the
  company line and registered office), `Disclosure` (closes on navigation,
  Escape and outside click), `Opening` (large heading, plain lede, ruled key
  facts, optional photo), `.panel` (hairline box), `Questions` (ink rule above
  each question heading), `InstallCards` (photo cards for lines that have real
  photographs, a ruled "Also fitted" list for the rest) and `RepairList`,
  `WorkPhoto` / `PhotoGrid` (photo with caption below, slow zoom on hover),
  `CompareTable` (a table on wide screens, one card per option on phones),
  `PriceCard`, `PhotoForQuote`, `WorkGallery`, `.signrule`, `Reviewed`.
- **Photographs:** only real job photos, and a page without a photograph that
  truly shows its work gets none (no stand-in pictures). Prefer clean shots; a
  person visible in a reflection is a reason to pick another.
- **Not used, on purpose:** floating WhatsApp or chat bubble, exit-intent
  popup, icon-grid "why choose us", "areas we cover" link walls, sticky mobile
  CTA bar, client logo strips (we do not name clients).

## Next.js 16 notes (checked in `node_modules/next/dist/docs`)

- `proxy.ts` replaces `middleware.ts`; runs on Node.
- `params` and `searchParams` are Promises; use `PageProps<'/route'>`.
  Run `npx next typegen` after adding routes.
- `next/image`: `preload`, not `priority`.
- Pages that read the database call `connection()` or use request data, so
  they aren't prerendered at build time.
- Next renders the home canonical without a trailing slash, so
  `absolute('/')` is the bare origin.

## Decision log

- **2026-12-22 (SEO, GEO and Ads readiness):** Live audit of all 51 sitemap pages
  (`docs/seo-geo-audit-2026-12-22.md`). Removed reply and arrival times nobody
  confirmed ("usually within a couple of working days", "same working day",
  "before closing time"); the profile promises none and the marketing registry
  forbids response-time claims. llms.txt now states the legal entity, one phone
  and WhatsApp number, service-area status and the radius limit; the business
  JSON-LD has a `ContactPoint`; robots.txt names four more assistant agents.
  `copy/related.ts` adds at most three related-guide or nearby-area links per page
  (nine guides, nine repair pages and the UK-wide page had only a hub link). Ads:
  honeypot hits no longer fire the enquiry conversion, UTM and gclid are kept for
  the tab, paid taps are attributed. Google Ads IDs are still empty and must stay
  empty until the owner picks a consent approach (the privacy notice promises to
  ask before any advertising cookie). Plan: `docs/ADS-SEARCH-PLAN-22dec.md`.
  `copyReviewedOn` is 2026-12-22.

- **2026-10-26 (redesign and wider services):** Whole-site visual redesign to
  the editorial direction above (tokens renamed: navy→ink, cream→stone,
  signal→accent, plate→paper/panel; `Fascia`→`SiteHeader`,
  `Stallriser`→`SiteFooter`). Seven service pages added after checking what
  comparable installers list: `/glass-doors`, `/curtain-walling`,
  `/security-grilles`, `/canopies-and-awnings` (UK-wide) and
  `/automatic-door-repairs`, `/shopfront-servicing`, `/emergency-board-up`
  (within the repair radius). Their guide prices (profile `prices`) are
  mid-market figures set on the owner's instruction. No page text, URL pattern
  or JSON-LD id changed for the existing pages; the shutter-repair card and a
  servicing answer that still said Birmingham-only now state the radius. Sibling
  sites also mention curtain walling, grilles, board-up and maintenance, so
  keep wording distinct (the overlap check passes at 0.00%) and keep each
  page's angle its own.
- **2026-10-26 (go live: owner's facts, service-area business):** Phone and
  WhatsApp are one number, `07376 440039`; email `support@highstreetshopfronts.co.uk`;
  open and emergency line 24 hours, every day; English only; repair radius 70
  miles from Birmingham city centre (was a placeholder 18, then 100; 70 chosen
  to sit between the sibling sites' planned areas); installation lead
  time "about a week". No street address is published: `address` holds the city
  only, and JSON-LD omits street, postcode and geo, using a `GeoCircle` for the
  repair area. No arrival time is promised (`response`): the owner gave none.
  Company: HIGHSTREETSHOPFRONTS LIMITED, no. 17529805 (checked on Companies
  House 26 Oct 2026, incorporated 19 Oct 2026). The firm is presented as a
  company, with no named owner. The registered office (West Bromwich) appears
  only as a legal line in the footer, /the-firm and the privacy notice, a
  disclosure the law requires; it is not a place of business and is kept out
  of JSON-LD and copy. Guide prices are mid-market and set by the owner's
  instruction. Not a VAT-registered company; no Business Profile yet (create it after
  launch, address hidden); no GA4, GTM or Bing tags; Search Console is verified
  by DNS. `indexable` set to true. Google Ads IDs (`tracking.googleAdsTag`,
  `adsConversions`) are `confirmed('')` for now and are added in the next deploy.

- **2026-10-15 (garage doors, drafted, not built):** `/garage-door-repairs`
  and `/garage-door-installation`, copy in `copy/garage-doors.ts`, served by
  the `[service]` route. Built only while `garageLive()`: the owner must
  confirm `garageDoors` in `business/profile.ts` (kept outside `profile` so it
  cannot hold up launch). `HSS_GARAGE_DRAFT=on` shows drafts on a preview,
  never production; drafts are never indexable (`route-plan.ts`). Installs
  default to the repair radius (`installArea: 'radius'`, `local: true`) until
  the owner says otherwise. Servicing is a question on the repairs page, not a
  page. No replacement, fitter or "near me" variants. Footer and llms files
  list the pages only once published (`publishedGaragePages()`); they are kept
  out of `installServices()` because the install cards assume a guide price.
  The quote form gains optional "How soon?" and, for garage choices, door type
  (`timing`, `door_type` columns). Update `copyReviewedOn` when publishing.
  Pre-existing check failures, not from this work: contamination hits in
  the portfolio notes and a storage-key false positive in `engine/mailer.ts`
  (both resolved 12 Dec 2026: the notes are skipped by path, the variable
  was renamed).
  (The shared `/automatic-doors` question heading was reworded on 2026-10-26.)

- **2026-10-01 (shopfront preview):** `/see-it-on-your-shop` lets a customer
  mark the four corners of their opening on their own photo and see a new
  shopfront or shutter fitted into it, then send it with a quote request
  (preview + original photo + a one-line design summary). No AI, no
  dependencies, nothing uploaded unless they send it: a homography maps the
  flat drawing into the quad and a WebGL2 shader applies it. Deliberately a
  preview, not a drawing, and only shows options the firm supplies. Not
  linked from the site yet and noindex (`NEVER_INDEX` in
  `engine/route-plan.ts`) until the owner decides where it goes; to launch it,
  link it and remove it from that set.

- **2026-10-01 (second pass, SEO/GEO and UX):**
  - Body font changed to Public Sans: the previous face slashed its zeros,
    which made phone numbers look like "Ø121".
  - Before launch, robots.txt keeps the named AI crawlers out entirely. The
    noindex tag stops search engines, but answer-engine crawlers may not honour
    it and would learn placeholder phone numbers and prices. At launch they
    switch automatically to "public pages allowed, /hq and /api blocked".
  - Titles rewritten keyword-first to fit 60 characters; brand suffix only when
    it fits. WebPage, ImageGallery and logo structured data added;
    `llms-full.txt` publishes every answer as plain text; sitemap has
    `lastmod`; images served as AVIF/WebP.
  - Comparison tables (manual/electric, lath types, glass, exit devices,
    door types) because customers choose between options and answer engines
    quote tables.
  - Fewer bordered boxes; numbered runs and ruled lists instead.

- **2026-10-01:** Built from scratch.
  - URL scheme as suggested, plus `/aluminium-doors` (the photos show it) and
    `/lock-and-door-repairs`. Emergency callouts live on `/repairs#emergency`
    rather than a thin page of their own. One dynamic `[service]` route serves
    the eight flat URLs, with `dynamicParams = false`.
  - No new dependencies: email via Resend's HTTP API and AI drafts via the
    Claude Messages API, both with `fetch`; enquiry photos stored in Postgres
    (shrunk to ~1600px in the browser) instead of a storage service; Prisma 6
    because Prisma 7+ needs extra driver-adapter packages.
  - Repair radius measured straight-line from the base with postcodes.io (no
    key). Unknown places are accepted and flagged, not refused.
  - IPs stored as prefixes only (last IPv4 octet zeroed).
  - Sitemap is empty while the site is noindex; verified in a temporary
    launch-mode build that it lists 28 pages (35 minus 6 unconfirmed cities
    and the privacy notice) and passes the sanity check.
  - Photos: 45 of about 55 unique published. Left out: repeats; 23.18.10
    (same doors as 23.18.05, badly tilted); 23.18.14, 23.18.26 (4),
    23.18.27 (7), 23.18.27 (10), 23.18.28 (2) (faces or reflections of
    people); 23.18.27 (8) (near-repeat of (9)); 23.18.26 (6), 23.18.26 (8),
    23.18.29 (6) (repeat views of the same frontages). Cropped out: the phone
    number on 23.18.28 (3), a bin company's number on 23.17.53, bystanders on
    23.18.18. Blurred: an alarm company's number on 23.18.24 and 23.18.27.
    23.18.05 straightened.
