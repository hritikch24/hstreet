/**
 * Enquiries must never depend on the database. DATABASE_URL points at an
 * address that never answers (TEST-NET-3), Resend and Telegram are mocked,
 * and the real route handler runs. The visitor's answer must come back in a
 * few seconds and be honest about what was delivered.
 */
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const realFetch = globalThis.fetch;
const realError = console.error;
const realLog = console.log;
let resend = 200;
let telegram = 200;
let calls: { url: string; body: Record<string, unknown> }[] = [];

before(() => {
  process.env.DATABASE_URL = 'postgresql://hss:hss@203.0.113.1:5432/hss?connect_timeout=20';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('postcodes.io')) return new Response('{"status":404}', { status: 404 });
    calls.push({ url, body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {} });
    if (url.includes('api.resend.com')) return new Response(JSON.stringify(resend === 200 ? { id: 'm1' } : { message: 'API key is invalid' }), { status: resend });
    if (url.includes('api.telegram.org')) return new Response(JSON.stringify({ ok: telegram === 200 }), { status: telegram });
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
  console.error = () => {};
  console.log = () => {};
});
after(async () => {
  globalThis.fetch = realFetch;
  console.error = realError;
  console.log = realLog;
  const { store } = await import('../engine/store');
  await store.$disconnect().catch(() => {});
});
beforeEach(() => {
  calls = [];
  resend = 200;
  telegram = 200;
  Object.assign(process.env, { RESEND_API_KEY: 're_test', ENQUIRY_EMAIL_FROM: 'enquiries@example.test', ENQUIRY_EMAIL_TO: 'office@example.test', TELEGRAM_BOT_TOKEN: '1:test', TELEGRAM_CHAT_ID: '42' });
});

const form = () => {
  const f = new FormData();
  const fields: Record<string, string> = {
    jobType: 'install',
    service: 'roller-shutter',
    place: 'B1 1AA',
    name: 'TEST - please ignore',
    phone: '07000000000',
    contactBy: 'phone',
    wants: 'quote',
    message: 'Database down test',
    visit: 'visit-123',
  };
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

async function post() {
  const { POST } = await import('../app/api/enquiries/route');
  const started = Date.now();
  const res = await POST(new Request('http://localhost/api/enquiries', { method: 'POST', body: form() }));
  return { res, ms: Date.now() - started };
}

const mails = () => calls.filter((c) => c.url.includes('resend'));
const tgs = () => calls.filter((c) => c.url.includes('telegram'));

test('DB unreachable, email and Telegram up: 200 with a reference, within the DB time cap', async () => {
  const { res, ms } = await post();
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; ref?: string };
  assert.equal(body.ok, true);
  assert.match(body.ref ?? '', /^HS-\d{6}-[A-Z0-9]{3}$/);
  assert.ok(ms < 6000, `answered in ${ms} ms`);
  const lead = mails().find((m) => !String(m.body.subject).startsWith('[WARNING]'));
  assert.ok(lead, 'office email sent');
  assert.match(String(lead!.body.text), /Phone: 07000000000/);
  assert.ok(tgs().some((t) => /Database down test/.test(String(t.body.text))), 'Telegram carries the full lead');
  assert.ok(tgs().some((t) => /WARNING.*DB save/.test(String(t.body.text))), 'office is told the DB has no copy');
});

test('DB unreachable and email failing: Telegram alone still delivers', async () => {
  resend = 401;
  const { res } = await post();
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as { ok: boolean }).ok, true);
});

test('DB unreachable, Telegram failing: email alone still delivers', async () => {
  telegram = 400;
  const { res } = await post();
  assert.equal(res.status, 200);
});

test('DB unreachable and no email or Telegram configured: honest failure with prefilled WhatsApp and email', async () => {
  for (const k of ['RESEND_API_KEY', 'ENQUIRY_EMAIL_FROM', 'ENQUIRY_EMAIL_TO', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID']) delete process.env[k];
  const { res, ms } = await post();
  assert.equal(res.status, 500);
  assert.ok(ms < 6000, `answered in ${ms} ms`);
  const body = (await res.json()) as { ok: boolean; message: string; rescue: { whatsapp: string; email: string } };
  assert.equal(body.ok, false);
  assert.match(body.message, /WhatsApp/);
  assert.match(body.rescue.whatsapp, /^https:\/\/wa\.me\/447376440039\?text=/);
  assert.match(decodeURIComponent(body.rescue.whatsapp), /Database down test/);
  assert.match(body.rescue.email, /^mailto:support@highstreetshopfronts\.co\.uk\?/);
  assert.equal(calls.length, 0, 'nothing was sent anywhere');
});

test('health: the database alone does not count as lead alerts', async () => {
  for (const k of ['RESEND_API_KEY', 'ENQUIRY_EMAIL_FROM', 'ENQUIRY_EMAIL_TO', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID']) delete process.env[k];
  const { GET } = await import('../app/api/health/leads/route');
  const off = (await GET().json()) as { ok: boolean; channels: { db: { configured: boolean } }; dbRequired: boolean };
  assert.equal(off.ok, false);
  assert.equal(off.channels.db.configured, true);
  assert.equal(off.dbRequired, false);
  process.env.TELEGRAM_BOT_TOKEN = '1:test';
  process.env.TELEGRAM_CHAT_ID = '42';
  assert.equal(((await GET().json()) as { ok: boolean }).ok, true);
});
