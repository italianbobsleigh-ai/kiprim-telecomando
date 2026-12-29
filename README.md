# Telecomando Kiprim DC310S

Pagina web che comanda l'alimentatore da banco **Kiprim DC310S** dalla porta USB.

- Sul **computer** (Chrome o Edge) usa la porta seriale (Web Serial).
- Sul **tablet Android** (Chrome) usa l'USB diretto (WebUSB) con un piccolo driver per il chip **CH340** dell'alimentatore.

Si apre da `index.html`. Serve un indirizzo `https` (per esempio GitHub Pages) oppure il file aperto dal disco del computer.

## Sicurezza
L'app è una comodità, non un dispositivo di sicurezza: le protezioni vere sono OVP/OCP e CC/CV dentro l'alimentatore.
L'accensione dell'uscita chiede sempre conferma; SPEGNI ha la precedenza su tutto; se le misure si fermano scatta un allarme.
I limiti legati alla batteria (tipo, celle, capacità) li controlla l'app, quindi valgono solo finché la pagina è aperta e collegata.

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

## Versione 15.3.1: la scarica non si ferma più appena parte
Alla prima scarica vera della 15.3 (un pacco Milwaukee, stacco 17,00 V) l'app ha fermato l'EBC subito, dicendo che lo stacco era sotto il minimo.
L'EBC ripete lo stacco in centesimi di volt e l'app lo leggeva in millesimi: 17,00 V diventavano 1,70 V. Il finto EBC delle prove faceva lo stesso errore,
per questo non si era visto: adesso ripete i numeri come quello vero.

## Versione 15.3: nove casi pericolosi chiusi
Un'analisi della 15.2 con apparecchi finti ha trovato nove modi in cui l'app poteva lasciar rovinare una batteria. Adesso:
1. **I limiti valgono anche a uscita accesa.** La stessa regola di «Accendi…» vale per «Applica» e a ogni misura: se con la manopola, dal frontale
   o scegliendo dopo la batteria i volt o gli ampere passano il limite, l'app spegne, suona e lo lascia scritto finché non tocchi «Ho visto».
2. **La domanda di conferma si chiude da sola** se cambia qualcosa (valori, batteria, spegnimenti automatici, manopola) o dopo 15 secondi, e alla conferma l'app rilegge l'apparecchio.
3. **L'EBC non parte se i volt alle pinze non tornano** con la batteria scelta, e si ferma se lo diventano durante la scarica o se la scarica parte dal frontale con uno stacco pericoloso.
4. **Una batteria nuova chiede tipo e volt**: da lì l'app conta le celle e sa i limiti di litio, litio ferro fosfato e piombo. Alle schede vecchie senza tipo non accende finché non lo scrivi.
5. **Pacchi: stacco proposto più alto** (3,4 V per cella: 13,6 V per una Vesco) e niente scarica se le celle misurate differiscono di più di 0,10 V. L'EBC vede solo il totale: la cella più debole andrebbe sotto il minimo.
6. **«Non lo so» vale «acceso»**: se un cavo cade o la pagina si chiude durante il lavoro, resta scritto (riquadro giallo) e l'altro apparecchio non parte sulla stessa batteria finché non lo rivede spento o non lo dici tu.
7. **GUASTA vince sempre**, anche se il registro viene cancellato o si importa una copia vecchia. L'app chiede al tablet di non cancellare il registro e, se riparte vuoto, lo dice.
8. **SPEGNI e FERMA fissi in basso**, sempre nello stesso angolo, in ogni scheda, con lo stato dei due apparecchi in mezzo.
9. **SPEGNI svuota la coda**: un valore o un'accensione rimasti in attesa non arrivano più dopo lo spegnimento.

## Versione 15.2: piccole correzioni dopo la prima scarica vera
- Provata col vero EBC-A20 (firmware 3.0.8): scarica 1 A per 5 minuti su un pacco Vesco, 83 mAh, salvata nel registro.
- Carica: i «volt iniziali» sono la prima lettura vera (sopra 0,5 V), non lo 0 che il Kiprim può dare nell'istante in cui si accende l'uscita.
- Scarica: se non è scelta nessuna batteria, la conferma lo dice per prima cosa (la scarica non va nel registro); senza tempo massimo lo dice chiaro.
- In testata la scritta dice «Kiprim: …», così nella scheda EBC non confonde.

