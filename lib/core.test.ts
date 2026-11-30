import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waLink, seasonActive, priceParts, toUsd, normalize, slugify } from './core.ts';

test('WhatsApp: número central y mensaje codificado con tildes, saltos y signos', () => {
  const url = waLink('Hola, vi «Gallo pinto» en el menú.\n¿Está disponible? #2 & más');
  assert.ok(url.startsWith('https://wa.me/50557673585?text='));
  const decoded = decodeURIComponent(url.split('text=')[1]);
  assert.equal(decoded, 'Hola, vi «Gallo pinto» en el menú.\n¿Está disponible? #2 & más');
  assert.ok(!url.includes(' ') && !url.includes('\n') && url.includes('%C3%BA') && url.includes('%26'));
});

test('Temporada navideña: 28/11/2026 a 06/01/2027 inclusive en America/Managua', () => {
  const s = { enabled: true, start: '2026-11-28', end: '2027-01-06' };
  assert.equal(seasonActive(s, new Date('2026-11-28T05:59:59Z')), false); // 27/11 23:59 Managua
  assert.equal(seasonActive(s, new Date('2026-11-28T06:00:00Z')), true);  // 28/11 00:00 Managua
  assert.equal(seasonActive(s, new Date('2027-01-07T05:59:59Z')), true);  // 06/01 23:59:59 Managua
  assert.equal(seasonActive(s, new Date('2027-01-07T06:00:00Z')), false); // 07/01 00:00 Managua
  assert.equal(seasonActive({ ...s, enabled: false }, new Date('2026-12-24T12:00:00Z')), false);
});

test('Precios: córdobas muestran USD aprox. y original; euro conserva su símbolo', () => {
  assert.deepEqual(priceParts(239, 'NIO', 36.6243), { main: 'US$6.53', approx: true, original: 'C$239' });
  assert.deepEqual(priceParts(35, 'USD', 36.6243), { main: 'US$35', approx: false, original: null });
  assert.equal(priceParts(20, 'EUR', 36.6243)?.main, '€20');
  assert.equal(priceParts(null, 'USD', 36.6), null);
  assert.equal(toUsd(20, 'EUR', 36.6), null);
});

test('Normalización y slugs', () => {
  assert.equal(normalize('Café Ñandú'), 'cafe nandu');
  assert.equal(slugify('  Hotel Playa Maderas & Café '), 'hotel-playa-maderas-cafe');
});

test('waLink manda al negocio solo si el número es válido', () => {
  assert.ok(waLink('hola', '50589996899').startsWith('https://wa.me/50589996899?text='));
  assert.ok(waLink('hola', '12ab').startsWith('https://wa.me/50557673585?text='));
  assert.ok(waLink('hola').startsWith('https://wa.me/50557673585?text='));
});
