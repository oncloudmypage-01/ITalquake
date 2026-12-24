# ITalquake — licenza e riconoscimenti

ITalquake è software libero: puoi redistribuirlo e/o modificarlo secondo i
termini della GNU General Public License versione 3 o (a tua scelta)
qualsiasi versione successiva, come pubblicata dalla Free Software Foundation.
Il testo completo è nel file `LICENSE`.

ITalquake è distribuito nella speranza che sia utile, ma SENZA ALCUNA
GARANZIA. Le stime mostrate dall'app sono sperimentali e non sostituiscono
le comunicazioni ufficiali di INGV e del Dipartimento della Protezione Civile.

## NESTORE

La stima "Rischio di una forte replica" (`nestore/`, `tools/nestore_train.mjs`)
è un porting in JavaScript di NESTORE (NExt STrOng Related Earthquake),
software dell'Istituto Nazionale di Oceanografia e di Geofisica Sperimentale
(OGS) distribuito sotto GNU GPL v3:

- S. Gentili, P. Brondi, R. Di Giovambattista (2023). *NESTOREv1.0: A MATLAB
  Package for Strong Forthcoming Earthquake Forecasting*. Seismological
  Research Letters 94(4), 2003–2013. doi:10.1785/0220220327
- Codice: https://github.com/StefaniaGentili/NESTORE — Zenodo
  doi:10.5281/zenodo.7472134

Il modello italiano è addestrato da ITalquake sul catalogo INGV; le scelte di
adattamento (area, raggio minimo di 5 km, magnitudo di completezza) sono
descritte in `nestore/report_italia.md`. Non è un prodotto OGS né INGV.

## PhaseNet e SeisBench

La sezione "Riconosci le scosse" (`rilevatore.js`, `lib/phasenet-instance-2/`,
`tools/phasenet_convert.py`) usa la rete neurale PhaseNet nella versione
distribuita da SeisBench sotto GNU GPL v3, con i pesi "instance" (versione 2)
addestrati su INSTANCE, la raccolta di registrazioni italiane dell'INGV.
ITalquake ha riscritto il calcolo in JavaScript e convertito i pesi a 16 bit.

- W. Zhu, G. C. Beroza (2019). *PhaseNet: a deep-neural-network-based seismic
  arrival-time picking method*. Geophysical Journal International 216(1),
  261–273. doi:10.1093/gji/ggy423
- J. Woollam, J. Münchmeyer e altri (2022). *SeisBench—A Toolbox for Machine
  Learning in Seismology*. Seismological Research Letters 93(3), 1695–1709.
  doi:10.1785/0220210324
- J. Münchmeyer e altri (2022). *Which Picker Fits My Data?* JGR Solid Earth
  127, e2021JB023499. doi:10.1029/2021JB023499
- A. Michelini e altri (2021). *INSTANCE – the Italian seismic dataset for
  machine learning*. Earth System Science Data 13, 5509–5544.
  doi:10.5194/essd-13-5509-2021
- Codice: https://github.com/seisbench/seisbench

La magnitudo locale usa la correzione per la distanza di L. K. Hutton e
D. M. Boore (1987), *The ML scale in Southern California*, BSSA 77(6),
2074–2094. Non è un prodotto INGV né SeisBench.

## Librerie incluse in `lib/`

- Leaflet 1.9.4, © Volodymyr Agafonkin e collaboratori, licenza BSD a 2 clausole.
- Firebase JavaScript SDK 10.12.2, © Google LLC, licenza Apache 2.0.
- Font Inter, © The Inter Project Authors, licenza SIL Open Font License 1.1.

## Dati

- Terremoti, stazioni e forme d'onda: INGV, webservices.ingv.it (CC BY 4.0).
- Segnalazioni "Hai sentito il terremoto?": INGV, hsit.it (CC BY 4.0).
- Catalogo storico CPTI15: INGV (CC BY 4.0). Sorgenti DISS: INGV (CC BY 4.0).
- Sagoma dell'Italia nell'icona: Natural Earth (pubblico dominio).
