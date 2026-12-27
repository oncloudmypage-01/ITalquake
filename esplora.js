/* ITalquake — La settimana, Onde in viaggio, Ascolta, Sottosuolo,
   Rivivi una sequenza, Riconosci le scosse.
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
    ['onde', 'quake', '#1D4ED8', 'Onde in viaggio', 'Le onde sulla mappa e quando arrivano da te'],
    ['ascolta', 'youtube', '#3F4A73', 'Ascolta', 'Il rombo del terremoto, vicino e lontano'],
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
  onde: ['Onde in viaggio', 'Le onde P partono per prime, le S arrivano dopo e scuotono di più. Più sei lontano, più tempo passa tra le due.', `
    <section class="panel"><div class="controls"><div class="field"><label for="ondeSel">Terremoto</label><select id="ondeSel" onchange="ondeScegli(this.value)"></select></div></div></section>
    <div id="ondeTrova"></div>
    <section class="panel panel-map esp-gap" id="ondePan"><div id="ondeMap" class="esp-map"></div>
      <div class="esp-play"><button type="button" class="esp-pp" id="ondePP" onclick="ondePlay()" aria-label="Avvia"></button>
        <input type="range" id="ondeT" min="0" max="100" step="0.1" value="0" aria-label="Secondi dalla scossa" oninput="ondeVai(+this.value,true)"/><b id="ondeSec">0 s</b></div>
      <div class="esp-chips" id="ondeVel" role="group" aria-label="Velocità">${[1, 5, 10].map(v => `<button type="button" data-v="${v}" onclick="ondeSetVel(${v})">${v === 1 ? 'Tempo reale' : v + ' volte'}</button>`).join('')}</div>
      <div class="lab-leg esp-leg"><span><i style="background:#1D4ED8"></i>onde P</span><span><i style="background:#C2410C"></i>onde S</span></div></section>
    <div id="ondeCasa"></div>
    <section class="panel esp-gap"><div class="panel-header"><h2>Le stazioni che le registrano</h2><p id="ondeStaSub">Tracciati veri, dalla stazione più vicina alla più lontana.</p></div>
      <div class="lab-body"><canvas id="ondeCv" class="lab-cv"></canvas></div></section>
    <p class="esp-nota">Tempi stimati con velocità medie della crosta (P 6 km/s, S 3,5 km/s): l'arrivo vero può spostarsi di qualche secondo, soprattutto lontano o per scosse profonde. Dati: INGV.</p>`],
  ascolta: ['Ascolta', 'Chi era vicino all\'epicentro racconta un boato. Chi era lontano, un brontolio come di tuono. Qui lo ricostruisco dalle registrazioni vere, con la durata che ha avuto.', `
    <section class="panel"><div class="controls"><div class="field"><label for="ascSel">Terremoto</label><select id="ascSel" onchange="ascScegli(this.value)"></select></div></div></section>
    <div id="ascTrova"></div>
    <div id="ascOut" class="esp-gap"></div>
    <div class="felt-card"><div class="felt-h">Per sentirlo bene</div><p class="felt-p">Usa le cuffie: il rombo è fatto di toni molto bassi, che le casse del telefono quasi non riproducono. Se non senti nulla, controlla che il telefono non sia in modalità silenziosa. Parti con il volume a metà: all'epicentro è forte.</p></div>
    <div class="felt-card"><div class="felt-h">Quanto è vero</div><p class="felt-p">Nessuno ha registrato l'audio: lo ricavo da come si è mosso il terreno, che fa vibrare l'aria come la membrana di una cassa. Durata, colpi e differenze tra vicino e lontano vengono dai sensori INGV. Quattro cose le aggiungo io: il volume di partenza, alzato di una quantità uguale per tutti; i toni più acuti, che i sensori non misurano; un po' di colore, perché si senta anche dal telefono; meno distacco tra forte e debole, altrimenti da lontano non sentiresti niente. Mancano i rumori di case, vetri e oggetti. Salto le stazioni andate fuori scala e quelle dove il terreno amplifica troppo.</p></div>
    <p class="esp-nota">Dati: INGV. Il passaggio dal terreno al suono segue Hill e altri (1976).</p>`],
  sottosuolo: ['Sottosuolo', 'Scegli un posto qualsiasi e il periodo: il grafico mostra le scosse che ci sono sotto, come se tagliassi la Terra con un coltello.', `
    <section class="panel"><div class="controls">
      <div class="field"><label for="sotIn">Dove</label><div class="st-center">
        <input id="sotIn" type="text" autocomplete="off" placeholder="Scrivi un comune" oninput="sotCerca()" onfocus="sotCerca()"/>
        <button type="button" class="st-loc" onclick="sotQui()" aria-label="Usa la mia posizione"><span class="ic">${IC.pin}</span></button></div>
        <div id="sotSug" class="st-sug" hidden></div></div>
      <div class="field"><span class="lab-lbl">Periodo</span><div class="st-chips cer-due" id="sotPer" role="group">
        ${[['30', 'Ultimo mese'], ['365', 'Ultimo anno'], ['3650', 'Ultimi 10 anni'], ['tutto', 'Dal 1985']].map(([v, t]) => `<button type="button" data-v="${v}" onclick="sotPeriodo('${v}')">${t}</button>`).join('')}</div></div>
      <div class="esp-coppia"><div class="field"><label for="sotDal">Dal</label><input id="sotDal" type="date" min="1985-01-01" onchange="sotDate()"/></div>
        <div class="field"><label for="sotAl">Al</label><input id="sotAl" type="date" min="1985-01-01" onchange="sotDate()"/></div></div>
      <div class="esp-coppia"><div class="field"><label for="sotMag">Magnitudo da</label><select id="sotMag" onchange="sotOpz()">${[0, 1, 1.5, 2, 2.5, 3, 4].map(m => `<option value="${m}">${m ? String(m).replace('.', ',') : 'Tutte'}</option>`).join('')}</select></div>
        <div class="field"><label for="sotW">Largo ai lati</label><select id="sotW" onchange="sotOpz()">${[5, 10, 20, 40, 80, 150].map(w => `<option value="${w}">${w} km</option>`).join('')}</select></div></div>
    </div></section>
    <section class="panel panel-map esp-gap"><div id="sotMap" class="esp-map"></div>
      <div class="esp-chips esp-sotto"><button type="button" onclick="sotQuiMappa()">Taglia dove guarda la mappa</button><button type="button" onclick="sotGira()">Gira il taglio</button></div>
      <p class="esp-nota esp-dentro">Puoi anche trascinare i punti A e B.</p></section>
    <section class="panel esp-gap"><div class="panel-header"><h2 id="sotTit">La sezione</h2><p id="sotSub">Scrivi un comune, oppure sposta la mappa e premi "Taglia dove guarda la mappa".</p></div>
      <div class="lab-body" id="sotBox" hidden><canvas id="sotCv" class="lab-cv" onclick="sotTocca(event)"></canvas><div id="sotSel" class="esp-sel" role="status">Tocca un punto per sapere di che scossa si tratta.</div></div></section>
    <p class="esp-nota">Le file orizzontali di puntini (spesso a 5 o 10 km) non sono strati della Terra: quando la profondità non si riesce a misurare bene, l'INGV ne assegna una fissa. Negli anni lontani le stazioni erano poche, quindi mancano molte scosse piccole. Dati: INGV.</p>`],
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
    <p class="esp-nota">È un esperimento, non un sistema di allerta. Le scosse piccole viste da poche stazioni possono sfuggire o finire fuori posto: per i dati ufficiali vale sempre l'INGV. Rete neurale: PhaseNet, addestrata sulle registrazioni italiane INSTANCE dell'INGV (SeisBench). Dati: INGV.</p>`]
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
  settimana: () => setCarica(), onde: () => ondeAvvio(), ascolta: () => ascAvvio(),
  sottosuolo: () => sotAvvio(), rivivi: () => rivAvvio(), cerca: () => cerAvvio()
};
function espApri(sec) {
  if (sec === 'settimana' || !_espFatto[sec]) { _espFatto[sec] = true; ESP_AVVIO[sec](); }
  else espPosizione();
  const m = { onde: ONDE.map, sottosuolo: SOT.map, rivivi: RIV.map, cerca: CER.map }[sec];
  if (m) setTimeout(() => m.invalidateSize(), 80);
}
/* la posizione può arrivare quando la sezione è già aperta */
function espPosizione() {
  if (userLat == null) return;
  if (espVisibile('onde') && ONDE.ev && !ONDE.casa) ondeCarica(ONDE.ev);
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
/* ── ricerca di un terremoto qualsiasi: anno, magnitudo, provincia (Onde e Ascolta) ── */
const TRO = { onde: { evs: [], n: 0, tok: 0 }, ascolta: { evs: [], n: 0, tok: 0 } };
/* province di oggi; quelle sarde soppresse finiscono in quella attuale */
const TRO_EX = { CI: 'SU', VS: 'SU', OG: 'NU', OT: 'SS' };
const troNome = p => p === 'SU' ? 'Sud Sardegna' : PROV_NAMES[p];
const _troN = t => _stNorm(t).replace(/-/g, ' ').replace(/\b(di|e|dell|nell)\b/g, ' ').replace(/\s+/g, ' ').trim();
/* "4 km E Norcia (PG)" oppure, in mare, "Costa Calabra (Cosenza, Crotone)" */
function troProv(place, p) {
  const m = /\(([^)]*)\)\s*$/.exec(place || '');
  if (!m) return p === 'NA' && /flegrei|vesuvio|ischia/i.test(place);
  if (/^[A-Z]{2}$/.test(m[1])) return (TRO_EX[m[1]] || m[1]) === p;
  const n = _troN(troNome(p)); return m[1].split(',').some(x => { const y = _troN(x); return y && (y === n || n.startsWith(y + ' ')); });
}
/* luoghi fuori d'Italia: "Bled (SLOVENIA)", "Croatia [Land]" */
const troEstero = t => { const m = /\(([^)]*)\)\s*$/.exec(t); return /\[Land/.test(t) || /^(France|Switzerland|Austria|Slovenia|Croatia|Albania|Montenegro|Bosnia|Tunisia|Malta|Germany|Greece)\b/.test(t) || !!m && m[1].length > 2 && m[1] === m[1].toUpperCase() && !m[1].includes('ITALIA'); };
function troCrea(sec, id) {
  const box = espEl(id); if (box.firstChild) return;
  const anno = +_romeParts(Date.now()).year, prov = [...Object.keys(PROV_NAMES).filter(p => !TRO_EX[p] && p !== 'SU'), 'SU'].sort((a, b) => troNome(a).localeCompare(troNome(b), 'it'));
  const S = (k, t, o) => `<div class="field"><label for="tro${k}-${sec}">${t}</label><select id="tro${k}-${sec}">${o}</select></div>`;
  box.innerHTML = `<details class="panel esp-gap tro"><summary>Cerca un altro terremoto</summary><div class="controls">
    <div class="esp-coppia">${S('A', 'Anno', Array.from({ length: anno - 1984 }, (_, i) => `<option>${anno - i}</option>`).join(''))}${S('M', 'Magnitudo da', [2, 2.5, 3, 3.5, 4, 5].map(m => `<option value="${m}"${m === 3 ? ' selected' : ''}>${String(m).replace('.', ',')}</option>`).join(''))}</div>
    ${S('P', 'Provincia', '<option value="">Tutta Italia</option>' + prov.map(p => `<option value="${p}">${_esc(troNome(p))}</option>`).join(''))}
    <button type="button" class="btn btn-green" onclick="troCerca('${sec}')">Cerca</button></div>
    <div id="troOut-${sec}" class="tro-out" aria-live="polite"></div></details>`;
}
async function troCerca(sec) {
  const T = TRO[sec], tok = ++T.tok, out = espEl('troOut-' + sec), y = +espEl('troA-' + sec).value, m = +espEl('troM-' + sec).value, p = espEl('troP-' + sec).value;
  out.innerHTML = espAttesa('Cerco nel catalogo INGV…');
  try {
    let box = { minlat: 35.3, maxlat: 47.6, minlon: 6.3, maxlon: 18.9 };
    if (p) {
      const c = (await loadComuniData()).filter(x => (TRO_EX[x[1]] || x[1]) === p), la = c.map(x => x[2]), lo = c.map(x => x[3]);
      if (c.length) box = { minlat: (Math.min(...la) - .5).toFixed(2), maxlat: (Math.max(...la) + .5).toFixed(2), minlon: (Math.min(...lo) - .6).toFixed(2), maxlon: (Math.max(...lo) + .6).toFixed(2) };
    }
    /* l'anno è quello italiano; se le scosse sono troppe restano fuori le più deboli */
    const l = await espQuery({ starttime: espIso(romeMs(y, 1, 1, 0, 0, 0)), endtime: espIso(romeMs(y + 1, 1, 1, 0, 0, 0) - 1000), minmag: m, orderby: 'magnitude', ...box });
    if (tok !== T.tok) return;
    T.evs = l.filter(e => p ? troProv(e.place, p) : !troEstero(e.place)).sort((a, b) => b.mag - a.mag || b.t - a.t);
    T.n = 20; T.dove = p ? 'in provincia di ' + troNome(p) : 'in Italia e nei mari vicini'; T.y = y; T.m = m; troMostra(sec);
  } catch (e) { if (tok === T.tok) out.innerHTML = espErr('Non riesco a leggere il catalogo INGV.', `troCerca('${sec}')`); }
}
function troMostra(sec) {
  const T = TRO[sec], n = T.evs.length, out = espEl('troOut-' + sec);
  if (!n) { out.innerHTML = `<div class="esp-att">Nel ${T.y} nessuna scossa da ${espN(T.m)} ${_esc(T.dove)}. Prova con una magnitudo più bassa o un altro anno.</div>`; return; }
  out.innerHTML = `<p class="esp-nota esp-dentro">${n === 1 ? 'Una scossa' : espInt(n) + ' scosse'} ${_esc(T.dove)}, dalla più forte. Toccane una.</p>`
    + T.evs.slice(0, T.n).map((e, i) => `<button type="button" class="tro-ev" onclick="troPrendi('${sec}',${i})"><b>${espN(e.mag)}</b><span>${_esc(e.place)}<small>${_oraIt(e.time)} · ${espInt(e.depth)} km di profondità</small></span></button>`).join('')
    + (n > T.n ? `<button type="button" class="tro-ev altri" onclick="TRO.${sec}.n+=40;troMostra('${sec}')">Mostra altre</button>` : '');
}
async function troPrendi(sec, i) {
  const e = TRO[sec].evs[i]; if (!e) return;
  _espEvs.set(e.id, e); ESP_EV = e; espEl('troOut-' + sec).closest('details').open = false;
  (sec === 'onde' ? ondeScegli : ascScegli)(e.id);
  await espScelta(sec === 'onde' ? 'ondeSel' : 'ascSel');
  espEl(sec === 'onde' ? 'ondePan' : 'ascOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
/* Stazioni accese quel giorno intorno all'epicentro: alcune vicine e alcune via via più lontane */
const _espSta = new Map();
const espRaggio = ev => ev.mag < 2.5 ? 0.6 : ev.mag < 3.5 ? 1 : ev.mag < 4.5 ? 1.6 : 3;
/* stazioni con un canale verticale, dalla più vicina; "reti" vuoto = tutte */
async function espChiediStazioni(ev, reti, raggio) {
  const ot = Date.parse(ev.time);
  const r = await fetch(`${ST_BASE}?level=channel&format=text&latitude=${ev.lat}&longitude=${ev.lon}&maxradius=${raggio}&channel=HHZ,EHZ,HNZ${reti ? '&network=' + reti : ''}&starttime=${espIso(ot)}&endtime=${espIso(ot + 60000)}`, { signal: AbortSignal.timeout(40000) });
  if (r.status === 204) return [];
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const pref = { HHZ: 0, EHZ: 1, HNZ: 2 }, by = {};
  (await r.text()).split(/\r?\n/).filter(l => l && !l.startsWith('#')).forEach(l => {
    const p = l.split('|'); if (p.length < 6) return;
    const k = p[0] + '.' + p[1], c = { net: p[0], sta: p[1], loc: p[2], cha: p[3], lat: +p[4], lon: +p[5], scala: +p[11] };
    if (!by[k] || pref[c.cha] < pref[by[k].cha]) by[k] = c;
  });
  return Object.values(by).map(c => ({ ...c, dist: haverDist(ev.lat, ev.lon, c.lat, c.lon) })).sort((a, b) => a.dist - b.dist);
}
async function espElencoStazioni(ev) {
  if (_espSta.has(ev.id)) return _espSta.get(ev.id);
  /* la sola rete nazionale risponde molto prima; le altre servono se le stazioni sono poche */
  let l = await espChiediStazioni(ev, 'IV', espRaggio(ev));
  if (l.length < 8) l = await espChiediStazioni(ev, '', espRaggio(ev));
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
/* la più vicina che ha davvero dati in quel momento (per Sismogrammi): prima la rete nazionale;
   se non ce ne sono, o sono lontane, si guarda anche nelle altre reti permanenti */
async function espVicinaConDati(ev) {
  const ot = Date.parse(ev.time);
  const prima = async l => {
    const ok = await Promise.all(l.map(s => fetch(`${DS_BASE}?network=${s.net}&station=${s.sta}&location=${s.loc || '--'}&channel=${s.cha}&starttime=${espIso(ot)}&endtime=${espIso(ot + 60000)}`, { signal: AbortSignal.timeout(20000) })
      .then(async r => { const m = r.status === 200 && MiniSEED.parse(await r.arrayBuffer()); return !!m && m.samples.length / m.sampleRate - m.buchiSec > 50; }).catch(() => false)));
    const s = l[ok.indexOf(true)]; return s ? { net: s.net, code: s.sta, cha: s.cha, dist: s.dist } : null;
  };
  let naz = null;
  try { naz = await prima((await espElencoStazioni(ev)).filter(s => s.net === 'IV' && stations.some(x => x.code === s.sta)).slice(0, 8)); } catch (e) {}
  if (naz && naz.dist < 60) return naz;
  try { const alt = await prima((await espChiediStazioni(ev, REG_NETS.map(n => n.code).join(','), Math.max(1, espRaggio(ev)))).filter(s => !naz || s.dist < naz.dist).slice(0, 8)); return alt || naz; }
  catch (e) { return naz; }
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
   ONDE IN VIAGGIO
================================================================ */
const ONDE = { map: null, ev: null, t: 0, max: 60, vel: 5, raf: 0, sta: [], tok: 0, lay: null };
async function ondeAvvio() {
  if (!ONDE.map) { ONDE.map = espMappa('ondeMap', [42.5, 12.5], 6); espPP('ondePP', false); espOn('ondeVel', ONDE.vel); }
  troCrea('onde', 'ondeTrova'); await espScelta('ondeSel'); ondeCarica(ESP_EV);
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
   ASCOLTA — il rombo del terremoto (i calcoli sono in rombo.js)
================================================================ */
const ASC = { righe: [], ac: null, src: null, raf: 0, on: -1, tok: 0, max: 1 };
async function ascAvvio() { troCrea('ascolta', 'ascTrova'); await espScelta('ascSel'); ascCarica(ESP_EV); }
function ascScegli(id) { const e = _espEvs.get(id); if (e) { ESP_EV = e; if (_espFatto.onde) _espFatto.onde = false; ascCarica(e); } }
/* Con le scosse forti i sensori normali vanno fuori scala, e il segnale tagliato sembrerebbe un boato:
   lì si usano gli accelerometri. Con quelle piccole è il contrario: gli accelerometri non le colgono. */
const _ascSta = new Map();
async function ascStazioni(ev) {
  if (ev.mag < 4.3) return espStazioni(ev, 14);
  if (_ascSta.has(ev.id)) return _ascSta.get(ev.id);
  const ot = Date.parse(ev.time), r = await fetch(`${ST_BASE}?level=channel&format=text&latitude=${ev.lat}&longitude=${ev.lon}&maxradius=${ev.mag < 5 ? 1.8 : 3}&network=IV,MN&channel=HNZ,HLZ&starttime=${espIso(ot)}&endtime=${espIso(ot + 60000)}`, { signal: AbortSignal.timeout(40000) });
  if (r.status !== 204 && !r.ok) throw new Error('HTTP ' + r.status);
  const by = {};
  if (r.status !== 204) (await r.text()).split(/\r?\n/).filter(l => l && !l.startsWith('#')).forEach(l => {
    const p = l.split('|'), k = p[0] + '.' + p[1]; if (p.length < 15 || !/\*\*2|s\^?2/.test(p[13]) || by[k]) return;
    by[k] = { net: p[0], sta: p[1], loc: p[2], cha: p[3], lat: +p[4], lon: +p[5], scala: +p[11], dist: haverDist(ev.lat, ev.lon, +p[4], +p[5]) };
  });
  const l = Object.values(by).sort((a, b) => a.dist - b.dist), resto = l.slice(8), out = l.slice(0, 8);
  /* le altre a distanze regolari, fino in fondo */
  for (let k = 1; k <= 7 && resto.length; k++) { const d = l[7].dist + (resto[resto.length - 1].dist - l[7].dist) * k / 7; out.push(resto.reduce((a, b) => Math.abs(b.dist - d) < Math.abs(a.dist - d) ? b : a)); }
  const scelte = l.length < 4 ? await espStazioni(ev, 14) : [...new Set(out)];
  if (_ascSta.size > 10) _ascSta.clear(); _ascSta.set(ev.id, scelte); return scelte;
}
/* registrazione grezza di una stazione, trasformata in velocità del terreno */
async function ascScarica(ev, c, stop) {
  const accel = c.cha !== 'HHZ' && c.cha !== 'EHZ', ot = Date.parse(ev.time), T = _rsTimes(c.dist, ev.depth);
  /* gli accelerometri non colgono le scosse piccole: si sentirebbe solo il loro fruscio */
  if (!(c.scala > 0) || accel && ev.mag < 4) throw new Error('nessun dato');
  const t1 = ot + (T.s + (ev.mag >= 5 ? 55 : 30)) * 1000;
  const r = await fetch(`${DS_BASE}?network=${c.net}&station=${c.sta}&location=${c.loc || '--'}&channel=${c.cha}&starttime=${espIso(ot - 12000)}&endtime=${espIso(t1)}`, { signal: stop });
  if (r.status !== 200) throw new Error('nessun dato');
  const m = MiniSEED.parse(await r.arrayBuffer());
  /* deve esserci tutta: da prima delle onde P a un bel po' dopo le S */
  if (!m || m.sampleRate < 80 || m.buchiSec > 1.5 || m.startMs > ot + T.p * 1000 - 3000 || m.startMs + m.samples.length / m.sampleRate * 1000 < ot + (T.s + 20) * 1000) throw new Error('incompleta');
  if (new Set(m.samples).size < 40) throw new Error('nessun dato');
  let media = 0, pk = 0; for (const v of m.samples) media += v; media /= m.samples.length; for (const v of m.samples) pk = Math.max(pk, Math.abs(v - media));
  /* convertitori a 24 bit: il limite è 8,4 milioni, ma i sensori si fermano prima */
  if (pk > (accel ? 8e6 : 3.5e6)) throw new Error('fuori scala');
  const off = (ot - m.startMs) / 1000;
  return { v: Rombo.velocita(m.samples, m.sampleRate, c.scala, accel), sr: m.sampleRate, tP: T.p + off, tS: T.s + off };
}
/* lo stesso rombo all'epicentro, partendo dalle stazioni vicine: vale quella di mezzo */
function ascEpicentro(ev, buone) {
  const z = Math.max(5, ev.depth);
  if (Math.hypot(buone[0].dist, Math.max(1, ev.depth)) <= z * 1.15) return null;   /* c'è già una registrazione vera */
  const l = buone.filter(s => s.dist < 60).slice(0, 3).map(s => {
    const R0 = Math.hypot(s.dist, Math.max(1, ev.depth)); if (R0 <= z * 1.1) return null;
    return { da: s.sta, o: Rombo.crea({ ...s.reg, da: { R0, R1: z, tS1: z * (1 / 3.5 - 1 / 6) } }) };
  }).filter(Boolean).sort((a, b) => b.o.forza - a.o.forza);
  return l[Math.floor((l.length - 1) / 2)] || null;
}
const ASC_VOCE = [[65, 'Boato fortissimo'], [45, 'Boato forte'], [28, 'Come un tuono'], [14, 'Come un tuono lontano'], [6, 'Brontolio appena percettibile']];
const ascVoce = o => o.audio ? (ASC_VOCE.find(([f]) => o.forza >= f) || ASC_VOCE[4])[1] : 'Qui non si sentiva nulla';
const ascDura = d => d < 1.5 ? 'un colpo breve' : `circa ${espInt(d)} secondi`;
async function ascCarica(ev) {
  ascFerma(); if (ASC.stop) ASC.stop.abort();
  const tok = ++ASC.tok, out = espEl('ascOut'), stop = ASC.stop = new AbortController(); ASC.righe = [];
  out.innerHTML = espAttesa('Cerco le stazioni…');
  try {
    const sta = await ascStazioni(ev); if (tok !== ASC.tok) return;
    if (!sta.length) throw new Error('vuoto');
    let fatti = 0; const buone = [], stato = t => { if (tok === ASC.tok) out.innerHTML = espAttesa(t); };
    stato(`Scarico ${sta.length} registrazioni. Può volerci un minuto.`);
    /* bastano otto registrazioni buone, purché le quattro stazioni più vicine abbiano già risposto */
    let chiuso = false; const scade = setTimeout(() => stop.abort(), 45000);
    await new Promise(fine => { stop.signal.addEventListener('abort', fine); sta.forEach(async s => {
      let reg = null; try { reg = await ascScarica(ev, s, stop.signal); } catch (e) { /* stazione senza dati utili */ }
      if (chiuso) return;   /* risposta arrivata tardi: i risultati sono già sullo schermo */
      if (reg) buone.push({ ...s, reg });
      fatti++; s.fatto = tok; stato(`Scarico le registrazioni: ${fatti} di ${sta.length}`);
      if (fatti === sta.length || buone.length >= 8 && sta.slice(0, 4).every(x => x.fatto === tok)) fine();
    }); });
    chiuso = true; clearTimeout(scade); stop.abort();
    if (tok !== ASC.tok) return;
    let scelte = [];
    const righe = [], respiro = () => new Promise(r => setTimeout(r, 0));
    for (const s of buone.slice().sort((a, b) => a.dist - b.dist)) {
      stato(`Ricavo il suono: ${scelte.length + 1} di ${buone.length}`); await respiro(); if (tok !== ASC.tok) return;
      s.o = Rombo.crea(s.reg);
      /* una scossa forte non dura un attimo: un colpo secco è un disturbo del sensore */
      if (!(ev.mag >= 4.3 && s.o.audio && s.o.durata < 2)) scelte.push(s);
    }
    if (!scelte.length) { out.innerHTML = espErr('Per questo terremoto non ci sono registrazioni complete.', 'ascCarica(ESP_EV)'); return; }
    await respiro(); const epi = ascEpicentro(ev, scelte); if (tok !== ASC.tok) return;
    if (epi) righe.push({ t: 'All\'epicentro', d: `ricostruito dalla stazione ${epi.da}`, o: epi.o });
    /* al massimo otto righe: le tre più vicine, poi via via più lontano */
    if (scelte.length > 8) { const r = scelte.slice(3); scelte = scelte.slice(0, 3).concat([0, 1, 2, 3, 4].map(k => r[Math.round((r.length - 1) * k / 4)])); }
    let forte = -99; const primo = scelte[0].dist, qui = !epi && Math.hypot(primo, Math.max(1, ev.depth)) <= Math.max(5, ev.depth) * 1.15;
    for (const s of scelte) {
      const o = s.o;
      /* più forte lontano che vicino: il terreno sotto quella stazione amplifica molto, non racconta la distanza */
      if (s.dist > Math.max(20, primo * 1.6) && o.forza > forte + 3) continue;
      forte = Math.max(forte, o.forza); righe.push({ t: qui && s === scelte[0] ? 'All\'epicentro' : `A ${espInt(s.dist)} km`, d: qui && s === scelte[0] ? `registrato davvero dalla stazione ${s.sta}, a ${espN(s.dist)} km` : `stazione ${s.sta}`, o });
    }
    /* dalla prima stazione muta davvero lontana in poi, quello che si sente è solo rumore del posto */
    const muta = righe.findIndex((r, i) => !r.o.audio && scelte.some(s => s.o === r.o && s.dist > 60)), ultima = muta < 0 ? righe.length : muta + 1;
    ASC.righe = righe.slice(0, ultima); ASC.max = Math.max(.02, ...ASC.righe.map(r => r.o.picco || 0));
    const manca = !epi && !qui ? `<div class="felt-card"><p class="felt-p">Vicino all'epicentro non ci sono registrazioni complete, quindi il boato di chi era lì non posso ricostruirlo.</p></div>` : '';
    out.innerHTML = manca + ASC.righe.map((r, i) => `<section class="panel asc${r.o.audio ? '' : ' zero'}">${r.o.audio ? `<button type="button" class="esp-pp" id="ascPP${i}" onclick="ascSuona(${i})"></button>` : ''}
      <div class="asc-n"><b>${_esc(r.t)}</b><em>${ascVoce(r.o)}${r.o.audio ? ', ' + ascDura(r.o.durata) : ''}</em><span>${_esc(r.d)}</span></div>
      ${r.o.audio ? `<canvas id="ascCv${i}" class="lab-cv"></canvas>` : ''}</section>`).join('');
    ASC.righe.forEach((r, i) => { if (r.o.audio) { espPP('ascPP' + i, false); ascDisegna(i, 0); } });
  } catch (e) { if (tok === ASC.tok) out.innerHTML = espErr(e.message === 'vuoto' ? 'Nessuna stazione accesa vicino a questo epicentro.' : 'Non riesco a scaricare le registrazioni.', 'ascCarica(ESP_EV)'); }
}
/* l'onda del suono; l'altezza è confrontabile tra una riga e l'altra */
function ascDisegna(i, f) {
  const r = ASC.righe[i]; if (!r || !r.o.audio || !espEl('ascCv' + i)) return;
  const { ctx: c, w, h } = _labCanvas('ascCv' + i, 58), a = r.o.audio, passo = a.length / w;
  if (f > 0) { c.fillStyle = '#FBE9DF'; c.fillRect(0, 0, w * f, h); }
  c.fillStyle = '#3F4A73';
  for (let x = 0; x < w; x++) { let m = 0; for (let k = Math.floor(x * passo), e = Math.min(a.length, (x + 1) * passo); k < e; k += 4) { const v = Math.abs(a[k]); if (v > m) m = v; } const y = Math.max(.7, m / ASC.max * h * .47); c.fillRect(x, h / 2 - y, 1, 2 * y); }
  if (f > 0) { c.fillStyle = '#C2410C'; c.fillRect(w * f - 1, 0, 2, h); }
}
function ascSuona(i) {
  if (ASC.on === i) { ascFerma(); return; }
  ascFerma(); const r = ASC.righe[i]; if (!r || !r.o.audio) return;
  try {
    ASC.ac = ASC.ac || new (window.AudioContext || window.webkitAudioContext)();
    const ac = ASC.ac; if (ac.state !== 'running') ac.resume();
    const buf = ac.createBuffer(1, r.o.audio.length, Rombo.HZ); buf.getChannelData(0).set(r.o.audio);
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
const SOT = { map: null, a: null, b: null, w: 20, m: 1.5, per: '3650', dal: '', al: '', nome: '', evs: [], pts: [], tok: 0, sel: null, sug: [] };
const _sotOggi = () => toLocal(new Date()).slice(0, 10);
function sotAvvio() {
  let c = null; try { c = JSON.parse(localStorage.getItem('itq_sot') || 'null'); } catch (e) {}
  const ok = p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]), data = v => /^\d{4}-\d\d-\d\d$/.test(v || '');
  if (c && [5, 10, 20, 40, 80, 150].includes(c.w)) SOT.w = c.w;
  if (c && [0, 1, 1.5, 2, 2.5, 3, 4].includes(c.m)) SOT.m = c.m;
  if (c && data(c.dal) && data(c.al) && c.dal <= c.al) { SOT.per = ['30', '365', '3650', 'tutto'].includes(c.per) ? c.per : ''; SOT.dal = c.dal; SOT.al = c.al; }
  if (SOT.per) _sotPeriodo(SOT.per);
  espEl('sotW').value = SOT.w; espEl('sotMag').value = SOT.m; espEl('sotDal').max = espEl('sotAl').max = _sotOggi(); sotMostraDate();
  SOT.map = espMappa('sotMap', [42.3, 12.6], 5);
  SOT.lay = L.layerGroup().addTo(SOT.map); SOT.ren = L.canvas({ padding: .3 });
  if (c && ok(c.a) && ok(c.b)) { SOT.nome = String(c.nome || ''); if (SOT.nome) espEl('sotIn').value = SOT.nome; sotMetti(c.a, c.b, true); }
  else if (userLat != null) sotLuogo({ nome: 'La mia posizione', lat: userLat, lon: userLon });
}
/* ── dove ── */
/* mette il taglio tra i punti A e B; "vai": sposta anche la mappa */
function sotMetti(a, b, vai) {
  SOT.a = a.slice(); SOT.b = b.slice();
  if (!SOT.ma) {
    const mk = (k, t) => { const m = L.marker(SOT[k], { icon: espPalla(t, '#C2410C'), draggable: true, autoPan: true, zIndexOffset: 1000, title: 'Trascina il punto ' + t }).addTo(SOT.map);
      m.on('drag', () => { const p = m.getLatLng(); SOT[k] = [p.lat, p.lng]; sotLinea(); }); m.on('dragend', () => { sotSenzaNome(); sotCarica(); }); return m; };
    SOT.fascia = L.polygon([], { color: '#C2410C', weight: 1.5, fillOpacity: .08, interactive: false }).addTo(SOT.map);
    SOT.linea = L.polyline([], { color: '#C2410C', weight: 3, interactive: false }).addTo(SOT.map);
    SOT.ma = mk('a', 'A'); SOT.mb = mk('b', 'B');
  }
  SOT.ma.setLatLng(SOT.a); SOT.mb.setLatLng(SOT.b); sotLinea();
  if (vai) setTimeout(() => { SOT.map.invalidateSize(); SOT.map.fitBounds(SOT.fascia.getBounds(), { padding: [34, 34], animate: false }); }, 60);
  sotCarica();
}
/* taglio da ovest a est, lungo "km", con al centro il punto dato */
function sotIntorno(lat, lon, km, vai) { const d = km / 2 / (111.19 * Math.cos(lat * Math.PI / 180)); sotMetti([lat, lon - d], [lat, lon + d], vai); }
function sotLuogo(l) { SOT.nome = l.nome; espEl('sotIn').value = l.nome; espEl('sotSug').hidden = true; sotIntorno(l.lat, l.lon, 40, true); }
function sotSenzaNome() { SOT.nome = ''; espEl('sotIn').value = ''; }
function sotQuiMappa() {
  const c = SOT.map.getCenter(), b = SOT.map.getBounds(), km = haverDist(c.lat, b.getWest(), c.lat, b.getEast());
  sotSenzaNome(); sotIntorno(c.lat, c.lng, Math.max(4, Math.min(600, km * .65)), false);
}
function sotGira() {
  if (!SOT.a) { sotQuiMappa(); return; }
  const m = [(SOT.a[0] + SOT.b[0]) / 2, (SOT.a[1] + SOT.b[1]) / 2], c = Math.cos(m[0] * Math.PI / 180), x = (SOT.b[1] - m[1]) * c, y = SOT.b[0] - m[0], q = Math.SQRT1_2, X = (x - y) * q, Y = (x + y) * q;
  sotMetti([m[0] - Y, m[1] - X / c], [m[0] + Y, m[1] + X / c], false);
}
async function sotCerca() {
  const box = espEl('sotSug'), q = _stNorm(espEl('sotIn').value);
  if (q.length < 2) { box.hidden = true; return; }
  let com; try { com = await loadComuniData(); } catch (e) { return; }
  if (_stNorm(espEl('sotIn').value) !== q || document.activeElement !== espEl('sotIn')) return;
  SOT.sug = com.map(c => [c, _stNorm(c[0])]).filter(([, n]) => n.includes(q))
    .sort(([a, n], [b, k]) => (k === q) - (n === q) || k.startsWith(q) - n.startsWith(q) || a[0].localeCompare(b[0], 'it')).slice(0, 8).map(x => x[0]);
  box.innerHTML = SOT.sug.length ? SOT.sug.map((c, i) => `<button type="button" onclick="sotPrendi(${i})"><b>${_esc(c[0])}</b><span>${_esc(c[1])}</span></button>`).join('') : '<div class="st-sug-empty">Nessun comune trovato</div>';
  box.hidden = false;
}
document.addEventListener('click', e => { if (!e.target.closest('#sectionSottosuolo .field')) espEl('sotSug').hidden = true; });
function sotPrendi(i) { const c = SOT.sug[i]; if (c) sotLuogo({ nome: `${c[0]} (${c[1]})`, lat: c[2], lon: c[3] }); }
function sotQui() {
  if (userLat != null) { sotLuogo({ nome: 'La mia posizione', lat: userLat, lon: userLon }); return; }
  if (!navigator.geolocation) { showToast('Il browser non può dirmi dove sei.'); return; }
  navigator.geolocation.getCurrentPosition(p => { userLat = p.coords.latitude; userLon = p.coords.longitude; sotQui(); }, () => showToast('Posizione non disponibile: scrivi il nome di un comune.'), { timeout: 12000 });
}
/* ── quando e quanto ── */
function _sotPeriodo(v) { SOT.per = v; SOT.al = _sotOggi(); SOT.dal = v === 'tutto' ? '1985-01-01' : v === '30' ? toLocal(new Date(Date.now() - 30 * GIORNO)).slice(0, 10) : (SOT.al.slice(0, 4) - v / 365) + SOT.al.slice(4).replace('-02-29', '-02-28'); }
function sotMostraDate() { espEl('sotDal').value = SOT.dal; espEl('sotAl').value = SOT.al; espOn('sotPer', SOT.per); }
function sotPeriodo(v) { _sotPeriodo(v); sotMostraDate(); sotCarica(); }
function sotDate() {
  const d = espEl('sotDal').value, a = espEl('sotAl').value;
  if (!d || !a) { sotMostraDate(); return; }
  if (d < '1985-01-01') { showToast('Il catalogo parte dal 1985.'); sotMostraDate(); return; }
  if (d > a) { showToast('La data di inizio viene dopo quella di fine.'); sotMostraDate(); return; }
  SOT.dal = d; SOT.al = a; SOT.per = ''; sotMostraDate(); sotCarica();
}
function sotOpz() { SOT.m = +espEl('sotMag').value; SOT.w = +espEl('sotW').value; if (SOT.a) { sotLinea(); sotCarica(); } }
/* coordinate in km rispetto ad A: "x" lungo la linea, "y" di lato */
function sotGeo() {
  const [la, lo] = SOT.a, k = 111.19, c = Math.cos((SOT.a[0] + SOT.b[0]) / 2 * Math.PI / 180), dx = (SOT.b[1] - lo) * k * c, dy = (SOT.b[0] - la) * k, L_ = Math.max(1, Math.hypot(dx, dy)), ux = dx / L_, uy = dy / L_;
  return { L: L_, proietta: (lat, lon) => { const x = (lon - lo) * k * c, y = (lat - la) * k; return [x * ux + y * uy, -x * uy + y * ux]; }, punto: (x, y) => [la + (x * uy + y * ux) / k, lo + (x * ux - y * uy) / (k * c)] };
}
function sotLinea() {
  const g = sotGeo(), w = SOT.w / 2;
  SOT.linea.setLatLngs([SOT.a, SOT.b]); SOT.fascia.setLatLngs([g.punto(0, w), g.punto(g.L, w), g.punto(g.L, -w), g.punto(0, -w)]);
}
async function sotCarica() {
  if (!SOT.a) return;
  const tok = ++SOT.tok, sub = espEl('sotSub'), b = SOT.fascia.getBounds(), g = sotGeo(), w = SOT.w / 2, m = SOT.m, gg = v => v.split('-').reverse().join('/');
  try { localStorage.setItem('itq_sot', JSON.stringify({ a: SOT.a, b: SOT.b, nome: SOT.nome, w: SOT.w, m, per: SOT.per, dal: SOT.dal, al: SOT.al })); } catch (e) {}
  espEl('sotTit').textContent = SOT.nome === 'La mia posizione' ? 'Sotto di te' : SOT.nome ? 'Sotto ' + SOT.nome : 'La tua sezione';
  sub.innerHTML = '<span class="spin"></span> Scarico le scosse…';
  try {
    const l = await espQuery({ starttime: espIso(_romeDay(SOT.dal)), endtime: espIso(_romeDay(SOT.al, true)), ...(m ? { minmag: m } : {}), orderby: 'magnitude', minlat: b.getSouth().toFixed(3), maxlat: b.getNorth().toFixed(3), minlon: b.getWest().toFixed(3), maxlon: b.getEast().toFixed(3) });
    if (tok !== SOT.tok) return;
    SOT.evs = l.map(e => { const [x, y] = g.proietta(e.lat, e.lon); return { e, x, y }; }).filter(o => o.x >= 0 && o.x <= g.L && Math.abs(o.y) <= w);
    SOT.L = g.L; SOT.sel = null; SOT.lay.clearLayers(); const n = SOT.evs.length; espEl('sotBox').hidden = !n;
    SOT.evs.forEach(o => L.circleMarker([o.e.lat, o.e.lon], { renderer: SOT.ren, radius: Math.max(1.5, (o.e.mag - m) * 2 + 1.5), stroke: false, fillColor: depthCol(o.e.depth), fillOpacity: .6, interactive: false }).addTo(SOT.lay));
    espEl('sotSel').textContent = 'Tocca un punto per sapere di che scossa si tratta.';
    sotDisegna();
    const quali = `${m ? `da magnitudo ${espN(m)} ` : ''}dal ${gg(SOT.dal)} al ${gg(SOT.al)}`;
    sub.textContent = n ? `${n === 1 ? '1 scossa' : espInt(n) + ' scosse'} ${quali}, in una fascia larga ${SOT.w} km e lunga ${espInt(g.L)}.${l.length >= 20000 ? ' Sono tantissime: qui vedi solo le più forti.' : ''} ${SOT.esag > 1.15 ? `La profondità è ingrandita ${espN(SOT.esag)} volte.` : SOT.esag < .87 ? `La profondità è schiacciata: in realtà scende ${espN(1 / SOT.esag)} volte di più.` : 'Altezza e larghezza sono nella stessa scala.'}`
      : `Nessuna scossa ${quali} sotto questa linea. Prova con un periodo più lungo, una magnitudo più bassa o una fascia più larga.`;
  } catch (e) { if (tok === SOT.tok) { espEl('sotBox').hidden = true; SOT.lay.clearLayers(); sub.innerHTML = 'Non riesco a scaricare le scosse. <button type="button" class="chip esp-riprova" onclick="sotCarica()">Riprova</button>'; } }
}
function sotDisegna() {
  if (!SOT.L || espEl('sotBox').hidden) return;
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
  const m0 = SOT.m; SOT.pts = [];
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
