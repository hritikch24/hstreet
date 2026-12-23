'use client';

/**
 * Conversion events: form success and failure, call and WhatsApp taps, and
 * the rescue buttons shown when a form could not send.
 *
 * Each event goes three ways, none of which needs env vars or the database:
 *  - `window.dataLayer`, so a Google tag or GTM added later picks it up;
 *  - `gtag('event', …)` when a Google tag is already on the page;
 *  - POST /api/beacon/event, which writes one JSON line to the server log
 *    (`hss_event`), readable in the hosting logs even while the DB is down.
 *
 * Never send names, phone numbers, emails or messages here: event names and
 * short labels only. Respects the visitor's opt-out on /privacy-notice.
 */
export const EVENTS = [
  'form_submit',
  'form_success',
  'form_failure',
  'tap_call',
  'tap_whatsapp',
  'tap_email',
  'rescue_shown',
] as const;
export type EventName = (typeof EVENTS)[number];

export interface EventProps {
  /** Which form: 'quote' or 'callback'. */
  form?: string;
  job?: string;
  service?: string;
  /** Why a form failed: server, network, timeout, validation, outside. */
  reason?: string;
  /** Where on the page a tap came from, from the link's data-where. */
  where?: string;
}

const OPT_OUT_KEY = 'hss.count-me-not';

function optedOut(): boolean {
  try {
    return localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

function visit(): string {
  try {
    return sessionStorage.getItem('hss.visit') ?? '';
  } catch {
    return '';
  }
}

export function track(name: EventName, props: EventProps = {}) {
  if (typeof window === 'undefined' || optedOut()) return;
  const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void };
  try {
    (w.dataLayer ??= []).push({ event: `hss_${name}`, ...props });
    if (typeof w.gtag === 'function') w.gtag('event', name, props);
  } catch {
    // A broken tag must never stop the page.
  }
  const body = JSON.stringify({ name, ...props, path: location.pathname, visit: visit() });
  try {
    if (navigator.sendBeacon?.('/api/beacon/event', new Blob([body], { type: 'application/json' }))) return;
  } catch {
    // Fall through to fetch.
  }
  fetch('/api/beacon/event', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {});
}
