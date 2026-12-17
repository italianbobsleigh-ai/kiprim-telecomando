# Telecomando Kiprim DC310S

Pagina web che comanda l'alimentatore da banco **Kiprim DC310S** dalla porta USB.

- Sul **computer** (Chrome o Edge) usa la porta seriale (Web Serial).
- Sul **tablet Android** (Chrome) usa l'USB diretto (WebUSB) con un piccolo driver per il chip **CH340** dell'alimentatore.

Si apre da `index.html`. Serve un indirizzo `https` (per esempio GitHub Pages) oppure il file aperto dal disco del computer.

## Sicurezza
L'app è una comodità, non un dispositivo di sicurezza: le protezioni vere sono OVP/OCP e CC/CV dentro l'alimentatore.
L'accensione dell'uscita chiede sempre conferma; SPEGNI ha la precedenza su tutto; se le misure si fermano scatta un allarme.

## Registro batterie, Claude e foglio Google (dalla versione 12)
- **Registro batterie**: una scheda per ogni batteria e cella (codici `SISTEMA-PACCO-CELLA`, per esempio `VES-01-C2`), con cariche, misure, note e foto.
  I dati restano nel browser (IndexedDB); «Esporta» ne fa una copia.
- **Claude (API)**: referto a fine carica, domande, lettura delle foto e proposta di una ricetta. Claude legge e consiglia soltanto:
  non parte mai un comando verso l'alimentatore, e le ricette passano da limiti fissi scritti nel codice.
  La chiave API la scrive chi usa l'app e resta nel suo browser: **in questo repository non c'è e non ci deve finire**.
- **Foglio Google**: `google/foglio-google-script.gs` è lo script da incollare nel foglio (Extensions > Apps Script) per ricevere una riga per ogni carica.

## Versione 14
- Ogni carica viene **salvata da sola** nel registro quando l'uscita si spegne, col motivo (fine carica, tempo, mAh, tasto SPEGNI, frontale, collegamento perso).
  Mentre carica, la carica in corso viene messa da parte ogni 5 secondi: se l'app si chiude resta una «traccia».
- Celle **guaste**: segnate nella scheda, l'app non accende su di loro né sul pacco che le contiene.
- Aspetto scelto nelle **Opzioni** («Tutto nero» di partenza). Spunta per lasciar spegnere lo schermo durante la carica (parte spenta).

## Caratteri
In `font/`: IBM Plex Sans e Mono, Geist e Geist Mono, Manrope (SIL Open Font License 1.1) e TeX Gyre Heros (GUST Font License),
il gemello libero di Helvetica. Testi delle licenze in `licenze/`.

## Prove
- `node prove/prove.js` prova il "cuore" (fila dei comandi, contatori, spegnimenti automatici).
- `prove/monta-prova.py` e `prove/monta-prova-usb.py` montano la pagina con un alimentatore finto (e un chip CH340 finto) da aprire in Chrome headless.
- `prove/monta-prova-registro.py` monta la prova del registro (Claude e Google finti); si esegue con `node prove/esegui-prova.js`.

## Crediti
I valori di preparazione del chip CH340 (velocità e formato) vengono dal driver CH34x di
[esp-web-tools](https://github.com/esphome/esp-web-tools) (ESPHome, licenza Apache-2.0), che segue il driver `ch341` di Linux.

Il testo della licenza Apache-2.0 di esp-web-tools è in `licenze/esp-web-tools-APACHE-2.0.txt`.
La parte presa da lì è la funzione `ch34xDivisore` e la sequenza di preparazione del chip dentro `TrasportoWebUSB`
in `index.html`, riscritte e adattate (nomi in italiano, nessun uso di stream).
