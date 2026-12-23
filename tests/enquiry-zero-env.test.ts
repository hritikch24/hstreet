/**
 * The live failure on 24 Dec 2026: no email or Telegram env vars at all, and
 * the database unreachable or not configured. Every outcome must still hand
 * the visitor a way to send their details (WhatsApp, email, call), for both
 * script (fetch) and no-script (plain form post) visitors.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

const KEYS = ['DATABASE_URL', 'RESEND_API_KEY', 'ENQUIRY_EMAIL_FROM', 'ENQUIRY_EMAIL_TO', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'];
const realFetch = globalThis.fetch;
let sends = 0;

before(() => {
  for (const k of KEYS) delete process.env[k];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('postcodes.io')) return new Response('{"status":404}', { status: 404 });
    sends++;
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
});
after(() => {
  globalThis.fetch = realFetch;
});

const form = (extra: Record<string, string> = {}) => {
  const f = new FormData();
  const fields: Record<string, string> = {
    jobType: 'repair',
    service: 'shutter-repair',
    place: 'B1 1AA',
    name: 'TEST - please ignore',
    phone: '07000000000',
    contactBy: 'phone',
    wants: 'quote',
    message: 'Shutter stuck half way',
    ...extra,
  };
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

async function post(body: FormData, headers: Record<string, string> = {}) {
  const { POST } = await import('../app/api/enquiries/route');
  const quiet = console.error;
  const logged: string[] = [];
  console.error = (...a: unknown[]) => logged.push(a.map(String).join(' '));
  try {
    const res = await POST(new Request('http://localhost/api/enquiries', { method: 'POST', body, headers }));
    return { res, logged };
  } finally {
    console.error = quiet;
  }
}

test('zero env vars, script visitor: 500 with rescue links that carry the details', async () => {
  sends = 0;
  const { res, logged } = await post(form());
  assert.equal(res.status, 500);
  const body = (await res.json()) as { ok: boolean; rescue?: { whatsapp: string; email: string; call: string }; message?: string };
  assert.equal(body.ok, false);
  assert.match(body.message ?? '', /WhatsApp/);
  assert.ok(body.rescue, 'rescue links present');
  assert.match(body.rescue!.whatsapp, /^https:\/\/wa\.me\/447376440039\?text=/);
  assert.match(decodeURIComponent(body.rescue!.whatsapp), /Shutter stuck half way/);
  assert.match(decodeURIComponent(body.rescue!.whatsapp), /Phone: 07000000000/);
  assert.match(body.rescue!.email, /^mailto:support@highstreetshopfronts\.co\.uk\?subject=/);
  assert.equal(body.rescue!.call, 'tel:+447376440039');
  assert.equal(sends, 0, 'nothing tried to send without config');
  assert.ok(logged.some((l) => l.includes('lead_fallback_copy') && l.includes('07000000000')), 'full copy in the server log');
});

test('zero env vars, no-script visitor: an HTML page with WhatsApp, email and call buttons', async () => {
  const { res } = await post(form(), { 'sec-fetch-mode': 'navigate', accept: 'text/html' });
  assert.equal(res.status, 500);
  assert.match(res.headers.get('content-type') ?? '', /text\/html/);
  const html = await res.text();
  assert.match(html, /Send these details on WhatsApp/);
  assert.match(html, /href="https:\/\/wa\.me\/447376440039\?text=/);
  assert.match(html, /href="mailto:support@highstreetshopfronts\.co\.uk/);
  assert.match(html, /href="tel:\+447376440039"/);
});

test('no-script post uses the radio name for the job type', async () => {
  const f = form();
  f.delete('jobType');
  f.set('jobTypeChoice', 'install');
  f.set('service', 'roller-shutter');
  const { res } = await post(f, { 'sec-fetch-mode': 'navigate' });
  const html = await res.text();
  assert.equal(res.status, 500, 'validated, then rescued (not a 422)');
  assert.match(decodeURIComponent(html.replace(/&amp;/g, '&')), /New installation/);
});

test('no-script post with a mistake: lists the problems and still offers WhatsApp', async () => {
  const { res } = await post(form({ phone: '12' }), { 'sec-fetch-mode': 'navigate' });
  assert.equal(res.status, 422);
  const html = await res.text();
  assert.match(html, /phone number we can call/);
  assert.match(html, /wa\.me\/447376440039/);
});

test('an unreadable body still gets a rescue page for a no-script visitor', async () => {
  const { POST } = await import('../app/api/enquiries/route');
  const res = await POST(
    new Request('http://localhost/api/enquiries', { method: 'POST', body: 'not a form', headers: { 'content-type': 'multipart/form-data; boundary=x', 'sec-fetch-mode': 'navigate' } }),
  );
  assert.equal(res.status, 400);
  assert.match(await res.text(), /tel:\+447376440039/);
});

test('fetch from our script is not mistaken for a page visit', async () => {
  const { wantsHtml } = await import('../engine/no-script-reply');
  assert.equal(wantsHtml(new Request('http://x/', { headers: { 'sec-fetch-mode': 'cors', accept: '*/*' } })), false);
  assert.equal(wantsHtml(new Request('http://x/', { headers: { 'sec-fetch-mode': 'navigate' } })), true);
  assert.equal(wantsHtml(new Request('http://x/', { headers: { accept: 'text/html,application/xhtml+xml' } })), true);
  assert.equal(wantsHtml(new Request('http://x/')), false);
});
