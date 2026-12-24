/**
 * The only place page metadata and JSON-LD are built.
 *
 * Next merges metadata shallowly (a page's openGraph replaces the layout's
 * outright), so `pageMeta()` always returns the complete object. Structured
 * data carries only confirmed facts: a placeholder phone or address is never
 * emitted, even though the page text shows it while the site is noindex.
 *
 * @id scheme: <origin>/the-firm#hss-firm, <origin>/the-firm#hss-owner,
 * <origin>/#hss-site, and <page url>#hss-service / #hss-faq / #hss-trail.
 */
import type { Metadata } from 'next';
import { absolute, hasStreetAddress, known, origin, profile, radius, trackingId } from '@/business/profile';
import { repairAreas } from '@/copy/repair-areas';
import type { QA, ServicePage } from '@/copy/services';
import type { Guide } from '@/copy/guides';
import { mayIndex } from '@/engine/route-plan';

export const FIRM_ID = `${origin}/the-firm#hss-firm`;
export const LOGO = absolute('/icon.svg');
export const OWNER_ID = `${origin}/the-firm#hss-owner`;
export const SITE_ID = `${origin}/#hss-site`;

const DEFAULT_IMAGE = '/work/black-aluminium-shopfront-parade-obscured-glass.jpg';

export interface PageMetaInput {
  path: string;
  title: string;
  description: string;
  image?: string;
  article?: boolean;
}

const SUFFIX = ` · ${profile.name}`;
/** Google shows roughly 60 characters of a title. */
export const TITLE_MAX = 60;

/** Adds the brand only when the whole title still fits in a search result. */
export function fullTitle(path: string, title: string): string {
  if (path === '/' || title.includes(profile.name)) return title;
  return title.length + SUFFIX.length <= TITLE_MAX ? `${title}${SUFFIX}` : title;
}

export function pageMeta({ path, title, description, image, article }: PageMetaInput): Metadata {
  const url = absolute(path);
  const index = mayIndex(path);
  return {
    title: { absolute: fullTitle(path, title) },
    description,
    alternates: { canonical: url },
    robots: index
      ? { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } }
      : { index: false, follow: true, googleBot: { index: false, follow: true } },
    openGraph: {
      ...(article ? { type: 'article' as const, authors: [absolute('/the-firm')] } : { type: 'website' as const }),
      locale: 'en_GB',
      siteName: profile.name,
      url,
      title,
      description,
      images: [{ url: absolute(image ?? DEFAULT_IMAGE), alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [absolute(image ?? DEFAULT_IMAGE)] },
  };
}

/** Site-wide metadata for the root layout. */
export function rootMeta(): Metadata {
  const google = trackingId(profile.tracking.searchConsoleToken);
  const bing = trackingId(profile.tracking.bingToken);
  return {
    metadataBase: new URL(origin),
    title: { default: profile.name, template: `%s${SUFFIX}` },
    description: profile.oneLiner,
    applicationName: profile.name,
    formatDetection: { telephone: false },
    verification: {
      ...(google ? { google } : {}),
      ...(bing ? { other: { 'msvalidate.01': bing } } : {}),
    },
  };
}

/* ── JSON-LD ─────────────────────────────────────────────────────────── */

type Node = Record<string, unknown>;

const plain = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

const drop = (n: Node): Node =>
  Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0)));

const unitedKingdom = { '@type': 'Country', name: 'United Kingdom' };

const METRES_PER_MILE = 1609.344;

/** Repairs: a circle of `radius()` miles round the base, plus the areas that have their own pages. */
export function repairAreaServed(): Node[] {
  const base = known(profile.base);
  return [
    ...(base
      ? [
          {
            '@type': 'GeoCircle',
            geoMidpoint: { '@type': 'GeoCoordinates', latitude: base.lat, longitude: base.lng },
            geoRadius: Math.round(radius() * METRES_PER_MILE),
          },
        ]
      : []),
    { '@type': 'City', name: 'Birmingham' },
    ...repairAreas().map((a) => ({ '@type': 'Place', name: a.name })),
  ];
}

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** "Every day", "Monday to Friday" or a single day name, as schema.org day names. */
function daysOf(label: string): string[] {
  if (/^every day$/i.test(label)) return WEEK;
  const range = label.match(/^(\w+) to (\w+)$/i);
  if (range) {
    const from = WEEK.findIndex((d) => d.toLowerCase() === range[1].toLowerCase());
    const to = WEEK.findIndex((d) => d.toLowerCase() === range[2].toLowerCase());
    if (from >= 0 && to >= from) return WEEK.slice(from, to + 1);
  }
  return WEEK.filter((d) => d.toLowerCase() === label.toLowerCase());
}

