/* Riconoscitore di scosse: confronto con l'originale in PyTorch e prova su una scossa vera
   (Pescosolido, 20 marzo 2025, magnitudo 3,0). */
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const R = require('../rilevatore.js'), MS = require('../miniseed.js');
const ab = f => { const b = fs.readFileSync(path.join(__dirname, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const pesi = R.leggiPesi(ab('../lib/phasenet-instance-2/pesi.bin'));
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111.19, (a.lon - b.lon) * 111.19 * Math.cos(a.lat * Math.PI / 180));

test('la rete dà gli stessi valori di PyTorch', () => {
  const d = new Float32Array(ab('dati/phasenet.f32')), n = 3 * R.N, y = R.rete(pesi, d.subarray(0, n)); let max = 0;
  for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(y[i] - d[n + i]));
  assert.ok(max < .005, 'differenza ' + max);
});
test('i tempi di viaggio crescono con la distanza', () => {
  assert.ok(Math.abs(R.tempo(10, 0, false) - 2) < .01);
  for (let d = 5; d < 300; d += 5) assert.ok(R.tempo(10, d, false) > R.tempo(10, d - 5, false));
});
test('trova, localizza e misura una scossa vera', () => {
  const v = JSON.parse(fs.readFileSync(path.join(__dirname, 'dati/scossa/scossa.json'), 'utf8')), arr = [], dati = [];
  v.stazioni.forEach((s, i) => {
    const c = R.componenti(MS.parseTutti(ab(`dati/scossa/${s.cod}.mseed`)), v.da, v.a); assert.ok(c, s.cod);
    assert.ok(c.canali.every(Boolean), 'tre componenti');
    dati.push({ zne: c.zne, scala: c.canali.map(k => s.ch[c.loc + '.' + k][0]) });
    const p = R.probabilita(pesi, c.zne);
    R.picchi(p.P, .25).forEach(q => arr.push({ s: i, S: false, t: q.i / 100, p: q.p })); R.picchi(p.S, .25).forEach(q => arr.push({ s: i, S: true, t: q.i / 100, p: q.p }));
  });
  const ev = R.associa(arr, v.stazioni); assert.strictEqual(ev.length, 1);
  const e = ev[0], m = R.magnitudo(e, dati, v.stazioni), q = R.incertezza(e, v.stazioni);
  assert.ok(km(e, v) < 5, 'epicentro a ' + km(e, v)); assert.ok(Math.abs(v.da + e.t * 1000 - v.ora) < 1500, 'ora');
  assert.ok(Math.abs(m.ml - v.mag) < .4, 'magnitudo ' + m.ml); assert.ok(q.km < 15);
});
test('arrivi messi a caso non diventano una scossa', () => {
  let s = 7; const c = () => (s = s * 16807 % 2147483647) / 2147483647, sta = Array.from({ length: 12 }, () => ({ lat: 42 + c(), lon: 13 + c() })); let falsi = 0;
  for (let k = 0; k < 20; k++) falsi += R.associa(sta.map((_, i) => ({ s: i, S: c() < .4, t: c() * 140, p: .3 + c() * .4 })), sta).length;
  assert.ok(falsi <= 1, falsi + ' falsi allarmi su 20');
});
