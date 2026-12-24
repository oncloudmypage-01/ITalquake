/* ITalquake — sezioni "Capire" e "Guardare indietro": È normale?, Onde in viaggio, Ascolta,
   Sottosuolo, Rivivi una sequenza, La settimana, Pagella.
   Usa le funzioni di index.html (mappe, orari, intensità, MiniSEED…), chiamate solo
   dopo il caricamento della pagina. */
'use strict';

/* ================================================================
   MENU — un solo elenco per la griglia Strumenti e per il menu laterale
================================================================ */
const ESP_MENU = [
  ['Adesso', [
    ['settimana', 'stats', '#C2410C', 'La settimana', 'Quante scosse, dove più del solito e cosa accadde oggi'],
    ['monitor', 'seismo', '#B42318', 'GlobalQuake Italia', 'La diretta, a confronto con INGV', 'Live']]],
  ['Capire un terremoto', [
    ['normale', 'forecast', '#C2410C', 'È normale?', 'Quanto spesso trema un luogo, e quanto forte'],
    ['onde', 'quake', '#1D4ED8', 'Onde in viaggio', 'Le onde sulla mappa e quando arrivano da te'],
    ['ascolta', 'youtube', '#3F4A73', 'Ascolta', 'Le registrazioni trasformate in suono'],
    ['sottosuolo', 'map', '#6B4E2E', 'Sottosuolo', 'Taglia la Terra e guarda le scosse in profondità']]],
  ['Guardare indietro', [
    ['rivivi', 'clock', '#C2410C', 'Rivivi una sequenza', 'L\'Aquila, Emilia, Centro Italia, giorno per giorno'],
    ['sciami', 'swarm', '#9A5B13', 'Sciami sismici', 'Sequenze per provincia e periodo'],
    ['storico', 'storico', '#3F4A73', 'Storico', 'Terremoti INGV in un periodo a scelta'],
    ['catalogo', 'archive', '#B42318', 'Catalogo storico', 'Dal 1005 a oggi, per secolo e zona']]],
  ['Esperimenti', [
    ['cerca', 'seismo', '#C2410C', 'Riconosci le scosse', 'Una rete neurale legge i tracciati, trova la scossa e la misura'],
    ['lab', 'lab', '#7C3AED', 'Laboratorio sequenze', 'Ritmo, b-value e segnali, verificati sul passato'],
    ['rete', 'neural', '#A21CAF', 'Rete neurale', 'Prosegue l\'andamento degli eventi'],
    ['pagella', 'grid', '#2F6B3E', 'Pagella', 'Le stime della rete neurale ci hanno preso?'],
    ['localizzazione', 'locate', '#0F766E', 'Localizzazione', 'Prova a trovare l\'epicentro dai tracciati']]]
];
(function () {
  const tile = ([sec, ic, col, t, d, badge]) => `<button class="tool-tile" onclick="goSection('${sec}')" style="--tc:${col}">
    <span class="tool-top"><span class="tool-ic ic">${IC[ic]}</span>${badge ? `<span class="tl-badge">${badge}</span>` : ''}</span>
    <span class="tool-t">${t}</span><span class="tool-d">${d}</span></button>`;
  document.getElementById('espTools').innerHTML = ESP_MENU.map(([g, v]) => `<h2 class="tools-lab">${g}</h2><div class="tools-grid">${v.map(tile).join('')}</div>`).join('')
    + `<h2 class="tools-lab">Impostazioni</h2><div class="tools-list"><button onclick="goSection('notifiche')"><span class="ic" style="color:#C2410C">${IC.bell}</span><span class="tl-t">Notifiche</span><span class="tl-chev">›</span></button></div>`;
  const row = ([sec, ic, col, t]) => `<button class="esp-side" onclick="closeSideMenu();goSection('${sec}')"><span class="ic" style="color:${col}">${IC[ic]}</span>${t}</button>`;
  document.getElementById('espSide').innerHTML = row(['terremoti', 'home', '#1C1917', 'Terremoti recenti'])
    + ESP_MENU.map(([g, v]) => `<div class="esp-side-g">${g}</div>${v.map(row).join('')}`).join('')
    + `<div class="esp-side-g">Impostazioni</div>${row(['notifiche', 'bell', '#C2410C', 'Notifiche'])}`;
})();

/* ================================================================
   STRUTTURA DELLE SEZIONI
================================================================ */
const ESP_HTML = {
  settimana: ['La settimana', 'Gli ultimi sette giorni in Italia, confrontati con il solito.', `
    <div id="setOut"></div><div id="setZone"></div><div id="setOggi"></div>`],
  normale: ['È normale?', 'Scegli un luogo e una magnitudo: ti dico quanto spesso succede lì intorno, entro 30 km.', `
    <section class="panel"><div class="controls">
      <div class="field"><label for="norIn">Dove</label><div class="st-center">
        <input id="norIn" type="text" autocomplete="off" placeholder="Scrivi un comune, es. Norcia" oninput="norCerca()" onfocus="norCerca()"/>
        <button type="button" class="st-loc" onclick="norQui()" aria-label="Usa la mia posizione"><span class="ic">${IC.pin}</span></button></div>
        <div id="norSug" class="st-sug" hidden></div></div>
      <div class="field"><span class="lab-lbl">Scosse di magnitudo</span><div class="st-chips" id="norMag" role="group">
        ${['2', '2.5', '3', '4', '5'].map(m => `<button type="button" data-v="${m}" onclick="norSetMag(${m})">${m.replace('.', ',')} o più</button>`).join('')}</div></div>
    </div></section><div id="norOut"></div>`],
  onde: ['Onde in viaggio', 'Le onde P partono per prime, le S arrivano dopo e scuotono di più. Più sei lontano, più tempo passa tra le due.', `
    <section class="panel"><div class="controls"><div class="field"><label for="ondeSel">Terremoto</label><select id="ondeSel" onchange="ondeScegli(this.value)"></select></div></div></section>
    <section class="panel panel-map esp-gap"><div id="ondeMap" class="esp-map"></div>
      <div class="esp-play"><button type="button" class="esp-pp" id="ondePP" onclick="ondePlay()" aria-label="Avvia"></button>
        <input type="range" id="ondeT" min="0" max="100" step="0.1" value="0" aria-label="Secondi dalla scossa" oninput="ondeVai(+this.value,true)"/><b id="ondeSec">0 s</b></div>
      <div class="esp-chips" id="ondeVel" role="group" aria-label="Velocità">${[1, 5, 10].map(v => `<button type="button" data-v="${v}" onclick="ondeSetVel(${v})">${v === 1 ? 'Tempo reale' : v + ' volte'}</button>`).join('')}</div>
      <div class="lab-leg esp-leg"><span><i style="background:#1D4ED8"></i>onde P</span><span><i style="background:#C2410C"></i>onde S</span></div></section>
    <div id="ondeCasa"></div>
    <section class="panel esp-gap"><div class="panel-header"><h2>Le stazioni che le registrano</h2><p id="ondeStaSub">Tracciati veri, dalla stazione più vicina alla più lontana.</p></div>
      <div class="lab-body"><canvas id="ondeCv" class="lab-cv"></canvas></div></section>
    <p class="esp-nota">Tempi stimati con velocità medie della crosta (P 6 km/s, S 3,5 km/s): l'arrivo vero può spostarsi di qualche secondo, soprattutto lontano o per scosse profonde. Dati: INGV.</p>`],
  ascolta: ['Ascolta', 'Un terremoto vibra troppo lentamente per le nostre orecchie. Accelerando la registrazione diventa un suono: vicino all\'epicentro è uno schiocco secco, lontano un brontolio lungo.', `
    <section class="panel"><div class="controls"><div class="field"><label for="ascSel">Terremoto</label><select id="ascSel" onchange="ascScegli(this.value)"></select></div>
      <div class="field"><span class="lab-lbl">Quanto accelerare</span><div class="st-chips esp-tre" id="ascVel" role="group">${[30, 60, 120].map(v => `<button type="button" data-v="${v}" onclick="ascSetVel(${v})">${v} volte</button>`).join('')}</div></div></div></section>
    <div id="ascOut" class="esp-gap"></div>
    <p class="esp-nota">Il volume di ogni stazione è portato allo stesso livello, altrimenti quelle lontane non si sentirebbero. Con le cuffie si apprezzano meglio i toni bassi. Se non senti nulla, controlla che il telefono non sia in modalità silenziosa. Dati: INGV.</p>`],
  sottosuolo: ['Sottosuolo', 'Sposta i punti A e B sulla mappa: il grafico mostra le scosse sotto quella linea, come se tagliassi la Terra con un coltello.', `
    <div class="esp-chips esp-scorri" id="sotPre" role="group" aria-label="Zone pronte"></div>
    <section class="panel panel-map"><div id="sotMap" class="esp-map"></div></section>
    <section class="panel esp-gap"><div class="panel-header"><h2 id="sotTit">Sezione</h2><p id="sotSub"></p></div>
      <div class="lab-body"><canvas id="sotCv" class="lab-cv" onclick="sotTocca(event)"></canvas><div id="sotSel" class="esp-sel" role="status">Tocca un punto per sapere di che scossa si tratta.</div></div></section>
    <div id="sotNota"></div>
    <p class="esp-nota">Le file orizzontali di puntini (spesso a 5 o 10 km) non sono strati della Terra: quando la profondità non si riesce a misurare bene, l'INGV ne assegna una fissa. Dati: INGV.</p>`],
  rivivi: ['Rivivi una sequenza', 'Una scossa forte quasi mai arriva da sola. Premi play e guarda come si muove l\'attività nel tempo.', `
    <div class="esp-chips esp-scorri" id="rivSeq" role="group" aria-label="Sequenze"></div>
    <section class="panel panel-map"><div id="rivMap" class="esp-map alta"></div>
      <div class="esp-play"><button type="button" class="esp-pp" id="rivPP" onclick="rivPlay()" aria-label="Avvia"></button>
        <input type="range" id="rivT" min="0" max="1000" step="1" value="0" aria-label="Punto della sequenza" oninput="rivVai(+this.value/1000,true)"/></div>
      <div class="esp-chips" id="rivVel" role="group" aria-label="Velocità">${[['90', 'Lento'], ['45', 'Normale'], ['20', 'Veloce']].map(([v, t]) => `<button type="button" data-v="${v}" onclick="rivSetVel(${v})">${t}</button>`).join('')}</div>
      <div class="esp-ora" id="rivOra"></div></section>
    <section class="panel esp-gap"><div class="panel-header"><h2>Le scosse nel tempo</h2><p>Ogni barra è una scossa, più alta se è più forte. Tocca per spostarti.</p></div>
      <div class="lab-body"><canvas id="rivCv" class="lab-cv" onclick="rivTocca(event)"></canvas></div></section>
    <div id="rivNota"></div>`],
  cerca: ['Riconosci le scosse', 'Scegli una stazione. Una rete neurale cerca nel tracciato l\'arrivo di un terremoto, poi l\'app controlla le stazioni vicine per capire dov\'è stato e quanto era forte.', `
    <section class="panel"><div class="controls">
      <div class="field"><span class="lab-lbl">Quando</span><div class="st-chips cer-due" id="cerQuando" role="group">
        ${[['ora', 'Ultimi 10 minuti'], ['mezza', 'Ultima mezz\'ora'], ['data', 'Scelgo io'], ['nota', 'Una scossa nota']].map(([v, t]) => `<button type="button" data-v="${v}" onclick="cerSetQuando('${v}')">${t}</button>`).join('')}</div></div>
      <div class="field" id="cerBoxData" hidden><label for="cerData">Inizio (ora italiana), guardo i 10 minuti dopo</label><input id="cerData" type="datetime-local"/></div>
      <div class="field" id="cerBoxNota" hidden><label for="cerSel">Terremoto</label><select id="cerSel" onchange="cerNota(this.value)"></select>
        <p class="esp-nota">Serve per mettere alla prova il metodo: dal catalogo prendo solo l'ora e la zona da ascoltare. Posizione e magnitudo le ricavo dai tracciati.</p></div>
      <div class="field" id="cerBoxSta"><label for="cerSta">Stazione di partenza</label><select id="cerSta" disabled><option>Carico le stazioni…</option></select>
        <button type="button" class="chip-link cer-vic" onclick="cerVicina()"><span class="ic">${IC.locate}</span>La più vicina a me</button></div>
      <button type="button" class="btn btn-green" id="cerVai" onclick="cerAvvia()">Cerca le scosse</button>
    </div></section>
    <div id="cerOut" aria-live="polite"></div>
    <p class="esp-nota">È un esperimento, non un sistema di allerta. Le scosse piccole viste da poche stazioni possono sfuggire o finire fuori posto: per i dati ufficiali vale sempre l'INGV. Rete neurale: PhaseNet, addestrata sulle registrazioni italiane INSTANCE dell'INGV (SeisBench). Dati: INGV.</p>`],
  pagella: ['Pagella', 'Ogni volta che usi la rete neurale l\'app si segna la stima. Quando il periodo è finito, qui la confronta con quello che è successo davvero.', `<div id="pagOut"></div>`]
};
for (const [k, [t, d, html]] of Object.entries(ESP_HTML))
  document.getElementById('espSezioni').insertAdjacentHTML('beforeend', `<div class="section" id="section${k[0].toUpperCase() + k.slice(1)}"><div class="container esp">
    <div class="header"><div class="title-wrap"><h1>${t}</h1><p>${d}</p></div></div>${html}</div></div>`);

