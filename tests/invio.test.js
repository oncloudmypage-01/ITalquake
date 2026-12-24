'use strict';
/* Prova dell'intero giro delle notifiche con Firebase, INGV e orologio finti. */
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const { EventEmitter } = require('node:events');

const T0 = Date.UTC(2026, 6, 1, 10, 0, 0);
let clock = T0, ingv = '', stima = '{"data":[]}', sent = [], failNext = null, giri = 0, rompi = 0;
const store = {};
const coll = n => (store[n] = store[n] || {});
const union = (...v) => ({ __union: v });
const ts = () => ({ toMillis: () => clock, toDate: () => new Date(clock), valueOf: () => clock });
function put(c, id, data, merge) {
  const cur = merge ? { ...(coll(c)[id] || {}) } : {};
  for (const [k, v] of Object.entries(data)) cur[k] = v && v.__union ? [...new Set([...(cur[k] || []), ...v.__union])] : v;
  coll(c)[id] = cur;
}
const snap = (c, id) => ({ id, ref: { c, id }, exists: !!coll(c)[id], data: () => coll(c)[id] });
const ref = (c, id) => ({ c, id, get: async () => snap(c, id), set: async (d, o) => put(c, id, d, o && o.merge), update: async d => put(c, id, d, true) });
const ops = { '==': (a, b) => a === b, '<': (a, b) => a != null && +a < +b, '>=': (a, b) => a >= b };
const query = (c, f) => ({
  where: (k, op, v) => query(c, x => f(x) && ops[op](x[k], v)), limit: () => query(c, f),
  get: async () => { const docs = Object.keys(coll(c)).filter(id => f(coll(c)[id])).map(id => snap(c, id)); return { docs, empty: !docs.length, size: docs.length }; }
});
const firestore = () => ({
  collection: c => ({ doc: id => ref(c, id), ...query(c, () => true) }),
  runTransaction: async f => { return f({ get: async x => snap(x.c, x.id), set: (x, d) => put(x.c, x.id, d) }); },
  getAll: async (...r) => r.map(x => snap(x.c, x.id)),
  batch: () => { const d = []; return { delete: r => d.push(r), commit: async () => d.forEach(r => delete coll(r.c)[r.id]) }; }
});
firestore.FieldValue = { serverTimestamp: ts, arrayUnion: union };
const admin = {
  initializeApp() {}, firestore, auth: () => ({ verifyIdToken: async t => { if (t !== 'buono') throw new Error('no'); return { uid: 'u1' }; } }),
  messaging: () => ({ sendEach: async m => { if (++giri === rompi) throw new Error('rete'); return ({ responses: m.map(x => { if (failNext) { const code = failNext; failNext = null; return { success: false, error: { code } }; } sent.push(x); return { success: true }; }) }); } })
};
const fns = { pubsub: { schedule: () => ({ onRun: f => f }) }, https: { onRequest: f => f } };
const https = { get(url, cb) {
  const req = new EventEmitter(); req.setTimeout = () => {}; const res = new EventEmitter(); res.setEncoding = () => {};
  const body = url.includes('auto_hypocenter') ? stima : ingv; res.statusCode = body ? 200 : 204;
  setImmediate(() => { cb(res); if (body) res.emit('data', body); res.emit('end'); }); return req;
} };
const orig = Module._load;
Module._load = function (r, ...a) { return r === 'firebase-functions' ? fns : r === 'firebase-admin' ? admin : r === 'https' ? https : orig.call(this, r, ...a); };
const F = require('../functions/index.js');
Module._load = orig;
Date.now = () => clock;
const RealDate = Date;
global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(clock); } };
console.log = () => {}; console.error = () => {};

const line = (id, mag, min) => `${id}|${new RealDate(T0 + min * 60000).toISOString().slice(0, 19)}|43.0|12.6|9|a|b|c|d|ML|${mag}|x|3 km E Foligno (PG)`;
function reset() { giri = rompi = 0; for (const k in store) delete store[k]; sent = []; clock = T0; ingv = ''; stima = '{"data":[]}'; put('users', 'u1', { notifEnabled: true, fcmToken: 't1', minMag: 3 }); }

