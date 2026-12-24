/* Lettura delle registrazioni sismiche in formato miniSEED (compressione Steim 1 e 2).
   Ogni blocco contiene il primo e l'ultimo valore: servono a controllare la decodifica
   (vedi tests/miniseed.test.js). Funziona nel browser e in Node. */
(function (root) {
  'use strict';
  /* n numeri con segno di "bit" bit, dal più alto al più basso della parola */
  function pezzi(w, n, bit, out) {
    for (let i = n - 1; i >= 0; i--) out.push((w << (32 - bit * (i + 1))) >> (32 - bit));
  }
  function steim(dv, off, len, enc, nS) {
    const d = [];
    for (let f = off; f + 64 <= off + len && d.length < nS; f += 64) {
      const cn = dv.getUint32(f);
      for (let k = 1; k < 16; k++) {
        const c = (cn >>> (30 - k * 2)) & 3; if (!c) continue;
        const w = dv.getInt32(f + k * 4), dn = (w >>> 30) & 3;
        if (c === 1) pezzi(w, 4, 8, d);
        else if (enc === 10) { if (c === 2) pezzi(w, 2, 16, d); else d.push(w); }
        else if (c === 2) { if (dn === 1) pezzi(w, 1, 30, d); else if (dn === 2) pezzi(w, 2, 15, d); else if (dn === 3) pezzi(w, 3, 10, d); }
        else if (dn === 0) pezzi(w, 5, 6, d); else if (dn === 1) pezzi(w, 6, 5, d); else if (dn === 2) pezzi(w, 7, 4, d);
      }
    }
    /* la prima differenza si riferisce al blocco precedente: il primo valore è già scritto per intero */
    const n = Math.min(nS, d.length), s = new Array(n); let v = dv.getInt32(off + 4);
    for (let i = 0; i < n; i++) { if (i) v += d[i]; s[i] = v; }
    return s;
  }
  function blocco(ab, off) {
    const dv = new DataView(ab, off), txt = (a, b) => { let s = ''; for (let i = a; i < b; i++) s += String.fromCharCode(dv.getUint8(i)); return s.replace(/\0/g, '').trim(); };
    const nS = dv.getUint16(30), sf = dv.getInt16(32), sm = dv.getInt16(34);
    let sr = sf > 0 ? sf : sf < 0 ? -1 / sf : 0; if (sm > 0) sr *= sm; else if (sm < 0) sr /= -sm;
    const startMs = Date.UTC(dv.getUint16(20), 0, dv.getUint16(22), dv.getUint8(24), dv.getUint8(25), dv.getUint8(26)) + dv.getUint16(28) / 10;
    let enc = 11, rl = 4096;
    for (let b = dv.getUint16(46), g = 0; b && g < 16; b = dv.getUint16(b + 2), g++)
      if (dv.getUint16(b) === 1000) { enc = dv.getUint8(b + 4); rl = 1 << dv.getUint8(b + 6); }
    const p = dv.getUint16(44), len = Math.min(rl, ab.byteLength - off) - p; let s = [];
    if (nS && p) {
      if (enc === 10 || enc === 11) s = steim(dv, p, len, enc, nS);
      else for (let i = 0; i < nS; i++) {
        if (enc === 3) s.push(dv.getInt32(p + i * 4)); else if (enc === 1) s.push(dv.getInt16(p + i * 2));
        else if (enc === 4) s.push(dv.getFloat32(p + i * 4)); else if (enc === 5) s.push(dv.getFloat64(p + i * 8)); else break;
      }
    }
    return { net: txt(18, 20), sta: txt(8, 13), loc: txt(13, 15), cha: txt(15, 18), startMs, sr, s, rl };
  }
  function blocchi(ab) {
    const l = [];
    for (let off = 0; off + 64 <= ab.byteLength;) {
      let r; try { r = blocco(ab, off); } catch (e) { break; }
      if (r.rl < 128 || r.rl > 65536) break;
      if (r.s.length && r.sr > 0) l.push(r); off += r.rl;
    }
    return l;
  }
  /* unisce i blocchi di uno stesso sensore, in ordine di tempo */
  function unisci(l) {
    const f = l[0], v = l.filter(r => r.sr === f.sr).sort((a, b) => a.startMs - b.startMs);
    const t0 = v[0].startMs, out = []; let vuoti = 0;
    for (const r of v) {
      const pos = Math.round((r.startMs - t0) / 1000 * r.sr); let da = 0;
      if (pos < out.length - 1) da = out.length - pos;           /* pezzo ripetuto */
      else if (pos > out.length + 1) {                           /* buco: si unisce con una riga, così gli orari dopo restano giusti */
        if (pos > 4e7) break;
        const a = out[out.length - 1], n = pos - out.length, dy = (r.s[0] - a) / (n + 1);
        for (let i = 1; i <= n; i++) out.push(a + dy * i);
        vuoti += n;
      }
      for (let i = da; i < r.s.length; i++) out.push(r.s[i]);
    }
    return { network: f.net, station: f.sta, location: f.loc, channel: f.cha, startMs: t0, sampleRate: f.sr, samples: out, buchiSec: vuoti / f.sr };
  }
  const nome = r => [r.net, r.sta, r.loc, r.cha].join('.');
  /* una sola stazione e un solo sensore: il primo che si incontra */
  function parse(ab) {
    const l = blocchi(ab); if (!l.length) return null;
    const k = nome(l[0]); return unisci(l.filter(r => nome(r) === k));
  }
  /* tutti i sensori presenti */
  function parseTutti(ab) {
    const g = new Map(); for (const r of blocchi(ab)) { const k = nome(r); if (g.has(k)) g.get(k).push(r); else g.set(k, [r]); }
    return [...g.values()].map(unisci);
  }
  const M = { parse, parseTutti };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.MiniSEED = M;
})(typeof window !== 'undefined' ? window : globalThis);
