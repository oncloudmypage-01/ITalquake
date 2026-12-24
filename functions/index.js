'use strict';

const functions = require('firebase-functions');
const admin     = require('firebase-admin');
const https     = require('https');
const L         = require('./logica');

admin.initializeApp();

const db        = admin.firestore();
const messaging = admin.messaging();
const now_      = () => admin.firestore.FieldValue.serverTimestamp();

/* ── Costanti ── */
const APP_URL        = 'https://italquake.firebaseapp.com/';
const INGV_BASE      = 'https://webservices.ingv.it/fdsnws/event/1/query';
const INGV_STIMA     = 'https://terremoti.ingv.it/ws/string_for_auto_hypocenter/query';
/* L'INGV pubblica la localizzazione rivista anche mezz'ora dopo la scossa: con una finestra
   di pochi minuti le notifiche non partivano quasi mai. Chi è già stato avvisato non lo è di nuovo. */
const WINDOW_MINUTES = 120;
const MAX_EVENT_AGE  = 24;  // ore: dopo queste ore puliamo gli invii registrati

function fetchText(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, res => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode === 200) resolve(data);
        else if (res.statusCode === 204) resolve('');   /* nessun evento nel periodo */
        else reject(new Error('HTTP ' + res.statusCode));
      });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => { req.destroy(new Error('Timeout INGV')); });
  });
}

async function activeUsers() {
  const snap = await db.collection('users').where('notifEnabled', '==', true).get();
  return snap.docs.map(d => ({ uid: d.id, ...d.data() })).filter(u => u.fcmToken);
}

/* Stato del servizio, mostrato nella sezione Notifiche dell'app */
function saveStatus(data) {
  return db.collection('system').doc('notifiche').set(data, { merge: true })
    .catch(e => console.error('Stato non salvato:', e.message));
}

const BAD_TOKEN = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'];

/* Manda un messaggio a testa. Restituisce gli utenti "sistemati": avvisati, oppure con un
   token non più valido (che viene tolto). Gli altri si riprovano al giro dopo. */
async function sendTo(list) {
  const done = []; let ok = 0, lastError = null;
  for (let i = 0; i < list.length; i += 500) {
    const chunk = list.slice(i, i + 500);
    let res;
    /* se un gruppo non parte, chi è già stato avvisato resta comunque registrato */
    try { res = await messaging.sendEach(chunk.map(({ user, title, body, url, tag }) => ({
      token: user.fcmToken,
      notification: { title, body },
      data: { url },
      webpush: { notification: { icon: '/icon-192.png', tag }, fcmOptions: { link: url } }
    }))); } catch (e) { lastError = e.code || e.message; continue; }
    await Promise.all(res.responses.map(async (r, k) => {
      const { user } = chunk[k];
      if (r.success) { ok++; done.push(user.uid); return; }
      const code = r.error && r.error.code;
      lastError = code || 'errore sconosciuto';
      if (BAD_TOKEN.includes(code)) {
        done.push(user.uid);
        await db.collection('users').doc(user.uid).update({ fcmToken: null }).catch(() => {});
      }
    }));
  }
  console.log(`Invio: ${ok} riusciti su ${list.length}${lastError ? ' (' + lastError + ')' : ''}`);
  return { done, ok, lastError };
}

/* Un giro alla volta: Google può avviare due volte la stessa funzione, e due giri insieme
   manderebbero la stessa notifica due volte. Il permesso scade da solo se il giro si blocca. */
async function unoAllaVolta(nome, lavoro) {
  const ref = db.collection('system').doc('giro_' + nome);
  const mio = await db.runTransaction(async t => {
    const d = (await t.get(ref)).data();
    if (d && d.until > Date.now()) return false;
    t.set(ref, { until: Date.now() + 70000 });    /* le funzioni durano al massimo 60 secondi */
    return true;
  });
  if (!mio) { console.log('Giro già in corso:', nome); return null; }
  try { return await lavoro(); }
  finally { await ref.set({ until: 0 }).catch(() => {}); }
}

/* Esito di tutto il giro: un invio riuscito non nasconde quello fallito */
function saveEsito(ultimo, errore) {
  if (!ultimo && !errore) return null;
  return saveStatus({
    ...(ultimo ? { lastSentAt: now_(), lastSentText: ultimo } : {}),
    ...(errore ? { sendErrorAt: now_(), sendError: errore } : { sendError: null })
  });
}

async function cleanOld(col) {
  const cutoff = new Date(Date.now() - MAX_EVENT_AGE * 3600 * 1000);
  const old = await db.collection(col).where('sentAt', '<', cutoff).limit(200).get();
  if (old.empty) return;
  const batch = db.batch();
  old.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
}

