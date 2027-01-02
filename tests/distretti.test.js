/* Distretti sismici: la griglia salvata nell'app contro punti dal distretto noto. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { cerca, nome } = require('../distretti.js');
const g = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'distretti.json'), 'utf8'));

/* nomi lunghi 28 lettere o più che sono interi davvero */
const NOMI_LUNGHI = ['Costa toscana settentrionale', 'Golfo di Napoli-Ischia-Capri', 'Monti della Meta-Le Mainarde'];

test('la griglia è completa', () => {
  assert.strictEqual(g.righe.length, 14 * g.n + 1);
  for (const r of g.righe) {
    let n = 0;
    for (let i = 0; i < r.length; i += 2) { assert.ok(g.nomi[r[i]] !== undefined); n += r[i + 1]; }
    assert.strictEqual(n, g.colonne);
  }
  assert.ok(g.nomi.length > 150, 'solo ' + g.nomi.length + ' distretti');
});

test('terremoti e luoghi noti cadono nel distretto giusto (risposte del servizio INGV)', () => {
  const casi = [
    [44.8955, 11.2635, 'Pianura padana emiliana'],   /* Emilia, 20 maggio 2012 */
    [40.821, 14.426, 'Vesuvio'], [41.5, 13.5, 'Valle Latina'], [38, 13.3, 'Zona Palermo'],
    [39.5, 15, 'Tirreno meridionale'], [36.8, 15.9, 'Mar Ionio'], [44, 16, 'Adriatico centro-settentrionale']
  ];
  for (const [la, lo, d] of casi) assert.strictEqual(cerca(g, la, lo).nome, d, la + ',' + lo);
});

test('all\'estero e fuori dalla griglia non c\'è distretto', () => {
  for (const [la, lo] of [[48, 11], [41, 7], [60, 10], [-10, 100]]) assert.strictEqual(cerca(g, la, lo).nome, '');
});

test('i nomi sono leggibili', () => {
  assert.strictEqual(nome("Canale_d'Otranto"), "Canale d'Otranto");
  assert.strictEqual(nome('Piana_di_S._Eufemia-Catanzar'), "Piana di Sant'Eufemia-Catanzaro");
  /* niente abbreviazioni ("sett."), apostrofi al posto degli accenti o nomi tagliati a 28 lettere */
  for (const n of g.nomi) { const b = nome(n); assert.ok(!/[_\\.(]|'$|'-/.test(b) && !(n.length >= 28 && b === n.replace(/_/g, ' ') && !NOMI_LUNGHI.includes(b)), n); }
});
