# Google Ads Search plan and readiness check, 22 Dec 2026

Read-only work. No Google Ads account, budget, conversion action or campaign was opened, changed or funded, and no browser tools were used. Everything below comes from this repo, the live site (curl) and the marketing registry entry for this brand. Nothing here is a launch approval: the owner decides budget, geography and go-live.

Facts used in ad text are limited to what the registry and `business/profile.ts` confirm: **new installs anywhere in the UK; repairs in Birmingham and up to 100 miles; phone and WhatsApp 07376 440039.** No response-time promise, years trading, review, rating, accreditation or job count appears anywhere in this plan.

## 1. Readiness: what fires today

| Check | Result | Where |
|---|---|---|
| Google tag / GA4 / GTM loaded | **No. Every ID is empty**, so no Google script is emitted | `business/profile.ts` `tracking.*`, `ui/Tags.tsx` |
| Call and WhatsApp tap conversion | Wired. A delegated click listener on `a[data-tap]` calls `conversion('call' \| 'whatsapp')`. All 306 `tel:` and `wa.me` links on the 51 live pages carry `data-tap` (counted by curl). Fires only once the tag and `adsConversions.call` / `.whatsapp` labels exist | `ui/Beacon.tsx`, `ui/reach.tsx` |
| Lead (enquiry) conversion | Wired in the quote form and the callback box, after the API answers `ok`. **Fixed 22 Dec:** a honeypot hit also answers `ok` with a fake reference, and used to count as a lead; both forms now skip it (`BOT_REF`) | `ui/QuoteForm.tsx`, `ui/CallbackBox.tsx`, `engine/enquiry-shape.ts` |
| Visitor opt-out respected | Yes, `conversion()` and the beacon both check the opt-out flag | `ui/Beacon.tsx` |
| UTM tags and gclid captured | Yes on the landing page. **Fixed 22 Dec:** they were read from the current URL only, so a tap or enquiry on the second page carried nothing. They are now kept for the tab (`hss.campaign` in sessionStorage) and sent with every later page view and tap | `ui/Beacon.tsx` |
| Where they are stored | `visits` has `utm_source/medium/campaign` and `gclid`. `phone_taps` has UTM only: a tap with a gclid and no UTM is now stored as source `google`, medium `cpc` (no schema change). `enquiries` store `source` and `landing_path` taken from the tab's first visit | `app/api/beacon/*`, `app/api/enquiries/route.ts` |
| Source naming | A gclid or medium `cpc/ppc/paid` reads as "Google Ads" in `/metrics` and `/hq` | `engine/visit-source.ts` |
| gbraid / wbraid | Not captured. Only matters for app-to-web and web-to-app clicks, not normal Search | none |
| Tested end to end | **No.** No form, tap or test beacon was sent to production. Needs Tag Assistant once the IDs exist | n/a |

### Blockers (owner or account access needed, none can be fixed in code)

1. **Ads tag ID and three conversion labels do not exist in this repo.** The owner must create three conversion actions in their own Google Ads account (enquiry, call tap, WhatsApp tap) and supply `AW-…` plus the three `AW-…/label` values for `tracking.googleAdsTag` and `tracking.adsConversions`. Never reuse another business's tag.
2. **Consent.** The privacy notice says no advertising cookies are used "unless we add them later and ask you first". `Tags` would load Google's scripts for everyone as soon as an ID is added. Do not add the IDs until a consent choice is made: either Google Consent Mode v2 with defaults denied plus a small consent control, or an agreed position that Search-only conversion measurement without cookies is enough. This is a legal and design decision for the owner, so it is not changed here.
3. **The Neon database is over quota.** While it is down, visits, taps and enquiry rows are not saved, so there is no click-id or source record for paid traffic. Enquiry emails still arrive (lead protection, `cf9aa44`) but the "Came from" line is empty. Restore the database before spending, or attribution will be blind.
4. **Existing account state is unknown.** The 12 Dec audit said ads may already run for this site with no on-site conversion tags. This review could not check the account (no access by design). Confirm whether a campaign, a billing balance and auto-tagging already exist.
5. **GTM and gtag can both be configured.** Pick one owner for the tags (recommend direct gtag, leave `gtm` empty) to avoid double counting.

