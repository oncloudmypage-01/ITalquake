/* Rete neurale: la simulazione dei futuri non deve "esplodere" e deve rispettare la stima */
const { test } = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').replace(/\r/g, '');
const prendi = n => { const i = html.indexOf(`\nfunction ${n}(`); assert.ok(i > 0, n); return html.slice(i, n === '_nnRng' ? html.indexOf('\nfunction ', i + 5) : html.indexOf('\n}\n', i) + 3); };
const { _nnSimulate, _nnBigB } = new Function(['_nnRng', '_nnSimulate', '_nnBigB'].map(prendi).join('') + 'return{_nnSimulate,_nnBigB}')();
const parti = (bg, af, kE, H) => [{ fb: Array(H).fill(bg), fa: Array.from({ length: H }, (_, h) => af / (h + 1)), kE }];
test('durante una sequenza forte resta vicina alla stima', () => {
  const t = Date.now(), s = _nnSimulate(parti(2, 400, 3, 30), 30, 2, 1, 1.6, .4), E = s.fN.reduce((a, x) => a + x.mean, 0);
  assert.ok(s.totLo < E && s.totHi > E * .8 && s.totHi < E * 4, `${s.totLo}–${s.totHi} attorno a ${E}`); assert.ok(Date.now() - t < 2000);
});
test('in una zona tranquilla la fascia è sensata', () => {
  const s = _nnSimulate(parti(.5, 0, .05, 14), 14, 2, 1, 1.6, .4);
  assert.ok(s.totLo >= 1 && s.totLo < 7 && s.totLo <= 6 && s.totHi >= 9 && s.totHi <= 16, `${s.totLo}–${s.totHi}`); assert.ok(s.pBig > .01 && s.pBig < .2, 'pBig ' + s.pBig);
});
test('la quota di scosse forti viene dai conteggi veri', () => {
  const ev = Array.from({ length: 3000 }, (_, i) => ({ d: 9000, mag: i < 30 ? 4 : 2.3 }));
  assert.ok(Math.abs(_nnBigB({ zevs: ev, nd: 9001 }, 2) - 1) < .02); assert.strictEqual(_nnBigB({ zevs: [], nd: 10 }, 2), 1);
});
