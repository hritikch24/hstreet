/** The "send it another way" message a visitor gets when no channel reached the office. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fallbackLinks, fallbackText, fieldsFrom } from '@/engine/lead-fallback';

const form = () => {
  const f = new FormData();
  f.set('jobType', 'repair');
  f.set('wants', 'quote');
  f.set('service', 'shutter-repair');
  f.set('place', 'B8 1AA');
  f.set('name', 'Sam Test');
  f.set('phone', '07700 900123');
  f.set('contactBy', 'whatsapp');
  f.set('message', 'Shutter stuck half open & will not lock');
  f.set('shop_website', '');
  return f;
};

test('the message carries every detail the visitor typed', () => {
  const text = fallbackText(fieldsFrom(form()), 2);
  for (const want of ['a repair', 'Job: Repair', 'Where: B8 1AA', 'Name: Sam Test', 'Phone: 07700 900123', 'Contact by: whatsapp', 'stuck half open', '2 photo(s)']) {
    assert.ok(text.includes(want), `missing ${want}`);
  }
  assert.ok(!text.includes('Email:'), 'empty fields are left out');
});

test('an install with no photos says so and has no photo line', () => {
  const f = form();
  f.set('jobType', 'install');
  const text = fallbackText(fieldsFrom(f));
  assert.ok(text.includes('a new installation'));
  assert.ok(!text.includes('photo'));
});

test('links are encoded and point at the confirmed number and inbox', () => {
  const text = fallbackText(fieldsFrom(form()));
  const links = fallbackLinks(text, '447376440039', 'office@example.test', 'Repair enquiry, B8 1AA');
  assert.ok(links.whatsapp.startsWith('https://wa.me/447376440039?text='));
  assert.equal(decodeURIComponent(links.whatsapp.split('?text=')[1]), text);
  assert.ok(links.email.startsWith('mailto:office@example.test?subject=Repair%20enquiry'));
  assert.ok(!links.whatsapp.includes(' ') && !links.whatsapp.includes('&will'));
});

test('very long fields are capped so the link stays usable', () => {
  const f = form();
  f.set('message', 'x'.repeat(5000));
  assert.ok(fieldsFrom(f).message!.length <= 1200);
});