## 2. Proposed structure (for the owner to approve)

Start with two campaigns. Budget, target CPA and the maximum CPC are the owner's call and are deliberately not set here.

| Campaign | Location | Why |
|---|---|---|
| A. Repairs and emergencies | Radius of 100 miles around Birmingham (`profile.base`, 52.4797, -1.9026). Presence or regular presence only, not "interest" | Repairs are only done inside the radius; the form and API also refuse outside it |
| B. New installs | United Kingdom. If the budget is small, start with Birmingham plus the six cities that have a page (London, Manchester, Bristol, Leicester, Nottingham, Sheffield) | Installs are UK-wide, and the city pages exist for those six |

Decision for the owner: Smethwick, the Black Country and Coventry are inside a 100-mile circle but are areas this site never publishes because other businesses in the portfolio are based there. Excluding them from campaign A's targeting avoids competing against those siblings in the same auctions.

Bidding: start on Manual CPC or Maximise clicks with a CPC cap. Switch to Maximise conversions only after about 15 to 30 conversions in 30 days. Match types: phrase and exact only; no broad match until there is conversion data. Google's close variants already cover misspellings (`shopfrunts`, `roler shutters`), so no typo list is needed (see `docs/search-traffic-and-google-ads-2026-11-02.md`).

Final URL suffix for each campaign (the beacon stores source, medium and campaign):

- A: `utm_source=google&utm_medium=cpc&utm_campaign=highstreet-repairs`
- B: `utm_source=google&utm_medium=cpc&utm_campaign=highstreet-installs`
- Keep auto-tagging on so the gclid is also present.

## 3. Keyword themes and landing pages

One ad group per row, each sent to the page that answers it, never to the home page.

### Campaign A, repairs (Birmingham + 100 miles)

| Ad group | Phrase and exact themes | Landing page (H1 as live) |
|---|---|---|
| Shutter repairs | roller shutter repair; shop shutter repair; shutter stuck; shutter won't open; electric shutter repair; shutter repairs birmingham | `/shutter-repairs` (Roller shutter repairs in Birmingham) |
| Emergency board-up | emergency board up; board up shop window; shop broken into repair; emergency shopfront repair | `/emergency-board-up` (Emergency board-up after a break-in) |
| Shopfront glass | shopfront glass replacement; broken shop window repair; shop window replacement; shop glass repair birmingham | `/shopfront-glass` (Shopfront glass replacement in Birmingham) |
| Doors and locks | shop door repair; shop door won't lock; shop door closer repair; shop door lock repair | `/lock-and-door-repairs` (Shop door and lock repairs in Birmingham) |
| Automatic doors | automatic door repair; automatic sliding door repair; automatic door not opening; sliding door sensor repair | `/automatic-door-repairs` (Automatic door repairs in Birmingham) |
| Servicing (low volume, optional) | shutter servicing; shop door maintenance | `/shopfront-servicing` |

### Campaign B, installs (UK-wide)

| Ad group | Phrase and exact themes | Landing page |
|---|---|---|
| Aluminium shopfronts | aluminium shopfront; aluminium shop front; new shopfront; shopfront installers; shop front fitters; shop front installation | `/aluminium-shopfronts` (Aluminium shopfronts, made to measure and fitted UK-wide) |
| Roller shutters | roller shutters for shops; shop roller shutters; electric roller shutter; roller shutter installation; commercial roller shutters | `/roller-shutters` (Roller shutters for shops, fitted anywhere in the UK) |
| Automatic doors | automatic sliding doors for shops; automatic shop doors | `/automatic-doors` |
| Doors, grilles, glass (phase 2) | steel security doors shop; shop security grilles; frameless glass shop door | `/security-doors`, `/security-grilles`, `/glass-doors` |
| Brand | [high street shopfronts] and "high street shopfronts birmingham" | `/` |

City phrases (for example "shopfront fitters manchester") may go to the matching `/nationwide/<city>` page, for the six cities only. Do not build service by city ad groups for places without a page.

