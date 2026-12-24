'use strict';
/* Regole delle notifiche, senza Firebase: si provano con `node --test tests/`. */

const PROVINCE = require('./province.json'); /* nome → [sigla, lat, lon] */

function haverDist(la1, lo1, la2, lo2) {
  const R = 6371, r = Math.PI / 180;
  const dlat = (la2 - la1) * r, dlon = (lo2 - lo1) * r;
  const a = Math.sin(dlat / 2) ** 2 +
            Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(dlon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* Codice provincia a 2 lettere dalla stringa INGV, es. "(BN)" */
function extractProv(place) {
  const m = place && place.match(/\(([A-Z]{2})\)\s*$/);
  return m ? m[1] : null;
}

/* Province indicate dall'INGV. Lungo le coste scrive i nomi per esteso, es.
   "Costa Siciliana nord-orientale (Messina)"; i vulcani napoletani hanno solo il nome. */
function evProvinces(place) {
  const s = extractProv(place);
  if (s) return [s];
  const par = /\(([^)]*)\)\s*$/.exec(place || '');
  const out = par ? par[1].split(',').map(n => PROVINCE[norm(n)]).filter(Boolean).map(p => p[0]) : [];
  if (/campi flegrei|vesuvio|ischia/i.test(place || '')) out.push('NA');
  return out;
}

function parseEqText(text) {
  return text.trim().split(/\r?\n/)
    .filter(l => l && !l.startsWith('#'))
    .map(line => {
      const p = line.split('|');
      if (p.length < 12) return null;
      const depth = parseFloat(p[4]), mag = parseFloat(p[10]);
      const lat = parseFloat(p[2]), lon = parseFloat(p[3]);
      if (isNaN(lat) || isNaN(lon) || isNaN(mag)) return null;
      const raw = p[1].trim();
      return {
        id: p[0].trim(), time: raw.endsWith('Z') ? raw : raw + 'Z', lat, lon,
        depth: isNaN(depth) ? 0 : depth, magType: p[9].trim(), mag,
        place: p[12] ? p[12].trim() : 'N/D'
      };
    })
    .filter(Boolean);
}

/* Intensità attesa (scala Mercalli): Allen, Wald e Worden (2012). Stessa formula dell'app. */
function feltIntensity(mag, depthKm, distKm) {
  const R = Math.hypot(distKm, Math.max(depthKm, 1));
  const Rm = -0.209 + 2.042 * Math.exp(mag - 5);
  let I = 2.085 + 1.428 * mag - 1.402 * Math.log(Math.sqrt(R * R + Rm * Rm));
  if (R > 50) I += 0.078 * Math.log(R / 50);
  return Math.max(1, Math.min(12, I));
}
function feltTitle(v) {
  return v < 1.5 ? 'non avvertito' : v < 2.5 ? 'forse avvertito da pochi' : v < 3.5 ? 'avvertito debolmente'
    : v < 4.5 ? 'probabilmente sentito' : v < 5.5 ? 'sentito chiaramente' : v < 6.5 ? 'forte' : 'molto forte, possibili danni';
}

const num = (v, d) => (typeof v === 'number' && !isNaN(v) ? v : d);
const hasPos = u => typeof u.userLat === 'number' && typeof u.userLon === 'number';

function userMatchesEvent(user, ev) {
  /* "Avvisami quando lo sento a casa mia": vale anche sotto la magnitudo minima */
  const felt = num(user.feltLevel, 0);
  if (felt > 0 && hasPos(user) &&
      feltIntensity(ev.mag, ev.depth, haverDist(user.userLat, user.userLon, ev.lat, ev.lon)) >= felt - 0.5) return true;
  if (ev.mag < num(user.minMag, 3)) return false;
  if (user.province && !evProvinces(ev.place).includes(user.province)) return false;
  const maxDist = num(user.maxDist, 0);
  /* senza posizione salvata il filtro distanza non si può applicare: meglio un avviso in più */
  if (maxDist > 0 && hasPos(user) && haverDist(user.userLat, user.userLon, ev.lat, ev.lon) > maxDist) return false;
  const maxDepth = num(user.maxDepth, 0);
  return !(maxDepth > 0 && ev.depth > maxDepth);
}

/* ── Stima provvisoria ── */
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z]+/g, ' ').trim();
/* L'INGV scrive solo la provincia o la zona: ne ricava sigla e centro, se la riconosce */
function findProvince(region) {
  const n = norm(region);
  if (!n) return null;
  const hit = k => ({ sigla: PROVINCE[k][0], lat: PROVINCE[k][1], lon: PROVINCE[k][2] });
  if (PROVINCE[n]) return hit(n);
  const sig = /\(([A-Z]{2})\)/.exec(String(region)) || /^\s*([A-Z]{2})\s*$/.exec(String(region));
  if (sig) { const k = Object.keys(PROVINCE).find(x => PROVINCE[x][0] === sig[1]); if (k) return hit(k); }
  const words = ' ' + n + ' ';
  const k = Object.keys(PROVINCE).filter(x => words.includes(' ' + x + ' ')).sort((a, b) => b.length - a.length)[0];
  return k ? hit(k) : null;
}
/* Quanto può distare l'epicentro dal capoluogo della provincia indicata */
const PROV_SLACK_KM = 50;
const HYPO_DEPTH_KM = 10;