export function firmNode(): Node {
  const phone = known(profile.phone);
  const address = known(profile.address);
  const base = known(profile.base);
  const hours = known(profile.hours);
  const owner = known(profile.owner);
  const companyNumber = known(profile.companyNumber);
  return drop({
    '@type': 'HomeAndConstructionBusiness',
    '@id': FIRM_ID,
    name: profile.name,
    legalName: profile.legalName,
    identifier: companyNumber
      ? { '@type': 'PropertyValue', propertyID: 'Companies House company number', value: companyNumber }
      : undefined,
    url: absolute('/'),
    description: profile.oneLiner,
    image: absolute(DEFAULT_IMAGE),
    logo: { '@type': 'ImageObject', url: LOGO },
    telephone: phone?.e164,
    priceRange: known(profile.prices) ? priceSpan() : undefined,
    email: known(profile.email),
    // Phone and WhatsApp are the same number.
    contactPoint:
      phone || known(profile.email)
        ? drop({
            '@type': 'ContactPoint',
            contactType: 'customer service',
            telephone: phone?.e164,
            email: known(profile.email),
            areaServed: 'GB',
            availableLanguage: known(profile.languages),
          })
        : undefined,
    // A service-area business publishes the city only: no street, postcode or geo point.
    address: address
      ? drop({
          '@type': 'PostalAddress',
          streetAddress: address.street || undefined,
          addressLocality: address.locality || address.city,
          postalCode: address.postcode || undefined,
          addressCountry: 'GB',
        })
      : undefined,
    geo: base && hasStreetAddress() ? { '@type': 'GeoCoordinates', latitude: base.lat, longitude: base.lng } : undefined,
    openingHoursSpecification: hours?.map((h) =>
      drop({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: daysOf(h.days),
        opens: h.open,
        closes: h.close === '24:00' ? '23:59' : h.close,
      }),
    ),
    knowsLanguage: known(profile.languages),
    areaServed: [unitedKingdom, ...repairAreaServed()],
    founder: owner ? { '@id': OWNER_ID } : undefined,
    sameAs: profile.sameAs,
  });
}

/** Only emitted once the owner's details are real. */
export function ownerNode(): Node | undefined {
  const owner = known(profile.owner);
  if (!owner) return undefined;
  return { '@type': 'Person', '@id': OWNER_ID, name: owner.name, jobTitle: owner.trade, worksFor: { '@id': FIRM_ID } };
}

export function siteNode(): Node {
  return { '@type': 'WebSite', '@id': SITE_ID, url: absolute('/'), name: profile.name, publisher: { '@id': FIRM_ID } };
}

const PRICE_KEY: Record<string, keyof typeof profile.prices.value> = {
  '/aluminium-shopfronts': 'shopfront',
  '/roller-shutters': 'shutterManual',
  '/automatic-doors': 'autoDoors',
  '/security-doors': 'steelDoor',
  '/aluminium-doors': 'aluminiumDoor',
  '/shutter-repairs': 'shutterRepair',
  '/shopfront-glass': 'glassPane',
  '/lock-and-door-repairs': 'lockRepair',
  '/security-grilles': 'securityGrille',
  '/curtain-walling': 'curtainWalling',
  '/glass-doors': 'glassDoor',
  '/canopies-and-awnings': 'canopy',
  '/automatic-door-repairs': 'autoDoorRepair',
  '/shopfront-servicing': 'servicingVisit',
  '/emergency-board-up': 'boardUp',
  '/emergency-repairs': 'emergencyCallout',
};

export function serviceNode(s: ServicePage): Node {
  const prices = known(profile.prices);
  const band = prices ? prices[PRICE_KEY[s.path]] : undefined;
  return drop({
    '@type': 'Service',
    '@id': `${absolute(s.path)}#hss-service`,
    name: s.name,
    serviceType: s.serviceType,
    description: s.answer,
    url: absolute(s.path),
    provider: { '@id': FIRM_ID },
    areaServed: s.kind === 'install' && !s.local ? unitedKingdom : repairAreaServed(),
    offers: band
      ? {
          '@type': 'Offer',
          priceSpecification: {
            '@type': 'PriceSpecification',
            minPrice: band.from,
            maxPrice: band.to,
            priceCurrency: 'GBP',
          },
        }
      : undefined,
  });
}

/**
 * A town page's own Service node: what is offered in that one place, linked to
 * the firm. Repair towns are inside the repair radius; install cities are
 * served as planned installations. Facts come from the page's own copy.
 */