Intent note: Search Console showed one disclosed query on 2 Nov (`shop front door repairs birmingham`, 2 impressions). Volumes here are not measured; check real search terms weekly and let them replace guesses.

## 4. Negative keywords

Shared list for both campaigns:

- Jobs and learning: jobs, careers, vacancy, apprenticeship, course, training, diy, tutorial, how to make, pdf, template
- Price and used intent the firm does not serve: free, cheap, second hand, secondhand, used, scrap, for sale
- Retail and parts shoppers: screwfix, toolstation, b&q, wickes, amazon, ebay, ikea, spare parts, kit
- Wrong product: garage, garage door, up and over, house, home, domestic, residential, front door, upvc, patio, conservatory, bifold, plantation shutters, window shutters, interior shutters, blinds, curtains, window film
- Wrong meaning of "shutter": shutter speed, camera, photography, shutterstock, shutterfly, shutter island
- Unconfirmed services: garage door anything (the garage pages are drafts and not live; never advertise them)

Campaign A only: add negatives `new shopfront` and `installation` so install searches go to campaign B, and the reverse (`repair`, `repairs`, `emergency`, `board up`) in campaign B.

Do not use competitor or sibling brand names as keywords or negatives in this plan. Add negatives from the search-terms report, not from guesses.

## 5. Responsive search ad options

Headlines are 30 characters or fewer and descriptions 90 or fewer (checked by script). Every line is backed by page copy or the registry. Avoid prices, "24/7", "same day", "fast" and any arrival or reply time: the registry forbids response-time claims and the owner has not confirmed the others for ads.

### A1. Repairs: shutters (`/shutter-repairs`)

Headlines: Roller Shutter Repairs; Shutter Repairs Birmingham; Stuck Shutter? Call Us Now; Shop Shutter Repair; Repairs Within 100 Miles; Birmingham Shutter Fitters; Call 07376 440039; WhatsApp Us a Photo; Any Make of Shutter; Shutter Won’t Open or Close?; Get a Guide Price Today; Birmingham Shopfront Fitters; Written Price Before We Start; Manual & Electric Shutters

Descriptions:
- Stuck, dropped or noisy shop shutters repaired in Birmingham and up to 100 miles.
- Send a photo on WhatsApp or call 07376 440039. We confirm the price in writing first.
- Roller shutter repairs for shops, any make. Birmingham plus 100 miles around it.
- Not sure if it’s repair or replace? Ask us. We’ll tell you plainly which makes sense.

### A2. Repairs: glass, doors, board-up (`/shopfront-glass`, `/emergency-board-up`, `/lock-and-door-repairs`, `/automatic-door-repairs`; use per ad group)

Headlines: Shopfront Glass Replacement; Broken Shop Window?; Emergency Board-Up; Shop Door & Lock Repairs; Automatic Door Repairs; Birmingham & 100 Miles Around; Call 07376 440039; WhatsApp Us a Photo; Board Up, Then Reglaze; Toughened & Laminated Glass; Door Won’t Lock? Call Us; Shopfront Repairs Birmingham; Written Price Before We Start

Descriptions:
- Broken shop glass boarded up, then replaced with toughened or laminated safety glass.
- Locks, closers, floor springs and automatic door repairs. Birmingham plus 100 miles.
- Shop broken into? Call 07376 440039 and we’ll make it safe and secure.
- Repairs cover Birmingham and up to 100 miles from it. Price confirmed in writing first.

Pin or drop the headline that does not fit each ad group (for example drop "Board Up, Then Reglaze" outside the glass and board-up groups).

### B1. Installs: shopfronts (`/aluminium-shopfronts`)

Headlines: Aluminium Shopfronts; New Shopfront Installation; Shopfronts Fitted UK-Wide; Made to Measure Shopfronts; Birmingham Shopfront Fitters; Any Colour, Safety Glass; Send Photos for a Price; WhatsApp 07376 440039; Drawings to Sign First; Surveyed Before It’s Made; Shop Doors & Shutters Too; Get a Guide Price; We Travel to You

