# SEO and GEO audit, 22 Dec 2026

Method: curl only, against the live site (`https://www.highstreetshopfronts.co.uk`; the bare domain answers 308 to `www`). All 51 sitemap URLs were fetched and parsed, then the same pages were rebuilt from this branch with the database unreachable. Evidence is from `origin/main` at `a10703b`. Search Console and Core Web Vitals were not read (no browser or account access), so rankings and field data are not reported.

## Live results before the changes

| Check | Result |
|---|---|
| Sitemap | 200, 51 URLs, all return 200. No `lastmod` (deliberate) |
| robots.txt | Wildcard and seven named assistant crawlers allowed; `/hq`, `/metrics`, `/api/` blocked; sitemap declared |
| Titles and descriptions | 51 unique titles, 51 unique descriptions; all within the 60-character and 70 to 160 limits once `&amp;` is decoded |
| Canonical, robots meta | One self-canonical per page; `index, follow` with large image preview; privacy notice and visualiser are noindex and not in the sitemap |
| H1 | Exactly one per page |
| Schema | WebPage 47, BreadcrumbList 50, FAQPage 44, Service 15, HomeAndConstructionBusiness 17, Article 12, WebSite, ImageGallery, CollectionPage, AboutPage, ContactPage. No rating or review markup |
| Open Graph, Twitter | Image, alt text and card on every page |
| NAP | One phone (07376 440039, +447376440039 in JSON-LD) and one email on all 51 pages; "100 miles" on every page; no other number, address or radius |
| Claims scan | No guarantee, accreditation, review, rating, award, "years" or "since" claims. Found unbacked timing promises (below) |
| Internal links | No dead links. 24 pages (nine of twelve guides, nine repair areas, six city pages) had exactly one inbound link: their hub |
| 404 and private paths | Unknown URL 404, `/hq` 404, `/metrics` without a key 404, trailing slash 308 to canonical |
| tel and WhatsApp links | 306 of 306 carry `data-tap` |

## Fixed in this release

| Gap | Fix |
|---|---|
| Unbacked timing promises: "usually within a couple of working days" (home steps, home FAQ and its FAQPage JSON-LD, UK-wide page, one guide), "usually the same working day" (callback box, on 26 pages), "survey within days" (Leicester), "sorted before closing time" (lock-repair card, also in llms.txt) | Reworded to describe what happens, with no time. The profile gives no reply time and the registry forbids response-time claims |
| llms.txt was thin on entity facts | Now states the legal entity and Companies House number, one phone and WhatsApp number, service-area business with no published address, repairs stop at the radius, guide-price and VAT note, review date, and links to all nine repair areas and six city pages. Values come from `business/profile.ts` only |
| JSON-LD had no contact point | `ContactPoint` (phone, email, GB, English) added to the business node |
| robots.txt named fewer assistant agents | Added Claude-User, Perplexity-User, Applebot-Extended, DuckAssistBot (same rule as the others) |
| Single-inbound pages | `copy/related.ts`: one to three related guides on `/aluminium-shopfronts`, `/roller-shutters`, `/shutter-repairs`, `/shopfront-glass`, `/emergency-board-up`, `/automatic-door-repairs`, `/nationwide`, `/prices`; two nearest areas on each of the nine repair pages. All nine previously orphaned-by-hub guides and all repair areas now have a second inbound link |
| Ads tracking gaps (see `docs/ADS-SEARCH-PLAN-22dec.md`) | Honeypot hits no longer count as conversions; UTM and gclid persist for the tab; paid taps are attributed |
| `copyReviewedOn` | Set to 2026-12-22 (every page's `dateModified` and the visible "Page reviewed" line) because the whole site's copy was read for claims |

About 30 of the 51 pages have a visible change: the 26 that carry the callback box, plus the UK-wide page, prices, one guide and the Leicester page. That is above the roughly 10% per release that `SEO-MAINTENANCE.md` recommends. The changes are one-line wording and a few links; no title, H1, meta description, URL or canonical changed anywhere. The owner's 22 Dec instruction lifted the release gate, so the risk is accepted, not absent: if anything drops, revert the internal-links commit first, then the copy commit.

## Not changed, and why

- **Home title** ("Shopfronts, Shutters & Shop Doors | High Street Shopfronts") has no place name. A title with Birmingham would probably match the one disclosed query better, but the home page also changed body copy in this release, so the title is left for a later, separate release.
- **`/nationwide/<city>`** (six pages, 600 to 740 words). The repo rule is to add a city only with a finished job there. Owner decision, unchanged.
- **FAQPage markup** (44 pages). Google restricts FAQ rich results, so it earns no visible result, but it feeds assistants and is harmless. Kept.
- **No `/favicon.ico`** (404). Google reads the `rel="icon"` SVG that is in the head, so this is cosmetic.
- **`sameAs` is empty and no Business Profile exists.** Add profile URLs only after someone has opened them live.
- **Soft estimates stay**: "about a week" lead times and "usually one or two days" on site are the owner's estimates in the profile and copy, not response-time promises.
- **24-hour line**: "emergency line answered 24 hours a day" is an owner fact in `business/profile.ts` and is on the site and in schema, but it is not in the marketing registry, so it is not used in ad text.

## After deploy

1. Fetch `/robots.txt`, `/llms.txt`, one service page and one repair page; the sitemap should still be 51 URLs.
2. In Search Console, request indexing for the nine guides and the nine repair pages only if they still show "Discovered, not indexed" after two weeks; do not resubmit the sitemap.
3. Watch clicks and indexed pages weekly for two weeks (the `SEO-MAINTENANCE.md` routine) and follow its "If traffic drops" steps.
