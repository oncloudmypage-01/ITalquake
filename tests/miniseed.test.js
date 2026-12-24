'use strict';
/* Registrazioni vere dell'INGV (CC BY 4.0): Campi Flegrei, 23 dicembre 2026. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../miniseed.js');

const leggi = f => { const b = fs.readFileSync(path.join(__dirname, 'dati', f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const LUNG = 512;
for (const [f, enc] of [['steim1.mseed', 10], ['steim2.mseed', 11]]) test(`${f}: ogni blocco finisce con il valore dichiarato`, () => {
  const ab = leggi(f), dv = new DataView(ab); let n = 0, tot = 0;
  for (let o = 0; o + LUNG <= ab.byteLength; o += LUNG, n++) {
    assert.equal(dv.getUint8(o + dv.getUint16(o + 46) + 4), enc);
    const r = M.parse(ab.slice(o, o + LUNG)), p = o + dv.getUint16(o + 44);
    assert.equal(r.samples.length, dv.getUint16(o + 30)); tot += r.samples.length;
    assert.equal(r.samples[0], dv.getInt32(p + 4)); assert.equal(r.samples.at(-1), dv.getInt32(p + 8));
  }
  assert.ok(n > 2); assert.equal(M.parse(ab).samples.length, tot); assert.equal(M.parse(ab).buchiSec, 0);
});
test('se manca un blocco gli orari di quelli dopo restano giusti', () => {
  const ab = leggi('steim1.mseed'), intero = M.parse(ab), u = new Uint8Array(ab), senza = new Uint8Array(u.length - LUNG);
  senza.set(u.subarray(0, LUNG)); senza.set(u.subarray(LUNG * 2), LUNG);
  const r = M.parse(senza.buffer);
  assert.equal(r.samples.length, intero.samples.length); assert.equal(r.samples.at(-1), intero.samples.at(-1)); assert.ok(r.buchiSec > 0);
});