const espEl = id => document.getElementById(id);
const espOn = (box, v) => espEl(box).querySelectorAll('button').forEach(b => { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
const espN = (v, d = 1) => Number(v).toFixed(d).replace('.', ',');
const espInt = v => Math.round(v).toLocaleString('it-IT');
const espAttesa = t => `<div class="esp-att"><span class="spin"></span> ${t}</div>`;
const espErr = (t, f) => `<div class="esp-att">${t}${f ? ` <button type="button" class="chip esp-riprova" onclick="${f}">Riprova</button>` : ''}</div>`;
const espIso = ms => new Date(ms).toISOString().slice(0, 19);
const GIORNO = 864e5;
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
const PAUSA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>';
function espPP(id, on) { const b = espEl(id); b.innerHTML = on ? PAUSA : PLAY; b.setAttribute('aria-label', on ? 'Pausa' : 'Avvia'); }
const espVisibile = sec => espEl('section' + sec[0].toUpperCase() + sec.slice(1)).classList.contains('active');

/* Catalogo INGV, con un secondo tentativo; le risposte restano in memoria per 10 minuti */
const _espCache = new Map();
async function espQuery(params) {
  const q = new URLSearchParams({ format: 'text', orderby: 'time-asc', limit: 20000, ...params }).toString();
  const hit = _espCache.get(q);
  if (hit && Date.now() - hit.at < 6e5) return hit.evs;
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(`${EQ_BASE}?${q}`, { signal: AbortSignal.timeout(60000) });
      if (r.status !== 204 && !r.ok) throw new Error('HTTP ' + r.status);
      const evs = r.status === 204 ? [] : parseEqText(await r.text());
      evs.forEach(e => { e.t = Date.parse(e.time); });
      if (_espCache.size > 12) _espCache.delete(_espCache.keys().next().value);
      _espCache.set(q, { at: Date.now(), evs });
      return evs;
    } catch (e) { if (k) throw e; await new Promise(r => setTimeout(r, 1500)); }
  }
}
function espMappa(id, c, z) {
  const m = L.map(id).setView(c, z);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', subdomains: 'abc', maxZoom: 19 }).addTo(m);
  return m;
}
const espPalla = (testo, col) => L.divIcon({ className: '', html: `<div class="esp-palla" style="background:${col}">${testo}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });

/* ── ingresso e uscita dalle sezioni ── */
const _espFatto = {};
const ESP_AVVIO = {
  settimana: () => setCarica(), normale: norAvvio, onde: () => ondeAvvio(), ascolta: () => ascAvvio(),
  sottosuolo: () => sotAvvio(), rivivi: () => rivAvvio(), cerca: () => cerAvvio(), pagella: () => pagMostra()
};
function espApri(sec) {
  if (sec === 'pagella' || sec === 'settimana' || !_espFatto[sec]) { _espFatto[sec] = true; ESP_AVVIO[sec](); }
  else espPosizione();
  const m = { onde: ONDE.map, sottosuolo: SOT.map, rivivi: RIV.map, cerca: CER.map }[sec];
  if (m) setTimeout(() => m.invalidateSize(), 80);
}
/* la posizione può arrivare quando la sezione è già aperta */
function espPosizione() {
  if (userLat == null) return;
  if (espVisibile('onde') && ONDE.ev && !ONDE.casa) ondeCarica(ONDE.ev);
  if (espVisibile('normale') && !NOR.luogo) norAvvio();
}
function espChiudi(sec) {
  if (sec !== 'onde') ondeFerma();
  if (sec !== 'rivivi') rivFerma();
  if (sec !== 'ascolta') ascFerma();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) espChiudi(null); });
let _espW = innerWidth;
addEventListener('resize', () => {   /* su iPhone "resize" scatta anche scorrendo: conta solo la larghezza */
  if (innerWidth === _espW) return; _espW = innerWidth;
  if (espVisibile('onde')) ondeDisegna(); if (espVisibile('sottosuolo')) sotDisegna();
  if (espVisibile('rivivi')) rivDisegna(); if (espVisibile('ascolta')) ASC.righe.forEach((_, i) => ascDisegna(i, 0));
  if (espVisibile('cerca')) { cerDisegna(); cerDisegnaVicine(); }
});

/* Dalla scheda di un terremoto alle sezioni */
function espDaScheda(sec) {
  const ev = _eqdCtx && _eqdCtx.ev; if (!ev) return;
  closeEqDetail();
  ESP_EV = ev; _espFatto[sec] = false;
  goSection(sec);
}

/* ================================================================
   SCELTA DEL TERREMOTO (Onde e Ascolta)
================================================================ */
let ESP_EV = null;
const ESP_FAMOSI = [
  ['8863681', '2016-10-30T06:40:17.320Z', 42.8303, 13.1092, 10, 6.5, 'Norcia, 30 ottobre 2016'],
  ['7073641', '2016-08-24T01:36:32.000Z', 42.6983, 13.2335, 8.1, 6.0, 'Accumoli e Amatrice, 24 agosto 2016'],
  ['1895389', '2009-04-06T01:32:40.400Z', 42.342, 13.38, 8.3, 6.1, 'L\'Aquila, 6 aprile 2009'],
  ['772691', '2012-05-20T02:03:50.170Z', 44.8955, 11.2635, 9.5, 5.8, 'Finale Emilia, 20 maggio 2012'],
  ['33301831', '2022-11-09T06:07:25.000Z', 43.9833, 13.3237, 5, 5.5, 'Costa di Pesaro, 9 novembre 2022']
].map(([id, time, lat, lon, depth, mag, place]) => ({ id, time, lat, lon, depth, mag, place, magType: 'Mw' }));
const _espEvs = new Map(ESP_FAMOSI.map(e => [e.id, e]));
let _espRecenti = null;
/* riempie il menu a tendina e restituisce il terremoto scelto */
async function espScelta(selId) {
  const sel = espEl(selId);
  if (!_espRecenti) {
    sel.innerHTML = '<option>Cerco gli ultimi terremoti…</option>'; sel.disabled = true;
    const now = Math.floor(Date.now() / 6e5) * 6e5;
    try { _espRecenti = (await espQuery({ starttime: espIso(now - 30 * GIORNO), minmag: 2.8, minlat: 35.5, maxlat: 47.6, minlon: 6.5, maxlon: 18.8 })).slice().reverse().slice(0, 25); }
    catch (e) { _espRecenti = null; }
  }
  const rec = _espRecenti || [];
  rec.forEach(e => _espEvs.set(e.id, e));
  if (!ESP_EV) ESP_EV = rec.slice(0, 10).reduce((a, b) => (!a || b.mag > a.mag ? b : a), null) || ESP_FAMOSI[0];
  _espEvs.set(ESP_EV.id, ESP_EV);
  const opt = e => `<option value="${_esc(e.id)}"${e.id === ESP_EV.id ? ' selected' : ''}>M${espN(e.mag)} · ${_esc(e.place)}${ESP_FAMOSI.includes(e) ? '' : ' · ' + _oraIt(e.time).slice(0, 5) + _oraIt(e.time).slice(10)}</option>`;
  const extra = rec.includes(ESP_EV) || ESP_FAMOSI.includes(ESP_EV) ? '' : `<optgroup label="Scelto da te">${opt(ESP_EV)}</optgroup>`;
  sel.innerHTML = extra + (rec.length ? `<optgroup label="Ultimi 30 giorni, da magnitudo 2,8">${rec.map(opt).join('')}</optgroup>` : '') + `<optgroup label="Terremoti che hanno fatto storia">${ESP_FAMOSI.map(opt).join('')}</optgroup>`;
  sel.disabled = false;
  return ESP_EV;
}
/* Stazioni accese quel giorno intorno all'epicentro: alcune vicine e alcune via via più lontane */
const _espSta = new Map();
async function espElencoStazioni(ev) {
  if (_espSta.has(ev.id)) return _espSta.get(ev.id);
  const ot = Date.parse(ev.time), raggio = ev.mag < 2.5 ? 0.6 : ev.mag < 3.5 ? 1 : ev.mag < 4.5 ? 1.6 : 3;
  const chiedi = async rete => {
    const r = await fetch(`${ST_BASE}?level=channel&format=text&latitude=${ev.lat}&longitude=${ev.lon}&maxradius=${raggio}&channel=HHZ,EHZ,HNZ${rete}&starttime=${espIso(ot)}&endtime=${espIso(ot + 60000)}`, { signal: AbortSignal.timeout(40000) });
    if (r.status === 204) return [];
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const pref = { HHZ: 0, EHZ: 1, HNZ: 2 }, by = {};
    (await r.text()).split(/\r?\n/).filter(l => l && !l.startsWith('#')).forEach(l => {
      const p = l.split('|'); if (p.length < 6) return;
      const k = p[0] + '.' + p[1], c = { net: p[0], sta: p[1], loc: p[2], cha: p[3], lat: +p[4], lon: +p[5] };
      if (!by[k] || pref[c.cha] < pref[by[k].cha]) by[k] = c;
    });
    return Object.values(by).map(c => ({ ...c, dist: haverDist(ev.lat, ev.lon, c.lat, c.lon) })).sort((a, b) => a.dist - b.dist);
  };
  /* la sola rete nazionale risponde molto prima; le altre servono se le stazioni sono poche */
  let l = await chiedi('&network=IV');
  if (l.length < 8) l = await chiedi('');
  if (_espSta.size > 10) _espSta.clear();
  _espSta.set(ev.id, l);
  return l;
}
async function espStazioni(ev, quante) {
  const l = await espElencoStazioni(ev);
  if (l.length <= quante) return l;
  const vicine = Math.ceil(quante / 2), out = l.slice(0, vicine), resto = l.slice(vicine), n = quante - vicine;
  for (let k = 1; k <= n; k++) out.push(resto[Math.floor(resto.length * k / n) - 1]);
  return [...new Set(out)].filter(Boolean);
}
/* la più vicina della rete nazionale che ha davvero dati in quel momento (per Sismogrammi) */
async function espVicinaConDati(ev) {
  try {
    const ot = Date.parse(ev.time), l = (await espElencoStazioni(ev)).filter(s => s.net === 'IV' && stations.some(x => x.code === s.sta)).slice(0, 8);
    const ok = await Promise.all(l.map(s => fetch(`${DS_BASE}?network=${s.net}&station=${s.sta}&location=${s.loc || '--'}&channel=${s.cha}&starttime=${espIso(ot)}&endtime=${espIso(ot + 60000)}`, { signal: AbortSignal.timeout(20000) })
      .then(async r => { const m = r.status === 200 && MiniSEED.parse(await r.arrayBuffer()); return !!m && m.samples.length / m.sampleRate - m.buchiSec > 50; }).catch(() => false)));
    const s = l[ok.indexOf(true)];
    return s ? { code: s.sta, cha: s.cha, dist: s.dist } : null;
  } catch (e) { return null; }
}
async function espTraccia(st, t0, t1) {
  const u = `${DS_BASE}?network=${st.net}&station=${st.sta}&location=${st.loc || '--'}&channel=${st.cha}&starttime=${espIso(t0)}&endtime=${espIso(t1)}`;
  const r = await fetch(u, { signal: AbortSignal.timeout(25000) });
  if (r.status === 204 || !r.ok) throw new Error('nessun dato');
  const res = MiniSEED.parse(await r.arrayBuffer());
  /* deve coprire almeno metà del tempo chiesto, buchi esclusi */
  if (!res || res.samples.length / res.sampleRate - res.buchiSec < (t1 - t0) / 2000) throw new Error('nessun dato');
  /* sensori guasti o poco sensibili: pochi valori diversi, solo scatti */
  if (new Set(res.samples).size < 40) throw new Error('nessun dato');
  const sr = res.sampleRate, data = bandpass(demean(res.samples), sr, 1, Math.min(18, sr * 0.42), 4);
  let max = 0; for (const v of data) { const a = Math.abs(v); if (a > max) max = a; }
  return { sr, start: res.startMs, data, max: max || 1 };
}
/* tracciato dentro un riquadro, disegnato fino all'istante "fino" */
function espDisegnaTraccia(c, tr, t0, t1, x0, x1, mid, amp, fino) {
  const d = tr.data, pw = x1 - x0, n = d.length, dt = 1000 / tr.sr, passo = Math.max(1, Math.floor(n / (pw * 2)));
  c.strokeStyle = '#1C1917'; c.lineWidth = 1; c.beginPath(); let primo = true;
  for (let k = 0; k < n; k += passo) {
    const t = tr.start + k * dt; if (t < t0) continue; if (t > Math.min(t1, fino)) break;
    let lo = d[k], hi = d[k]; for (let j = k + 1; j < Math.min(n, k + passo); j++) { if (d[j] < lo) lo = d[j]; if (d[j] > hi) hi = d[j]; }
    const x = x0 + (t - t0) / (t1 - t0) * pw, yl = mid - hi / tr.max * amp, yh = mid - lo / tr.max * amp;
    if (primo) { c.moveTo(x, yl); primo = false; } c.lineTo(x, yl); c.lineTo(x, yh);
  }
  c.stroke();
}

/* ================================================================
   È NORMALE? — quanto spesso trema un luogo
================================================================ */
const NOR_R = 30, NOR_PROF = 50;
/* da quando il catalogo registra quasi tutte le scosse di quella magnitudo */
function norInizio(m) { return m >= 3 ? 1985 : m >= 2 ? 2005 : 2012; }
async function norStoria(lat, lon) {
  const d = await loadCptiData();
  return d.filter(e => e[6] != null && e[4] != null && haverDist(lat, lon, e[4], e[5]) <= NOR_R)
    .map(e => ({ y: e[0], mo: e[1], da: e[2], area: e[3], lat: e[4], lon: e[5], mag: e[6] }));
}
/* p = {lat, lon, mag, depth?, t?, id?}; restituisce i numeri, senza testo */
async function norCalcola(p) {
  const m = Math.max(1.5, Math.round(p.mag * 10) / 10), piccola = p.mag < 1.45, profonda = p.depth != null && p.depth >= NOR_PROF;
  const y0 = norInizio(m), now = Date.now(), y1 = +_romeParts(now).year;
  const [tutti, sto] = await Promise.all([
    espQuery({ starttime: y0 + '-01-01T00:00:00', minmag: (m - 0.05).toFixed(2), lat: p.lat.toFixed(3), lon: p.lon.toFixed(3), maxradiuskm: NOR_R }),
    norStoria(p.lat, p.lon)]);
  /* le scosse profonde e quelle superficiali hanno cause diverse: si confrontano tra loro */
  const evs = p.depth == null ? tutti : tutti.filter(e => (e.depth >= NOR_PROF) === profonda);
  const altri = evs.filter(e => e.id !== p.id);
  const anni = []; for (let y = y0; y <= y1; y++) anni.push({ y, n: 0 });
  evs.forEach(e => { const a = anni[+_romeParts(e.t).year - y0]; if (a) a.n++; });
  const pieni = anni.slice(0, -1).map(a => a.n).sort((a, b) => a - b), mediana = pieni[Math.floor((pieni.length - 1) / 2)] || 0;
  const durata = (now - Date.UTC(y0, 0, 1)) / (365.25 * GIORNO), rif = p.t || now;
  const forti = altri.filter(e => e.t < rif && e.mag > m + 0.049).sort((a, b) => b.t - a.t);
  const mese = altri.filter(e => Math.abs(rif - e.t) <= 30 * GIORNO && e.t <= rif).length;
  const storici = profonda ? [] : sto;
  const max = [...storici.map(e => ({ mag: e.mag, y: e.y, area: e.area, lat: e.lat, lon: e.lon })), ...evs.map(e => ({ mag: e.mag, y: +_romeParts(e.t).year, area: e.place, lat: e.lat, lon: e.lon }))]
    .sort((a, b) => b.mag - a.mag)[0] || null;
  let ultima = forti[0] ? { mag: forti[0].mag, quando: _oraIt(forti[0].t).slice(0, 10), y: +_romeParts(forti[0].t).year, area: forti[0].place, lat: forti[0].lat, lon: forti[0].lon } : null;
  if (!ultima) {
    const yr = +_romeParts(rif).year, s = storici.filter(e => e.mag > m && e.y < Math.min(yr, y0 + 1)).sort((a, b) => b.y - a.y)[0];
    if (s) ultima = { mag: s.mag, quando: String(s.y), y: s.y, area: s.area, lat: s.lat, lon: s.lon };
  }
  /* scosse forti e rare: conta anche la storia, dal 1700 */
  let raro = null;
  if (m >= 5 && !profonda) {
    const n = sto.filter(e => e.y >= 1700 && e.mag >= m - 0.05).length + evs.filter(e => e.t >= Date.UTC(2021, 0, 1)).length;
    raro = { n, anni: y1 - 1700 };
  }
  return { m, piccola, profonda, y0, anni, mediana, tot: altri.length, durata, mese, ultima, max, raro };
}
const espVolte = n => n >= 1.5 ? `circa ${espInt(n)} volte` : 'circa una volta';
function norFrequenza(R) {
  if (R.raro) return R.raro.n ? { v: 'raro', t: `Dal 1700 qui intorno ce ne sono ${R.raro.n === 1 ? 'stata una sola' : `state ${R.raro.n}, in media una ogni ${espInt(R.raro.anni / R.raro.n)} anni`}.` } : { v: 'mai', t: 'Dal 1700 non se ne conosce nessuna così forte qui intorno.' };
  if (R.mediana >= 12) return { v: 'spesso', t: `In un anno normale succede ${espVolte(R.mediana)}: più o meno ${espInt(R.mediana / 12) === '1' ? 'una volta' : espInt(R.mediana / 12) + ' volte'} al mese.` };
  if (R.mediana >= 1) return { v: 'capita', t: `In un anno normale succede ${espVolte(R.mediana)}.` };
  if (!R.tot) return { v: 'mai', t: `Dal ${R.y0} l'INGV non ne ha registrate altre così forti qui intorno.` };
  const ogni = R.durata / R.tot;
  if (ogni < 1) return { v: 'capita', t: `Non succede tutti gli anni: dal ${R.y0} sono state ${R.tot}, quasi tutte raccolte in pochi periodi.` };
  return { v: ogni > 8 ? 'raro' : 'ogni', t: `Succede in media una volta ogni ${ogni < 1.5 ? 'anno' : espInt(ogni) + ' anni'} (${R.tot} dal ${R.y0}).` };
}
const NOR_TIT = { spesso: 'Sì, qui è normale', capita: 'Sì, qui capita', ogni: 'Ogni tanto capita', raro: 'No, qui è rara', mai: 'No, qui è insolita' };
function norHtml(R, p, cvId) {
  const f = norFrequenza(R), M = espN(R.m), q = [];
  const km = e => { const d = haverDist(p.lat, p.lon, e.lat, e.lon); return d < 1 ? 'proprio qui' : `a ${Math.round(d)} km da qui`; };
  if (R.ultima) q.push(['L\'ultima più forte', `Magnitudo ${espN(R.ultima.mag)}, ${R.ultima.quando.length > 4 ? 'il ' + R.ultima.quando : 'nel ' + R.ultima.quando}, ${km(R.ultima)}${R.ultima.area ? ` (${_esc(R.ultima.area)})` : ''}.`]);
  if (R.max && R.max.mag > R.m) q.push(['La più forte conosciuta', `Magnitudo ${espN(R.max.mag)}, nel ${R.max.y}${R.max.area ? ` (${_esc(R.max.area)})` : ''}.`]);
  if (R.mese >= 3 && R.mese > R.mediana / 6) q.push([p.id ? 'In quel periodo' : 'Adesso', `${R.mese} scosse così nei 30 giorni ${p.id ? 'precedenti' : 'appena passati'}: la zona è più vivace del solito, probabilmente c'è una sequenza in corso.`]);
  return `<div class="felt-card"><div class="felt-h">Scosse da magnitudo ${M} in su, entro ${NOR_R} km</div>
    <div class="esp-tit ${f.v}">${NOR_TIT[f.v]}</div><p class="esp-p">${f.t}</p>
    ${R.piccola ? '<p class="felt-p">Questa scossa è molto piccola: non tutte vengono registrate, quindi conto quelle da magnitudo 1,5 in su.</p>' : ''}
    ${R.profonda ? `<p class="felt-p">È una scossa profonda: la confronto solo con quelle oltre ${NOR_PROF} km di profondità.</p>` : ''}
    ${q.map(([a, b]) => `<div class="esp-riga"><b>${a}</b><span>${b}</span></div>`).join('')}
    <div class="felt-h" style="margin-top:4px">Quante ogni anno</div><canvas id="${cvId}" class="lab-cv"></canvas>
    <div class="felt-note">Dati INGV dal ${R.y0}${R.profonda ? '' : ' e catalogo storico CPTI15'}. I picchi sono le sequenze: per questo uso l'anno "di mezzo" e non la media. Non dice nulla su quando ci sarà la prossima.</div></div>`;
}
function norGrafico(id, anni) {
  const { ctx, w, h } = _labCanvas(id, 130), n = anni.length, mx = Math.max(1, ...anni.map(a => a.n)), b = 20, t = 14, bw = w / n;
  ctx.font = '11px Inter,system-ui,sans-serif'; ctx.textAlign = 'center';
  const imax = anni.findIndex(a => a.n === mx);
  anni.forEach((a, i) => {
    const y = (h - b - t) * a.n / mx; ctx.fillStyle = i === n - 1 ? '#C2410C' : '#3F4A73';
    ctx.fillRect(i * bw + bw * .12, h - b - y, Math.max(1, bw * .76), y);
  });
  ctx.fillStyle = '#E3DBCC'; ctx.fillRect(0, h - b, w, 1); ctx.fillStyle = '#5F574F';
  const clampX = x => Math.max(14, Math.min(w - 14, x));
  if (anni[imax].n) ctx.fillText(espInt(mx), clampX((imax + .5) * bw), h - b - (h - b - t) - 3);
  const passo = Math.ceil(n / 6);
  for (let i = n - 1; i >= 0; i -= passo) ctx.fillText(anni[i].y, clampX((i + .5) * bw), h - 5);
}
/* linguetta "È normale?" della scheda */
let _ctxTok = 0;
async function espContesto(ev) {
  const box = espEl('eqdContesto');
  if (box.dataset.id === ev.id) return;
  const tok = ++_ctxTok; box.dataset.id = ''; box.innerHTML = espAttesa('Cerco nei cataloghi…');
  try {
    const p = { ...ev, t: Date.parse(ev.time) }, R = await norCalcola(p);
    if (tok !== _ctxTok || !_eqdCtx || _eqdCtx.ev !== ev) return;
    box.innerHTML = norHtml(R, p, 'eqdNorCv'); box.dataset.id = ev.id;
    norGrafico('eqdNorCv', R.anni);
  } catch (e) { if (tok === _ctxTok) box.innerHTML = espErr('Non riesco a leggere il catalogo INGV.', 'espContesto(_eqdCtx.ev)'); }
}
/* sezione con scelta libera del luogo */
const NOR = { luogo: null, mag: 3, tok: 0, sug: [] };
function norAvvio() {
  try { const c = JSON.parse(localStorage.getItem('itq_nor') || 'null'); if (c && isFinite(c.lat) && isFinite(c.lon)) NOR.luogo = c; } catch (e) {}
  if (!NOR.luogo && userLat != null) NOR.luogo = { nome: 'La mia posizione', lat: userLat, lon: userLon };
  if (NOR.luogo) espEl('norIn').value = NOR.luogo.nome;
  espOn('norMag', NOR.mag); norVai();
}
async function norCerca() {
  const box = espEl('norSug'), q = _stNorm(espEl('norIn').value);
  if (q.length < 2) { box.hidden = true; return; }
  const com = await loadComuniData();
  if (_stNorm(espEl('norIn').value) !== q) return;
  const l = com.map(c => [c, _stNorm(c[0])]).filter(([, n]) => n.includes(q))
    .sort(([a, n], [b, k]) => (k === q) - (n === q) || k.startsWith(q) - n.startsWith(q) || a[0].localeCompare(b[0], 'it')).slice(0, 8);
  NOR.sug = l.map(x => x[0]);
  box.innerHTML = NOR.sug.length ? NOR.sug.map((c, i) => `<button type="button" onclick="norPrendi(${i})"><b>${_esc(c[0])}</b><span>${_esc(c[1])}</span></button>`).join('') : '<div class="st-sug-empty">Nessun comune trovato</div>';
  box.hidden = false;
}
document.addEventListener('click', e => { if (!e.target.closest('#sectionNormale .field')) espEl('norSug').hidden = true; });
function norLuogo(l) { NOR.luogo = l; espEl('norIn').value = l.nome; espEl('norSug').hidden = true; try { localStorage.setItem('itq_nor', JSON.stringify(l)); } catch (e) {} norVai(); }
function norPrendi(i) { const c = NOR.sug[i]; if (c) norLuogo({ nome: `${c[0]} (${c[1]})`, lat: c[2], lon: c[3] }); }
function norQui() {
  if (userLat != null) { norLuogo({ nome: 'La mia posizione', lat: userLat, lon: userLon }); return; }
  if (!navigator.geolocation) { showToast('Il browser non può dirmi dove sei.'); return; }
  navigator.geolocation.getCurrentPosition(p => { userLat = p.coords.latitude; userLon = p.coords.longitude; norQui(); }, () => showToast('Posizione non disponibile: scrivi il nome di un comune.'), { timeout: 12000 });
}
function norSetMag(m) { NOR.mag = m; espOn('norMag', m); norVai(); }
async function norVai() {
  const out = espEl('norOut'), l = NOR.luogo, tok = ++NOR.tok;
  if (!l) { out.innerHTML = '<div class="esp-att">Scrivi un comune per cominciare.</div>'; return; }
  out.innerHTML = espAttesa('Cerco nei cataloghi…');
  try {
    const p = { lat: l.lat, lon: l.lon, mag: NOR.mag }, R = await norCalcola(p);
    if (tok !== NOR.tok) return;
    out.innerHTML = norHtml(R, p, 'norCv'); norGrafico('norCv', R.anni);
  } catch (e) { if (tok === NOR.tok) out.innerHTML = espErr('Non riesco a leggere il catalogo INGV.', 'norVai()'); }
}

/* ================================================================
   ONDE IN VIAGGIO
================================================================ */
const ONDE = { map: null, ev: null, t: 0, max: 60, vel: 5, raf: 0, sta: [], tok: 0, lay: null };
async function ondeAvvio() {
  if (!ONDE.map) { ONDE.map = espMappa('ondeMap', [42.5, 12.5], 6); espPP('ondePP', false); espOn('ondeVel', ONDE.vel); }
  await espScelta('ondeSel'); ondeCarica(ESP_EV);
}
function ondeScegli(id) { const e = _espEvs.get(id); if (e) { ESP_EV = e; if (_espFatto.ascolta) _espFatto.ascolta = false; ondeCarica(e); } }
async function ondeCarica(ev) {
  ondeFerma(); const tok = ++ONDE.tok; ONDE.ev = ev; ONDE.sta = []; ONDE.t = 0;
  if (ONDE.lay) ONDE.lay.remove();
  const g = ONDE.lay = L.layerGroup().addTo(ONDE.map), ll = [ev.lat, ev.lon];
  ONDE.cs = L.circle(ll, { radius: 0, color: '#C2410C', weight: 3, fillColor: '#C2410C', fillOpacity: .1, interactive: false }).addTo(g);
  ONDE.cp = L.circle(ll, { radius: 0, color: '#1D4ED8', weight: 2, fill: false, interactive: false }).addTo(g);
  L.circleMarker(ll, { radius: 6, color: '#fff', weight: 2, fillColor: '#1C1917', fillOpacity: 1 }).bindTooltip(_esc(ev.place)).addTo(g);
  const casa = espEl('ondeCasa'), dCasa = userLat != null ? haverDist(userLat, userLon, ev.lat, ev.lon) : null;
  ONDE.casa = dCasa != null ? _rsTimes(dCasa, ev.depth) : null;
  if (dCasa != null) {
    ONDE.mCasa = L.marker([userLat, userLon], { icon: espPalla(`<span class="ic">${IC.home}</span>`, '#3F4A73'), interactive: false }).addTo(g);
    const I = feltIntensity(ev.mag, ev.depth, dCasa), T = ONDE.casa;
    casa.innerHTML = `<div class="felt-card"><div class="felt-h">A casa tua · ${espInt(dCasa)} km</div>
      <div class="esp-due"><div id="ondeCP"><b>${espInt(T.p)} s</b><span>arrivano le onde P</span></div><div id="ondeCS"><b>${espInt(T.s)} s</b><span>arrivano le onde S</span></div></div>
      <p class="felt-p">Tra le due passano ${espInt(T.s - T.p)} secondi. Intensità stimata: <b>${feltTitle(I).toLowerCase()}</b>.</p></div>`;
  } else casa.innerHTML = '<div class="felt-card"><div class="felt-h">A casa tua</div><p class="felt-p">Attiva la posizione con il segnaposto in alto, poi riapri questa sezione: ti dico dopo quanti secondi arrivano le onde.</p></div>';
  ONDE.max = Math.min(180, Math.max(40, (dCasa != null && dCasa < 550 ? ONDE.casa.s + 10 : 0)));
  const r = Math.max(60, Math.min(300, ONDE.max * 2.2));
  const inquadra = km => ONDE.map.fitBounds(L.latLng(ll).toBounds(km * 2000), { animate: false });
  setTimeout(() => { if (tok === ONDE.tok) { ONDE.map.invalidateSize(); inquadra(r); } }, 60);
  espEl('ondeT').max = ONDE.max; ondeVai(0);
  const sub = espEl('ondeStaSub'); sub.innerHTML = '<span class="spin"></span> Cerco le stazioni…';
  try {
    const sta = await espStazioni(ev, 14); if (tok !== ONDE.tok) return;
    if (!sta.length) throw new Error('vuoto');
    ONDE.max = Math.min(180, Math.max(ONDE.max, _rsTimes(sta[sta.length - 1].dist, ev.depth).s + 20)); espEl('ondeT').max = ONDE.max;
    ONDE.sta = sta.map(s => ({ ...s, tt: _rsTimes(s.dist, ev.depth), stato: 'attesa', mk: L.circleMarker([s.lat, s.lon], { radius: 6, color: '#fff', weight: 1.5, fillColor: '#A8A29E', fillOpacity: 1 }).bindTooltip(`${_esc(s.net)}.${_esc(s.sta)} · ${Math.round(s.dist)} km`).addTo(g) }));
    ondeDisegna(); const ot = Date.parse(ev.time); let ok = 0, fatti = 0;
    await Promise.all(ONDE.sta.map(async s => {
      try { s.tr = await espTraccia(s, ot - 5000, ot + ONDE.max * 1000); s.stato = 'ok'; ok++; } catch (e) { s.stato = 'no'; }
      if (tok !== ONDE.tok) return; fatti++; sub.innerHTML = `<span class="spin"></span> Scarico i tracciati: ${fatti} di ${ONDE.sta.length}`; ondeDisegna();
    }));
    if (tok !== ONDE.tok) return;
    /* restano le stazioni che hanno registrato davvero, al massimo otto */
    if (ok) { const tieni = ONDE.sta.filter(s => s.stato === 'ok'); while (tieni.length > 8) tieni.splice(1 + (tieni.length >> 2), 1);
      ONDE.sta.forEach(s => { if (!tieni.includes(s)) s.mk.remove(); }); ONDE.sta = tieni; ondeVai(ONDE.t); }
    sub.textContent = ok ? 'Tracciati veri, dalla stazione più vicina alla più lontana. Le linee tratteggiate sono gli arrivi stimati.' : 'Le stazioni non hanno dati per questo terremoto: l\'animazione funziona lo stesso.';
  } catch (e) { if (tok === ONDE.tok) { sub.textContent = 'Non riesco a caricare le stazioni: l\'animazione funziona lo stesso.'; ondeDisegna(); } }
}
function ondeSetVel(v) { ONDE.vel = v; espOn('ondeVel', v); }
function ondeVai(t, mano) {
  if (mano) ondeFerma();
  ONDE.t = Math.max(0, Math.min(ONDE.max, t)); const ev = ONDE.ev; if (!ev) return;
  espEl('ondeT').value = ONDE.t; espEl('ondeSec').textContent = Math.floor(ONDE.t) + ' s';
  /* le onde partono in profondità: in superficie il cerchio compare solo quando ci arrivano */
  const rag = v => { const R = v * ONDE.t, d = Math.max(ev.depth, 1); return R > d ? Math.sqrt(R * R - d * d) * 1000 : 0; };
  ONDE.cp.setRadius(rag(6)); ONDE.cs.setRadius(rag(3.5));
  for (const s of ONDE.sta) {
    const col = ONDE.t >= s.tt.s ? '#C2410C' : ONDE.t >= s.tt.p ? '#1D4ED8' : '#A8A29E';
    if (s.col !== col) { s.col = col; s.mk.setStyle({ fillColor: col }); s.mk.setRadius(col === '#A8A29E' ? 6 : col === '#1D4ED8' ? 8 : 10); }
  }
  if (ONDE.casa) { espEl('ondeCP').classList.toggle('on', ONDE.t >= ONDE.casa.p); espEl('ondeCS').classList.toggle('on', ONDE.t >= ONDE.casa.s); }
  ondeDisegna();
}
function ondePlay() {
  if (ONDE.raf) { ondeFerma(); return; }
  if (!ONDE.ev) return; if (ONDE.t >= ONDE.max - .05) ondeVai(0);
  espPP('ondePP', true); let prima = performance.now();
  const passo = ora => { const dt = Math.min(100, ora - prima) / 1000; prima = ora; ondeVai(ONDE.t + dt * ONDE.vel); if (ONDE.t >= ONDE.max) { ondeFerma(); return; } ONDE.raf = requestAnimationFrame(passo); };
  ONDE.raf = requestAnimationFrame(passo);
}
function ondeFerma() { if (ONDE.raf) { cancelAnimationFrame(ONDE.raf); ONDE.raf = 0; } if (ONDE.map) espPP('ondePP', false); }
function ondeDisegna() {
  const n = ONDE.sta.length; if (!n) { const v = _labCanvas('ondeCv', 10); v.ctx.clearRect(0, 0, v.w, v.h); return; }
  const rh = 50, { ctx: c, w, h } = _labCanvas('ondeCv', n * rh + 20), ot = Date.parse(ONDE.ev.time), x0 = 78, x1 = w - 4, X = s => x0 + s / ONDE.max * (x1 - x0);
  ONDE.sta.forEach((s, i) => {
    const mid = i * rh + rh / 2;
    if (i) { c.strokeStyle = '#EFE8DC'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, i * rh); c.lineTo(w, i * rh); c.stroke(); }
    c.textAlign = 'left'; c.fillStyle = '#1C1917'; c.font = '600 12px Inter,system-ui,sans-serif'; c.fillText(s.net + '.' + s.sta, 0, mid - 2);
    c.fillStyle = '#5F574F'; c.font = '11.5px Inter,system-ui,sans-serif'; c.fillText(Math.round(s.dist) + ' km', 0, mid + 13);
    for (const [t, col] of [[s.tt.p, '#1D4ED8'], [s.tt.s, '#C2410C']]) { c.strokeStyle = col; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(X(t), i * rh + 4); c.lineTo(X(t), (i + 1) * rh - 4); c.stroke(); c.setLineDash([]); }
    if (s.stato === 'ok') espDisegnaTraccia(c, s.tr, ot, ot + ONDE.max * 1000, x0, x1, mid, rh * .44, ot + ONDE.t * 1000);
    else { c.fillStyle = '#8A8075'; c.fillText(s.stato === 'no' ? 'nessun dato' : 'in caricamento…', x0 + 6, mid + 4); }
  });
  c.strokeStyle = '#1C1917'; c.lineWidth = 1; c.beginPath(); c.moveTo(X(ONDE.t), 0); c.lineTo(X(ONDE.t), h - 20); c.stroke();
  c.fillStyle = '#5F574F'; c.font = '11px Inter,system-ui,sans-serif'; c.textAlign = 'center';
  const passo = ONDE.max > 100 ? 30 : ONDE.max > 50 ? 20 : 10; for (let s = 0; s <= ONDE.max - passo / 3; s += passo) c.fillText(s + ' s', Math.max(x0 + 6, X(s)), h - 5);
}

