'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../functions/logica');

const ev = { id: '1', time: '2026-07-01T10:00:00Z', lat: 43.0, lon: 12.6, depth: 9, mag: 3.4, place: '3 km E Foligno (PG)' };
const casa = { userLat: 43.11, userLon: 12.39 }; // Perugia

test('filtri: magnitudo, provincia, distanza, profondità', () => {
  assert.equal(L.userMatchesEvent({ minMag: 3 }, ev), true);
  assert.equal(L.userMatchesEvent({ minMag: 3.5 }, ev), false);
  assert.equal(L.userMatchesEvent({ minMag: 3, province: 'BN' }, ev), false);
  assert.equal(L.userMatchesEvent({ minMag: 3, province: 'PG' }, ev), true);
  assert.equal(L.userMatchesEvent({ ...casa, minMag: 3, maxDist: 10 }, ev), false);
  assert.equal(L.userMatchesEvent({ ...casa, minMag: 3, maxDist: 50 }, ev), true);
  assert.equal(L.userMatchesEvent({ minMag: 3, maxDepth: 5 }, ev), false);
});
test('"lo sento a casa" vale anche sotto la magnitudo minima', () => {
  assert.equal(L.userMatchesEvent({ ...casa, minMag: 5, feltLevel: 3 }, ev), true);
  assert.equal(L.userMatchesEvent({ userLat: 37.5, userLon: 15, minMag: 5, feltLevel: 3 }, ev), false);
});
test('province riconosciute anche con nomi doppi', () => {
  assert.equal(L.findProvince('Perugia').sigla, 'PG');
  assert.equal(L.findProvince('REGGIO NELL\'EMILIA').sigla, 'RE');
  assert.equal(L.findProvince('Reggio di Calabria').sigla, 'RC');
  assert.equal(L.findProvince('Forlì-Cesena').sigla, 'FC');
  assert.equal(L.findProvince('L\'Aquila').sigla, 'AQ');
  assert.equal(L.findProvince('Mar Tirreno'), null);
});
test('stima provvisoria: rispetta i filtri', () => {
  const it = { mag_min: '3.0', mag_max: '3.5', region: 'Perugia' };
  assert.equal(L.userMatchesStima({ minMag: 3 }, it), true);
  assert.equal(L.userMatchesStima({ minMag: 4 }, it), false);
  assert.equal(L.userMatchesStima({ minMag: 3, province: 'BN' }, it), false);
  assert.equal(L.userMatchesStima({ minMag: 3, userLat: 37.5, userLon: 15, maxDist: 100 }, it), false);
  assert.equal(L.userMatchesStima({ minMag: 3, userLat: 37.5, userLon: 15, maxDist: 100 }, { ...it, region: 'Mar Ionio' }), true);
});
test('il dato rivisto si aggancia alla stima giusta', () => {
  const t = Date.parse(ev.time);
  const s = [{ key: 'a', otMs: t + 20000, region: 'Perugia' }, { key: 'b', otMs: t + 5000, region: 'Catania' }, { key: 'c', otMs: t - 600000, region: 'Perugia' }];
  assert.equal(L.matchStima(ev, s).key, 'a');
  assert.equal(L.matchStima(ev, s.slice(1)), null);
});
test('orari italiani, ora legale e solare', () => {
  assert.equal(L.provMsIt({ date_it: '2026-07-01', time_it: '12:00:00' }), Date.UTC(2026, 6, 1, 10));
  assert.equal(L.provMsIt({ date_it: '01/12/2026', time_it: '12:00' }), Date.UTC(2026, 11, 1, 11));
  assert.match(L.testoTerremoto(ev, casa, true).body, /Ore 12:00/);
  assert.equal(L.testoTerremoto(ev, {}, true).title, 'Dato rivisto: terremoto M3,4');
});
test('stima: chiave stabile, risposte sbagliate segnalate', () => {
  const a = { ot: '2026-07-01 10:00:00', mag_min: 3, mag_max: 3.5 };
  assert.equal(L.stimaKey(a), L.stimaKey({ ...a, mag_max: 3.8 }));
  assert.throws(() => L.parseStimaProvvisoria('<html>'));
  assert.deepEqual(L.parseStimaProvvisoria('{"data":[]}'), { active: false, items: [] });
});
test('formato testo INGV', () => {
  const t = '#EventID|Time|...\n9|2026-07-01T10:00:00.12|43|12.6|9|a|b|c|d|ML|3.4|x|3 km E Foligno (PG)\n';
  const [e] = L.parseEqText(t);
  assert.equal(e.mag, 3.4); assert.equal(e.time, '2026-07-01T10:00:00.12Z'); assert.equal(e.place, '3 km E Foligno (PG)');
  assert.deepEqual(L.parseEqText(''), []);
});
test('province delle scosse in mare e sui vulcani', () => {
  assert.deepEqual(L.evProvinces('Costa Calabra sud-occidentale (Catanzaro, Vibo Valentia, Reggio di Calabria)'), ['CZ', 'VV', 'RC']);
  assert.deepEqual(L.evProvinces('Costa Marchigiana Pesarese (Pesaro-Urbino)'), ['PU']);
  assert.deepEqual(L.evProvinces('Campi Flegrei'), ['NA']);
  assert.deepEqual(L.evProvinces('Tirreno Meridionale [Mare]'), []);
});