Descriptions:
- Aluminium shopfronts made to measure and fitted anywhere in the UK by a Birmingham firm.
- Send five photos and four measurements on WhatsApp for a ballpark price. No visit needed.
- We survey, send drawings for you to sign, then make and fit. Shutters and doors too.
- New installs anywhere in the UK. Call 07376 440039 or request a quote online.

### B2. Installs: shutters and doors (`/roller-shutters`, `/automatic-doors`, `/security-doors`; use per ad group)

Headlines: Roller Shutters for Shops; Electric Roller Shutters; Shutters Fitted UK-Wide; Automatic Sliding Doors; Steel Security Doors; Security Grilles for Shops; Glass Shop Doors; Birmingham Fitters, UK-Wide; Manual or Electric Shutter; Solid or Perforated Laths; Send Photos for a Price; Call 07376 440039; Colour-Matched to Your Sign

Descriptions:
- Roller shutters, automatic doors and security doors for shops, fitted anywhere in the UK.
- Solid or perforated laths, manual or electric. Photos on WhatsApp for a ballpark price.
- Birmingham fitters travelling UK-wide. Surveyed and drawn up before anything is made.
- Call 07376 440039 or get a quote online. Price confirmed in writing before work starts.

Assets: a call asset with 07376 440039 (using Google's forwarding number for call reporting is an owner choice, and changes the number shown in the ad); sitelinks to `/prices`, `/our-work`, `/get-a-quote`, `/the-firm`; structured snippet "Services": the page names above. No review, price or "since" assets.

## 6. Landing-page match

| Check | Status (live, 22 Dec) |
|---|---|
| Each ad group URL returns 200, indexable, one H1, self-canonical | Yes, all 15 service pages |
| H1 repeats the ad group's theme | Yes (table in section 3) |
| Call, WhatsApp and a short form near the top | By code, not by screenshot: on phones the page opening carries `PhotoForQuote` (WhatsApp and call buttons) and the header has a call icon; on wide screens the side column has `PriceCard` (WhatsApp and call) and the callback form. The header shows the number as text only from 1280px up. Every link carries `data-tap` |
| Page states the same area as the ad | Repair pages say Birmingham and up to 100 miles; install pages say UK-wide. The form refuses repairs outside the radius and offers an install quote or callback instead |
| Page makes no claim the ad cannot | Yes. 22 Dec removed "usually within a couple of working days" and "same working day" style promises from the home page, UK-wide page, one guide, the Leicester page and the callback box |
| Prices on the page | Guide prices are shown as guides, confirmed in writing; ads should not repeat them |
| Core Web Vitals | **Not measured.** Run PageSpeed on `/shutter-repairs` and `/aluminium-shopfronts` on mobile before spending |

## 7. Launch checklist (owner or an authorised session)

1. Restore the Neon database so visits, taps and enquiries are saved again.
2. Decide the consent approach (section 1, blocker 2).
3. Create the three conversion actions in the owner's Ads account; set counting to One and keep all three as lead actions. Add the IDs to `business/profile.ts`, build, deploy.
4. In Tag Assistant, test: a call tap, a WhatsApp tap, a real quote and a callback request each fire once; a honeypot submission fires nothing; opting out on `/privacy-notice` fires nothing.
5. Set auto-tagging and the final URL suffixes; add the negatives; build campaigns paused; owner approves and funds.
6. Weekly: search terms into negatives; compare `/metrics?key=admin` Google Ads sessions, taps and enquiries with the Ads report; mark won jobs and their value in `/hq` so value can be imported later.

## 8. Open decisions for the owner

1. Consent approach and whether Google's forwarding number may replace the phone number in ads.
2. Budget, maximum CPC, and whether installs start UK-wide or in seven cities.
3. Whether to exclude Smethwick, the Black Country and Coventry from repair targeting.
4. Whether "emergency line answered 24 hours a day" (profile `emergencyHours`, owner's 26 Oct facts) may be used in ads. It is on the site but is not in the marketing registry, so no ad line above uses it.
5. Whether the site's remaining softer timing wording ("about a week" lead times, "usually one or two days" on site) stays; those are the owner's estimates, not guarantees, and are not used in ads.
