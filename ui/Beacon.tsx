'use client';

/**
 * First-party visit counting. Sends one small POST per page view to
 * /api/beacon, and one per call, WhatsApp or email tap to /api/beacon/tap.
 *
 * The visit id lives in sessionStorage, so it ends when the tab closes. A
 * visitor can switch counting off on /privacy-notice, which sets a flag in
 * localStorage that this component respects.
 */
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { track } from '@/ui/track';

const VISIT_KEY = 'hss.visit';
export const OPT_OUT_KEY = 'hss.count-me-not';

function optedOut(): boolean {
  try {
    return localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

function visitId(): string {
  try {
    let id = sessionStorage.getItem(VISIT_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(VISIT_KEY, id);
    }
    return id;
  } catch {
    return 'no-storage';
  }
}

function device(): string {
  const ua = navigator.userAgent;
  if (/iPad|Tablet|(Android(?!.*Mobile))/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|Android/i.test(ua)) return 'mobile';
  return 'desktop';
}

function browser(): string {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Edge';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Other';
}

function send(url: string, body: object) {
  const json = JSON.stringify(body);
  if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([json], { type: 'application/json' }))) return;
  fetch(url, { method: 'POST', body: json, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(
    () => {},
  );
}

const CAMPAIGN_KEY = 'hss.campaign';

/**
 * UTM tags and the Google Ads click id. A paid click lands on one page and the
 * visitor then browses, so the tags seen in this tab are kept and sent with
 * every later page view and tap. Without that, a call tap on the second page
 * would carry no source at all.
 */
function campaign() {
  const q = new URLSearchParams(location.search);
  const fresh = {
    utmSource: q.get('utm_source'),
    utmMedium: q.get('utm_medium'),
    utmCampaign: q.get('utm_campaign'),
    gclid: q.get('gclid'),
  };
  try {
    if (Object.values(fresh).some(Boolean)) {
      sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const saved = sessionStorage.getItem(CAMPAIGN_KEY);
    if (saved) return { ...fresh, ...(JSON.parse(saved) as Partial<typeof fresh>) };
  } catch {
    // Storage blocked or unreadable: fall back to what the URL says.
  }
  return fresh;
}

/**
 * Reports a Google Ads conversion (call tap, WhatsApp tap or enquiry) when
 * this site's own Ads tag and conversion actions are configured. Does
 * nothing otherwise.
 */
export function conversion(kind: 'call' | 'whatsapp' | 'enquiry') {
  const w = window as unknown as { gtag?: (...a: unknown[]) => void; __hssAds?: Record<string, string> };
  const sendTo = w.__hssAds?.[kind];
  if (sendTo && typeof w.gtag === 'function' && !optedOut()) w.gtag('event', 'conversion', { send_to: sendTo });
}

export function Beacon() {
  const path = usePathname();

  useEffect(() => {
    if (optedOut()) return;
    send('/api/beacon', {
      path,
      referrer: document.referrer || null,
      ...campaign(),
      device: device(),
      browser: browser(),
      visit: visitId(),
    });
  }, [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[data-tap], a[href^="mailto:"], a[href^="tel:"], a[href*="wa.me/"]') as HTMLAnchorElement | null;
      if (!a || optedOut()) return;
      // Every call, WhatsApp and email link counts, tagged or not.
      const kind = a.dataset.tap ?? (a.href.startsWith('tel:') ? 'call' : a.href.startsWith('mailto:') ? 'email' : 'whatsapp');
      const where = a.dataset.where ?? a.closest<HTMLElement>('[data-where]')?.dataset.where;
      track(kind === 'call' ? 'tap_call' : kind === 'email' ? 'tap_email' : 'tap_whatsapp', { where });
      if (kind !== 'call' && kind !== 'whatsapp' && kind !== 'email') return;
      // Email taps are counted but are not a Google Ads conversion.
      if (kind !== 'email') conversion(kind);
      send('/api/beacon/tap', {
        kind,
        target: a.href,
        path: location.pathname,
        referrer: document.referrer || null,
        ...campaign(),
        device: device(),
        browser: browser(),
        visit: visitId(),
      });
    };
    document.addEventListener('click', onClick, { capture: true });
    return () => document.removeEventListener('click', onClick, { capture: true });
  }, []);

  return null;
}