## Versione 15: scarica con l'EBC-A20
- Nuova scheda **«Scarica (EBC)»** per il carico elettronico **ZKETECH EBC-A20**, collegato col suo cavo (chip CH340 dentro il cavo)
  allo stesso tablet del Kiprim, anche insieme tramite un hub USB-C. Sul tablet usa WebUSB, sul computer la porta seriale.
- Scarica a corrente costante con stacco in volt e tempo massimo; ricette pronte (cella 18650, Vesco 4S, Milwaukee M18).
  Avvio solo con conferma, **FERMA** ha la precedenza e viene controllato, allarme se l'EBC smette di mandare misure o si stacca il cavo.
  Lo stacco lo fa l'EBC da solo: anche se il tablet si spegne, si ferma alla tensione impostata.
- Controlli prima di avviare: niente tensione (pinze staccate o invertite), già sotto lo stacco, oltre 85 W,
  stacco sotto 2,5 V per cella al litio (rifiutato) o sotto 3,0 V per cella (avviso).
- **Blocco reciproco**: Kiprim acceso ed EBC in scarica insieme solo su due batterie diverse, scelte tutte e due, e mai sullo stesso pacco
  (attraverso il tablet i due apparecchi possono avere il meno in comune).
- A fine scarica i mAh e i Wh tolti finiscono nel **registro** della batteria (voce «Scarica (EBC-A20)», con curva) e nel foglio Google.
- Collegamento EBC: 9600 baud, 8 bit, parità dispari, 1 stop (se non risponde prova anche la parità pari).

## Caratteri
In `font/`: IBM Plex Sans e Mono, Geist e Geist Mono, Manrope (SIL Open Font License 1.1) e TeX Gyre Heros (GUST Font License),
il gemello libero di Helvetica. Testi delle licenze in `licenze/`.

## Prove
- `node prove/prove-sicurezza.js` rifà i nove casi della 15.3 sulla pagina vera, con un finto Kiprim e un finto EBC (`node prove/prove-sicurezza.js 3` ne fa uno solo). Serve Playwright con Chromium.
- `node prove/prove-regole.js` controlla undici regole che le altre prove non toccano (pinze, limiti, ordine dei comandi, blocco fra i due apparecchi).
- `node prove/prove-a-caso.js` fa otto giri di gesti a caso (cariche, scariche, manopole, batterie cambiate, SPEGNI nei momenti peggiori) e segna ogni regola di sicurezza che si rompe.
- `prove/banco.js` è il banco comune: apre la pagina con gli apparecchi finti attaccati.
- `node prove/prove-ebc.js` prova il linguaggio dell'EBC con gli esempi del documento di Kazhuu.
- `prove/monta-prova-ebc.py` monta la pagina con un finto Kiprim e un finto EBC-A20 sullo stesso finto USB; si esegue con `node prove/esegui-prova.js`.
- `node prove/prove.js` prova il "cuore" (fila dei comandi, contatori, spegnimenti automatici).
- `prove/monta-prova.py` e `prove/monta-prova-usb.py` montano la pagina con un alimentatore finto (e un chip CH340 finto) da aprire in Chrome headless.
- `prove/monta-prova-registro.py` monta la prova del registro (Claude e Google finti); si esegue con `node prove/esegui-prova.js`.

## Crediti
I valori di preparazione del chip CH340 (velocità e formato) vengono dal driver CH34x di
[esp-web-tools](https://github.com/esphome/esp-web-tools) (ESPHome, licenza Apache-2.0), che segue il driver `ch341` di Linux.

Il testo della licenza Apache-2.0 di esp-web-tools è in `licenze/esp-web-tools-APACHE-2.0.txt`.
La parte presa da lì è la funzione `ch34xDivisore` e la sequenza di preparazione del chip dentro `TrasportoWebUSB`
in `index.html`, riscritte e adattate (nomi in italiano, nessun uso di stream).

Il linguaggio dell'EBC-A20 (messaggi, numeri in base 240, comandi) viene dalla documentazione di
[Kazhuu/ebc-battery-tester](https://github.com/Kazhuu/ebc-battery-tester) (licenza MIT, `FRAMES.md`); qui è riscritto da capo.
Che la somma di controllo sopra 0xEF va tenuta sui 4 bit bassi viene da [ardiehl/EBC-controller](https://github.com/ardiehl/EBC-controller).
