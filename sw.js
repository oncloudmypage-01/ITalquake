/* Service worker di ITalquake: notifiche push, uso offline, aggiornamenti.

   Il clic sulle notifiche va gestito PRIMA di caricare Firebase: la sua libreria ha un
   proprio gestore che si limita a portare l'app in primo piano, senza aprire la sezione. */
self.addEventListener('notificationclick', e => {
  e.stopImmediatePropagation();
  e.notification.close();
  const d = e.notification.data || {}, fcm = d.FCM_MSG || {};
  const link = (fcm.fcmOptions && fcm.fcmOptions.link) || (fcm.data && fcm.data.url) || d.url || './';
  let url = new URL(link, self.registration.scope);
  /* si apre sempre questa installazione dell'app, anche se il server indica un altro indirizzo */
  if (url.origin !== self.location.origin) url = new URL('./' + url.hash, self.registration.scope);
  const sec = decodeURIComponent(url.hash.slice(1));
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const w = ws.find(c => c.url.startsWith(self.registration.scope) && 'focus' in c);
    if (!w) return clients.openWindow(url.href);
    if (sec) w.postMessage({ type: 'itq-nav', sec });
    return w.focus();
  }));
});

/* Le notifiche push le mostra la libreria di Firebase: qui non se ne creano altre,
   altrimenti lo stesso avviso comparirebbe due volte. */
try {
  importScripts('./lib/firebase-10.12.2/firebase-app-compat.js', './lib/firebase-10.12.2/firebase-messaging-compat.js');
  firebase.initializeApp({
    apiKey:            "AIzaSyBRpSLDgJmiOVEhQQoqBlJ8yDYq2WDawww",
    authDomain:        "italquake.firebaseapp.com",
    projectId:         "italquake",
    storageBucket:     "italquake.firebasestorage.app",
    messagingSenderId: "456621086487",
    appId:             "1:456621086487:web:1df98fb06d9e4bada20952"
  });
  firebase.messaging();
} catch (e) { /* browser senza notifiche push: il resto funziona lo stesso */ }

/* Aumenta il numero a ogni nuova versione pubblicata: è così che i dispositivi
   si accorgono dell'aggiornamento e mostrano "Nuova versione disponibile". */
const CACHE = 'italquake-v58';
/* Schede e immagini DISS: cache separata che sopravvive agli aggiornamenti */
const DISS_CACHE = 'italquake-diss';

/* Senza questi l'app non parte: se uno manca, l'aggiornamento non viene installato */
const PRECACHE = [
  './index.html', './miniseed.js', './rombo.js', './distretti.js', './esplora.js', './esplora.css', './manifest.json',
  './lib/leaflet-1.9.4/leaflet.js', './lib/leaflet-1.9.4/leaflet.css',
  './lib/font/inter.css', './lib/font/inter-latin.woff2',
  './lib/firebase-10.12.2/firebase-app-compat.js', './lib/firebase-10.12.2/firebase-auth-compat.js',
  './lib/firebase-10.12.2/firebase-firestore-compat.js', './lib/firebase-10.12.2/firebase-messaging-compat.js',
  './nestore/nestore-core.js'
];
/* Utili offline, ma non indispensabili */
const EXTRA = [
  './rilevatore.js', './comuni.json', './distretti.json', './cpti.json', './sorgenti.json', './nestore/model_italia.json', './diss/diss.json', './diss/meta.json',
  './lib/font/inter-latin-ext.woff2', './lib/leaflet-1.9.4/images/layers.png', './lib/leaflet-1.9.4/images/layers-2x.png',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png', './icon.svg', './favicon-32.png'
];

/* cache:'reload' scarica dal server saltando la copia del browser, che potrebbe essere vecchia */
async function store(c, url) {
  const r = await fetch(url, { cache: 'reload' });
  if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
  await c.put(url, r);
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(PRECACHE.map(u => store(c, u)));
  await Promise.allSettled(EXTRA.map(u => store(c, u)));
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const ks = await caches.keys();
  await Promise.all(ks.filter(k => k.startsWith('italquake-') && k !== CACHE && k !== DISS_CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
/* L'app invia questo messaggio quando l'utente tocca "Aggiorna" nel banner */
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

/* Con una rete lentissima non si resta davanti a una pagina bianca */
const PAGE_TIMEOUT = 5000;
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   /* INGV, mappe, ecc. sempre in rete */
  if (url.pathname.startsWith('/__/')) return;                                /* accesso con Google (Firebase) */
  if (req.mode === 'navigate') { e.respondWith(page(e)); return; }
  e.respondWith(url.pathname.includes('/lib/') ? cacheFirst(req) : netFirst(e, req));
});
const isApp = u => { const p = new URL(u).pathname, base = new URL(self.registration.scope).pathname; return p === base || p === base + 'index.html'; };
async function page(e) {
  const req = e.request;
  if (!isApp(req.url)) return fetch(req);
  const saved = await caches.match('./index.html', { cacheName: CACHE });
  /* no-cache = chiedi al server se è cambiata, invece di fidarsi della copia del browser */
  const net = fetch('./index.html', { cache: 'no-cache' }).then(async r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const copy = r.clone(); const c = await caches.open(CACHE); await c.put('./index.html', copy);
    return r;
  });
  if (!saved) return net;
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net.catch(() => saved), new Promise(r => setTimeout(() => r(saved), PAGE_TIMEOUT))]);
}
/* Le librerie hanno la versione nel percorso: non cambiano mai */
async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) { const c = await caches.open(CACHE); await c.put(req, r.clone()); }
  return r;
}
async function netFirst(e, req) {
  try {
    const r = await fetch(req, { cache: 'no-cache' });
    if (r.ok && r.status === 200) {
      const copy = r.clone();
      e.waitUntil(caches.open(req.url.includes('/diss/') ? DISS_CACHE : CACHE).then(c => c.put(req, copy)).catch(() => {}));
    } else if (r.status >= 500) {
      return (await caches.match(req)) || r;
    }
    return r;
  } catch (err) {
    return (await caches.match(req)) || Response.error();
  }
}