test('una scossa pubblicata dopo 25 minuti viene notificata, una volta sola', async () => {
  reset(); clock = T0 + 25 * 60000; ingv = line('77', 3.4, 0);
  await F.sendEarthquakeNotifications(); await F.sendEarthquakeNotifications();
  assert.equal(sent.length, 1);
  assert.match(sent[0].notification.title, /M3,4/);
  assert.match(sent[0].data.url, /#evento@77$/);
});
test('se l\'invio fallisce si riprova al giro dopo', async () => {
  reset(); ingv = line('78', 3.4, -5); failNext = 'messaging/internal-error';
  await F.sendEarthquakeNotifications(); assert.equal(sent.length, 0);
  await F.sendEarthquakeNotifications(); assert.equal(sent.length, 1);
});
test('un token scaduto viene tolto', async () => {
  reset(); ingv = line('79', 3.4, -5); failNext = 'messaging/registration-token-not-registered';
  await F.sendEarthquakeNotifications(); assert.equal(store.users.u1.fcmToken, null);
});
test('stima, poi dato rivisto con lo stesso tag, anche se sotto soglia', async () => {
  reset();
  stima = JSON.stringify({ data: [{ ot: '2026-07-01 10:00:00', mag_min: '2.8', mag_max: '3.3', region: 'Perugia', date_it: '2026-07-01', time_it: '12:00:00' }] });
  clock = T0 + 2 * 60000; await F.checkStimaProvvisoria(); await F.checkStimaProvvisoria();
  assert.equal(sent.length, 1);
  clock = T0 + 20 * 60000; ingv = line('80', 2.7, 0); await F.sendEarthquakeNotifications(); await F.sendEarthquakeNotifications();
  assert.equal(sent.length, 2);
  assert.equal(sent[0].webpush.notification.tag, sent[1].webpush.notification.tag);
  assert.match(sent[1].notification.title, /^Dato rivisto/);
});
test('notifiche di prova: serve l\'accesso, e si aspetta tra una e l\'altra', async () => {
  reset();
  const call = async tok => { let code = 200, out; const res = { set() {}, status(c) { code = c; return res; }, json(o) { out = o; return res; }, send() {} };
    await F.statoNotifiche({ method: 'POST', get: () => tok && 'Bearer ' + tok }, res); return { code, out }; };
  assert.equal((await call(null)).code, 401); assert.equal(sent.length, 0);
  assert.equal((await call('buono')).code, 200); assert.equal(sent.length, 1);
  assert.equal((await call('buono')).code, 429);
});
test('due giri partiti insieme mandano una notifica sola', async () => {
  reset(); ingv = line('81', 3.4, -5);
  await Promise.all([F.sendEarthquakeNotifications(), F.sendEarthquakeNotifications()]);
  assert.equal(sent.length, 1);
});
test('se il secondo gruppo non parte, il primo non viene avvisato di nuovo', async () => {
  reset(); delete store.users.u1; ingv = line('82', 3.4, -5); rompi = 2;
  for (let i = 0; i < 600; i++) put('users', 'x' + i, { notifEnabled: true, fcmToken: 'k' + i, minMag: 3 });
  await F.sendEarthquakeNotifications(); assert.equal(sent.length, 500);
  assert.equal(store.system.notifiche.sendError, 'rete');
  await F.sendEarthquakeNotifications(); assert.equal(sent.length, 600);
  assert.equal(new Set(sent.map(m => m.token)).size, 600);
});
test('un invio riuscito non nasconde quello fallito nello stesso giro', async () => {
  reset(); ingv = line('84', 3.6, -3) + '\n' + line('83', 3.4, -9); failNext = 'messaging/internal-error';
  await F.sendEarthquakeNotifications(); assert.equal(sent.length, 1);
  assert.equal(store.system.notifiche.sendError, 'messaging/internal-error');
  await F.sendEarthquakeNotifications(); assert.equal(sent.length, 2);
  assert.equal(store.system.notifiche.sendError, null);
});
test('la stima non arriva dopo il dato rivisto', async () => {
  reset(); ingv = line('85', 3.4, 0); clock = T0 + 8 * 60000; await F.sendEarthquakeNotifications(); assert.equal(sent.length, 1);
  stima = JSON.stringify({ data: [{ ot: '2026-07-01 10:00:00', mag_min: '3.2', mag_max: '3.7', region: 'Perugia', date_it: '2026-07-01', time_it: '12:00:00' }] });
  await F.checkStimaProvvisoria(); assert.equal(sent.length, 1);
});
