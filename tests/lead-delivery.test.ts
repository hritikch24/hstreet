import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fanOut, runChannel, sendResend, sendTelegram, sendWarning, splitForTelegram, warningLine, within, TELEGRAM_LIMIT, type Channel } from '../engine/lead-delivery';
import { leadEnv, leadHealth } from '../engine/lead-env';

const quiet = () => {
  const errors: string[] = [];
  const orig = console.error;
  console.error = (...a: unknown[]) => void errors.push(a.map(String).join(' '));
  return { errors, restore: () => (console.error = orig) };
};
const ok = (name: string, durable = true): Channel => ({ name, durable, configured: true, timeoutMs: 1000, run: async () => 'sent' });
const boom = (name: string): Channel => ({ name, durable: true, configured: true, timeoutMs: 1000, run: async () => { throw new Error(`${name} down`); } });
const hang = (name: string, timeoutMs = 50): Channel => ({ name, durable: true, configured: true, timeoutMs, run: () => new Promise(() => {}) });
const off = (name: string): Channel => ({ name, durable: true, configured: false, timeoutMs: 1000, run: async () => 'sent' });

test('all channels up: delivered', async () => {
  const r = await fanOut('t', 'L1', [ok('email'), ok('telegram'), ok('db')]);
  assert.equal(r.delivered, true);
  assert.deepEqual(Object.values(r.outcomes).map((o) => o.status), ['sent', 'sent', 'sent']);
});

test('DB down: email and Telegram still delivered, error logged as JSON', async () => {
  const q = quiet();
  const r = await fanOut('t', 'L2', [ok('email'), ok('telegram'), boom('db')]);
  q.restore();
  assert.equal(r.delivered, true);
  assert.equal(r.outcomes.db.status, 'failed');
  const line = JSON.parse(q.errors[0]);
  assert.equal(line.event, 'lead_channel_failed');
  assert.equal(line.channel, 'db');
});

test('email down: Telegram delivers', async () => {
  const q = quiet();
  const r = await fanOut('t', 'L3', [boom('email'), ok('telegram'), boom('db')]);
  q.restore();
  assert.equal(r.delivered, true);
});

test('Telegram down: email delivers', async () => {
  const q = quiet();
  const r = await fanOut('t', 'L4', [ok('email'), boom('telegram'), ok('db')]);
  q.restore();
  assert.equal(r.delivered, true);
});

test('only the DB works: still delivered (durable copy)', async () => {
  const q = quiet();
  const r = await fanOut('t', 'L5', [boom('email'), boom('telegram'), ok('db')]);
  q.restore();
  assert.equal(r.delivered, true);
});

test('all three down: not delivered, lead_not_delivered logged', async () => {
  const q = quiet();
  const r = await fanOut('t', 'L6', [boom('email'), boom('telegram'), boom('db')]);
  q.restore();
  assert.equal(r.delivered, false);
  assert.ok(q.errors.some((e) => e.includes('lead_not_delivered')));
});

test('a hanging DB times out without holding the others', async () => {
  const q = quiet();
  const started = Date.now();
  const r = await fanOut('t', 'L7', [ok('email'), hang('db', 80)]);
  q.restore();
  assert.ok(Date.now() - started < 1000);
  assert.equal(r.delivered, true);
  assert.match(r.outcomes.db.reason ?? '', /timed out/);
});

test('every channel hangs: all time out, not delivered', async () => {
  const q = quiet();
  const r = await fanOut('t', 'L8', [hang('email'), hang('telegram'), hang('db')]);
  q.restore();
  assert.equal(r.delivered, false);
});

test('partial env: unconfigured channels are skipped, not failed', async () => {
  const r = await fanOut('t', 'L9', [off('email'), ok('telegram'), off('db')]);
  assert.equal(r.delivered, true);
  assert.equal(r.outcomes.email.status, 'skipped');
  assert.equal(r.outcomes.db.status, 'skipped');
});

test('no channel configured: not delivered', async () => {
  const q = quiet();
  const r = await fanOut('t', 'L10', [off('email'), off('telegram'), off('db')]);
  q.restore();
  assert.equal(r.delivered, false);
});

test('a channel that throws synchronously is contained', async () => {
  const sync: Channel = { name: 'x', durable: true, configured: true, timeoutMs: 100, run: () => { throw new Error('sync'); } };
  const o = await runChannel(sync);
  assert.equal(o.status, 'failed');
});

test('warning line names failures only', () => {
  const line = warningLine({ email: { status: 'sent', ms: 1 }, db: { status: 'failed', reason: 'quota', ms: 1 }, telegram: { status: 'skipped', ms: 0 } }, { db: 'DB save' });
  assert.equal(line, 'DB save failed (quota)');
});