/* ================================================================
   TERREMOTI LOCALIZZATI — ogni 2 minuti
================================================================ */
exports.sendEarthquakeNotifications = functions.pubsub
  .schedule('every 2 minutes')
  .onRun(() => unoAllaVolta('terremoti', async () => {
    const now = new Date();
    const fmt = d => d.toISOString().slice(0, 19);
    const url = `${INGV_BASE}?format=text&starttime=${fmt(new Date(now - WINDOW_MINUTES * 60000))}&endtime=${fmt(now)}` +
      '&orderby=time&minmagnitude=0&minlat=33&maxlat=49&minlon=4&maxlon=21&limit=1000';

    let events;
    try {
      events = L.parseEqText(await fetchText(url));
    } catch (e) {
      console.error('Errore INGV fetch:', e.message);
      await saveStatus({ quakeErrorAt: now_(), quakeError: e.message });
      return null;
    }
    await saveStatus({ quakeOkAt: now_(), quakeCount: events.length });
    if (!events.length) return null;

    const users = await activeUsers();
    if (!users.length) return null;

    /* stime provvisorie già mandate: la notifica rivista le sostituisce (stesso "tag") */
    const stimeSnap = await db.collection('stimeInviate')
      .where('otMs', '>=', now.getTime() - (WINDOW_MINUTES + 5) * 60000).get();
    const stime = stimeSnap.docs.map(d => ({ key: d.id, ...d.data() }));

    const todo = [];
    for (const ev of events) {
      const st = L.matchStima(ev, stime);
      const had = new Set(st ? st.uids || [] : []);
      /* chi ha ricevuto la stima riceve sempre anche il dato rivisto */
      const to = users.filter(u => had.has(u.uid) || L.userMatchesEvent(u, ev));
      if (to.length) todo.push({ ev, st, had, to });
    }
    if (!todo.length) return null;

    /* si leggono solo gli eventi che interessano a qualcuno */
    const sentRef = db.collection('sentEvents');
    const sent = await db.getAll(...todo.map(t => sentRef.doc(t.ev.id)));

    let ultimo = null, errore = null;
    /* dal più vecchio al più recente, così l'ultimo arrivato resta in cima */
    for (let i = todo.length - 1; i >= 0; i--) {
      const { ev, st, had, to } = todo[i];
      const prev = sent[i].exists ? sent[i].data() : null;
      if (prev && !Array.isArray(prev.uids)) continue;    /* registrato dalla versione precedente */
      const already = new Set(prev ? prev.uids : []);
      const list = to.filter(u => !already.has(u.uid)).map(user => ({
        user, ...L.testoTerremoto(ev, user, had.has(user.uid)),
        url: `${APP_URL}#evento@${encodeURIComponent(ev.id)}`,
        tag: had.has(user.uid) ? 'stima_' + st.key : 'ev_' + ev.id
      }));
      if (!list.length) continue;
      try {
        const r = await sendTo(list);
        if (r.done.length) {
          await sentRef.doc(ev.id).set({
            sentAt: now_(), otMs: Date.parse(ev.time), lat: ev.lat, lon: ev.lon, mag: ev.mag, place: ev.place, uids: admin.firestore.FieldValue.arrayUnion(...r.done)
          }, { merge: true });
        }
        if (r.ok) ultimo = `M${ev.mag.toFixed(1)} · ${ev.place}`;
        if (r.lastError) errore = r.lastError;
      } catch (e) {
        console.error(`Invio non riuscito per ${ev.id}:`, e.message);
        errore = e.message;
      }
    }
    await saveEsito(ultimo, errore);

    await cleanOld('sentEvents');
    return null;
  }));

