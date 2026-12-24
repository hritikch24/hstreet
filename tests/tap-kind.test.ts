/** /api/beacon/tap stores call, WhatsApp and email taps, and nothing else. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tapKind } from '@/engine/tap-kind';

test('call, whatsapp and email are accepted as they are', () => {
  assert.equal(tapKind('call'), 'call');
  assert.equal(tapKind('whatsapp'), 'whatsapp');
  assert.equal(tapKind('email'), 'email');
});

test('anything else is ignored', () => {
  for (const bad of ['sms', 'Email', '', null, undefined, 1, {}, ['call']]) assert.equal(tapKind(bad), null);
});

test('stats keep callClicks to call and WhatsApp taps and count email taps apart', () => {
  const src = readFileSync(new URL('../engine/stats.ts', import.meta.url), 'utf8');
  const tapQueries = src.split('\n').filter((l) => l.includes('FROM phone_taps') && !l.includes('SELECT DISTINCT visit_id'));
  assert.ok(tapQueries.length >= 5);
  for (const l of tapQueries) assert.ok(l.includes("kind IN ('call','whatsapp')"), l.trim());
  assert.ok(src.includes("kind: 'email'") && src.includes('emailTaps,'));
});
