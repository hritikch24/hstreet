/**
 * Hand-picked links between pages that answer neighbouring questions.
 *
 * Added 22 Dec 2026 after the live audit found nine of the twelve guides, all
 * nine repair-area pages and all six city pages had one inbound link each (the
 * hub). These are a few links a reader would actually want, not a link wall:
 * at most three per page, and no service x place matrix.
 */
import { allGuides } from '@/copy/guides';
import { repairAreas } from '@/copy/repair-areas';

/** Guide slugs worth reading from a page, keyed by that page's path. */
const GUIDES_FOR: Record<string, string[]> = {
  '/aluminium-shopfronts': [
    'aluminium-steel-or-timber-shopfront',
    'do-you-need-permission-to-change-a-shopfront',
    'getting-ready-for-a-shopfront-fitting',
  ],
  '/roller-shutters': ['roller-shutters-and-shop-insurance'],
  '/shutter-repairs': ['repair-or-replace-a-roller-shutter'],
  '/shopfront-glass': ['toughened-or-laminated-shopfront-glass'],
  '/emergency-board-up': ['shop-broken-into-first-steps'],
  '/automatic-door-repairs': ['automatic-door-wont-open'],
  '/nationwide': ['getting-ready-for-a-shopfront-fitting'],
  '/prices': ['how-much-does-a-shopfront-cost'],
};

/** Links to guides for a page, leaving out one the page already shows. */
export function guidesFor(path: string, already?: string): { href: string; label: string }[] {
  const wanted = GUIDES_FOR[path] ?? [];
  return allGuides()
    .filter((g) => wanted.includes(g.slug) && already !== `/guides/${g.slug}`)
    .map((g) => ({ href: `/guides/${g.slug}`, label: g.h1 }));
}

/** The nearest other repair areas, by straight-line distance, for each area. */
const NEAR: Record<string, string[]> = {
  erdington: ['sutton-coldfield', 'alum-rock'],
  'sutton-coldfield': ['erdington', 'lichfield'],
  'alum-rock': ['small-heath', 'erdington'],
  sparkhill: ['small-heath', 'solihull'],
  'small-heath': ['sparkhill', 'alum-rock'],
  handsworth: ['erdington', 'sutton-coldfield'],
  solihull: ['sparkhill', 'small-heath'],
  lichfield: ['tamworth', 'sutton-coldfield'],
  tamworth: ['lichfield', 'sutton-coldfield'],
};

export function nearbyAreas(slug: string): { slug: string; name: string }[] {
  const all = repairAreas();
  return (NEAR[slug] ?? []).flatMap((s) => {
    const a = all.find((x) => x.slug === s);
    return a ? [{ slug: a.slug, name: a.name }] : [];
  });
}
