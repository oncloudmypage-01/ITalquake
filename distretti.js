/* Distretti sismici: la zona in cui cade un epicentro, come nelle vecchie pagine INGV (fino al 2015).
 * Nomi e confini sono quelli dell'INGV (Boundaries Web Service, CC BY 4.0): distretti.json è una
 * griglia con un punto ogni 3 km circa, fatta da tools/distretti.mjs.
 * Vicino a un confine la griglia non basta: lì si chiede al servizio INGV, e la risposta si conserva. */
(function (G) {
  'use strict';
  const SERVIZIO = 'https://webservices.ingv.it/ingvws/boundaries/boundary/1/?boundary_type=distretto_sismico&includegeometry=false&format=json';
  const CHIAVE = 'itq_distretti';

  /* il servizio abbrevia o taglia alcuni nomi: qui sono scritti per esteso */
  const INTERI = {
    'Adriatico centro-sett.': 'Adriatico centro-settentrionale',
    'Colline Teatine (Chieti)': 'Colline teatine',
    'Costa marchig. meridionale': 'Costa marchigiana meridionale',
    'Costa marchig. sett. (Pesaro': 'Costa marchigiana settentrionale',
    'Costa siciliana settetrional': 'Costa siciliana settentrionale',
    'Golfo di S. Eufemia': "Golfo di Sant'Eufemia",
    "Oltrepo' pavese-Lomellina": 'Oltrepò pavese-Lomellina',
    'Piana di S. Eufemia-Catanzar': "Piana di Sant'Eufemia-Catanzaro",
    "Zona Forli'": 'Zona Forlì',
    'Zona Trapani-Capo S. Vito': 'Zona Trapani-Capo San Vito'
  };
  /* "Canale_d'Otranto" → "Canale d'Otranto" */
  function nome(grezzo) { const n = String(grezzo || '').replace(/_/g, ' ').trim(); return INTERI[n] || n; }

  /* valore della griglia nel nodo (r,c); -1 fuori */
  function nodo(g, r, c) {
    const riga = g.righe[r]; if (!riga || c < 0 || c >= g.colonne) return -1;
    for (let i = 0, x = 0; i < riga.length; i += 2) { x += riga[i + 1]; if (c < x) return riga[i]; }
    return -1;
  }
  /* → {nome, sicuro}. nome '' = nessun distretto (estero); sicuro = lontano dai confini */
  function cerca(g, lat, lon) {
    const y = (lat - g.lat0) * g.n, x = (lon - g.lon0) * g.n;
    if (!(y >= 0 && x >= 0 && y <= g.righe.length - 1 && x <= g.colonne - 1)) return { nome: '', sicuro: true };
    const r = Math.floor(y), c = Math.floor(x), q = nodo(g, Math.round(y), Math.round(x));
    /* i nodi attorno, con un giro in più di margine: un confine può passare tra due nodi senza toccarli */
    let sicuro = true;
    for (let a = r - 1; a <= r + 2; a++) for (let b = c - 1; b <= c + 2; b++) { const v = nodo(g, a, b); if (v >= 0 && v !== q) sicuro = false; }
    return { nome: nome(g.nomi[q]), sicuro };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { cerca, nome }; return; }

  let griglia = null, arrivo = null;
  const esatti = new Map(), inCorso = new Map();
  try { for (const [k, v] of JSON.parse(localStorage.getItem(CHIAVE) || '[]')) esatti.set(k, v); } catch (e) { }
  const chiave = (lat, lon) => lat.toFixed(4) + ',' + lon.toFixed(4);

  /* il file della griglia; se non arriva si potrà riprovare */
  function carica() {
    return arrivo || (arrivo = fetch('./distretti.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(j => { griglia = j; aggiorna(); }).catch(() => { arrivo = null; }));
  }
  /* il nome subito, con quello che si sa già */
  function subito(lat, lon) {
    const k = chiave(lat, lon);
    return esatti.has(k) ? esatti.get(k) : griglia ? cerca(griglia, lat, lon).nome : '';
  }
  /* il nome esatto: vicino ai confini lo chiede all'INGV */
  async function preciso(lat, lon) {
    const k = chiave(lat, lon);
    if (esatti.has(k)) return esatti.get(k);
    await carica();
    if (griglia && cerca(griglia, lat, lon).sicuro) return subito(lat, lon);
    if (!inCorso.has(k)) inCorso.set(k, (async () => {
      try {
        const r = await fetch(`${SERVIZIO}&lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(10000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const d = (await r.json()).data;
        if (!Array.isArray(d)) throw new Error('risposta inattesa');
        const m = /^(.+)\(distretto_sismico\)$/.exec((d[0] && d[0].boundary_type) || '');
        esatti.set(k, m ? nome(m[1]) : '');
        try { localStorage.setItem(CHIAVE, JSON.stringify([...esatti].slice(-1500))); } catch (e) { }
      } catch (e) { /* resta il nome della griglia */ }
      inCorso.delete(k);
    })());
    await inCorso.get(k);
    return subito(lat, lon);
  }
  /* segnaposto da mettere nell'HTML; aggiorna() ci scrive il nome, o lo nasconde se non c'è */
  function html(ev, classe, prima) {
    const n = subito(ev.lat, ev.lon).replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]);
    return `<div class="${classe}" data-dis="${ev.lat},${ev.lon}"${n ? '' : ' hidden'}>${prima || ''}<span>${n}</span></div>`;
  }
  function aggiorna() {
    document.querySelectorAll('[data-dis]').forEach(el => {
      const [la, lo] = el.dataset.dis.split(',').map(Number), n = subito(la, lo);
      el.lastElementChild.textContent = n; el.hidden = !n;
    });
  }
  /* nella lista: quando una scossa vicina a un confine compare sullo schermo se ne chiede il nome esatto,
     due alla volta. Ogni risposta è conservata, quindi si chiede una volta sola. */
  const coda = []; let attive = 0;
  function avanti() {
    while (attive < 2 && coda.length) {
      const el = coda.shift(); if (!el.isConnected) continue;
      const [la, lo] = el.dataset.dis.split(',').map(Number);
      attive++;
      preciso(la, lo).then(n => { el.lastElementChild.textContent = n; el.hidden = !n; }).finally(() => { attive--; avanti(); });
    }
  }
  const occhi = new WeakMap();   /* uno per lista: quella recente e quella storica non si disturbano */
  function osserva(lista) {
    if (typeof IntersectionObserver === 'undefined') return;
    if (occhi.has(lista)) occhi.get(lista).disconnect();
    const occhio = new IntersectionObserver(v => {
      v.forEach(x => { if (x.isIntersecting) { occhio.unobserve(x.target); coda.push(x.target.querySelector('[data-dis]')); } });
      avanti();
    });
    occhi.set(lista, occhio);
    lista.querySelectorAll('.eq-card').forEach(c => occhio.observe(c));
  }

  /* quando si apre una scossa: nome esatto, anche nella lista */
  function affina(ev) { return preciso(ev.lat, ev.lon).then(aggiorna); }

  G.Distretti = { carica, subito, preciso, html, aggiorna, affina, osserva };
  carica();
})(typeof window !== 'undefined' ? window : globalThis);