/* ================================================================
   ASCOLTA
================================================================ */
const ASC = { righe: [], vel: 60, ac: null, src: null, raf: 0, on: -1, tok: 0 };
async function ascAvvio() { espOn('ascVel', ASC.vel); await espScelta('ascSel'); ascCarica(ESP_EV); }
function ascScegli(id) { const e = _espEvs.get(id); if (e) { ESP_EV = e; if (_espFatto.onde) _espFatto.onde = false; ascCarica(e); } }
function ascSetVel(v) { ASC.vel = v; espOn('ascVel', v); const i = ASC.on; ascFerma(); if (i >= 0) ascSuona(i); }
async function ascCarica(ev) {
  ascFerma(); const tok = ++ASC.tok, out = espEl('ascOut'); ASC.righe = [];
  out.innerHTML = espAttesa('Cerco le stazioni…');
  try {
    const sta = await espStazioni(ev, 12); if (tok !== ASC.tok) return;
    if (!sta.length) throw new Error('vuoto');
    const ot = Date.parse(ev.time), dur = ev.mag >= 5 ? 300 : ev.mag >= 4 ? 210 : 150; let fatti = 0;
    out.innerHTML = espAttesa(`Scarico ${sta.length} registrazioni…`);
    /* bastano sei registrazioni buone: non si aspettano le stazioni più lente */
    const buone = [];
    await new Promise(fine => sta.forEach(async s => {
      try { const tr = await espTraccia(s, ot - 5000, ot + dur * 1000); if (buone.length < 6) buone.push({ ...s, tr }); } catch (e) { /* stazione senza dati */ }
      fatti++; if (tok === ASC.tok && buone.length < 6) out.innerHTML = espAttesa(`Scarico le registrazioni: ${buone.length} di 6`);
      if (buone.length >= 6 || fatti === sta.length) fine();
    }));
    if (tok !== ASC.tok) return;
    ASC.righe = buone.sort((a, b) => a.dist - b.dist);
    if (!ASC.righe.length) { out.innerHTML = espErr('Le stazioni non hanno ancora dati per questo terremoto.', 'ascCarica(ESP_EV)'); return; }
    out.innerHTML = ASC.righe.map((s, i) => `<section class="panel asc"><button type="button" class="esp-pp" id="ascPP${i}" onclick="ascSuona(${i})"></button>
      <div class="asc-n"><b>${i === 0 ? 'La più vicina' : i === ASC.righe.length - 1 ? 'La più lontana' : 'Stazione ' + _esc(s.sta)}</b><span>${_esc(s.net)}.${_esc(s.sta)} · ${Math.round(s.dist)} km dall'epicentro</span></div>
      <canvas id="ascCv${i}" class="lab-cv"></canvas></section>`).join('');
    ASC.righe.forEach((_, i) => { espPP('ascPP' + i, false); ascDisegna(i, 0); });
  } catch (e) { if (tok === ASC.tok) out.innerHTML = espErr(e.message === 'vuoto' ? 'Nessuna stazione accesa vicino a questo epicentro.' : 'Non riesco a scaricare le registrazioni.', 'ascCarica(ESP_EV)'); }
}
function ascDisegna(i, f) {
  const s = ASC.righe[i]; if (!s || !espEl('ascCv' + i)) return;
  const { ctx, w, h } = _labCanvas('ascCv' + i, 58), T = s.tr.data.length / s.tr.sr * 1000, t0 = s.tr.start;
  if (f > 0) { ctx.fillStyle = '#FBE9DF'; ctx.fillRect(0, 0, w * f, h); }
  espDisegnaTraccia(ctx, s.tr, t0, t0 + T, 0, w, h / 2, h * .46, Infinity);
  if (f > 0) { ctx.fillStyle = '#C2410C'; ctx.fillRect(w * f - 1, 0, 2, h); }
}
/* da registrazione a suono: stesso segnale, letto "vel" volte più in fretta */
function ascCampioni(tr, vel, hz) {
  const d = tr.data, passo = tr.sr * vel / hz, n = Math.max(1, Math.floor((d.length - 1) / passo)), out = new Float32Array(n), sfuma = Math.min(n >> 1, Math.round(hz * .02));
  for (let i = 0; i < n; i++) {
    const x = i * passo, k = Math.floor(x), v = (d[k] + (d[k + 1] - d[k]) * (x - k)) / tr.max;
    /* si alzano un po' le parti deboli, altrimenti si sentirebbe solo la scossa principale */
    out[i] = Math.sign(v) * Math.pow(Math.abs(v), .7) * .85 * Math.min(1, i / sfuma, (n - 1 - i) / sfuma);
  }
  return out;
}
function ascSuona(i) {
  if (ASC.on === i) { ascFerma(); return; }
  ascFerma(); const s = ASC.righe[i]; if (!s) return;
  try {
    ASC.ac = ASC.ac || new (window.AudioContext || window.webkitAudioContext)();
    const ac = ASC.ac; if (ac.state !== 'running') ac.resume();
    const c = ascCampioni(s.tr, ASC.vel, ac.sampleRate), buf = ac.createBuffer(1, c.length, ac.sampleRate); buf.getChannelData(0).set(c);
    const src = ASC.src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination);
    ASC.on = i; espPP('ascPP' + i, true);
    src.onended = () => { if (ASC.src === src) ascFerma(); };
    src.start(); const inizio = ac.currentTime;
    const passo = () => { if (ASC.src !== src) return; ascDisegna(i, Math.min(1, Math.max(.001, (ac.currentTime - inizio) / buf.duration))); ASC.raf = requestAnimationFrame(passo); };
    passo();
  } catch (e) { ascFerma(); showToast('Questo browser non riesce a riprodurre il suono.'); }
}
function ascFerma() {
  const i = ASC.on, src = ASC.src; ASC.on = -1; ASC.src = null; cancelAnimationFrame(ASC.raf);
  if (src) try { src.stop(); } catch (e) {}
  if (i >= 0 && espEl('ascPP' + i)) { espPP('ascPP' + i, false); ascDisegna(i, 0); }
}