test('sendWarning goes through the first working channel, once', async () => {
  const sent: string[] = [];
  const via = await sendWarning('L11', { telegram: { status: 'sent', ms: 1 }, email: { status: 'sent', ms: 1 }, db: { status: 'failed', reason: 'x', ms: 1 } }, { db: 'DB save' }, [
    ['telegram', async (t) => { sent.push(`tg:${t}`); return 'sent'; }],
    ['email', async (t) => { sent.push(`em:${t}`); return 'sent'; }],
  ]);
  assert.equal(via, 'telegram');
  assert.equal(sent.length, 1);
  assert.match(sent[0], /DB save failed/);
});

test('sendWarning does nothing when nothing failed', async () => {
  const via = await sendWarning('L12', { email: { status: 'sent', ms: 1 } }, {}, [['email', async () => 'sent']]);
  assert.equal(via, null);
});

test('within() falls back on timeout and on rejection', async () => {
  assert.equal(await within(new Promise(() => {}), 20, 'fb'), 'fb');
  assert.equal(await within(Promise.reject(new Error('x')), 20, 'fb'), 'fb');
  assert.equal(await within(Promise.resolve('v'), 20, 'fb'), 'v');
});

// ---------- providers (mocked fetch, no network) ----------

const signal = () => new AbortController().signal;
const respond = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('Resend: retries once on 503 then succeeds', async () => {
  let calls = 0;
  const f = (async () => (++calls === 1 ? respond(503) : respond(200, { id: 'x' }))) as unknown as typeof fetch;
  const r = await sendResend({ from: 'a@b.c', to: ['o@b.c'], subject: 's', text: 't' }, 'k', signal(), f);
  assert.equal(r.status, 'sent');
  assert.equal(calls, 2);
});

test('Resend: retries once on a network error', async () => {
  let calls = 0;
  const f = (async () => { if (++calls === 1) throw new TypeError('fetch failed'); return respond(200); }) as unknown as typeof fetch;
  assert.equal((await sendResend({ from: 'a@b.c', to: ['o@b.c'], subject: 's', text: 't' }, 'k', signal(), f)).status, 'sent');
});

test('Resend: 403 is not retried and the reason is reported', async () => {
  let calls = 0;
  const f = (async () => { calls++; return respond(403, { name: 'validation_error', message: 'The domain is not verified' }); }) as unknown as typeof fetch;
  const r = await sendResend({ from: 'a@b.c', to: ['o@b.c'], subject: 's', text: 't' }, 'k', signal(), f);
  assert.equal(r.status, 'failed');
  assert.equal(calls, 1);
  assert.match(r.reason ?? '', /403.*not verified/);
});

test('Resend: two failures give up after one retry', async () => {
  let calls = 0;
  const f = (async () => { calls++; return respond(500); }) as unknown as typeof fetch;
  assert.equal((await sendResend({ from: 'a@b.c', to: ['o@b.c'], subject: 's', text: 't' }, 'k', signal(), f)).status, 'failed');
  assert.equal(calls, 2);
});

test('Telegram: long message is split under the limit and all parts are sent', async () => {
  const bodies: string[] = [];
  const f = (async (_u: string, init: RequestInit) => { bodies.push(JSON.parse(String(init.body)).text); return respond(200, { ok: true }); }) as unknown as typeof fetch;
  const long = Array.from({ length: 400 }, (_, i) => `Line ${i}: ${'x'.repeat(40)}`).join('\n');
  const r = await sendTelegram(long, { token: '1:abc', chatId: '9' }, signal(), f);
  assert.equal(r.status, 'sent');
  assert.ok(bodies.length > 1);
  for (const b of bodies) assert.ok(b.length <= TELEGRAM_LIMIT);
  assert.ok(bodies.join('').includes('Line 399'));
});

test('Telegram: one unbroken 10k line is hard-split', () => {
  const parts = splitForTelegram('y'.repeat(10000));
  assert.ok(parts.length >= 3);
  for (const p of parts) assert.ok(p.length <= TELEGRAM_LIMIT);
});

test('Telegram: failure reason never contains the bot token', async () => {
  const f = (async () => { throw new Error('connect to https://api.telegram.org/bot123:SECRETtoken/sendMessage failed'); }) as unknown as typeof fetch;
  const r = await sendTelegram('hi', { token: '123:SECRETtoken', chatId: '9' }, signal(), f);
  assert.equal(r.status, 'failed');
  assert.doesNotMatch(r.reason ?? '', /SECRET/);
});

test('env: missing values switch off only their channel; health is booleans only', () => {
  const env = { RESEND_API_KEY: 're_secret', ENQUIRY_EMAIL_TO: 'a@b.c, d@e.f', TELEGRAM_BOT_TOKEN: 't', DATABASE_URL: 'postgres://secret' };
  const c = leadEnv(env);
  assert.equal(c.email, null); // no sender
  assert.equal(c.telegram, null); // no chat id
  assert.equal(c.db, true);
  const h = JSON.stringify(leadHealth(env));
  assert.doesNotMatch(h, /secret|re_/);
  assert.deepEqual(leadEnv({ ...env, ENQUIRY_EMAIL_FROM: 'x@y.z' }).email?.to, ['a@b.c', 'd@e.f']);
});
