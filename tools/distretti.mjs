/* Ricostruisce la mappa dei distretti sismici INGV e la scrive in distretti.json.
 *
 * Il servizio "boundaries" dell'INGV dice in quale distretto cade un punto, ma
 * (a gennaio 2027) la richiesta dei poligoni dà errore 500. Qui si chiede il
 * distretto sui nodi di una griglia: larga all'inizio, poi sempre più fitta solo
 * dove il distretto cambia, fino a 1/32 di grado (circa 3 km).
 *
 * Uso:  node tools/distretti.mjs <file-risposte.txt> [distretti.json]
 * Le risposte già avute restano nel primo file: se si ferma, riparte da lì.
 * Poche richieste alla volta: è un servizio pubblico. I distretti non cambiano,
 * quindi basta farlo una volta.
 *
 * Dati: INGV, Boundaries Web Service, licenza CC BY 4.0. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const FILE = process.argv[2], USCITA = process.argv[3] || path.join(QUI, '..', 'distretti.json');
if (!FILE) { console.error('Manca il file dove tenere le risposte.'); process.exit(1); }
const N = 32, LAT0 = 34, LON0 = 5, RIGHE = 14 * N + 1, COLONNE = 15 * N + 1, INSIEME = 4;
const URL_ = 'https://webservices.ingv.it/ingvws/boundaries/boundary/1/?boundary_type=distretto_sismico&includegeometry=false&format=json';

const noti = new Map(), k = (r, c) => r * COLONNE + c;
if (fs.existsSync(FILE)) for (const l of fs.readFileSync(FILE, 'utf8').split('\n')) { const p = l.split('\t'); if (p.length === 2) noti.set(+p[0], p[1]); }
const giaNoti = noti.size, diario = fs.openSync(FILE, 'a');
let errori = 0;

async function chiedi(nodo) {
  const r = Math.floor(nodo / COLONNE), c = nodo % COLONNE;
  for (let prova = 0; ; prova++) {
    try {
      const x = await fetch(`${URL_}&lat=${LAT0 + r / N}&lon=${LON0 + c / N}`, { signal: AbortSignal.timeout(30000) });
      if (!x.ok && x.status !== 404 && x.status !== 204) throw new Error('HTTP ' + x.status);
      const t = x.status === 200 ? await x.text() : '';
      const nomi = [...t.matchAll(/"([^"]+)\(distretto_sismico\)"/g)].map(m => m[1]);
      if (x.status === 200 && !nomi.length && !/"data"|^\s*$|no data/.test(t)) throw new Error('risposta inattesa: ' + t.slice(0, 80));
      noti.set(nodo, nomi[0] || ''); fs.writeSync(diario, nodo + '\t' + (nomi[0] || '') + '\n');
      return;
    } catch (e) {
      if (++errori > 200 || prova >= 4) throw e;
      await new Promise(s => setTimeout(s, 1500 * (prova + 1)));
    }
  }
}
async function chiediTutti(nodi) {
  const coda = [...new Set(nodi)].filter(n => !noti.has(n));
  let i = 0; const t0 = Date.now();
  await Promise.all(Array.from({ length: INSIEME }, async () => { while (i < coda.length) await chiedi(coda[i++]); }));
  if (coda.length) console.log('  ', coda.length, 'richieste in', Math.round((Date.now() - t0) / 1000), 's');
}

/* partenza: 1/4 di grado ovunque, 1/8 dove ci sono comuni (lì i distretti sono piccoli) */
const comuni = JSON.parse(fs.readFileSync(path.join(QUI, '..', 'comuni.json'), 'utf8'));
const conComuni = new Set(comuni.map(([, , la, lo]) => Math.floor((la - LAT0) * N / 8) + ',' + Math.floor((lo - LON0) * N / 8)));
let celle = [];
for (let r = 0; r < RIGHE - 1; r += 8) for (let c = 0; c < COLONNE - 1; c += 8)
  if (conComuni.has(r / 8 + ',' + c / 8)) for (const a of [0, 4]) for (const b of [0, 4]) celle.push([r + a, c + b, 4]); else celle.push([r, c, 8]);
const angoli = ([r, c, l]) => [k(r, c), k(r, c + l), k(r + l, c), k(r + l, c + l)];
for (let giro = 1; ; giro++) {
  console.log('giro', giro, 'celle', celle.length, 'nodi noti', noti.size);
  await chiediTutti(celle.flatMap(angoli));
  let divise = 0; const nuove = [];
  for (const q of celle) {
    const [r, c, l] = q;
    if (l === 1) { nuove.push(q); continue; }
    const v = new Set();
    for (let a = r; a <= r + l; a++) for (let b = c; b <= c + l; b++) { const x = noti.get(k(a, b)); if (x !== undefined) v.add(x); }
    if (v.size === 1) { nuove.push(q); continue; }
    divise++; const m = l / 2;
    nuove.push([r, c, m], [r, c + m, m], [r + m, c, m], [r + m, c + m, m]);
  }
  celle = nuove;
  if (!divise) break;
}
/* le celle uniformi prendono il valore dei loro angoli */
const nomi = ['']; const ix = new Map([['', 0]]);
const g = new Int32Array(RIGHE * COLONNE).fill(-1);
const num = v => { if (!ix.has(v)) { ix.set(v, nomi.length); nomi.push(v); } return ix.get(v); };
for (const [r, c, l] of celle) { const v = num(noti.get(k(r, c))); for (let a = r; a <= r + l; a++) for (let b = c; b <= c + l; b++) if (g[k(a, b)] < 0) g[k(a, b)] = v; }
for (const [n, v] of noti) g[n] = num(v);
/* ogni riga: distretto, quanti nodi di fila, distretto, quanti… */
const righe = [];
for (let r = 0; r < RIGHE; r++) { const o = []; for (let c = 0; c < COLONNE;) { let n = 1; const v = g[k(r, c)]; while (c + n < COLONNE && g[k(r, c + n)] === v) n++; o.push(v, n); c += n; } righe.push(o); }
fs.writeFileSync(USCITA, JSON.stringify({ fonte: 'INGV, Boundaries Web Service (CC BY 4.0)', lat0: LAT0, lon0: LON0, n: N, colonne: COLONNE, nomi, righe }));
console.log('distretti', nomi.length - 1, 'nodi chiesti', noti.size - giaNoti, 'errori', errori, 'byte', fs.statSync(USCITA).size);