/* ================================================================
   STIMA PROVVISORIA — dicitura pubblicata DA INGV, non calcolata da noi.
   È la stessa che terremoti.ingv.it mostra in cima alla lista nei primi minuti
   dopo un terremoto. Il servizio non ha CORS, quindi lo leggiamo qui e lo
   esponiamo alla webapp (endpoint HTTP) e come notifica push.
================================================================ */
exports.checkStimaProvvisoria = functions.pubsub
  .schedule('every 2 minutes')
  .onRun(() => unoAllaVolta('stima', async () => {
    let result;
    try {
      result = L.parseStimaProvvisoria(await fetchText(INGV_STIMA));
    } catch (e) {
      console.error('Errore lettura stima provvisoria INGV:', e.message);
      await saveStatus({ stimaErrorAt: now_(), stimaError: e.message });
      return null;
    }
    await db.collection('system').doc('stimaProvvisoria').set({ ...result, updatedAt: now_() });
    await saveStatus({ stimaOkAt: now_() });
    if (!result.active) return null;

    const col = db.collection('stimeInviate');
    let users = null, ultimo = null, errore = null;
    for (const it of result.items) {
      const key = L.stimaKey(it), ref = col.doc(key);
      const prev = await ref.get();
      const already = new Set(prev.exists ? prev.data().uids || [] : []);
      users = users || await activeUsers();
      const otMs = L.provMsIt(it);
      let to = users.filter(u => !already.has(u.uid) && L.userMatchesStima(u, it));
      if (to.length && !isNaN(otMs)) {
        /* chi ha già ricevuto il dato rivisto non ha più bisogno della stima */
        const visti = await db.collection('sentEvents').where('otMs', '>=', otMs - 90000).get();
        for (const d of visti.docs.map(x => x.data())) {
          if (!L.matchStima({ time: new Date(d.otMs).toISOString(), lat: d.lat, lon: d.lon }, [{ otMs, region: it.region }])) continue;
          to = to.filter(u => !(d.uids || []).includes(u.uid));
        }
      }
      if (!to.length) continue;

      /* il tocco apre la diretta di GlobalQuake Italia al momento della scossa */
      const url = `${APP_URL}#monitor${isNaN(otMs) ? '' : '@' + otMs}`;
      try {
        const r = await sendTo(to.map(user => ({ user, ...L.testoStima(it), url, tag: 'stima_' + key })));
        if (r.done.length) {
          await ref.set({
            sentAt: now_(), otMs: isNaN(otMs) ? Date.now() : otMs, region: it.region || null,
            uids: admin.firestore.FieldValue.arrayUnion(...r.done)
          }, { merge: true });
        }
        if (r.ok) ultimo = `Stima provvisoria · ${it.region || 'zona non indicata'}`;
        if (r.lastError) errore = r.lastError;
      } catch (e) {
        console.error('Errore invio stima provvisoria:', e.message);
        errore = e.message;
      }
    }
    await saveEsito(ultimo, errore);
    await cleanOld('stimeInviate');
    return null;
  }));

const iso = t => (t && t.toDate ? t.toDate().toISOString() : null);

/* Ultimo stato noto della stima provvisoria, con CORS aperto perché è un nostro endpoint */
exports.getStimaProvvisoria = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  try {
    const doc = await db.collection('system').doc('stimaProvvisoria').get();
    if (!doc.exists) return res.json({ active: false, items: [] });
    const d = doc.data();
    return res.json({
      active: !!d.active, items: d.items || [], prov: d.prov || null, mag: d.mag || null,
      ora: d.ora || null, raw: d.raw || null, updatedAt: iso(d.updatedAt)
    });
  } catch (e) {
    return res.status(500).json({ active: false, error: e.message });
  }
});

/* ================================================================
   STATO E PROVA DELLE NOTIFICHE — usato dalla sezione Notifiche.
   GET: ultimo controllo e ultimo invio. POST (con l'accesso fatto): manda una
   notifica di prova solo al dispositivo di chi la chiede.
================================================================ */
exports.statoNotifiche = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'GET, POST');
    res.set('Access-Control-Allow-Headers', 'Authorization');
    return res.status(204).send('');
  }
  try {
    if (req.method === 'GET') {
      const d = (await db.collection('system').doc('notifiche').get()).data() || {};
      return res.json({
        quakeOkAt: iso(d.quakeOkAt), quakeErrorAt: iso(d.quakeErrorAt), quakeError: d.quakeError || null,
        stimaOkAt: iso(d.stimaOkAt), lastSentAt: iso(d.lastSentAt), lastSentText: d.lastSentText || null,
        sendErrorAt: iso(d.sendErrorAt), sendError: d.sendError || null
      });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'metodo non previsto' });

    const m = /^Bearer (.+)$/.exec(req.get('Authorization') || '');
    let uid;
    try { uid = (await admin.auth().verifyIdToken(m ? m[1] : '')).uid; }
    catch (e) { return res.status(401).json({ error: 'Devi prima accedere con Google.' }); }

    const ref = db.collection('users').doc(uid);
    const user = (await ref.get()).data();
    if (!user || !user.fcmToken) return res.status(400).json({ error: 'Questo account non ha ancora un dispositivo registrato: attiva le notifiche con app chiusa.' });
    if (user.lastTestAt && Date.now() - user.lastTestAt.toMillis() < 15000) return res.status(429).json({ error: 'Aspetta qualche secondo prima di riprovare.' });
    await ref.update({ lastTestAt: now_() });
    const r = await sendTo([{
      user: { uid, ...user }, title: 'Prova di ITalquake',
      body: 'Se leggi questo messaggio, le notifiche funzionano.', url: APP_URL + '#notifiche', tag: 'prova'
    }]);
    if (r.ok) return res.json({ ok: true });
    return res.status(502).json({ error: BAD_TOKEN.includes(r.lastError)
      ? 'La registrazione del dispositivo è scaduta: spegni e riaccendi le notifiche con app chiusa.'
      : 'Invio non riuscito: ' + r.lastError });
  } catch (e) {
    console.error('statoNotifiche:', e.message);
    return res.status(500).json({ error: 'Errore del server, riprova tra poco.' });
  }
});