/* Stessi filtri dell'utente, applicati per quanto permette un dato così grezzo.
   Nel dubbio si avvisa: la stima esiste solo per scosse di una certa importanza. */
function userMatchesStima(user, it) {
  const magMax = parseFloat(it.mag_max);
  const prov = findProvince(it.region);
  const d = prov && hasPos(user) ? Math.max(0, haverDist(user.userLat, user.userLon, prov.lat, prov.lon) - PROV_SLACK_KM) : null;
  const felt = num(user.feltLevel, 0);
  if (felt > 0 && d != null && !isNaN(magMax) && feltIntensity(magMax, HYPO_DEPTH_KM, d) >= felt - 0.5) return true;
  if (!isNaN(magMax) && magMax < num(user.minMag, 3)) return false;
  if (user.province && prov && prov.sigla !== user.province) return false;
  const maxDist = num(user.maxDist, 0);
  return !(maxDist > 0 && d != null && d > maxDist);
}

/* Istante dalla data e ora ITALIANE pubblicate dall'INGV; se mancano, da "ot" letto come UTC. */
function romeOffsetMin(ms) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = {};
  f.formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms) / 60000);
}
function provMsIt(it) {
  const d = /(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})/.exec(String((it && it.date_it) || ''));
  const t = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String((it && it.time_it) || ''));
  if (d && t) {
    let y = +d[1], mo = +d[2], dd = +d[3];
    if (d[1].length <= 2) { y = +d[3]; dd = +d[1]; }
    const guess = Date.UTC(y, mo - 1, dd, +t[1], +t[2], +(t[3] || 0));
    let ms = guess - romeOffsetMin(guess) * 60000;
    ms = guess - romeOffsetMin(ms) * 60000;
    if (!isNaN(ms)) return ms;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(String((it && it.ot) || ''));
  return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : NaN;
}

function parseStimaProvvisoria(json) {
  const d = JSON.parse(json); /* se la risposta non è valida l'errore va visto, non nascosto */
  if (!d || !Array.isArray(d.data)) throw new Error('risposta INGV inattesa');
  const items = d.data.map(it => ({
    ot: it.ot || null, mag_min: it.mag_min ?? null, mag_max: it.mag_max ?? null,
    time_it: it.time_it || null, date_it: it.date_it || null, region: it.region || null, tid: it.tid || null
  }));
  if (!items.length) return { active: false, items: [] };
  const f = items[0];
  return {
    active: true, items, prov: f.region,
    mag: f.mag_min != null && f.mag_max != null ? `${f.mag_min}–${f.mag_max}` : null,
    ora: f.time_it, raw: [f.ot, f.mag_min, f.mag_max, f.region].join('|')
  };
}

/* Chiave stabile della stima: non cambia se l'INGV ritocca la magnitudo */
function stimaKey(it) {
  return String(it.ot || it.tid || [it.date_it, it.time_it, it.region].join('_')).replace(/[^\w-]+/g, '_').slice(0, 120) || 'senza_ora';
}

/* La stima già inviata che corrisponde alla scossa localizzata: stessa ora (entro un minuto e mezzo)
   e zona compatibile. "stime" = [{key, otMs, region, uids}] */
function matchStima(ev, stime) {
  const t = Date.parse(ev.time);
  return stime
    .filter(s => Math.abs(s.otMs - t) <= 90000)
    .filter(s => { const p = findProvince(s.region); return !p || haverDist(p.lat, p.lon, ev.lat, ev.lon) <= 150; })
    .sort((a, b) => Math.abs(a.otMs - t) - Math.abs(b.otMs - t))[0] || null;
}

/* ── Testi ── */
const it1 = v => Number(v).toFixed(1).replace('.', ',');
const oraIt = iso => new Date(iso).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });

function testoTerremoto(ev, user, rivista) {
  const righe = [ev.place];
  if (hasPos(user)) {
    const d = haverDist(user.userLat, user.userLon, ev.lat, ev.lon);
    righe.push(`A casa tua, a ${Math.round(d)} km: ${feltTitle(feltIntensity(ev.mag, ev.depth, d))}`);
  }
  righe.push(`Ore ${oraIt(ev.time)} · ${Math.round(ev.depth)} km di profondità`);
  return { title: `${rivista ? 'Dato rivisto: terremoto' : 'Terremoto'} M${it1(ev.mag)}`, body: righe.join('\n') };
}
function testoStima(it) {
  return {
    title: 'Stima provvisoria INGV',
    body: `Magnitudo tra ${it.mag_min} e ${it.mag_max} · ${it.region || 'zona non indicata'}${it.time_it ? ' · ore ' + it.time_it : ''}\nDato automatico: tra poco arriva quello rivisto.`
  };
}

module.exports = {
  haverDist, extractProv, evProvinces, parseEqText, feltIntensity, feltTitle, userMatchesEvent, findProvince, userMatchesStima,
  provMsIt, parseStimaProvvisoria, stimaKey, matchStima, testoTerremoto, testoStima
};
