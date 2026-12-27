/* rombo.js — il rombo di un terremoto, ricavato da una registrazione vera.

   Quando il terreno vibra su e giù muove l'aria che ha sopra, come la membrana di una cassa:
   la pressione del suono è densità dell'aria × velocità del suono × velocità del terreno
   (Hill e altri, 1976). Da qui si calcola quanto era forte il suono e si toglie ciò che
   l'orecchio non sente (sotto i 20 Hz, o troppo debole). Tempi, durata e differenze tra
   vicino e lontano sono quelli della registrazione. Due cose sono invece aggiunte:
   - le frequenze che il sensore non misura, stimate da come calano quelle misurate;
   - un po' di armoniche, perché le casse piccole non riproducono suoni così bassi.
   Funziona nel browser e in Node. */
(function (root) {
  'use strict';
  const HZ = 5512.5, USCITA = 22050, ARIA = 413;   /* si calcola a 5,5 kHz (il rombo è tutto sotto 1,5 kHz) e si consegna a 22 kHz */
  /* con la sola fisica molte scosse non si sentirebbero, invece chi c'era le ha sentite: case, valli e rocce
     amplificano il suono. Si alza tutto della stessa quantità, così le differenze tra vicino e lontano restano vere */
  const RACCONTI = 35;
  /* bande (Hz) e soglia dell'udito in dB (ISO 226) */
  const BANDE = [[20, 78.5], [25, 68.7], [31.5, 59.5], [40, 51.1], [50, 44], [63, 37.5], [80, 31.5], [100, 26.5], [125, 22.1]];
  function caso(seme) { return () => { seme |= 0; seme = seme + 0x6D2B79F5 | 0; let t = Math.imul(seme ^ seme >>> 15, 1 | seme); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  /* filtro del secondo ordine: 'pb' passa basso, 'pa' passa alto, 'ba' banda */
  function filtra(x, tipo, f, sr, Q = Math.SQRT1_2) {
    const w = 2 * Math.PI * Math.min(f, sr * .49) / sr, c = Math.cos(w), a = Math.sin(w) / 2 / Q, a0 = 1 + a, y = new Float64Array(x.length);
    const b = (tipo === 'pb' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : tipo === 'pa' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [a, 0, -a]).map(v => v / a0), a1 = -2 * c / a0, a2 = (1 - a) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  }
  const banda = (x, f, sr) => filtra(filtra(x, 'ba', f * .95, sr, 3.2), 'ba', f * 1.05, sr, 3.2);
  /* ampiezza media (rms) nel tempo, su una finestra di "sec" secondi */
  function livello(x, sr, sec) {
    const h = Math.max(1, Math.round(sec * sr / 2)), n = x.length, S = new Float64Array(n + 1), y = new Float64Array(n);
    for (let i = 0; i < n; i++) S[i + 1] = S[i] + x[i] * x[i];
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - h), b = Math.min(n, i + h + 1); y[i] = Math.sqrt(Math.max(0, S[b] - S[a]) / (b - a)); }
    return y;
  }
  /* da conteggi del sensore a velocità del terreno in m/s (gli accelerometri vanno integrati) */
  function velocita(campioni, sr, scala, accelerometro) {
    let m = 0; for (const v of campioni) m += v; m /= campioni.length;
    let y = Float64Array.from(campioni, v => (v - m) / scala);
    y = filtra(filtra(y, 'pa', 5, sr), 'pa', 5, sr);
    if (accelerometro) { let s = 0; for (let i = 0; i < y.length; i++) { s = s * .9995 + y[i] / sr; y[i] = s; } y = filtra(y, 'pa', 5, sr); }
    return y;
  }
  /* aumenta i campioni al secondo senza creare suoni finti (interpolazione sinc) */
  function alza(x, sr, hz = HZ) {
    const n = Math.floor((x.length - 1) / sr * hz), y = new Float64Array(n), T = 12, FASI = 512, tab = new Float64Array((FASI + 1) * T * 2);
    for (let p = 0; p <= FASI; p++) for (let k = 0; k < 2 * T; k++) { const d = k - T + 1 - p / FASI, w = Math.abs(d) < T ? .5 + .5 * Math.cos(Math.PI * d / T) : 0; tab[p * 2 * T + k] = (d === 0 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d)) * w; }
    for (let i = 0; i < n; i++) { const u = i * sr / hz, a = Math.floor(u), p = Math.round((u - a) * FASI) * 2 * T; let s = 0; for (let k = 0; k < 2 * T; k++) { const j = a + k - T + 1; if (j >= 0 && j < x.length) s += x[j] * tab[p + k]; } y[i] = s; }
    return y;
  }
  /* quanto cresce il segnale avvicinandosi da R0 a R1 km: meno strada, meno smorzamento */
  const avvicina = (f, R0, R1) => R0 / R1 * Math.exp(Math.PI * f * (R0 - R1) / (130 * Math.sqrt(f) * 3.4));

  /* v: velocità verticale (m/s) a "sr" campioni al secondo; tP e tS: arrivi in secondi dall'inizio.
     da: {R0, R1, tS1} per ricostruire il suono in un punto più vicino (distanze dal fuoco, km).
     Restituisce il suono, la forza in dB sopra la soglia dell'udito, inizio e durata. */
  function crea({ v, sr, tP, tS, da, seme = 1 }) {
    const fmax = sr >= 190 ? 72 : sr * .36;
    let x = alza(v, sr);
    if (da) x = accorcia(x, tP, tS, da.tS1);
    const n = x.length, w = new Float64Array(n), rnd = caso(seme), iP = Math.max(1, Math.round((tP - 1) * HZ));
    const G = f => da ? avvicina(f, da.R0, da.R1) : 1, pic = y => { let m = 0; for (let i = iP; i < n; i++) if (y[i] > m) m = y[i]; return m; };
    const misurate = BANDE.filter(([f]) => f * 1.12 <= fmax), alta = misurate[misurate.length - 1][0];
    /* come calano le frequenze: dal confronto tra una banda bassa e la più alta misurata */
    const E1 = livello(banda(x, 12.5, HZ), HZ, .1); let E2 = null;
    for (const [f, s] of misurate) {
      const y = banda(x, f, HZ), g = G(f) * ARIA / (20e-6 * Math.pow(10, s / 20)); for (let i = 0; i < n; i++) w[i] += y[i] * g;
      if (f === alta) E2 = livello(y, HZ, .08);
    }
    const smorza = Math.max(.015, Math.min(.12, Math.log(pic(E1) / Math.sqrt(12.5) * Math.sqrt(alta) / alta * 12.5 / Math.max(pic(E2), 1e-30)) / (Math.PI * (alta - 12.5))));
    let rumore = new Float64Array(n); for (let i = 0; i < n; i++) rumore[i] = rnd() * 2 - 1;
    for (const [f, s] of BANDE) {
      if (f <= alta) continue;
      const c = banda(rumore, f, HZ), q = livello(c, HZ, 2), k = Math.sqrt(alta / f) * Math.exp(-Math.PI * smorza * (f - alta)) * G(f) * ARIA / (20e-6 * Math.pow(10, s / 20));
      for (let i = 0; i < n; i++) w[i] += c[i] / (q[i] + 1e-12) * E2[i] * k;
    }
    /* forza istante per istante, tolto il rumore che c'era prima della scossa */
    const L = livello(w, HZ, .12); let r2 = 0, m = 0; const a = Math.round(.5 * HZ); for (let i = a; i < iP; i++) { r2 += L[i] * L[i]; m++; } r2 = m ? r2 / m : 0;
    const dB = new Float32Array(n); let max = -99; for (let i = 0; i < n; i++) { const p = L[i] * L[i] - r2; dB[i] = p > 1e-12 && p > 3 * r2 && i >= iP - HZ * .3 ? 10 * Math.log10(p) + RACCONTI : -99; if (dB[i] > max) max = dB[i]; }
    /* parte che si sente: da quando supera la soglia a quando resta sotto */
    let i0 = -1, i1 = 0, cima = 0; const soglia = Math.max(6, max - 20);
    for (let i = 0; i < n; i++) if (dB[i] > soglia) {
      if (i0 < 0) i0 = i;
      if (cima && i - i1 > 3 * HZ) break;   /* dopo tre secondi di quiete è finita: il resto sono repliche */
      i1 = i; if (dB[i] === max) cima = i;
    }
    if (i0 < 0 || i1 - i0 < .4 * HZ) return { forza: max, durata: 0, inizio: 0, audio: null, smorza };
    const s0 = Math.max(0, i0 - Math.round(.6 * HZ)), s1 = Math.min(n, i1 + Math.round(2.5 * HZ)), N = s1 - s0, y = new Float64Array(N);
    /* volume: le differenze vere (oltre 80 dB) si restringono, altrimenti da lontano non si sentirebbe niente */
    const base = volume(max); for (let i = 0; i < N; i++) { const j = s0 + i, d = dB[j]; if (d > -90) y[i] = w[j] / (L[j] + 1e-12) * Math.pow(10, (base + .65 * (d - max)) / 20); }
    const morbido = livello(y, HZ, .25), forte = Math.max(0, Math.min(1, max / 80));
    /* armoniche: tanto più ricche quanto più il suono è forte */
    let h = new Float64Array(N); for (let i = 0; i < N; i++) { const u = y[i] / (morbido[i] + 1e-5); h[i] = (Math.tanh(u * (1.2 + 2.2 * forte)) + .45 * Math.min(2, Math.abs(u))) * morbido[i]; }
    h = filtra(filtra(filtra(h, 'pa', 90, HZ), 'pa', 90, HZ), 'pb', 170 + 520 * forte * forte, HZ); h = filtra(h, 'pb', 260 + 900 * forte * forte, HZ);
    const z = new Float64Array(N), i2 = i1 - s0; for (let i = 0; i < N; i++) z[i] = Math.tanh((y[i] * .5 + h[i] * 1.6) * 1.7) * .95 * Math.min(1, i / (.3 * HZ), i > i2 ? Math.max(0, 1 - (i - i2) / (N - 1 - i2)) : 1);
    const audio = Float32Array.from(alza(z, HZ, USCITA)); let pk = 0; for (const u of audio) if (Math.abs(u) > pk) pk = Math.abs(u);
    if (pk > .98) for (let i = 0; i < audio.length; i++) audio[i] *= .98 / pk;
    return { forza: max, durata: (i1 - i0) / HZ, inizio: s0 / HZ, audio, picco: Math.min(pk, .98), smorza };
  }
  const volume = d => -30 + 20 * Math.max(0, Math.min(1, d / 80));
  /* più vicino, le onde S arrivano subito dopo le P: si toglie il tempo in più, sfumando */
  function accorcia(x, tP, tS, d1) {
    const togli = Math.max(0, tS - tP - d1); if (togli < .3) return x;
    const a = Math.round((tP + Math.max(.4, d1)) * HZ), t = Math.round(togli * HZ), f = Math.round(.3 * HZ), y = new Float64Array(x.length - t);
    for (let i = 0; i < y.length; i++) { const k = Math.max(0, Math.min(1, (i - a + f) / f)); y[i] = (i < a ? x[i] * Math.sqrt(1 - k) : 0) + (k > 0 ? x[i + t] * Math.sqrt(k) : 0); }
    return y;
  }
  const M = { HZ: USCITA, velocita, crea, livello, avvicina };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.Rombo = M;
})(typeof window !== 'undefined' ? window : globalThis);