export function townServiceNode(opts: { path: string; name: string; serviceType: string; description: string; town: string }): Node {
  return {
    '@type': 'Service',
    '@id': `${absolute(opts.path)}#hss-service`,
    name: opts.name,
    serviceType: opts.serviceType,
    description: opts.description,
    url: absolute(opts.path),
    provider: { '@id': FIRM_ID },
    areaServed: { '@type': 'City', name: opts.town },
  };
}

/**
 * Every line of work as one catalogue, for /what-we-cover: each offer points
 * at the full Service node on that line's page.
 */
export function catalogNode(path: string, name: string, lines: ServicePage[]): Node {
  return {
    '@type': 'OfferCatalog',
    '@id': `${absolute(path)}#hss-catalog`,
    name,
    url: absolute(path),
    itemListElement: lines.map((s) => ({
      '@type': 'Offer',
      // The full node (provider, prices, the repair circle) lives on the line's own page under the same @id.
      itemOffered: {
        '@type': 'Service',
        '@id': `${absolute(s.path)}#hss-service`,
        name: s.name,
        serviceType: s.serviceType,
        url: absolute(s.path),
        areaServed: s.kind === 'install' && !s.local ? unitedKingdom : repairAreaServed()[0],
      },
    })),
  };
}

export function faqNode(path: string, questions: QA[]): Node | undefined {
  if (questions.length === 0) return undefined;
  return {
    '@type': 'FAQPage',
    '@id': `${absolute(path)}#hss-faq`,
    mainEntity: questions.map((qa) => ({
      '@type': 'Question',
      name: qa.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: plain([...qa.a, ...(qa.list ?? [])].join(' ')),
      },
    })),
  };
}

export interface Crumb {
  name: string;
  path: string;
}

export function trailNode(path: string, trail: Crumb[]): Node {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${absolute(path)}#hss-trail`,
    itemListElement: trail.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: absolute(c.path) })),
  };
}

function priceSpan(): string {
  const bands = Object.values(profile.prices.value);
  const lo = Math.min(...bands.map((b) => b.from));
  const hi = Math.max(...bands.map((b) => b.to));
  return `£${lo.toLocaleString('en-GB')}–£${hi.toLocaleString('en-GB')}`;
}

/**
 * The page itself: what it is about, its main image, and when its copy was
 * last reviewed. Answer engines weigh freshness and a clear main subject.
 */
export function pageNode(opts: {
  path: string;
  name: string;
  description: string;
  image?: string;
  about?: string;
  modified?: string;
  type?: 'WebPage' | 'CollectionPage' | 'ContactPage' | 'AboutPage' | 'FAQPage';
}): Node {
  const url = absolute(opts.path);
  return drop({
    '@type': opts.type ?? 'WebPage',
    '@id': `${url}#hss-page`,
    url,
    name: opts.name,
    description: opts.description,
    inLanguage: 'en-GB',
    isPartOf: { '@id': SITE_ID },
    about: { '@id': opts.about ?? FIRM_ID },
    primaryImageOfPage: opts.image ? { '@type': 'ImageObject', url: absolute(opts.image) } : undefined,
    dateModified: opts.modified ?? profile.copyReviewedOn,
    breadcrumb: opts.path === '/' ? undefined : { '@id': `${url}#hss-trail` },
  });
}

/** An existing practical guide, credited to the firm that publishes it. */
export function articleNode(guide: Guide): Node {
  const url = absolute(`/guides/${guide.slug}`);
  return {
    '@type': 'Article',
    '@id': `${url}#hss-article`,
    url,
    headline: guide.h1,
    description: guide.description,
    inLanguage: 'en-GB',
    mainEntityOfPage: { '@id': `${url}#hss-page` },
    author: { '@id': FIRM_ID },
    publisher: { '@id': FIRM_ID },
    dateModified: profile.copyReviewedOn,
  };
}

/** Photos of the firm's own work, for /our-work. Locations only once confirmed. */
export function galleryNode(path: string, photos: { file: string; alt: string; caption: string; town: { value: string; isPlaceholder: boolean } }[]): Node {
  return {
    '@type': 'ImageGallery',
    '@id': `${absolute(path)}#hss-gallery`,
    name: `Work by ${profile.name}`,
    about: { '@id': FIRM_ID },
    image: photos.map((p) =>
      drop({
        '@type': 'ImageObject',
        contentUrl: absolute(p.file),
        caption: p.caption,
        description: p.alt,
        creator: { '@id': FIRM_ID },
        contentLocation: p.town.isPlaceholder ? undefined : { '@type': 'Place', name: p.town.value },
      }),
    ),
  };
}

export function graph(...nodes: (Node | undefined)[]): Node {
  return { '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) };
}
