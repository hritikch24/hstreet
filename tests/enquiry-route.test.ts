/**
 * The real POST /api/enquiries handler with every outside service mocked:
 * fetch (postcodes.io, Resend, Telegram) is replaced, and the database points
 * at a closed local port, which is what an unreachable Neon looks like.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

type Call = { url: string; body: Record<string, unknown> };
let calls: Call[] = [];
let resendStatus = 200;
let telegramStatus = 200;
const realFetch = globalThis.fetch;

before(() => {
  process.env.DATABASE_URL = 'postgresql://user:pass@127.0.0.1:1/none?connect_timeout=1';
  process.env.RESEND_API_KEY = 're_test';
  process.env.ENQUIRY_EMAIL_FROM = 'enquiries@example.test';
  process.env.ENQUIRY_EMAIL_TO = 'office@example.test';
  process.env.TELEGRAM_BOT_TOKEN = '1:test';
  process.env.TELEGRAM_CHAT_ID = '42';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    calls.push({ url, body });
    if (url.includes('postcodes.io')) return new Response('{"status":404}', { status: 404 });
    if (url.includes('api.resend.com')) return new Response(JSON.stringify(resendStatus === 200 ? { id: 'e1' } : { message: 'The domain is not verified' }), { status: resendStatus });
    if (url.includes('api.telegram.org')) return new Response(JSON.stringify({ ok: telegramStatus === 200 }), { status: telegramStatus });
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
});
after(() => {
  globalThis.fetch = realFetch;
});

const form = () => {
  const f = new FormData();
  f.set('jobType', 'install');
  f.set('service', 'roller-shutter');
  f.set('place', 'B1 1AA');
  f.set('name', 'TEST - please ignore');
  f.set('phone', '07000000000');
  f.set('contactBy', 'phone');
  f.set('wants', 'quote');
  f.set('message', 'Automated delivery test, ignore');
  return f;
};

async function submit() {
  const { POST } = await import('../app/api/enquiries/route');
  const quiet = console.error;
  console.error = () => {};
  try {
    const res = await POST(new Request('http://localhost/api/enquiries', { method: 'POST', body: form(), headers: { referer: 'http://localhost/quote?utm_source=test' } }));
    return { status: res.status, body: (await res.json()) as { ok: boolean; ref?: string; message?: string } };
  } finally {
    console.error = quiet;
  }
}

test('service value used by the test is valid', async () => {
  const { SERVICE_CHOICES } = await import('../engine/enquiry-shape');
  assert.ok(SERVICE_CHOICES.install.some((c) => c.value === 'roller-shutter'), 'update the test service value');
});

test('DB down: office email and Telegram carry the full lead, visitor gets success', async () => {
  calls = []; resendStatus = 200; telegramStatus = 200;
  const r = await submit();
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  assert.match(r.body.ref ?? '', /^HS-/);
  const mail = calls.find((c) => c.url.includes('resend') && !String(c.body.subject).startsWith('[WARNING]'));
  assert.ok(mail, 'office email sent');
  assert.match(String(mail!.body.text), /Name: TEST - please ignore/);
  assert.match(String(mail!.body.text), /Phone: 07000000000/);
  assert.match(String(mail!.body.text), /Page: http:\/\/localhost\/quote\?utm_source=test/);
  const tg = calls.filter((c) => c.url.includes('telegram'));
  assert.ok(tg.some((c) => /07000000000/.test(String(c.body.text))), 'Telegram has full details');
  assert.ok(tg.some((c) => /WARNING.*DB save/.test(String(c.body.text))), 'one DB warning line via Telegram');
});

test('DB and email down: Telegram alone delivers', async () => {
  calls = []; resendStatus = 403; telegramStatus = 200;
  const r = await submit();
  assert.equal(r.body.ok, true);
  assert.ok(calls.filter((c) => c.url.includes('telegram')).some((c) => /email failed.*403/i.test(String(c.body.text))));
});

test('DB and Telegram down: email alone delivers, warning goes by email', async () => {
  calls = []; resendStatus = 200; telegramStatus = 400;
  const r = await submit();
  assert.equal(r.body.ok, true);
  assert.ok(calls.some((c) => c.url.includes('resend') && String(c.body.subject).startsWith('[WARNING]')));
});

test('all three down: visitor is told to call or WhatsApp', async () => {
  calls = []; resendStatus = 500; telegramStatus = 500;
  const r = await submit();
  assert.equal(r.status, 500);
  assert.equal(r.body.ok, false);
  assert.match(r.body.message ?? '', /call .* or WhatsApp/);
});

test('honeypot still short-circuits with no sends', async () => {
  calls = [];
  const { POST } = await import('../app/api/enquiries/route');
  const f = form();
  f.set('shop_website', 'spam');
  const res = await POST(new Request('http://localhost/api/enquiries', { method: 'POST', body: f }));
  assert.equal((await res.json()).ok, true);
  assert.equal(calls.length, 0);
});
