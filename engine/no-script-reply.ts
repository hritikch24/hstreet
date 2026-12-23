/**
 * Replies for an enquiry that arrived as a plain HTML form post (no
 * JavaScript, or the script failed to load), and the rescue links every
 * failed enquiry carries.
 *
 * The page the visitor lands on must never be a dead end: when nothing
 * reached the office it carries their details as one-tap WhatsApp and email
 * messages, plus the phone number. Pure and env-free: it works when every
 * lead channel and the database are down.
 */
import { profile } from '@/business/profile';
import { fallbackLinks, fallbackText, type FallbackFields } from '@/engine/lead-fallback';

/** True when the browser navigated here by submitting a form, rather than fetch() from our script. */
export function wantsHtml(request: Request): boolean {
  const mode = request.headers.get('sec-fetch-mode');
  if (mode) return mode === 'navigate';
  return (request.headers.get('accept') ?? '').startsWith('text/html');
}

export function rescueLinks(fields: FallbackFields, photoCount = 0) {
  const subject = `${fields.jobType === 'repair' ? 'Repair' : 'Installation'} enquiry from the website${fields.place ? `, ${fields.place}` : ''}`;
  const links = fallbackLinks(fallbackText(fields, photoCount), profile.whatsapp.value.e164, profile.email.value, subject);
  return { ...links, call: `tel:${profile.phone.value.e164}` };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export type NoScriptOutcome =
  | { kind: 'sent'; ref: string }
  | { kind: 'problems'; problems: Record<string, string> }
  | { kind: 'outside'; message: string }
  | { kind: 'failed' };

/** A small standalone page; the site's own CSS is not needed for it to work. */
export function noScriptPage(outcome: NoScriptOutcome, fields: FallbackFields): string {
  const links = rescueLinks(fields);
  const phone = profile.phone.value.display;
  const buttons = `<p>
  <a href="${esc(links.whatsapp)}" data-tap="whatsapp" style="display:inline-block;margin:4px 8px 4px 0;padding:12px 16px;background:#1f7a4d;color:#fff;font-weight:700;text-decoration:none">Send these details on WhatsApp</a>
  <a href="${esc(links.email)}" style="display:inline-block;margin:4px 8px 4px 0;padding:12px 16px;border:2px solid #1d1d1b;color:#1d1d1b;font-weight:700;text-decoration:none">Email these details</a>
  <a href="${esc(links.call)}" data-tap="call" style="display:inline-block;margin:4px 8px 4px 0;padding:12px 16px;border:2px solid #1d1d1b;color:#1d1d1b;font-weight:700;text-decoration:none">Call ${esc(phone)}</a>
</p>`;
  let heading: string;
  let body: string;
  switch (outcome.kind) {
    case 'sent':
      heading = 'Thank you, that’s with us';
      body = `<p>Your reference is <strong>${esc(outcome.ref)}</strong>. We’ll get back to you by the method you chose. If it’s urgent, call <a href="${esc(links.call)}" data-tap="call">${esc(phone)}</a>.</p>`;
      break;
    case 'problems':
      heading = 'A few details need another look';
      body = `<ul>${Object.values(outcome.problems)
        .map((p) => `<li>${esc(p)}</li>`)
        .join('')}</ul><p><a href="/get-a-quote">Go back to the form</a>, or send what you have another way:</p>${buttons}`;
      break;
    case 'outside':
      heading = 'Outside our repair area';
      body = `<p>${esc(outcome.message)}</p><p><a href="/get-a-quote?job=install">Get a quote for a new installation</a>, or talk to us:</p>${buttons}`;
      break;
    default:
      heading = 'Our form could not send just now';
      body = `<p>Nothing has reached us yet, but your details are ready to send another way. Pick one and press send:</p>${buttons}`;
  }
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(heading)} | ${esc(profile.name)}</title></head><body style="font-family:system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;line-height:1.5;color:#1d1d1b"><h1 style="font-size:1.6rem">${esc(heading)}</h1>${body}<p><a href="/">Back to ${esc(profile.name)}</a></p></body></html>`;
}

export function htmlResponse(html: string, status = 200): Response {
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
