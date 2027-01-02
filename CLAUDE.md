# ITalquake: istruzioni per Claude

ITalquake è una web app (PWA) sui terremoti in Italia. La usa solo il proprietario, per curiosità scientifica: non è un servizio pubblico né uno strumento di allerta.

## Come parlare con me

- Rispondi sempre in **italiano**, semplice e naturale. Niente frasi che sembrano tradotte dall'inglese, niente gergo inutile.
- Anche i testi dentro l'app vanno scritti così: frasi brevi, parole di tutti i giorni, spiegazioni concrete ("per ogni scossa di magnitudo 4 ce ne sono circa 10 di magnitudo 3").
- Quando scrivo **/design**, prima prepara il design su un canvas (artifact di tipo Design) e mostramelo, poi portalo nell'app.

## Com'è fatto il progetto

- `index.html`: tutta l'app in un solo file (HTML, CSS e JavaScript insieme). Usa Leaflet 1.9.4 per le mappe e Firebase compat.
- `esplora.js` e `esplora.css`: sezioni La settimana, Onde in viaggio, Ascolta, Sottosuolo, Rivivi una sequenza e Riconosci le scosse, più l'elenco unico (`ESP_MENU`) da cui nascono la griglia Strumenti e il menu laterale. Una funzione nuova va qui, in una sezione sua, non dentro quelle esistenti.
- `rilevatore.js`: riconosce le scosse nei tracciati (rete PhaseNet), le localizza e ne stima la magnitudo. Gira in un Web Worker. I pesi sono in `lib/phasenet-instance-2/pesi.bin` e si rifanno con `tools/phasenet_convert.py`. È provato su una scossa vera e contro l'originale in PyTorch (`tests/rilevatore.test.js`).
- `rombo.js`: ricava dal movimento del terreno il suono che si sentiva (sezione Ascolta), in tempo reale. Vicino è forte e ricco, lontano debole e cupo. È provato su una registrazione vera (`tests/rombo.test.js`).
- `miniseed.js`: lettura dei tracciati INGV (miniSEED). È provato su registrazioni vere in `tests/dati/`: non modificarlo senza rifare quei controlli.
- `distretti.js` e `distretti.json`: il distretto sismico di ogni epicentro (nomi e confini INGV). Il JSON è una griglia con un punto ogni 3 km, fatta una volta sola con `tools/distretti.mjs`; vicino ai confini l'app chiede il nome esatto al servizio "boundaries" dell'INGV. I nomi abbreviati dall'INGV si scrivono per esteso in `INTERI`.
- `lib/`: copie locali di Leaflet, Firebase e font Inter, così l'app parte anche senza rete. La cartella ha il numero di versione nel nome: per aggiornare una libreria si crea una cartella nuova.
- `sw.js`: service worker, strategia network-first. **A ogni modifica dell'app aumenta di uno il numero di `CACHE`** (es. `italquake-v55` → `italquake-v56`), altrimenti il telefono continua a mostrare la versione vecchia.
- `functions/index.js`: Firebase Functions (notifiche push dei terremoti, stima provvisoria, `statoNotifiche` per lo stato e la prova). Le regole su chi avvisare e con che testo sono in `functions/logica.js`.
- `nestore/`: porting in JavaScript di NESTORE (licenza GPLv3, vedi `LICENSE` e `NOTICE.md`). Il modello `model_italia.json` viene riaddestrato da `tools/nestore_train.mjs`.
- `diss/`, `cpti.json`, `comuni.json`, `sorgenti.json`: dati statici (sorgenti sismogeniche DISS, catalogo storico, comuni).
- `.github/workflows/`:
  - `firebase-deploy.yml`: prima esegue i controlli in `tests/`, poi pubblica il sito (e le functions, se cambiano) a ogni push su `main`. Parte anche quando gli altri due aggiornano i dati.
  - `nestore-train.yml`: riaddestra NESTORE una volta al mese e committa il modello.
  - `diss-sync.yml`: aggiorna i dati DISS una volta al mese.
- `firebase.json` pubblica tutta la cartella principale: un file nuovo che non deve finire online (note, script, dati di prova) va aggiunto alla lista `ignore`.

## Stile grafico: tema "carta sismica" chiaro

| Uso | Colore |
| --- | --- |
| Sfondo | crema `#F5F1EA` |
| Schede | bianco `#FFFFFF`, bordo `#E3DBCC` |
| Testo | inchiostro `#1C1917` |
| Testo secondario | `#5F574F` |
| Accento (bottoni, scelte attive) | argilla `#C2410C` |
| Secondo colore nei grafici | blu notte `#3F4A73` |

Font Inter, angoli arrotondati (schede 18 px, bottoni 10–14 px), niente gradienti né emoji. Gli elementi da toccare devono essere alti almeno 40–44 px.

## Cose da ricordare

- **iPhone**: la pagina non deve mai scorrere di lato. `html` e `body` hanno `overflow-x: clip` e `touch-action: pan-y`, e anche i contenitori interni che scorrono hanno `overflow-x: hidden`. Attenzione ai margini negativi: devono essere uguali al padding del contenitore.
- **Salvare file su iPhone**: nell'app aggiunta alla schermata Home il download non funziona. Si usa il menu Condividi (`navigator.share` con il file), senza attese tra il tocco e la chiamata.
- **Orari**: per l'utente si mostra sempre l'**ora italiana** (`Europe/Rome`), non l'UTC.
- **Diretta GlobalQuake**: il lettore YouTube si crea con l'IFrame API (`videoId: 'live_stream'`). Per tornare indietro si usa `currentTime` misurato al primo PLAYING.
- I dati INGV arrivano dal servizio FDSN (`webservices.ingv.it/fdsnws/event/1/query`).
- **Reti sismiche**: in Sismogrammi, "Altre reti" usa l'elenco `REG_NETS` in `index.html`. Prima di aggiungere una rete controlla che l'INGV dia davvero i tracciati (Enel `EL`, per esempio, li nega). Per i terremoti vecchi la più utile è `MN` (MedNet).

## Provare le modifiche

- Avvia un server locale nella cartella del progetto: `python3 -m http.server 8000`, poi apri `http://localhost:8000`.
- Per i controlli automatici va bene Playwright con Chromium, in formato telefono (es. iPhone 14 Pro Max).
- Controlli veloci: `node --test "tests/*.test.js"`. Se si aggiunge un file indispensabile all'app va messo anche in `PRECACHE` dentro `sw.js`.
- Prima di dire che una cosa funziona, provala. Se non è stato possibile provarla con i dati veri, dillo.

## Git e pubblicazione

- Lavora sul ramo `claude/provisional-estimate-notice-hv3d44`. Se il ramo è già stato unito a `main`, ricrealo da `main` aggiornato prima di iniziare.
- Dopo ogni modifica: commit con un messaggio in italiano che dica cosa cambia, push sul ramo, poi dammi il link per unire:
  https://github.com/oncloudmypage-01/ITalquake/compare/main...claude/provisional-estimate-notice-hv3d44?expand=1
- Non fare push diretti su `main` se non te lo chiedo: ogni push su `main` pubblica il sito.
