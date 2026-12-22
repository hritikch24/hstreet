# SEO maintenance plan: High Street Shopfronts

Site: https://www.highstreetshopfronts.co.uk
Written 15 Nov 2026 after a live audit of every sitemap page.

## Where the site stands

51 pages, clean on every 15 Nov check and again on the 22 Dec live audit (`docs/seo-geo-audit-2026-12-22.md`). The 22 Dec release changed about 30 pages by wording and links only; see that file for what to revert first if rankings move.

## Next work for this site

- New guides: publish at most two per week.
- Never add service x city matrix pages. Another site in the portfolio was delisted on 21 Aug 2026 for an 84% duplicate matrix.
- Read the shopfront portfolio handoff before any change. Each shopfront brand keeps its own wording; never copy passages between the five sites.
- Deploys need the Vercel CLI (Team-Rockstar account).

## Rules that keep rankings safe

1. **Small releases.** Change at most about 10% of indexed pages in one deploy. A large sudden change in titles, URLs or copy across the site is the main way to trigger a re-evaluation.
2. **URLs are permanent.** Never rename or delete an indexed URL without a 301 to the closest equivalent. Never redirect many pages to the homepage.
3. **One thing at a time.** Do not change title, H1, body copy and internal links of the same page in the same week. If traffic moves you will not know why.
4. **No mass-produced pages.** No new page families generated from a template with only a place name or keyword swapped. Every new page needs something only it has: data, a photo, a worked example.
5. **True claims only.** Follow the product never_claim list in `marketing/registry/products.json`. No invented reviews, counts or guarantees, in copy or in structured data.
6. **Structured data must match the visible page.** Never mark up a price, rating or FAQ that is not on the page.
7. **Keep robots.txt, sitemap and canonicals boring.** Sitemap lists only indexable 200 pages; lastmod only changes when the page really changed.

## Routine

| When | Check |
|---|---|
| Before every deploy | Build passes; homepage and two inner pages return 200; title, canonical and robots meta unchanged unless that was the point; sitemap still loads |
| Weekly (10 min) | Search Console: indexed pages, new crawl errors, manual actions, clicks vs last week |
| Monthly | Re-run the audit script (`marketing` scratch audit of 15 Nov 2026: status, titles, canonicals, duplicate titles, thin pages, alt text); fix what regressed |
| Quarterly | Refresh the three highest-traffic pages with current facts; check Core Web Vitals in Search Console |

## If traffic drops

1. Check Search Console for a manual action and for a drop in indexed pages.
2. Check what was deployed in the 14 days before the drop.
3. If a deploy lines up, revert that one change and wait two weeks. Do not stack more changes on top.
4. If nothing was deployed, check whether a Google update was announced; if so, wait for it to finish before changing anything.
