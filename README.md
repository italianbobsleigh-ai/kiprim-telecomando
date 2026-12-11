# Telecomando Kiprim DC310S

Pagina web che comanda l'alimentatore da banco **Kiprim DC310S** dalla porta USB.

- Sul **computer** (Chrome o Edge) usa la porta seriale (Web Serial).
- Sul **tablet Android** (Chrome) usa l'USB diretto (WebUSB) con un piccolo driver per il chip **CH340** dell'alimentatore.

Si apre da `index.html`. Serve un indirizzo `https` (per esempio GitHub Pages) oppure il file aperto dal disco del computer.

## Sicurezza
L'app è una comodità, non un dispositivo di sicurezza: le protezioni vere sono OVP/OCP e CC/CV dentro l'alimentatore.
L'accensione dell'uscita chiede sempre conferma; SPEGNI ha la precedenza su tutto; se le misure si fermano scatta un allarme.

## Prove
- `node prove/prove.js` prova il "cuore" (fila dei comandi, contatori, spegnimenti automatici).
- `prove/monta-prova.py` e `prove/monta-prova-usb.py` montano la pagina con un alimentatore finto (e un chip CH340 finto) da aprire in Chrome headless.

## Crediti
I valori di preparazione del chip CH340 (velocità e formato) vengono dal driver CH34x di
[esp-web-tools](https://github.com/esphome/esp-web-tools) (ESPHome, licenza Apache-2.0), che segue il driver `ch341` di Linux.

Il testo della licenza Apache-2.0 di esp-web-tools è in `licenze/esp-web-tools-APACHE-2.0.txt`.
La parte presa da lì è la funzione `ch34xDivisore` e la sequenza di preparazione del chip dentro `TrasportoWebUSB`
in `index.html`, riscritte e adattate (nomi in italiano, nessun uso di stream).