/* ================================================================
   SOTTOSUOLO — sezione verticale
================================================================ */
const SOT_PRE = [
  { n: 'Tirreno e Calabria', a: [40.1, 14.1], b: [38.0, 16.9], w: 60, da: 2005, m: 2.5, t: 'Le scosse formano una fascia che scende verso il Tirreno fino a centinaia di chilometri. È la placca ionica che si infila sotto la Calabria: lì sotto è ancora abbastanza fredda e rigida da rompersi.' },
  { n: 'Norcia e Amatrice', a: [42.62, 12.8], b: [42.98, 13.6], w: 12, da: 2016, m: 2, t: 'Quasi tutto avviene nei primi 10-12 km. Più sotto la roccia è calda e si deforma senza spezzarsi. La faglia del 2016 scende inclinata verso sud-ovest, ma qui si vede solo una nuvola: le posizioni calcolate giorno per giorno non sono abbastanza precise da disegnarla.' },
  { n: 'Etna', a: [37.75, 14.75], b: [37.75, 15.25], w: 10, da: 2015, m: 1.5, t: 'Sotto l\'Etna le scosse accompagnano la risalita del magma e il lento scivolare del fianco orientale verso il mare.' },
  { n: 'Campi Flegrei', a: [40.83, 14.06], b: [40.83, 14.2], w: 6, da: 2022, m: 1, t: 'Scosse piccole e vicinissime alla superficie, quasi tutte entro 3-4 km: per questo a Pozzuoli si sentono anche quelle deboli.' },
  { n: 'Emilia', a: [44.55, 10.95], b: [45.1, 11.2], w: 45, da: 2005, m: 2, t: 'Sotto la pianura, nascosto da chilometri di sedimenti, l\'Appennino spinge ancora verso nord. La sequenza del 2012 è avvenuta su queste pieghe sepolte.' }
];
const SOT = { map: null, i: 0, a: null, b: null, evs: [], pts: [], tok: 0, sel: null };
function sotAvvio() {
  SOT.map = espMappa('sotMap', [40, 15], 6);
  espEl('sotPre').innerHTML = SOT_PRE.map((p, i) => `<button type="button" data-v="${i}" onclick="sotZona(${i})">${p.n}</button>`).join('');
  SOT.lay = L.layerGroup().addTo(SOT.map); SOT.ren = L.canvas({ padding: .3 });
  const mk = (k, t) => { const m = L.marker([0, 0], { icon: espPalla(t, '#C2410C'), draggable: true, autoPan: true, zIndexOffset: 1000, title: 'Trascina il punto ' + t }).addTo(SOT.map);
    m.on('drag', () => { const p = m.getLatLng(); SOT[k] = [p.lat, p.lng]; sotLinea(); }); m.on('dragend', () => { SOT.libera = true; sotCarica(); }); return m; };
  SOT.ma = mk('a', 'A'); SOT.mb = mk('b', 'B');
  SOT.fascia = L.polygon([], { color: '#C2410C', weight: 1.5, fillOpacity: .08, interactive: false }).addTo(SOT.map);
  SOT.linea = L.polyline([], { color: '#C2410C', weight: 3, interactive: false }).addTo(SOT.map);
  sotZona(0);
}
function sotZona(i) {
  const p = SOT_PRE[i]; SOT.i = i; SOT.libera = false; SOT.a = p.a.slice(); SOT.b = p.b.slice(); espOn('sotPre', i);
  SOT.ma.setLatLng(SOT.a); SOT.mb.setLatLng(SOT.b); sotLinea();
  setTimeout(() => { SOT.map.invalidateSize(); SOT.map.fitBounds(SOT.fascia.getBounds(), { padding: [24, 24], animate: false }); }, 60);
  sotCarica();
}
/* coordinate in km rispetto ad A: "x" lungo la linea, "y" di lato */
function sotGeo() {
  const [la, lo] = SOT.a, k = 111.19, c = Math.cos((SOT.a[0] + SOT.b[0]) / 2 * Math.PI / 180), dx = (SOT.b[1] - lo) * k * c, dy = (SOT.b[0] - la) * k, L_ = Math.max(1, Math.hypot(dx, dy)), ux = dx / L_, uy = dy / L_;
  return { L: L_, proietta: (lat, lon) => { const x = (lon - lo) * k * c, y = (lat - la) * k; return [x * ux + y * uy, -x * uy + y * ux]; }, punto: (x, y) => [la + (x * uy + y * ux) / k, lo + (x * ux - y * uy) / (k * c)] };
}
function sotLinea() {
  const g = sotGeo(), w = SOT_PRE[SOT.i].w / 2;
  SOT.linea.setLatLngs([SOT.a, SOT.b]); SOT.fascia.setLatLngs([g.punto(0, w), g.punto(g.L, w), g.punto(g.L, -w), g.punto(0, -w)]);
}
async function sotCarica() {
  const p = SOT_PRE[SOT.i], tok = ++SOT.tok, sub = espEl('sotSub'), b = SOT.fascia.getBounds(), g = sotGeo(), w = p.w / 2;
  espEl('sotTit').textContent = SOT.libera ? 'La tua sezione' : p.n; sub.innerHTML = '<span class="spin"></span> Scarico le scosse…';
  espEl('sotNota').innerHTML = SOT.libera ? '' : `<div class="felt-card"><div class="felt-h">Cosa stai guardando</div><p class="esp-p">${p.t}</p></div>`;
  try {
    const l = await espQuery({ starttime: p.da + '-01-01T00:00:00', minmag: p.m, minlat: b.getSouth().toFixed(3), maxlat: b.getNorth().toFixed(3), minlon: b.getWest().toFixed(3), maxlon: b.getEast().toFixed(3) });
    if (tok !== SOT.tok) return;
    SOT.evs = l.map(e => { const [x, y] = g.proietta(e.lat, e.lon); return { e, x, y }; }).filter(o => o.x >= 0 && o.x <= g.L && Math.abs(o.y) <= w);
    SOT.L = g.L; SOT.sel = null; SOT.lay.clearLayers();
    SOT.evs.forEach(o => L.circleMarker([o.e.lat, o.e.lon], { renderer: SOT.ren, radius: Math.max(1.5, (o.e.mag - p.m) * 2 + 1.5), stroke: false, fillColor: depthCol(o.e.depth), fillOpacity: .6, interactive: false }).addTo(SOT.lay));
    espEl('sotSel').textContent = 'Tocca un punto per sapere di che scossa si tratta.';
    sotDisegna();
    sub.textContent = SOT.evs.length ? `${SOT.evs.length === 1 ? '1 scossa' : espInt(SOT.evs.length) + ' scosse'} da magnitudo ${espN(p.m)} dal ${p.da}, in una fascia larga ${p.w} km.${l.length >= 20000 ? ' Sono le prime 20.000: accorcia la linea per vederle tutte.' : ''} ${SOT.esag > 1.15 ? `La profondità è ingrandita ${espN(SOT.esag)} volte.` : SOT.esag < .87 ? `La profondità è schiacciata: in realtà scende ${espN(1 / SOT.esag)} volte di più.` : 'Altezza e larghezza sono nella stessa scala.'}` : `Nessuna scossa da magnitudo ${espN(p.m)} dal ${p.da} sotto questa linea.`;
  } catch (e) { if (tok === SOT.tok) sub.innerHTML = 'Non riesco a scaricare le scosse. <button type="button" class="chip esp-riprova" onclick="sotCarica()">Riprova</button>'; }
}
function sotDisegna() {
  if (!SOT.L) return;
  const pr = SOT.evs.map(o => o.e.depth).sort((a, b) => a - b), q = pr[Math.floor(pr.length * .995)] || 10;
  const passi = [1, 2, 5, 10, 20, 50, 100, 200], zmax = [5, 10, 15, 20, 30, 40, 60, 100, 200, 300, 400, 500, 700].find(z => z >= q * 1.04) || 700;
  const larg = espEl('sotCv').parentElement.clientWidth - 32, l = 44, r = 8, t = 26, b = 24, pw = Math.max(200, larg - l - r), giusta = pw * zmax / SOT.L, ph = Math.max(190, Math.min(440, giusta));
  SOT.esag = ph / giusta;
  const { ctx: c, w } = _labCanvas('sotCv', ph + t + b), X = x => l + x / SOT.L * (w - l - r), Y = z => t + z / zmax * ph;
  c.fillStyle = '#FBF9F5'; c.fillRect(l, t, w - l - r, ph); c.font = '11px Inter,system-ui,sans-serif';
  const pz = passi.find(p => zmax / p <= 6) || 200, px = passi.find(p => SOT.L / p <= 6) || 200;
  for (let z = 0; z <= zmax; z += pz) { c.strokeStyle = z ? '#EFE8DC' : '#1C1917'; c.lineWidth = z ? 1 : 1.5; c.beginPath(); c.moveTo(l, Y(z)); c.lineTo(w - r, Y(z)); c.stroke(); c.fillStyle = '#5F574F'; c.textAlign = 'right'; c.fillText(z ? z + ' km' : '0', l - 6, Y(z) + 4); }
  c.textAlign = 'center'; for (let x = 0; x <= SOT.L; x += px) c.fillText(x + (x ? '' : ' km'), Math.max(l + 10, Math.min(w - 14, X(x))), t + ph + 16);
  c.fillStyle = '#C2410C'; c.font = '700 14px Inter,system-ui,sans-serif'; c.fillText('A', l + 6, 17); c.fillText('B', w - r - 6, 17); c.fillStyle = '#5F574F'; c.font = '11px Inter,system-ui,sans-serif'; c.fillText('superficie', (l + w) / 2, 17);
  const m0 = SOT_PRE[SOT.i].m; SOT.pts = [];
  SOT.evs.slice().sort((p, q) => p.e.mag - q.e.mag).forEach(o => {
    if (o.e.depth > zmax) return; const x = X(o.x), y = Y(Math.max(0, o.e.depth)), rr = Math.max(1.6, 1.6 + (o.e.mag - m0) * 2.4);
    c.globalAlpha = o.e.mag >= m0 + 2 ? .9 : .5; c.fillStyle = depthCol(o.e.depth); c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill();
    if (o.e.mag >= m0 + 2) { c.strokeStyle = '#1C1917'; c.lineWidth = .8; c.stroke(); } SOT.pts.push({ x, y, r: rr, e: o.e });
  });
  c.globalAlpha = 1;
  if (SOT.sel) { const s = SOT.pts.find(o => o.e === SOT.sel); if (s) { c.strokeStyle = '#1C1917'; c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, s.r + 4, 0, 7); c.stroke(); } }
}
function sotTocca(ev) {
  const r = espEl('sotCv').getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top; let b = null, bd = 22;
  /* a parità di vicinanza vince la scossa più forte, più facile da centrare */
  for (const p of SOT.pts) { const d = Math.max(0, Math.hypot(p.x - x, p.y - y) - p.r); if (d <= bd) { bd = d; b = p; } }
  if (!b) return; SOT.sel = b.e; sotDisegna();
  espEl('sotSel').innerHTML = `<b>M${espN(b.e.mag)}</b> · ${_esc(b.e.place)} · ${_oraIt(b.e.time)} · ${espN(b.e.depth)} km di profondità <button type="button" class="chip esp-riprova" onclick="openEvDetail(SOT.sel)">Apri la scheda</button>`;
}

