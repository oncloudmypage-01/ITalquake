/* Il rombo ricavato da due registrazioni vere del terremoto di Amatrice (24 agosto 2016):
   MMO1 a 24 km dall'epicentro e ATLO a 96 km. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Rombo = require('../rombo.js');
const MS = require('../miniseed.js');

const ORA = Date.parse('2016-08-24T01:36:32Z'), PROF = 8.1;
function leggi(sta, scala, km) {
  const b = fs.readFileSync(path.join(__dirname, 'dati', 'amatrice', sta + '.mseed'));
  const t = MS.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), R = Math.hypot(km, PROF), off = (ORA - t.startMs) / 1000;
  return { v: Rombo.velocita(t.samples, t.sampleRate, scala, true), sr: t.sampleRate, tP: R / 6 + off, tS: R / 3.5 + off };
}
const vicina = leggi('MMO1', 192455, 23.6), lontana = leggi('ATLO', 321498, 96.2);
const v = Rombo.crea(vicina), l = Rombo.crea(lontana);
const quota = (a, f1, f2) => {   /* energia tra due frequenze, sul totale */
  const F = f => { let s = 0, c = 0; for (let i = 0; i < a.length; i += 8) { const w = 2 * Math.PI * f * i / Rombo.HZ; c += a[i] * Math.cos(w); s += a[i] * Math.sin(w); } return s * s + c * c; };
  let in_ = 0, tot = 0; for (let f = 20; f < 600; f += 3.7) { const e = F(f); tot += e; if (f >= f1 && f < f2) in_ += e; } return in_ / tot;
};

test('vicino è molto più forte che lontano, e all\'epicentro ancora di più', () => {
  const e = Rombo.crea({ ...vicina, da: { R0: Math.hypot(23.6, PROF), R1: PROF, tS1: 1 } });
  assert.ok(v.forza > l.forza + 20, `${v.forza} contro ${l.forza}`);
  assert.ok(e.forza > v.forza + 8, `${e.forza} contro ${v.forza}`);
  assert.ok(v.picco > 2 * l.picco);
});
test('dura quanto raccontato: una decina di secondi o più', () => {
  for (const o of [v, l]) assert.ok(o.durata > 8 && o.durata < 45, String(o.durata));
  assert.ok(Math.abs(v.audio.length / Rombo.HZ - v.durata) < 5);
});
test('lontano è più cupo', () => assert.ok(quota(v.audio, 120, 600) > 2 * quota(l.audio, 120, 600)));
test('l\'audio è pulito: niente valori sbagliati, niente distorsione da volume', () => {
  for (const o of [v, l]) for (const x of o.audio) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1);
});
test('senza scossa non c\'è suono', () => {
  const n = new Float64Array(6000); let s = 7; for (let i = 0; i < n.length; i++) { s = (s * 16807) % 2147483647; n[i] = (s / 2147483647 - .5) * 1e-7; }
  assert.strictEqual(Rombo.crea({ v: n, sr: 100, tP: 15, tS: 20 }).audio, null);
});
test('lo stesso tracciato dà sempre lo stesso suono', () => assert.deepStrictEqual(Rombo.crea(vicina).audio.slice(5000, 5100), v.audio.slice(5000, 5100)));
