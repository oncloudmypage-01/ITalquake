/* rilevatore.js — riconosce le scosse nei sismogrammi, le localizza e ne stima la magnitudo.

   1. PhaseNet trova gli arrivi delle onde P e S. Rete originale: Zhu e Beroza (2019),
      doi:10.1093/gji/ggy423. Pesi addestrati su INSTANCE, la raccolta di registrazioni
      italiane dell'INGV, da Münchmeyer, Woollam e altri (SeisBench, GPL v3).
   2. Gli arrivi delle varie stazioni si mettono insieme cercando il punto e l'istante che
      ne spiegano il maggior numero.
   3. La magnitudo locale si calcola dall'ampiezza che avrebbe segnato un sismografo
      Wood-Anderson, corretta per la distanza (Hutton e Boore, 1987).

   Opera derivata da SeisBench, GNU GPL v3 o successiva. Funziona nel browser e in Node. */
(function (root) {
  'use strict';
  const N = 3001, HZ = 100;

  /* ── PhaseNet ── */
  function mezza(u) {   /* numero a 16 bit → normale */
    const s = u & 0x8000 ? -1 : 1, e = (u >> 10) & 31, f = u & 1023;
    return e ? s * Math.pow(2, e - 15) * (1 + f / 1024) : s * Math.pow(2, -24) * f;
  }
  function leggiPesi(ab) {
    const u = new Uint16Array(ab), a = new Float32Array(u.length); for (let i = 0; i < u.length; i++) a[i] = mezza(u[i]);
    let o = 0; const prendi = n => { if (o + n > a.length) throw new Error('pesi incompleti'); return a.subarray(o, o += n); };
    const conv = (i, u2, k) => ({ i, u: u2, k, w: prendi(i * u2 * k), b: prendi(u2) }), F = [8, 16, 32, 64, 128];
    const r = { inc: conv(3, 8, 7), giu: [], su: [] };
    F.forEach((f, i) => r.giu.push([conv(i ? F[i - 1] : 8, f, 7), i < 4 ? conv(f, f, 7) : null]));
    for (let i = 3; i >= 0; i--) r.su.push([conv(F[i + 1], F[i], 7), conv(2 * F[i], F[i], 7)]);
    r.out = conv(8, 3, 1);
    if (o !== a.length) throw new Error('pesi di un\'altra versione');
    return r;
  }
  const relu = x => { for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0; return x; };
  function conv1(c, x, n, passo, sx, dx) {
    const m = Math.floor((n + sx + dx - c.k) / passo) + 1, y = new Float32Array(c.u * m);
    for (let u = 0; u < c.u; u++) {
      const yo = u * m; y.fill(c.b[u], yo, yo + m);
      for (let i = 0; i < c.i; i++) for (let k = 0; k < c.k; k++) {
        const w = c.w[(u * c.i + i) * c.k + k], xo = i * n + k - sx;
        const da = Math.max(0, Math.ceil((sx - k) / passo)), a = Math.min(m, Math.floor((n - 1 + sx - k) / passo) + 1);
        for (let j = da; j < a; j++) y[yo + j] += w * x[xo + j * passo];
      }
    }
    return { x: y, n: m };
  }
  function trasposta(c, x, n) {   /* passo 4, poi si tolgono 1 e 2 campioni ai bordi */
    const L = (n - 1) * 4 + c.k, m = L - 3, y = new Float32Array(c.u * m);
    for (let u = 0; u < c.u; u++) {
      const yo = u * m; y.fill(c.b[u], yo, yo + m);
      for (let i = 0; i < c.i; i++) for (let k = 0; k < c.k; k++) {
        const w = c.w[(i * c.u + u) * c.k + k];
        for (let j = 0; j < n; j++) { const p = j * 4 + k - 1; if (p >= 0 && p < m) y[yo + p] += w * x[i * n + j]; }
      }
    }
    return { x: y, n: m };
  }
  /* x: Z, N, E uno dopo l'altro (3 × 3001), già centrati e normalizzati → probabilità P, S, rumore */
  function rete(r, x) {
    let v = conv1(r.inc, x, N, 1, 3, 3); relu(v.x); const salti = [], bordi = [[3, 3], [2, 3], [1, 3], [2, 3]];
    r.giu.forEach(([a, b], i) => {
      v = conv1(a, v.x, v.n, 1, 3, 3); relu(v.x);
      if (b) { salti.push(v); v = conv1(b, v.x, v.n, 4, ...bordi[i]); relu(v.x); }
    });
    r.su.forEach(([a, b], i) => {
      v = trasposta(a, v.x, v.n); relu(v.x);
      const s = salti[3 - i], off = Math.floor((v.n - s.n) / 2), z = new Float32Array(s.x.length + a.u * s.n); z.set(s.x);
      for (let u = 0; u < a.u; u++) z.set(v.x.subarray(u * v.n + off, u * v.n + off + s.n), s.x.length + u * s.n);
      v = conv1(b, z, s.n, 1, 3, 3); relu(v.x);
    });
    v = conv1(r.out, v.x, v.n, 1, 0, 0);
    for (let j = 0; j < N; j++) {
      const m = Math.max(v.x[j], v.x[N + j], v.x[2 * N + j]); let s = 0;
      for (let c = 0; c < 3; c++) s += v.x[c * N + j] = Math.exp(v.x[c * N + j] - m);
      for (let c = 0; c < 3; c++) v.x[c * N + j] /= s;
    }
    return v.x;
  }
  /* curva di probabilità su una registrazione lunga: finestre sovrapposte, si fa la media */
  function probabilita(r, zne) {
    const L = zne[0].length, P = new Float32Array(L), S = new Float32Array(L), q = new Uint8Array(L), x = new Float32Array(3 * N);
    if (L < N) return { P, S };
    const da = []; for (let a = 0; a + N < L; a += 1250) da.push(a); da.push(L - N);
    for (const a of da) {
      let vivo = 0;
      for (let c = 0; c < 3; c++) {
        let m = 0, k = 0; for (let i = 0; i < N; i++) m += zne[c][a + i]; m /= N;
        for (let i = 0; i < N; i++) { const v = zne[c][a + i] - m; x[c * N + i] = v; if (Math.abs(v) > k) k = Math.abs(v); }
        if (k > 0) vivo++; for (let i = 0; i < N; i++) x[c * N + i] /= k + 1e-10;
      }
      if (!vivo) continue;
      const y = rete(r, x), i0 = a === 0 ? 0 : 250, i1 = a + N >= L ? N : N - 250;
      for (let i = i0; i < i1; i++) { P[a + i] += y[i]; S[a + i] += y[N + i]; q[a + i]++; }
    }
    for (let i = 0; i < L; i++) if (q[i] > 1) { P[i] /= q[i]; S[i] /= q[i]; }
    return { P, S };
  }
  function picchi(v, soglia) {
    const out = []; for (let i = 0; i < v.length; i++) if (v[i] >= soglia) {
      let m = i; while (i < v.length && v[i] >= soglia / 2) { if (v[i] > v[m]) m = i; i++; }
      if (out.length && m - out[out.length - 1].i < 50) { if (v[m] > out[out.length - 1].p) out[out.length - 1] = { i: m, p: v[m] }; } else out.push({ i: m, p: v[m] });
    }
    return out;
  }

  /* ── preparazione ── */
  /* tracce di una stazione (da MiniSEED.parseTutti) → tre componenti a 100 Hz sullo stesso orario */
  function componenti(tr, t0, t1) {
    const n = Math.round((t1 - t0) / 1000 * HZ), gruppi = {};
    for (const t of tr) { const g = t.location + '.' + t.channel.slice(0, 2); (gruppi[g] = gruppi[g] || {})[t.channel[2]] = t; }
    let best = null;
    for (const g of Object.values(gruppi)) {
      const c = [g.Z, g.N || g[1], g.E || g[2]]; if (!c[0]) continue;
      const v = c.filter(Boolean).length, copre = Math.min(...c.filter(Boolean).map(t => t.samples.length / t.sampleRate - t.buchiSec));
      if (!best || v > best.v || v === best.v && copre > best.copre) best = { c, v, copre };
    }
    if (!best || best.copre < (t1 - t0) / 1000 * .6) return null;
    const zne = best.c.map(t => {
      const o = new Float32Array(n); if (!t) return o;
      const s = t.samples, k = t.sampleRate / HZ, off = (t0 - t.startMs) / 1000 * t.sampleRate; let m = 0; for (const x of s) m += x; m /= s.length;
      for (let i = 0; i < n; i++) { const p = off + i * k, a = Math.floor(p); if (a >= 0 && a + 1 < s.length) o[i] = s[a] + (s[a + 1] - s[a]) * (p - a) - m; }
      return o;
    });
    return { zne, loc: best.c[0].location, canali: best.c.map(t => t && t.channel) };
  }

  /* ── tempi di viaggio: crosta a strati usata per l'Italia ── */
  const STRATI = [[0, 5.0], [11.1, 6.5], [38, 8.05]], VPVS = 1.73, DMAX = 400, DPASSO = 2;
  const _tab = new Map();
  function tabella(z) {   /* secondi dell'onda P per ogni distanza, per una scossa a z km */
    if (_tab.has(z)) return _tab.get(z);
    const T = new Float32Array(DMAX / DPASSO + 2), su = [];
    for (let i = 0; i < STRATI.length; i++) { const a = STRATI[i][0], b = i + 1 < STRATI.length ? STRATI[i + 1][0] : 1e9; if (z > a) su.push([Math.min(z, b) - a, STRATI[i][1]]); }
    const vm = Math.max(...su.map(s => s[1]));
    for (let k = 0; k < T.length; k++) {
      const X = k * DPASSO; let lo = 0, hi = 1 / vm - 1e-9;   /* raggio diretto */
      for (let it = 0; it < 50; it++) { const p = (lo + hi) / 2; let x = 0; for (const [h, v] of su) x += h * p * v / Math.sqrt(1 - p * p * v * v); if (x < X) lo = p; else hi = p; }
      let t = 0; const p = (lo + hi) / 2; for (const [h, v] of su) t += h / v / Math.sqrt(1 - p * p * v * v);
      for (let i = 1; i < STRATI.length; i++) {               /* onde che corrono lungo gli strati più veloci */
        const [zi, vi] = STRATI[i]; if (z >= zi) continue; let ti = X / vi, xm = 0;
        for (let j = 0; j < i; j++) { const [zj, vj] = STRATI[j], zf = STRATI[j + 1][0], c = Math.sqrt(1 / vj / vj - 1 / vi / vi), g = 1 / Math.sqrt((vi / vj) ** 2 - 1), h = (zf - zj) + Math.max(0, zf - Math.max(z, zj)); ti += h * c; xm += h * g; }
        if (X >= xm && ti < t) t = ti;
      }
      T[k] = t;
    }
    _tab.set(z, T); return T;
  }
  function tempo(z, d, S) { const T = tabella(z), k = Math.min(d, DMAX) / DPASSO, i = Math.floor(k); return (T[i] + (T[i + 1] - T[i]) * (k - i)) * (S ? VPVS : 1); }

  /* ── epicentro ── */
  const KLAT = 111.19;
  const PROF = [2, 5, 8, 10, 13, 17, 22, 30, 40, 60];
  /* arrivi: {s: numero stazione, S: onda S?, t: secondi, p: probabilità}; sta: [{lat, lon}] */
  function punteggio(arr, lat, lon, z, tol, t00) {
    const T0 = new Float64Array(arr.length), kx = KLAT * Math.cos(lat * Math.PI / 180);
    for (let i = 0; i < arr.length; i++) T0[i] = arr[i].t - tempo(z, Math.hypot((arr[i].lat - lat) * KLAT, (arr[i].lon - lon) * kx), arr[i].S);
    let best = 0, b0 = 0;
    const prova = o => {
      let s = 0, k = -1, m = 0;      /* gli arrivi sono ordinati per stazione e tipo di onda: se ne conta uno per ciascuno */
      for (let i = 0; i < arr.length; i++) {
        if (arr[i].k !== k) { s += m; m = 0; k = arr[i].k; }
        const r = (T0[i] - o) / tol; if (r < 1 && r > -1) { const v = arr[i].w * (1 - r * r); if (v > m) m = v; }
      }
      s += m; if (s > best) { best = s; b0 = o; }
    };
    if (t00 != null) { for (let o = t00 - 2; o <= t00 + 2; o += .1) prova(o); } else for (let i = 0; i < arr.length; i++) prova(T0[i]);
    return { s: best, t: b0, T0 };
  }
  /* da: posizione da cui ripartire (altrimenti si cerca in tutta la zona delle stazioni) */
  function localizza(arrivi, sta, da) {
    const arr = arrivi.map(a => ({ ...a, lat: sta[a.s].lat, lon: sta[a.s].lon, k: a.s * 2 + (a.S ? 1 : 0), w: (.5 + .5 * Math.min(1, a.p / .6)) * (a.S ? .8 : 1) })).sort((a, b) => a.k - b.k);
    if (new Set(arr.map(a => a.s)).size < 3) return null;
    const usate = [...new Set(arr.map(a => a.s))].map(i => sta[i]), la = usate.map(s => s.lat), lo = usate.map(s => s.lon), bordo = .7;
    let b = { s: 0 };
    const cerca = (a0, a1, o0, o1, passo, prof, tol, t) => {
      for (let y = a0; y <= a1 + 1e-9; y += passo / KLAT) for (let x = o0; x <= o1 + 1e-9; x += passo / 82) for (const z of prof) {
        const r = punteggio(arr, y, x, z, tol, t); if (r.s > b.s) b = { ...r, lat: y, lon: x, z };
      }
    };
    if (da) cerca(da.lat - .36, da.lat + .36, da.lon - .48, da.lon + .48, 8, [5, 10, 22], 2.2, da.t);
    else cerca(Math.min(...la) - bordo, Math.max(...la) + bordo, Math.min(...lo) - bordo * 1.3, Math.max(...lo) + bordo * 1.3, 8, [5, 10, 22, 40], 2.2);
    if (!b.s) return null;
    for (const [passo, tol] of [[3, 1.6], [1, 1.2]]) {
      const c = b, m = passo * 3; b = { s: 0 };
      cerca(c.lat - m / KLAT, c.lat + m / KLAT, c.lon - m / 82, c.lon + m / 82, passo, da ? [2, 8, 13, 22, 40] : PROF, tol, c.t);
    }
    /* arrivi spiegati da questa scossa: il migliore per ogni stazione e onda */
    const presi = new Map();
    arr.forEach((a, i) => { const r = b.T0[i] - b.t; if (Math.abs(r) < 1.2) { const q = presi.get(a.k); if (!q || a.w * (1 - r * r) > q.v) presi.set(a.k, { a, r, v: a.w * (1 - r * r) }); } });
    const u = [...presi.values()], scarto = Math.sqrt(u.reduce((s, x) => s + x.r * x.r, 0) / Math.max(1, u.length));
    return { lat: b.lat, lon: b.lon, z: b.z, t: b.t, punti: b.s, scarto, usati: u.map(x => ({ s: x.a.s, S: x.a.S, t: x.a.t, p: x.a.p, scarto: x.r })) };
  }
  /* quanto è sicura la posizione: si toglie una stazione alla volta e si guarda di quanto si sposta (km) */
  function incertezza(ev, sta) {
    const st = [...new Set(ev.usati.map(a => a.s))], n = st.length; let q = 0, m = 0;
    for (const s of st) {
      const e = localizza(ev.usati.filter(a => a.s !== s), sta, ev); if (!e) continue;
      q += ((e.lat - ev.lat) * KLAT) ** 2 + ((e.lon - ev.lon) * KLAT * Math.cos(ev.lat * Math.PI / 180)) ** 2; m++;
    }
    const az = st.map(s => Math.atan2((sta[s].lon - ev.lon) * Math.cos(ev.lat * Math.PI / 180), sta[s].lat - ev.lat) * 180 / Math.PI).sort((a, b) => a - b);
    const vuoto = Math.max(...az.map((a, i) => i ? a - az[i - 1] : a + 360 - az[az.length - 1]));   /* angolo più largo senza stazioni */
    return { km: m ? Math.sqrt(q * (n - 1) / n) : null, vuoto };
  }
  /* separa le scosse una alla volta, dalla più evidente */
  function associa(arrivi, sta, min = { stazioni: 4, arrivi: 6 }) {
    let resto = arrivi.slice(); const out = [];
    for (let g = 0; g < 12 && resto.length >= min.arrivi; g++) {
      const e = localizza(resto, sta); if (!e) break;
      const ns = new Set(e.usati.map(a => a.s)).size; if (ns < min.stazioni || e.usati.length < min.arrivi) break;
      out.push({ ...e, stazioni: ns });
      /* si tolgono anche gli arrivi vicini, doppioni della stessa scossa */
      resto = resto.filter(a => !e.usati.some(u => u.s === a.s && Math.abs(u.t - a.t) < 1.5));
    }
    return out.sort((a, b) => a.t - b.t);
  }

  /* ── magnitudo ── */
  function biquad(x, b0, b1, b2, a1, a2) { const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
  /* da conteggi a millimetri sul Wood-Anderson (periodo 0,8 s, smorzamento 0,7, ingrandimento 2080) */
  function woodAnderson(x, scala, hp = 1) {
    const K = 2 * HZ, w = 2 * Math.PI / .8, d = K * K + 1.4 * w * K + w * w, g = 2080 * 1000 * K / d / scala;
    const y = biquad(x, g, 0, -g, 2 * (w * w - K * K) / d, (K * K - 1.4 * w * K + w * w) / d);
    const c = Math.tan(Math.PI * hp / HZ), q = 1 + Math.SQRT2 * c + c * c;   /* via le oscillazioni lente del mare */
    return biquad(y, 1 / q, -2 / q, 1 / q, 2 * (c * c - 1) / q, (1 - Math.SQRT2 * c + c * c) / q);
  }
  const correzione = R => 1.11 * Math.log10(R / 100) + .00189 * (R - 100) + 3;
  /* dati: per ogni stazione {zne, scala: [Z, N, E]}; t in secondi dall'inizio delle registrazioni */
  function magnitudo(ev, dati, sta) {
    const l = [];
    for (const s of new Set(ev.usati.map(a => a.s))) {
      const d = dati[s]; if (!d) continue;
      const D = Math.hypot((sta[s].lat - ev.lat) * KLAT, (sta[s].lon - ev.lon) * KLAT * Math.cos(ev.lat * Math.PI / 180)), R = Math.hypot(D, ev.z); if (R > 200) continue;
      const p = ev.t + tempo(ev.z, D, false), S = ev.t + tempo(ev.z, D, true), A = [];
      for (const c of [1, 2]) {
        if (!(d.scala[c] > 0)) continue; const y = woodAnderson(d.zne[c], d.scala[c]);
        const picco = (a, b) => { let hi = -Infinity, lo = Infinity; for (let i = Math.max(200, Math.round(a * HZ)); i < Math.min(y.length, b * HZ); i++) { if (y[i] > hi) hi = y[i]; if (y[i] < lo) lo = y[i]; } return hi > lo ? (hi - lo) / 2 : 0; };
        const a = picco(p - .5, S + 8 + (S - p) * .5), r = picco(p - 11, p - 1); if (a > 0 && (r === 0 || a > 3 * r)) A.push(a);
      }
      if (A.length) l.push({ s, R, D, A: A.reduce((x, y) => x + y, 0) / A.length, ml: Math.log10(A.reduce((x, y) => x + y, 0) / A.length) + correzione(R) });
    }
    if (!l.length) return null;
    const v = l.map(x => x.ml).sort((a, b) => a - b), med = a => (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2, m = med(v);
    return { ml: m, dev: med(v.map(x => Math.abs(x - m)).sort((a, b) => a - b)) * 1.48, stazioni: l };
  }
  const M = { N, HZ, leggiPesi, rete, probabilita, picchi, componenti, tempo, localizza, incertezza, associa, woodAnderson, magnitudo };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.Rilevatore = M;

  /* ── nell'app il lavoro pesante si fa qui, in un processo separato ── */
  if (typeof importScripts !== 'function') return;
  importScripts('./miniseed.js');
  const memoria = new Map(); let pesi = null;
  const carica = () => pesi || (pesi = fetch('./lib/phasenet-instance-2/pesi.bin').then(r => { if (!r.ok) throw new Error('rete non scaricata'); return r.arrayBuffer(); }).then(leggiPesi).catch(e => { pesi = null; throw e; }));
  const lavori = {
    vuota() { memoria.clear(); },
    async stazione({ chiave, ab, t0, t1, canali, soglia }) {
      const r = await carica(), c = componenti(root.MiniSEED.parseTutti(ab), t0, t1); if (!c) return null;
      if (new Set(c.zne[0].subarray(0, 60000)).size < 40) return null;   /* sensore guasto: pochi valori diversi */
      const p = probabilita(r, c.zne), arrivi = [];
      picchi(p.P, soglia).forEach(q => arrivi.push({ S: false, t: q.i / HZ, p: q.p })); picchi(p.S, soglia).forEach(q => arrivi.push({ S: true, t: q.i / HZ, p: q.p }));
      if (chiave) memoria.set(chiave, { zne: c.zne, scala: c.canali.map(k => { const v = k && canali[k]; return v && /^m\/s$/i.test(v[1]) ? v[0] : 0; }) });
      return { arrivi: arrivi.sort((a, b) => a.t - b.t), z: c.zne[0] };
    },
    evento({ sta, arrivi }) {
      const dati = sta.map(s => memoria.get(s.k));
      return associa(arrivi, sta).map(e => ({ ...e, ...incertezza(e, sta), mag: magnitudo(e, dati, sta) }));
    }
  };
  let coda = Promise.resolve();
  root.onmessage = ({ data: { id, fai, dati } }) => { coda = coda.then(async () => { try { root.postMessage({ id, ok: await lavori[fai](dati) }); } catch (e) { root.postMessage({ id, errore: e.message }); } }); };
})(typeof window !== 'undefined' ? window : globalThis);