/* ================================================================
   RIVIVI UNA SEQUENZA
================================================================ */
const RIV_SEQ = [
  { n: 'Centro Italia 2016', c: [42.8, 13.15], r: 60, da: '2016-08-20', a: '2017-03-01', m: 2.5, t: 'Tre atti in cinque mesi. Il 24 agosto si rompe la faglia tra Accumoli e Amatrice; il 26 ottobre l\'attività salta a nord, verso Visso; il 30 ottobre la scossa più forte, a Norcia, riempie il vuoto rimasto in mezzo. A gennaio tocca alla zona di Campotosto, a sud.' },
  { n: 'L\'Aquila 2009', c: [42.38, 13.38], r: 40, da: '2009-01-01', a: '2009-07-15', m: 2, t: 'Per mesi uno sciame di piccole scosse vicino alla città, poi il 6 aprile la scossa principale. Il giorno dopo l\'attività si allarga a sud-est e a nord, verso Campotosto. Quasi sempre, però, sciami come quello finiscono senza una scossa forte.' },
  { n: 'Emilia 2012', c: [44.87, 11.1], r: 45, da: '2012-05-15', a: '2012-08-01', m: 2, t: 'Il 20 maggio la prima scossa forte, vicino a Finale Emilia. Nove giorni dopo la seconda, più a ovest, vicino a Medolla: ha colpito edifici già indeboliti.' },
  { n: 'Costa marchigiana 2022', c: [43.98, 13.32], r: 40, da: '2022-11-05', a: '2023-02-01', m: 2, t: 'Due scosse forti a un minuto di distanza, in mare, davanti a Fano e Pesaro. Poi le repliche, che rallentano nel giro di poche settimane.' },
  { n: 'Campi Flegrei', c: [40.83, 14.13], r: 8, da: '2022-01-01', a: null, m: 1.5, t: 'Qui non c\'è una scossa principale con le sue repliche: il suolo si solleva lentamente (bradisismo) e le scosse arrivano a gruppi, a ondate, per anni.' }
];
const RIV = { map: null, i: 0, evs: [], k: 0, f: 0, dur: 45, raf: 0, tok: 0 };
function rivAvvio() {
  RIV.map = espMappa('rivMap', RIV_SEQ[0].c, 9); RIV.ren = L.canvas({ padding: .3 }); RIV.lay = L.layerGroup().addTo(RIV.map);
  addSourcesToggle(RIV.map);
  espEl('rivSeq').innerHTML = RIV_SEQ.map((s, i) => `<button type="button" data-v="${i}" onclick="rivScegli(${i})">${s.n}</button>`).join('');
  espPP('rivPP', false); espOn('rivVel', RIV.dur); rivScegli(0);
}
function rivSetVel(v) { RIV.dur = v; espOn('rivVel', v); }
async function rivScegli(i) {
  rivFerma(); const s = RIV_SEQ[i], tok = ++RIV.tok; RIV.i = i; espOn('rivSeq', i); RIV.evs = []; RIV.lay.clearLayers(); RIV.k = 0; RIV.f = 0;
  espEl('rivOra').innerHTML = '<span class="spin"></span> Scarico la sequenza…'; espEl('rivNota').innerHTML = `<div class="felt-card"><div class="felt-h">Cosa succede</div><p class="esp-p">${s.t}</p></div>`;
  setTimeout(() => { if (tok === RIV.tok) { RIV.map.invalidateSize(); RIV.map.fitBounds(L.latLng(s.c).toBounds(s.r * 1500), { animate: false }); } }, 60);
  try {
    const evs = await espQuery({ starttime: s.da + 'T00:00:00', ...(s.a ? { endtime: s.a + 'T00:00:00' } : {}), minmag: s.m, lat: s.c[0], lon: s.c[1], maxradiuskm: s.r });
    if (tok !== RIV.tok) return;
    RIV.t0 = Date.parse(s.da + 'T00:00:00Z'); RIV.t1 = s.a ? Date.parse(s.a + 'T00:00:00Z') : Date.now();
    RIV.evs = evs.map(e => ({ e, mk: null })); RIV.top = Math.max(...evs.map(e => e.mag)); rivVai(0);
  } catch (e) { if (tok === RIV.tok) espEl('rivOra').innerHTML = `Non riesco a scaricare la sequenza. <button type="button" class="chip esp-riprova" onclick="rivScegli(${i})">Riprova</button>`; }
}
const rivStile = eta => eta < .02 ? { fillColor: '#C2410C', fillOpacity: .85 } : eta < .08 ? { fillColor: '#E08A4F', fillOpacity: .6 } : { fillColor: '#3F4A73', fillOpacity: .28 };
function rivVai(f, mano) {
  if (mano) rivFerma(); if (!RIV.evs.length) return;
  f = Math.max(0, Math.min(1, f)); const T = RIV.t1 - RIV.t0, t = RIV.t0 + T * f, m0 = RIV_SEQ[RIV.i].m, E = RIV.evs;
  while (RIV.k > 0 && E[RIV.k - 1].e.t > t) { const o = E[--RIV.k]; if (o.mk) RIV.lay.removeLayer(o.mk); o.st = null; }
  while (RIV.k < E.length && E[RIV.k].e.t <= t) {
    const o = E[RIV.k++];
    if (!o.mk) { const forte = o.e.mag >= Math.max(4, RIV.top - 1.5); o.mk = L.circleMarker([o.e.lat, o.e.lon], { renderer: RIV.ren, radius: Math.max(2, 2 + Math.pow(Math.max(0, o.e.mag - m0), 1.25) * 2.6), stroke: forte, color: '#1C1917', weight: 1.2 }); o.mk.bindPopup(() => `<b>M${espN(o.e.mag)}</b> · ${_esc(o.e.place)}<br>${_oraIt(o.e.time)}`); }
    RIV.lay.addLayer(o.mk);
  }
  /* cambia colore solo a chi passa da una fascia d'età all'altra */
  for (let i = RIV.k - 1; i >= 0; i--) { const o = E[i], s = rivStile((t - o.e.t) / T); if (o.st === s.fillColor) { if (s.fillColor === '#3F4A73') break; continue; } o.st = s.fillColor; o.mk.setStyle(s); }
  RIV.f = f; espEl('rivT').value = Math.round(f * 1000);
  let forte = null; for (let i = RIV.k - 1; i >= 0 && t - E[i].e.t < T * .05; i--) if (E[i].e.mag >= Math.max(3.5, RIV.top - 1.6) && (!forte || E[i].e.mag > forte.mag)) forte = E[i].e;
  espEl('rivOra').innerHTML = `<b>${new Date(t).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', year: 'numeric' })}</b><span>${espInt(RIV.k)} ${RIV.k === 1 ? 'scossa' : 'scosse'} finora, da magnitudo ${espN(m0)}</span>${forte ? `<em>M${espN(forte.mag)} · ${_esc(forte.place)} · ${_oraIt(forte.time)}</em>` : ''}`;
  rivDisegna();
}
function rivPlay() {
  if (RIV.raf) { rivFerma(); return; } if (!RIV.evs.length) return; if (RIV.f >= .999) rivVai(0);
  espPP('rivPP', true); let prima = performance.now();
  const passo = ora => { const dt = Math.min(100, ora - prima) / 1000; prima = ora; rivVai(RIV.f + dt / RIV.dur); if (RIV.f >= 1) { rivFerma(); return; } RIV.raf = requestAnimationFrame(passo); };
  RIV.raf = requestAnimationFrame(passo);
}
function rivFerma() { if (RIV.raf) { cancelAnimationFrame(RIV.raf); RIV.raf = 0; } if (RIV.map) espPP('rivPP', false); }
/* lo sfondo con migliaia di barre si disegna una volta sola, poi si sposta solo il cursore */
function rivDisegna() {
  if (!RIV.evs.length) return;
  const h = 120, { ctx: c, w } = _labCanvas('rivCv', h), dpr = devicePixelRatio || 1, m0 = RIV_SEQ[RIV.i].m - .5, b = 20, X = t => (t - RIV.t0) / (RIV.t1 - RIV.t0) * w;
  if (!RIV.bg || RIV.bgK !== RIV.tok + '|' + w) {
    const o = RIV.bg = document.createElement('canvas'); RIV.bgK = RIV.tok + '|' + w; o.width = w * dpr; o.height = h * dpr; const g = o.getContext('2d'); g.scale(dpr, dpr);
    for (const { e } of RIV.evs) { const y = (h - b - 6) * (e.mag - m0) / (RIV.top - m0); g.fillStyle = e.mag >= Math.max(4, RIV.top - 1.5) ? '#C2410C' : 'rgba(63,74,115,.45)'; g.fillRect(X(e.t) - .6, h - b - y, e.mag >= RIV.top - 1.5 ? 2 : 1.2, y); }
    g.fillStyle = '#E3DBCC'; g.fillRect(0, h - b, w, 1); g.fillStyle = '#5F574F'; g.font = '11px Inter,system-ui,sans-serif';
    for (let k = 0; k <= 3; k++) { g.textAlign = k === 0 ? 'left' : k === 3 ? 'right' : 'center'; g.fillText(new Date(RIV.t0 + (RIV.t1 - RIV.t0) * k / 3).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', month: 'short', year: '2-digit' }), w * k / 3, h - 5); }
  }
  const x = w * RIV.f; c.fillStyle = '#FBE9DF'; c.fillRect(0, 0, x, h - b); c.drawImage(RIV.bg, 0, 0, w, h); c.fillStyle = '#1C1917'; c.fillRect(Math.min(w - 2, x), 0, 2, h - b);
}
function rivTocca(e) { const r = espEl('rivCv').getBoundingClientRect(); rivVai((e.clientX - r.left) / r.width, true); }

/* ================================================================
   LA SETTIMANA
================================================================ */
const SET = { at: 0, tok: 0, evs: [] };
const SET_MARE = /tirreno|ionio|adriatic|ligure|canale di sicilia|sardegna|stretto di messina|isole|eolie|egadi|ustica|pantelleria|costa (?!croat|sloven|franc|alban|grec|bosn|monten)|golfo|flegrei|vesuvio|etna/i;
const setItalia = e => { const p = extractProv(e.place); return p ? !!PROV_REG[p] || p === 'SU' : SET_MARE.test(e.place); };
/* zona in cui contare una scossa: la regione, oppure il mare o il vulcano */
function setZona(e) {
  const p = extractProv(e.place); if (p) return p === 'SU' ? 'Sardegna' : PROV_REG[p] || null;
  const s = e.place;
  return /flegrei/i.test(s) ? 'Campi Flegrei' : /vesuvio/i.test(s) ? 'Vesuvio' : /eolie/i.test(s) ? 'Isole Eolie' : /tirreno/i.test(s) ? 'Mar Tirreno' : /ionio/i.test(s) ? 'Mar Ionio' : /adriatic/i.test(s) ? 'Mare Adriatico' : /costa siciliana|costa sirac|costa catan|costa ragus|stretto di messina|egadi|ustica|canale di sicilia|pantelleria/i.test(s) ? 'Mare intorno alla Sicilia' : /calabra|ionica|crotonese|cosentina/i.test(s) ? 'Costa calabra' : /marchigian/i.test(s) ? 'Costa marchigiana' : /garganic|puglies/i.test(s) ? 'Costa pugliese' : null;
}
async function setCarica() {
  if (Date.now() - SET.at < 6e5) return;
  const tok = ++SET.tok, out = espEl('setOut'), now = Math.floor(Date.now() / 6e5) * 6e5, box = { minlat: 35, maxlat: 47.6, minlon: 6.3, maxlon: 19 };
  out.innerHTML = espAttesa('Conto le scosse della settimana…'); espEl('setZone').innerHTML = ''; setOggi();
  try {
    const evs = (await espQuery({ starttime: espIso(now - 7 * GIORNO), minmag: 0, ...box })).filter(setItalia); if (tok !== SET.tok) return;
    SET.evs = evs.slice().sort((a, b) => b.mag - a.mag);
    const n2 = evs.filter(e => e.mag >= 2).length, casa = userLat != null ? evs.filter(e => feltIntensity(e.mag, e.depth, haverDist(userLat, userLon, e.lat, e.lon)) >= 2.5).length : null;
    out.innerHTML = `<div class="lab-tiles"><div><b>${espInt(evs.length)}</b><span>scosse registrate in Italia</span></div><div><b>${espInt(n2)}</b><span>da magnitudo 2 in su</span></div></div>
      <section class="panel"><div class="panel-header"><h2>Le più forti</h2>${casa != null ? `<p>${casa ? (casa === 1 ? 'Una di queste scosse potresti averla sentita' : casa + ' scosse potresti averle sentite') + ' da casa tua.' : 'Da casa tua, secondo le stime, non se n\'è sentita nessuna.'}</p>` : ''}</div>
      <div class="lab-body esp-lista">${SET.evs.slice(0, 5).map((e, i) => `<button type="button" class="stf-row" onclick="openEvDetail(SET.evs[${i}])"><span class="mon-mag" style="background:${magCol(e.mag)}">${espN(e.mag)}</span><span class="n"><b>${_esc(e.place)}</b><span>${_oraIt(e.time)} · ${Math.round(e.depth)} km di profondità</span></span></button>`).join('') || '<p class="felt-p">Nessuna scossa.</p>'}</div></section>`;
  } catch (e) { if (tok === SET.tok) out.innerHTML = espErr('Non riesco a leggere i dati INGV.', 'setCarica()'); return; }
  const z = espEl('setZone'); z.innerHTML = espAttesa('Confronto con l\'ultimo anno…');
  try {
    const anno = (await espQuery({ starttime: espIso(now - 371 * GIORNO), minmag: 1.5, ...box })).filter(setItalia); if (tok !== SET.tok) return;
    const N = 53, sett = new Array(N).fill(0), zone = {};
    for (const e of anno) { const k = Math.min(N - 1, Math.max(0, Math.floor((now - e.t) / (7 * GIORNO)))); sett[k]++; const n = setZona(e); if (n) (zone[n] = zone[n] || new Array(N).fill(0))[k]++; }
    const med = a => { const s = a.slice(1).sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
    const solito = med(sett), r = sett[0] / Math.max(1, solito);
    const vive = Object.entries(zone).map(([n, a]) => ({ n, ora: a[0], sol: med(a) })).filter(o => o.ora >= 5 && o.ora >= 1.6 * o.sol && o.ora - o.sol >= 4).sort((a, b) => b.ora / (b.sol + 2) - a.ora / (a.sol + 2)).slice(0, 4);
    z.innerHTML = `<section class="panel esp-gap"><div class="panel-header"><h2>Rispetto al solito</h2><p>${r > 1.3 ? 'Settimana più vivace del solito' : r < .75 ? 'Settimana più calma del solito' : 'Settimana nella norma'}: ${sett[0]} scosse da magnitudo 1,5, di solito sono ${solito}.</p></div>
      <div class="lab-body"><canvas id="setCv" class="lab-cv"></canvas>
      ${vive.length ? `<div class="stf-top-h">Dove più del solito</div>${vive.map(o => `<div class="esp-riga"><b>${o.n}</b><span>${o.ora} scosse, di solito ${o.sol === 0 ? 'nessuna' : o.sol}</span></div>`).join('')}` : '<p class="felt-p">Nessuna zona si è mossa molto più del solito.</p>'}</div></section>`;
    setGrafico(sett.slice(0, 16).reverse(), solito); SET.at = Date.now();
  } catch (e) { if (tok === SET.tok) z.innerHTML = espErr('Il confronto con l\'ultimo anno non è disponibile.', 'SET.at=0;setCarica()'); }
}
function setGrafico(v, solito) {
  const { ctx: c, w, h } = _labCanvas('setCv', 130), mx = Math.max(1, ...v), b = 20, t = 14, bw = w / v.length, Y = n => h - b - (h - b - t) * n / mx; c.font = '11px Inter,system-ui,sans-serif'; c.textAlign = 'center';
  v.forEach((n, i) => { c.fillStyle = i === v.length - 1 ? '#C2410C' : '#C9CDDA'; c.fillRect(i * bw + bw * .14, Y(n), bw * .72, h - b - Y(n)); c.fillStyle = '#5F574F'; if (i === v.length - 1 || n === mx) c.fillText(n, (i + .5) * bw, Y(n) - 3); });
  c.strokeStyle = '#1C1917'; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(0, Y(solito)); c.lineTo(w, Y(solito)); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#5F574F'; c.textAlign = 'left'; c.fillText(`${v.length - 1} settimane fa`, 0, h - 5); c.textAlign = 'right'; c.fillText('questa', w, h - 5);
}
async function setOggi() {
  const p = _romeParts(Date.now()), d = await loadCptiData(), box = espEl('setOggi'), oggi = Date.UTC(2000, +p.month - 1, +p.day);
  if (!d.length) { box.innerHTML = ''; return; }
  const l = d.filter(e => e[1] && e[2] && e[6] >= 5).map(e => { let g = Math.round((Date.UTC(2000, e[1] - 1, e[2]) - oggi) / GIORNO); if (g > 183) g -= 366; if (g < -183) g += 366; return { e, g: Math.abs(g) }; });
  let v = l.filter(o => o.g === 0), tit = 'Accadde oggi'; if (!v.length) { v = l.filter(o => o.g <= 3); tit = 'Accadde in questi giorni'; }
  v = v.sort((a, b) => b.e[6] - a.e[6]).slice(0, 3);
  box.innerHTML = v.length ? `<section class="panel esp-gap"><div class="panel-header"><h2>${tit}</h2><p>Dal catalogo storico, terremoti da magnitudo 5 in su.</p></div><div class="lab-body">${v.map(({ e }) => `<div class="esp-riga"><b>${e[2]} ${MESI_IT[e[1] - 1].toLowerCase()} ${e[0]}</b><span>${_esc(e[3] || 'zona non indicata')}, magnitudo ${espN(e[6])}. ${new Date().getFullYear() - e[0]} anni fa.</span></div>`).join('')}</div></section>` : '';
}

/* ================================================================
   RICONOSCI LE SCOSSE — dal tracciato di una stazione a epicentro e magnitudo
   I calcoli (rete PhaseNet, epicentro, magnitudo) sono in rilevatore.js, in un processo separato
================================================================ */
const CER = { quando: 'ora', nota: null, sta: null, tok: 0, w: null, att: new Map(), n: 0, primo: null, cand: [], ic: 0, vicine: [], ev: [], ie: 0, t0: 0, map: null };
const CER_DENTRO = 2, CER_SOGLIA = .25, CER_PRIMA = 45, CER_DOPO = 95;
function cerLavora(fai, dati, passa) {
  if (!CER.w) {
    const w = CER.w = new Worker('./rilevatore.js');
    w.onmessage = ({ data: { id, ok, errore } }) => { const p = CER.att.get(id); if (!p) return; CER.att.delete(id); errore ? p[1](new Error(errore)) : p[0](ok); };
    w.onerror = e => { w.terminate(); CER.w = null; CER.att.forEach(p => p[1](new Error(e.message || 'il riconoscitore si è fermato'))); CER.att.clear(); };
  }
  return new Promise((ok, no) => { const id = ++CER.n; CER.att.set(id, [ok, no]); CER.w.postMessage({ id, fai, dati }, passa || []); });
}
async function cerAvvio() {
  cerSetQuando(CER.quando); if (CER.sta) return;
  const sel = espEl('cerSta');
  try {
    const r = await fetch(`${ST_BASE}?network=IV&level=station&format=text&channel=HHZ,EHZ&minlatitude=35&maxlatitude=48&minlongitude=6&maxlongitude=19.5&endafter=${espIso(Date.now())}`, { signal: AbortSignal.timeout(40000) });
    if (!r.ok || r.status === 204) throw new Error('HTTP ' + r.status);
    const m = new Map(); parseSta(await r.text(), 'IV').forEach(s => m.set(s.code, s));
    CER.sta = [...m.values()].sort((a, b) => (a.name || a.code).localeCompare(b.name || b.code, 'it'));
    let scelta = null; try { scelta = localStorage.getItem('itq_cer'); } catch (e) {}
    if (!m.has(scelta)) scelta = userLat != null ? cerLontane(CER.sta, userLat, userLon)[0].code : m.has('NRCA') ? 'NRCA' : CER.sta[0].code;
    sel.innerHTML = CER.sta.map(s => `<option value="${_esc(s.code)}"${s.code === scelta ? ' selected' : ''}>${_esc(s.name || s.code)} (${_esc(s.code)})</option>`).join(''); sel.disabled = false;
  } catch (e) { CER.sta = null; _espFatto.cerca = false; sel.innerHTML = '<option value="">Elenco non disponibile: riapri la sezione</option>'; }
}
const cerLontane = (l, lat, lon) => l.map(s => ({ ...s, dist: haverDist(lat, lon, s.lat, s.lon) })).sort((a, b) => a.dist - b.dist);
function cerSetQuando(v) {
  CER.quando = v; espOn('cerQuando', v);
  espEl('cerBoxData').hidden = v !== 'data'; espEl('cerBoxNota').hidden = v !== 'nota'; espEl('cerBoxSta').hidden = v === 'nota';
  if (v === 'data' && !espEl('cerData').value) { const p = _romeParts(Date.now() - 36e5); espEl('cerData').value = `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; }
  if (v === 'nota') espScelta('cerSel').then(e => { CER.nota = e; });
}
/* dalla sezione Sismogrammi: stessa stazione, ultimi minuti */
function cerDaSismo() {
  const s = getSta(); if (s && s.network === 'IV') { try { localStorage.setItem('itq_cer', s.code); } catch (e) {} if (CER.sta && CER.sta.some(x => x.code === s.code)) espEl('cerSta').value = s.code; }
  goSection('cerca');
}
function cerNota(id) { const e = _espEvs.get(id); if (e) CER.nota = ESP_EV = e; }
function cerVicina() {
  if (!CER.sta) return;
  const metti = () => { const s = cerLontane(CER.sta, userLat, userLon)[0]; espEl('cerSta').value = s.code; showToast(`${s.name || s.code}, a ${espInt(s.dist)} km da te`); };
  if (userLat != null) return metti();
  if (!navigator.geolocation) { showToast('Il browser non può dirmi dove sei.'); return; }
  navigator.geolocation.getCurrentPosition(p => { userLat = p.coords.latitude; userLon = p.coords.longitude; metti(); }, () => showToast('Posizione non disponibile: scegli la stazione dall\'elenco.'), { timeout: 12000 });
}
/* stazioni accese in quel momento, con la sensibilità dei tre sensori (serve per la magnitudo) */
async function cerElenco(lat, lon, t) {
  const chiedi = async (rete, raggio) => {
    const r = await fetch(`${ST_BASE}?level=channel&format=text${rete}&latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&maxradius=${raggio}&channel=HH?,EH?&starttime=${espIso(t)}&endtime=${espIso(t + 60000)}`, { signal: AbortSignal.timeout(45000) });
    if (r.status === 204) return []; if (!r.ok) throw new Error('HTTP ' + r.status);
    const by = new Map();
    for (const l of (await r.text()).split(/\r?\n/)) {
      if (!l || l[0] === '#') continue; const p = l.split('|'); if (p.length < 15) continue;
      const k = p[0] + '.' + p[1], s = by.get(k) || by.set(k, { k, net: p[0], sta: p[1], lat: +p[4], lon: +p[5], gr: {} }).get(k), g = p[2] + '|' + p[3].slice(0, 2);
      (s.gr[g] = s.gr[g] || {})[p[3]] = [+p[11], p[13]];
    }
    return [...by.values()].map(s => {
      /* un solo sensore per stazione: quello con tre componenti, meglio se a banda larga */
      const [g, canali] = Object.entries(s.gr).sort(([a, x], [b, y]) => Object.keys(y).length - Object.keys(x).length || (b.includes('|HH') - a.includes('|HH')))[0], [loc, tipo] = g.split('|');
      return { ...s, loc, tipo, canali, dist: haverDist(lat, lon, s.lat, s.lon) };
    }).sort((a, b) => a.dist - b.dist);
  };
  let l = await chiedi('&network=IV', 1.1);
  if (l.length < 8) l = await chiedi('', 1.4);
  return l;
}
async function cerScarica(s, t0, t1, tieni) {
  const r = await fetch(`${DS_BASE}?network=${s.net}&station=${s.sta}&location=${s.loc || '--'}&channel=${s.tipo}?&starttime=${espIso(t0)}&endtime=${espIso(t1)}`, { signal: AbortSignal.timeout(75000) });
  if (r.status !== 200) return null;
  const ab = await r.arrayBuffer(), o = await cerLavora('stazione', { chiave: tieni, ab, t0, t1, canali: s.canali, soglia: CER_SOGLIA }, [ab]);
  if (!o) return null;
  const data = bandpass(demean(o.z), 100, 1, 18, 4); let max = 0; for (const v of data) { const a = Math.abs(v); if (a > max) max = a; }
  return { arrivi: o.arrivi, tr: { sr: 100, start: t0, data, max: max || 1 } };
}
/* arrivi vicini nel tempo = una possibile scossa; vale di più se ci sono sia le P sia le S */
function cerCandidati(arr, tr) {
  const l = [];
  for (const a of arr) { let g = l[l.length - 1]; if (!g || a.t - g[0].t > 35 || (!a.S && a.p > .3 && g.some(x => x.S))) l.push(g = []); g.push(a); }
  const mx = (g, S) => Math.max(0, ...g.filter(a => a.S === S).map(a => a.p));
  return l.map(g => ({ t: g[0].t, P: mx(g, false), S: mx(g, true), arr: g })).map(c => ({ ...c, v: Math.max(c.P, c.S) + .5 * Math.min(c.P, c.S) }))
    .filter(c => c.v >= .35).sort((a, b) => b.v - a.v).slice(0, 5)
    .map(c => { let m = 0; for (let i = Math.floor(c.t * tr.sr); i < Math.min(tr.data.length, (c.t + 40) * tr.sr); i++) m = Math.max(m, Math.abs(tr.data[i])); return { ...c, m }; }).sort((a, b) => b.m - a.m);   /* prima il segnale più forte */
}
const cerOra = t => _oraIt(t, true).slice(11);
async function cerAvvia() {
  const tok = ++CER.tok, out = espEl('cerOut'), btn = espEl('cerVai'), vivo = () => tok === CER.tok, dillo = t => { if (vivo()) out.innerHTML = espAttesa(t); };
  let t0, t1, st, prove;
  CER.map = CER.map && (CER.map.remove(), null); CER.primo = null; CER.vicine = []; CER.ev = []; CER.cand = []; CER.ic = 0;
  if (CER.quando === 'nota') {
    if (!CER.nota) { showToast('Aspetta che l\'elenco sia pronto.'); return; }
    const ot = Date.parse(CER.nota.time); t0 = ot - 60e3; t1 = ot + 120e3;
  } else {
    if (!CER.sta) { showToast('L\'elenco delle stazioni non è ancora pronto.'); return; }
    st = CER.sta.find(s => s.code === espEl('cerSta').value); if (!st) return;
    try { localStorage.setItem('itq_cer', st.code); } catch (e) {}
    if (CER.quando === 'data') {
      t0 = Date.parse(isoUTC(espEl('cerData').value)); if (!isFinite(t0)) { showToast('Scegli giorno e ora.'); return; }
      t1 = Math.min(t0 + 6e5, Date.now() - 60e3); if (t1 - t0 < 60e3) { showToast('Scegli un momento già passato da qualche minuto.'); return; }
    } else { t1 = Date.now() - 60e3; t0 = t1 - (CER.quando === 'mezza' ? 30 : 10) * 60e3; }
  }
  t0 = Math.floor(t0 / 1000) * 1000; t1 = Math.floor(t1 / 1000) * 1000;
  btn.disabled = true;
  try {
    dillo('Cerco le stazioni accese…'); const c = CER.quando === 'nota' ? CER.nota : st;
    CER.elenco = await cerElenco(c.lat, c.lon, t0); if (!vivo()) return;
    prove = CER.quando === 'nota' ? CER.elenco.slice(0, 6) : CER.elenco.filter(s => s.sta === st.code);
    if (!prove.length) { out.innerHTML = espErr(CER.quando === 'nota' ? 'Per questo terremoto l\'INGV non ha stazioni con i tracciati disponibili.' : 'In quel momento questa stazione non registrava. Prova con un\'altra.'); return; }
    let r = null;
    for (const s of prove) { dillo(`Leggo il tracciato di ${_esc(s.sta)}… L'INGV può metterci fino a un minuto.`); r = await cerScarica(s, t0, t1).catch(e => { if (/rete/.test(e.message)) throw e; return null; }); if (!vivo()) return; if (r) { CER.primo = { ...s, ...r, t0, t1 }; break; } }
    if (!r) { out.innerHTML = espErr('L\'INGV non mi ha dato il tracciato. Può mancare per quell\'orario, oppure il servizio è lento.', 'cerAvvia()'); return; }
    CER.cand = cerCandidati(r.arrivi, r.tr);
    const s = CER.primo, nome = (CER.sta || []).find(x => x.code === s.sta);
    out.innerHTML = `<section class="panel esp-gap"><div class="panel-header"><h2>${CER.cand.length ? CER.cand.length === 1 ? 'Ho trovato un segnale' : `Ho trovato ${CER.cand.length} segnali` : 'Nessuna scossa in questo tracciato'}</h2>
      <p>${_esc(nome && nome.name || s.sta)} (${_esc(s.sta)}), dalle ${cerOra(t0)} alle ${cerOra(t1)} del ${_oraIt(t0).slice(0, 10)}</p></div>
      <div class="lab-body"><canvas id="cerCv" class="lab-cv"></canvas><div class="lab-leg"><span><i style="background:#1D4ED8"></i>onde P</span><span><i style="background:#C2410C"></i>onde S</span></div>
      ${CER.cand.length ? `<p class="felt-p">Tocca un segnale per controllarlo sulle stazioni vicine.</p><div class="st-chips cer-due" id="cerCand" role="group">${CER.cand.map((c, i) => `<button type="button" data-v="${i}" onclick="cerControlla(${i})">Ore ${cerOra(t0 + c.t * 1000)}</button>`).join('')}</div>`
        : '<p class="felt-p">La rete neurale non vede arrivi di onde sismiche. Capita quasi sempre: prova un altro orario, o "Una scossa nota" per vedere come funziona.</p>'}</div></section><div id="cerEsito"></div>`;
    cerDisegna();
    if (CER.cand.length) await cerControlla(0, tok);
  } catch (e) { if (vivo()) out.innerHTML = espErr('Qualcosa non ha funzionato: ' + _esc(/abort|time|fetch/i.test(e.message) ? 'l\'INGV non risponde' : e.message) + '.', 'cerAvvia()'); }
  finally { if (vivo()) btn.disabled = false; }
}
function cerDisegna() {
  const s = CER.primo; if (!s || !espEl('cerCv')) return;
  const { ctx: c, w, h } = _labCanvas('cerCv', 130), X = t => t / ((s.t1 - s.t0) / 1000) * w, b = h - 18;
  const k = CER.cand[CER.ic]; if (k) { c.fillStyle = '#FBE9DF'; c.fillRect(Math.max(0, X(k.t - 5)), 0, Math.max(6, X(45)), b); }
  espDisegnaTraccia(c, s.tr, s.t0, s.t1, 0, w, b / 2, b * .44, Infinity);
  for (const g of CER.cand) for (const a of g.arr) { c.fillStyle = a.S ? '#C2410C' : '#1D4ED8'; c.fillRect(X(a.t) - 1, 0, 2, b); }
  c.fillStyle = '#5F574F'; c.font = '11px Inter,system-ui,sans-serif';
  [0, .5, 1].forEach(f => { c.textAlign = f === 0 ? 'left' : f === 1 ? 'right' : 'center'; c.fillText(cerOra(s.t0 + f * (s.t1 - s.t0)).slice(0, f === .5 || s.t1 - s.t0 > 3e5 ? 5 : 8), w * f, h - 3); });
}
async function cerControlla(i, tok = ++CER.tok) {
  const vivo = () => tok === CER.tok, box = espEl('cerEsito'), p = CER.primo, k = CER.cand[i]; if (!k || !box) return;
  espEl('cerVai').disabled = false; CER.ic = i; espOn('cerCand', i); cerDisegna();
  CER.map = CER.map && (CER.map.remove(), null); CER.vicine = []; CER.ev = []; CER.ie = 0; CER.affina = false;
  const t0 = CER.t0 = Math.floor((p.t0 + k.t * 1000) / 1000) * 1000 - CER_PRIMA * 1000, t1 = Math.min(t0 + (CER_PRIMA + CER_DOPO) * 1000, Math.floor(Date.now() / 1000) * 1000 - 20000), atteso = (p.t0 + k.t * 1000 - t0) / 1000;
  box.innerHTML = `<div id="cerRis">${espAttesa('Ascolto le stazioni vicine. Serve un minuto o due.')}</div>
    <section class="panel esp-gap"><div class="panel-header"><h2>Le stazioni vicine</h2><p id="cerSub"></p></div><div class="lab-body"><canvas id="cerVcv" class="lab-cv"></canvas></div></section>`;
  const prendi = async l => {
    const righe = l.map(s => ({ ...s, stato: 'attesa', arrivi: [] })); CER.vicine.push(...righe); cerDisegnaVicine();
    await Promise.all(righe.map(async s => { try { const r = await cerScarica(s, t0, t1, tok + '|' + s.k); if (r) { s.arrivi = r.arrivi; s.tr = r.tr; s.stato = 'ok'; } else s.stato = 'no'; } catch (e) { s.stato = 'no'; } if (vivo()) cerDisegnaVicine(); }));
  };
  const stima = async () => {
    const sta = CER.vicine.filter(s => s.stato === 'ok'), arrivi = sta.flatMap((s, j) => s.arrivi.map(a => ({ ...a, s: j })));
    const ev = await cerLavora('evento', { sta: sta.map(s => ({ k: tok + '|' + s.k, lat: s.lat, lon: s.lon })), arrivi });
    /* prima quella che spiega il segnale di partenza */
    const iP = sta.findIndex(s => s.k === p.k), vale = e => (e.usati.some(a => a.s === iP && Math.abs(a.t - atteso) < CER_DENTRO) ? 100 : 0) + e.stazioni;
    ev.forEach(e => { e.sua = vale(e) >= 100; e.usati.forEach(a => { a.k = sta[a.s].k; }); });
    return ev.sort((a, b) => vale(b) - vale(a));
  };
  try {
    await cerLavora('vuota'); if (!vivo()) return;
    const l = cerLontane(CER.elenco, p.lat, p.lon), resto = () => l.filter(s => !CER.vicine.some(v => v.k === s.k));
    await prendi(l.slice(0, 9)); if (!vivo()) return;
    let ev = await stima(); if (!vivo()) return;
    /* secondo giro: le stazioni più vicine all'epicentro appena trovato, oppure un cerchio più largo */
    const e0 = ev[0], altre = e0 ? cerLontane(resto(), e0.lat, e0.lon).filter(s => s.dist < 90).slice(0, 5) : resto().slice(0, 5);
    if (altre.length) {
      if (e0) { CER.ev = ev; CER.affina = true; cerMostra(0, tok); }   /* prima stima subito, poi si affina */
      await prendi(altre); if (!vivo()) return; ev = await stima(); if (!vivo()) return;
    }
    CER.ev = ev; CER.affina = false; await cerMostra(0, tok);
  } catch (e) { if (vivo()) espEl('cerRis').innerHTML = espErr('Non riesco a finire il controllo: ' + _esc(e.message) + '.', `cerControlla(${i})`); }
}
function cerDisegnaVicine() {
  if (!espEl('cerVcv')) return;
  const e = CER.ev[CER.ie], l = CER.vicine.map(s => ({ ...s, d: e ? haverDist(e.lat, e.lon, s.lat, s.lon) : s.dist })).sort((a, b) => a.d - b.d), rh = 46, T = CER_PRIMA + CER_DOPO;
  const { ctx: c, w } = _labCanvas('cerVcv', Math.max(10, l.length * rh)), x0 = 66, x1 = w - 2, X = t => x0 + t / T * (x1 - x0);
  const fatte = l.filter(s => s.stato !== 'attesa').length;
  espEl('cerSub').innerHTML = fatte < l.length ? `<span class="spin"></span> Tracciati letti: ${fatte} di ${l.length}` : e ? 'Le righe piene sono gli arrivi usati per il calcolo: blu le onde P, arancio le S. Più la stazione è lontana, più arrivano tardi.' : 'Le righe colorate sono gli arrivi riconosciuti: blu le onde P, arancio le S.';
  l.forEach((s, i) => {
    const mid = i * rh + rh / 2; if (i) { c.fillStyle = '#EFE8DC'; c.fillRect(0, i * rh, w, 1); }
    c.textAlign = 'left'; c.fillStyle = '#1C1917'; c.font = '600 12px Inter,system-ui,sans-serif'; c.fillText(s.sta, 0, mid - 2);
    c.fillStyle = '#5F574F'; c.font = '11.5px Inter,system-ui,sans-serif'; c.fillText(Math.round(s.d) + ' km', 0, mid + 13);
    if (s.stato !== 'ok') { c.fillText(s.stato === 'no' ? 'nessun dato' : 'in caricamento…', x0 + 6, mid + 4); return; }
    espDisegnaTraccia(c, s.tr, CER.t0, CER.t0 + T * 1000, x0, x1, mid, rh * .42, Infinity);
    for (const a of s.arrivi) { const usato = !e || e.usati.some(u => u.k === s.k && u.S === a.S && Math.abs(u.t - a.t) < .02); c.globalAlpha = usato ? 1 : .3; c.fillStyle = a.S ? '#C2410C' : '#1D4ED8'; c.fillRect(X(a.t) - 1, i * rh + 4, 2, rh - 8); }
    c.globalAlpha = 1;
  });
}
async function cerMostra(i, tok = CER.tok) {
  const vivo = () => tok === CER.tok, ris = espEl('cerRis'), e = CER.ev[CER.ie = i], ok = CER.vicine.filter(s => s.stato === 'ok').length;
  CER.map = CER.map && (CER.map.remove(), null); cerDisegnaVicine();
  if (!e) {
    ris.innerHTML = `<section class="panel esp-gap"><div class="lab-body esp-vuoto"><div class="esp-tit">${ok < 4 ? 'Troppo poche stazioni' : 'Non confermata'}</div>
      <p class="esp-p">${ok < 4 ? `Hanno risposto solo ${ok} stazioni: ne servono almeno 4 per dire se era un terremoto.` : `Le altre stazioni non hanno visto la stessa cosa. Di solito vuol dire un disturbo locale (un camion, un'esplosione in cava, il vento) oppure una scossa troppo piccola per arrivare lontano.`}</p></div></section>`; return;
  }
  const quando = CER.t0 + e.t * 1000, m = e.mag, incerta = e.vuoto > 180 || e.stazioni < 5;
  ris.innerHTML = `<section class="panel esp-gap"><div class="lab-body esp-vuoto">
      <div class="esp-tit">${m ? `Terremoto di magnitudo ${espN(m.ml)}` : 'È un terremoto'}</div>
      <p class="esp-p"><b id="cerDove">Cerco il comune più vicino…</b><br>${_oraIt(quando, true)}, ora italiana</p>
      ${CER.affina ? '<p class="felt-p"><span class="spin"></span> Prima stima: sto ascoltando altre stazioni per migliorarla.</p>' : ''}
      ${e.sua ? '' : '<p class="felt-p">Questa scossa non spiega il segnale di partenza, che resta senza conferma: l\'ho trovata nelle stazioni vicine in quei minuti.</p>'}
      <div class="lab-tiles"><div><b>${m ? `± ${espN(Math.max(.2, m.dev))}` : 'n.d.'}</b><span>${m ? `quanto cambia la magnitudo da una stazione all'altra (${m.stazioni.length} ${m.stazioni.length === 1 ? 'misura' : 'misure'})` : 'segnale troppo debole per misurare la magnitudo'}</span></div>
        <div><b>${e.km == null ? 'n.d.' : `± ${espInt(cerErrore(e))} km`}</b><span>incertezza sulla posizione, con ${e.stazioni} stazioni e ${e.usati.length} arrivi</span></div></div>
      ${incerta ? `<p class="felt-p">${e.vuoto > 180 ? 'Le stazioni sono tutte dalla stessa parte (succede in mare e sui confini)' : 'Le stazioni sono poche'}: la posizione può sbagliare anche di più.</p>` : ''}
      <p class="felt-p">Profondità indicativa: ${espInt(e.z)} km. È il dato più difficile da ricavare, prendilo con cautela.</p>
      <div id="cerIngv" class="felt-p">${espAttesa('Confronto con il catalogo INGV…')}</div>
      ${CER.ev.length > 1 ? `<p class="felt-p">Negli stessi minuti ho riconosciuto più scosse:</p><div class="st-chips cer-due" id="cerEv" role="group">${CER.ev.map((x, j) => `<button type="button" data-v="${j}" onclick="cerMostra(${j})">Ore ${cerOra(CER.t0 + x.t * 1000)}</button>`).join('')}</div>` : ''}
    </div></section><section class="panel panel-map esp-gap"><div id="cerMap" class="esp-map"></div>
      <div class="lab-leg esp-leg cer-leg"><span><i class="dot" style="background:#C2410C"></i>stima dell'app</span><span><i class="dot"></i>INGV</span><span><i class="dot" style="background:#8A8075"></i>stazioni</span></div></section>`;
  if (CER.ev.length > 1) espOn('cerEv', i);
  const map = CER.map = espMappa('cerMap', [e.lat, e.lon], 9), usate = CER.vicine.filter(s => e.usati.some(a => a.k === s.k));
  usate.forEach(s => L.circleMarker([s.lat, s.lon], { radius: 5, color: '#fff', weight: 1.5, fillColor: '#8A8075', fillOpacity: 1 }).bindTooltip(_esc(s.sta)).addTo(map));
  if (e.km != null) L.circle([e.lat, e.lon], { radius: cerErrore(e) * 1000, color: '#C2410C', weight: 1.5, fillColor: '#C2410C', fillOpacity: .1, interactive: false }).addTo(map);
  L.circleMarker([e.lat, e.lon], { radius: 9, color: '#fff', weight: 2, fillColor: '#C2410C', fillOpacity: 1 }).bindTooltip('Stima dell\'app').addTo(map);
  map.fitBounds(L.latLngBounds([[e.lat, e.lon], ...usate.map(s => [s.lat, s.lon])]).pad(.1), { animate: false });
  loadComuniData().then(com => {
    let b = null, bd = 1e9; for (const c of com) { const d = haverDist(e.lat, e.lon, c[2], c[3]); if (d < bd) { bd = d; b = c; } }
    if (vivo() && CER.map === map && espEl('cerDove')) espEl('cerDove').textContent = b ? `${bd < 3 ? 'Vicino a' : `A ${espInt(bd)} km da`} ${b[0]} (${b[1]})` : `${espN(e.lat, 2)} N, ${espN(e.lon, 2)} E`;
  }).catch(() => { if (espEl('cerDove')) espEl('cerDove').textContent = `${espN(e.lat, 2)} N, ${espN(e.lon, 2)} E`; });
  let testo;
  try {
    const l = (await espQuery({ starttime: espIso(quando - 25000), endtime: espIso(quando + 25000), minmag: -1, minlat: (e.lat - 1.2).toFixed(2), maxlat: (e.lat + 1.2).toFixed(2), minlon: (e.lon - 1.6).toFixed(2), maxlon: (e.lon + 1.6).toFixed(2) }))
      .map(x => ({ ...x, d: haverDist(e.lat, e.lon, x.lat, x.lon), s: Math.abs(x.t - quando) / 1000 })).filter(x => x.d < 110 && x.s < 8 + x.d / 6).sort((a, b) => a.d / 6 + a.s - b.d / 6 - b.s);
    if (!vivo() || CER.map !== map) return; const x = l[0];
    if (x) {
      testo = `<b>L'INGV la conosce:</b> magnitudo ${espN(x.mag)}, ${_esc(x.place)}. La mia posizione è a ${x.d < 1 ? 'meno di 1' : espInt(x.d)} km dalla sua${m ? ` e la magnitudo ${Math.abs(m.ml - x.mag) < .05 ? 'è uguale' : `è ${m.ml > x.mag ? 'più alta' : 'più bassa'} di ${espN(Math.abs(m.ml - x.mag))}`}` : ''}.`;
      L.circleMarker([x.lat, x.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#3F4A73', fillOpacity: 1 }).bindTooltip(`INGV, magnitudo ${espN(x.mag)}`).addTo(map);
    } else testo = Date.now() - quando < 18e5 ? 'Nel catalogo INGV non c\'è ancora: per le scosse piccole servono di solito fino a 30 minuti.' : '<b>Nel catalogo INGV non c\'è.</b> Può essere una scossa molto piccola, un\'esplosione in cava, oppure un mio errore.';
  } catch (err) { testo = 'Non riesco a confrontarla con il catalogo INGV in questo momento.'; }
  if (vivo() && CER.map === map && espEl('cerIngv')) espEl('cerIngv').innerHTML = testo;
}
const cerErrore = e => Math.max(2, e.km * 1.5);

/* ================================================================
   PAGELLA — le stime della rete neurale alla prova dei fatti
================================================================ */
const PAG_K = 'itq_pagella', PAG_ATTESA = 2;   /* giorni in più, perché l'INGV finisca di rivedere i dati */
function pagLeggi() { try { const l = JSON.parse(localStorage.getItem(PAG_K) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
function pagScrivi(l) { try { localStorage.setItem(PAG_K, JSON.stringify(l.slice(-80))); } catch (e) {} }
function espPagellaSalva(R) {
  try {
    const z = R.zone, at = Date.now(), o = {
      at, zona: { n: z.n, all: !!z.all, lat: z.lat, lon: z.lon, r: z.r }, m: R.minMag, H: R.H,
      stima: Math.round(R.fN.reduce((a, b) => a + b.mean, 0) * 10) / 10, lo: R.sim.totLo, hi: R.sim.totHi,
      prima: Math.round(R.S.nAdj.slice(-R.H).reduce((a, b) => a + b, 0)), pBig: R.sim.pBig, bigM: R.sim.bigM
    };
    /* se la rifai nello stesso giorno vale l'ultima: si evita di contare due volte la stessa stima */
    const g = t => _oraIt(t).slice(0, 10), l = pagLeggi().filter(x => !(x.zona.n === z.n && x.m === o.m && x.H === o.H && g(x.at) === g(at)));
    l.push(o); pagScrivi(l);
  } catch (e) { console.warn('Pagella non salvata:', e.message); }
}
async function pagVerifica(o) {
  const z = o.zona, p = { starttime: espIso(o.at), endtime: espIso(o.at + o.H * GIORNO), minmag: o.m, minlat: 35, maxlat: 48, minlon: 6, maxlon: 19.5 };
  const evs = (await espQuery(p)).filter(e => z.all || haversine(e.lat, e.lon, z.lat, z.lon) <= z.r);
  return { n: evs.length, max: evs.length ? Math.max(...evs.map(e => e.mag)) : null };
}
async function pagMostra() {
  const out = espEl('pagOut'), l = pagLeggi();
  if (!l.length) { out.innerHTML = '<section class="panel"><div class="lab-body esp-vuoto"><p class="esp-p">Ancora nessuna stima da controllare. Fai lavorare la rete neurale su una zona: tra qualche giorno troverai qui il voto.</p><button type="button" class="btn btn-purple" onclick="goSection(\'rete\')">Vai alla rete neurale</button></div></section>'; return; }
  const pronte = l.filter(o => !o.esito && Date.now() > o.at + (o.H + PAG_ATTESA) * GIORNO);
  if (pronte.length) {
    out.innerHTML = espAttesa('Confronto le stime con i dati INGV…');
    for (const o of pronte) try { o.esito = await pagVerifica(o); } catch (e) {}
    /* rilegge prima di scrivere: nel frattempo potrebbe esserci una stima nuova */
    const nuove = pagLeggi(); nuove.forEach(x => { const o = pronte.find(y => y.at === x.at && y.zona.n === x.zona.n); if (o && o.esito) x.esito = o.esito; }); pagScrivi(nuove);
  }
  const ok = l.filter(o => o.esito), dentro = o => o.esito.n >= o.lo && o.esito.n <= o.hi;
  let testa = '';
  if (ok.length) {
    const c = ok.filter(dentro).length, meglio = ok.filter(o => Math.abs(o.stima - o.esito.n) < Math.abs(o.prima - o.esito.n)).length;
    testa = `<div class="lab-tiles"><div><b>${c} su ${ok.length}</b><span>volte il numero vero era nell'intervallo previsto. Dovrebbe riuscirci 8 volte su 10.</span></div><div><b>${meglio} su ${ok.length}</b><span>volte ha fatto meglio di chi dice "sarà come il periodo prima".</span></div></div>
      ${ok.length < 10 ? '<p class="felt-p">Con meno di dieci stime il voto conta poco: può essere fortuna o sfortuna.</p>' : ''}`;
  }
  out.innerHTML = testa + `<section class="panel esp-gap"><div class="panel-header"><h2>Le stime</h2></div><div class="lab-body">${l.slice().reverse().map(o => {
    const fine = o.at + o.H * GIORNO, gg = Math.ceil((fine - Date.now()) / GIORNO), [cls, t] = o.esito ? dentro(o) ? ['ok', 'Centrata'] : o.esito.n > o.hi ? ['amb', 'Troppo bassa'] : ['amb', 'Troppo alta'] : ['', gg > 0 ? `Mancano ${gg} giorn${gg === 1 ? 'o' : 'i'}` : 'In verifica'];
    const pb = o.pBig < .01 ? 'meno dell\'1%' : Math.round(o.pBig * 100) + '%';
    return `<div class="lab-row"><div class="lab-rt"><div class="lab-rh"><b>${_esc(o.zona.n)}</b><span class="lab-p ${cls}">${t}</span></div>
      <span>Dal ${_oraIt(o.at).slice(0, 10)} al ${_oraIt(fine).slice(0, 10)}, da magnitudo ${espN(o.m)}</span>
      <span>Previste ${espInt(o.stima)} scosse (tra ${o.lo} e ${o.hi})${o.esito ? `, <b>ce ne sono state ${o.esito.n}</b>` : ''}</span>
      <span>Probabilità di almeno una da magnitudo ${espN(o.bigM)}: ${pb}${o.esito ? o.esito.max >= o.bigM ? `. C'è stata: M${espN(o.esito.max)}` : '. Non c\'è stata' : ''}</span></div></div>`;
  }).join('')}</div></section><p class="esp-nota">Le stime restano su questo dispositivo. Una stima giusta non vuol dire saper prevedere i terremoti: qui si conta soltanto quante scosse piccole ci sono state.</p>`;
}
