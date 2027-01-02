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

## Versione 16.5: la classifica delle batterie
In «Registro batterie», il pulsante «Classifica» mette in fila le batterie con una scarica completa (`classifica.js`). Legge soltanto: non comanda e non salva niente.
- **Tre ordini, non un voto solo**, perché di solito non vince la stessa. *Energia* (Wh): quanto lavoro fa. *Resa*: quanta parte dell'energia scritta sull'etichetta è uscita (volt per Ah: una M18 da 5 Ah ha scritto 90 Wh). *Resistenza* (ohm): quanto frena la corrente.
- **Cosa non dice.** La resa non è la salute: la scarica si ferma prima di svuotare la batteria, quindi anche una nuova resta sotto il 100%. Gli ohm comprendono le pinze e i contatti. La pagina lo scrive, e accanto a ogni batteria c'è il giudizio della pagella.
- **La didascalia** (dalla 16.6), sotto i tre pulsanti, spiega con parole semplici energia, resa e resistenza; quella scelta è in evidenza.
- **Confronti alla pari.** Di ogni batteria conta l'ultima scarica completa. Se è stata fatta con uno stacco o con ampere diversi da quelli proposti, la riga lo dice. Differenze piccole (5% per energia e resa, un quarto per gli ohm) sono «quasi alla pari».
- **Pacchi e celle** stanno in due elenchi. In fondo c'è chi è fuori classifica, e perché: guaste, prove interrotte, schede senza capacità.

## Versione 16.4: due batterie a confronto
Per guardare, non comanda e non salva niente: legge le scariche del registro (`confronto.js`).
- **Nel grafico.** In «Scarica (EBC)», il pulsante «Confronta» apre un menu con le altre batterie che hanno una scarica, prima quelle uguali. La curva scelta si disegna sopra quella che si sta guardando, anche mentre la scarica è in corso, col suo colore e il suo nome in fondo.
  Le due curve sono messe **a parità di mAh usciti**, non di tempo: a 3 A una batteria arriva in fondo prima che a 2 A anche se è uguale. Se le celle in serie sono diverse, i volt dell'altra sono riportati a quelle che si guardano.
- **Una accanto all'altra.** Dalla pagella («Confronta con un'altra») o dal grafico si apre una pagina con le due pagelle affiancate: giudizio, capacità, resistenza, energia, partenza, prova e cosa fare, riga per riga. Accanto ci sono le due curve; se le etichette sono diverse partono dalla percentuale dell'etichetta, perché in mAh la più grande vincerebbe sempre.
- **Cosa dice in breve.** Con la stessa etichetta e la stessa prova dice quanto dà di meno una rispetto all'altra. Se una partiva più piena lo toglie dal conto: provato su 864 coppie di celle simulate, a contatti uguali sbaglia di 3 punti su cento (i mAh da soli 9). Sotto il 5% le dice uguali. Se quella che dà meno aveva anche contatti peggiori, non dà la colpa alla batteria.
  Con prove diverse (stacco, ampere), prove interrotte o batterie di tipo diverso lo scrive e non giudica.

## Versione 16.3: gli ampere giusti per ogni batteria
Scegliendo una batteria l'app aggiornava lo stacco e il tempo, ma lasciava gli ampere di quella di prima: i 3 A di una 12 Ah restavano scritti anche per una 3 Ah.
- **Ampere dalla capacità.** 0,4 volte la capacità: 2 A per una da 5 Ah, 1,2 A per una da 3 Ah, 1 A per una cella da 2600 mAh. È lo stesso sforzo per tutte, così le prove si confrontano. Mai più di 3 A (e di 63 W), per non scaldare i contatti e l'EBC; il piombo 0,1 volte.
- **Una batteria già provata** ripropone gli ampere dell'ultima prova completa, come prima: se si scrivono ampere diversi, la domanda avvisa che la pagella non potrà confrontarle.
- **Troppi ampere** per una batteria piccola: la domanda lo dice, poi decide la persona.
- **Il tasto segue la batteria.** Al posto di «Milwaukee M18 · 2 A», che andava bene solo per una da 5 Ah, c'è «Valori per MIL-04: 3.00 A · 17.00 V · 312 minuti»: è acceso quando i campi sono quelli, e li rimette se sono stati cambiati. Senza batteria scelta c'è un tasto per ogni modello scritto nel registro.
- Se nella scheda manca la capacità il campo resta vuoto.
- **Una riga sola per batteria** negli elenchi «Cosa c'è attaccato»: prima ogni batteria chiusa compariva due volte, un titolo che non si poteva toccare e sotto la riga vera. Adesso c'è solo «MIL-01 · Milwaukee M18 5 Ah». I pacchi con le schede delle celle hanno il pacco intero e sotto «celle di VES-01».

## Versione 16.2: i campi imparano dalle batterie già scritte
Il codice dice **quale** batteria è (`MIL-02`), il nome dice **che modello** è (`M18 5 Ah`): due batterie uguali hanno codici diversi e lo stesso nome. Scrivendoli a mano ogni volta uscivano tre nomi diversi per tre batterie.
- **Scheda nuova.** In cima ci sono i modelli che ci sono già: un tocco copia tutti i dati e propone il primo numero libero. Sotto i campi ci sono le scritte già usate. Il nome esce da solo: prima quello delle batterie uguali, poi lo stile delle altre dello stesso sistema, poi volt e ampere-ora.
- **Propone, non comanda.** Un campo riempito dall'app ha il bordo tratteggiato e si aggiorna da solo; appena ci scrive la persona, l'app non lo tocca più. Tipo di batteria, volt e celle non li indovina mai dal solo sistema: da quelli dipendono i limiti di carica e scarica.
- **Nomi già dati.** Se due batterie uguali hanno nomi diversi, o un nome ripete soltanto il codice, il registro mostra il nome di adesso e quello proposto. Cambia solo se la persona tocca «Metti questi nomi»; poi c'è «Annulla». Con «Lascia così» non lo chiede più.
- **«Modifica dati»** è accanto al codice, in cima alla scheda, e ha gli stessi suggerimenti. Cambiando il nome di un pacco cambia anche quello delle sue celle.

## Versione 16.1: il giudizio alla prima prova, corretto sulla prima scarica vera
La prima scarica completa fatta col vero EBC-A20 è di un pacco Milwaukee da 5000 mAh: 3407 mAh da 20,51 a 17,00 V con 2 A. La 16 scriveva «Da capire», la 16.1 «Sembra buona».
- **Cosa non andava.** Dalla forma della curva l'app capisce a quali tipi di cella somiglia, e scarta un tipo se direbbe che la batteria tiene più del 15% sopra l'etichetta. Così, a parità di curva, chi dava più mAh poteva avere un giudizio peggiore.
  Adesso un tipo resta se la curva gli passa entro 8 millesimi di volt per cella: con quella vera la distanza è di 4-6 millesimi.
- **Cosa non cambia.** Confrontati uno per uno, i giudizi delle prove simulate cambiano solo per qualche batteria nuova, che adesso è riconosciuta: una su 768 prove, 12 su 8064 con letture e celle più sbagliate. Nessuna batteria invecchiata cambia giudizio.
- **La curva vera è una delle prove** (`prove/curva-vera-mil02.json`, volt riletti da una foto dello schermo). Torna con le misure pubblicate di due celle da utensile, la Samsung
  [25R](https://iopscience.iop.org/article/10.1149/1945-7111/ab78fd) e la [30Q](https://www.e3s-conferences.org/articles/e3sconf/pdf/2021/10/e3sconf_icies2020_00097.pdf): nella stessa prova un pacco sano ne darebbe circa 3300-3600. Che celle ci siano dentro il pacco, però, non è verificato.
- «Adesso ricarica» dice anche «se non l'hai già fatto»: le cariche fatte col caricatore della batteria l'app non le vede.

## Versione 16: la pagella della batteria
Dopo una scarica completa l'app scrive quanto vale la batteria: nella sua scheda, nell'elenco e nella scheda «Scarica (EBC)».
- **Capacità che resta.** Il metro è la batteria stessa: la sua prima scarica completa, partita da piena, con gli stessi ampere e lo stesso stacco. Dal 90% in su «Buona», dall'80% «Un po' stanca», sotto «Consumata».
- **Un confronto alla pari.** Se cambiano i contatti o i volt di partenza, i mAh cambiano anche a batteria uguale: allora l'app confronta solo il pezzo di curva che le due prove hanno in comune, e lo scrive.
  Se cambiano molto i gradi della stanza, o gli ohm raddoppiano, scrive «Da capire» e dice cosa rifare.
- **Alla prima prova** c'è solo l'etichetta, che conta i mAh da 4,20 a 2,50 V per cella: fermandosi prima ne escono meno anche da una batteria nuova. L'app calcola quanti ne darebbe una sana nella stessa prova, per sette tipi di cella,
  e guarda dalla forma della curva a quali somiglia. Poi scrive «Sembra buona», «Sembra consumata» o «Da capire»: è una stima, il giudizio vero arriva col confronto.
- **Quanto frena la corrente**: gli ohm di batteria e contatti insieme. Da soli non dicono niente, conta se salgono da una prova all'altra.
- **I gradi della stanza** li scrive chi fa la prova, anche dopo. **Le batterie uguali** con la stessa prova compaiono una accanto all'altra.
- **Una scarica che non vale** (interrotta, corta, partita non piena) non dà giudizi, e l'app scrive perché.
- Scegliendo una batteria già provata, l'app propone **gli stessi ampere e lo stesso stacco**: senza, le prove non si possono confrontare.
- Toccando una voce lontana nell'elenco del registro, la sua scheda adesso viene in vista.
- **Cosa non può sapere**: su un pacco si vede solo la somma delle celle, quindi non dice quale è la più debole. È una stima della capacità, non un controllo di sicurezza.

**Quanto c'è da fidarsi.** Provata su scariche simulate, di cui si sa la verità: 18 di celle nuove e 30 di celle invecchiate in cinque modi diversi, fatte coi modelli pubblici di [PyBaMM](https://github.com/pybamm-team/PyBaMM)
(Chen2020, ORegan2022, NCA_Kim2011, Ecker2015, Mohtat2020, Ai2020). Una batteria vera può comportarsi diversamente.
- Prima prova, 768 casi: nessuna batteria sotto l'80% di salute è diventata «Sembra buona», nessuna nuova «Sembra consumata». Circa una nuova su dodici resta «Da capire».
- Se i volt letti sono sbagliati fino all'1,2% e le celle tengono il 3% in più o in meno dell'etichetta, ne sfugge circa una su sessanta.
- Confronto con la prima prova: di solito sbaglia di 3 punti su cento, al peggio di 9, quando sono cambiati contatti o volt di partenza.

I volt a riposo dei sette tipi di cella (`RIPOSO_RESTA` in `pagella.js`) vengono dagli stessi modelli e da una tabella misurata sulla INR18650-26E (doi 10.1177/01445987251371263).

## Versione 15.5: il grafico della scarica si legge
Alla prima scarica vera di un pacco Milwaukee il grafico dell'EBC era piccolo e senza numeri. Adesso:
- **Grande, coi numeri.** In alto i volt, con la scala a sinistra e i volt per cella a destra. Sotto, in una striscia a parte, gli ampere. In basso il tempo e i mAh passati fino a lì.
- **Si vede dove finisce.** Lo stacco è una riga tratteggiata, un cerchietto segna i volt a riposo prima di partire.
- **Toccando si legge un punto**: ora, volt, volt per cella, ampere, watt e mAh. «Numeri della curva» dà le stesse cose in tabella.
- **«10 minuti», «1 ora», «Tutto» e «Ingrandisci».** FERMA e SPEGNI restano sempre in vista; il tasto Indietro di Android rimpicciolisce il grafico e non chiude l'app.
- **Confronto con la prima prova**: in grigio la prima scarica completa della stessa batteria, fatta con gli stessi ampere e lo stesso stacco.
- **Tre numeri nuovi**: volt per cella, ohm coi contatti (di quanto scendono i volt dopo 10 secondi di corrente, diviso gli ampere) e l'ora entro cui finisce.
- **Nel registro** ogni carica e ogni scarica ha lo stesso grafico. Nelle curve vecchie i mAh di ogni punto si ricavano da ampere e tempo; se non tornano col totale non vengono scritti.
- **Un pezzo che l'app non ha misurato** è una fascia «non misurato», non una linea inventata.

## Versione 15.4: conteggi sempre giusti
La stessa analisi aveva trovato casi in cui mAh, minuti o motivi scritti nel registro erano sbagliati. Adesso:
- **Carica, minuti non misurati.** Se il tablet dorme o l'app si chiude, il Kiprim va avanti e nessuno conta. L'app lo scrive («31 min non misurati: mancano circa 517 mAh»)
  sullo schermo, nel registro e nel foglio. Per le cariche vecchie lo ricava dalla curva. Riaperta l'app, la carica continua da dov'era.
- **«Fine carica» solo quando è vera.** Se la corrente sparisce di colpo (pinza staccata) l'app spegne lo stesso ma lo dice, e la cella non conta fra quelle caricate.
  Se la corrente non è mai passata non è una carica: nel registro non ci va, a meno che non lo chieda tu.
- **Spegnimenti automatici** contati dall'ultima accensione, compresi il tempo e i mAh che possono essere passati mentre l'app non guardava.
- **Scarica: i mAh sono quelli dell'EBC.** Il suo contatore va avanti da solo: se il tablet dorme, il cavo si stacca o l'app si chiude, al ritorno l'app lo legge, riprende la stessa prova
  (o la completa, se intanto è finita) e nel registro resta una voce sola. Se si stacca una pinza la prova è «interrotta», non «stacco raggiunto».
- **Oltre i 10 Ah** l'EBC cambia modo di scrivere i mAh: letto secondo due progetti pubblici indipendenti, non ancora visto sul mio EBC.
- Le **cariche fatte coi tasti dell'EBC** vanno nel registro come cariche. Una scarica fatta senza scegliere la batteria si può salvare dopo.
- **Foglio Google**: una riga che non arriva resta in coda e riparte da sola. Una «traccia» ci va solo quando è definitiva, così i mAh non risultano doppi.
- **Registro**: «Sposta…» mette una carica o una misura nella scheda giusta. Se il tablet non riesce a scrivere, l'app lo dice.
- **In testata c'è l'apparecchio che si sta usando.** Nella scheda dell'EBC si legge «EBC: collegato», e «Kiprim: non collegato» non compare più. Staccare il cavo del Kiprim
  a uscita spenta non fa più suonare l'allarme.
- **Lo stacco lo controlla anche l'app**: se l'EBC lo passa e continua a scaricare, lo ferma lei.
- **«Scegli un altro cavo»** quando l'app prova quello sbagliato; la prima scheda si chiama «Telecomando (Kiprim)».
- Con la rete lenta la pagina si apre dalla copia sul tablet dopo 3 secondi.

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
- `node prove/prove-sicurezza.js` rifà undici casi pericolosi sulla pagina vera, con un finto Kiprim e un finto EBC: i nove della 15.3, la scarica fermata per sbaglio (15.3.1) e l'EBC che non si ferma allo stacco (15.4). `node prove/prove-sicurezza.js 3` ne fa uno solo. Serve Playwright con Chromium.
- `node prove/prove-conti.js` rifà i diciotto casi della 15.4 (tablet che dorme, app chiusa, cavo staccato, pinza staccata, foglio Google che non risponde).
- `node prove/prove-grafico.js` controlla il grafico della 15.5: i numeri scritti devono essere quelli della prova, e le scritte non si devono toccare (anche su trecento prove inventate a caso; `SEME=7` ne sceglie altre).
- `node prove/prove-pagella.js` controlla la pagella della 16 su scariche di cui si conosce la verità (`prove/curve-celle.json`, celle nuove e invecchiate, dai modelli di PyBaMM): prima prova, confronto, gradi, prove che non contano, voci storte.
- `node prove/prove-confronto.js` controlla il confronto della 16.4: il conto su celle di cui si conosce la capacità, il menu nel grafico, la pagina affiancata, e che guardare non mandi comandi.
- `node prove/prove-classifica.js` controlla la classifica della 16.5: i tre ordini con i numeri di quattro batterie vere, chi resta fuori e perché, le prove fatte con altri valori, e che guardare non mandi comandi.
- `node prove/prove-ampere.js` controlla gli ampere proposti dalla 16.3, batteria per batteria, e gli avvisi nella domanda.
- `node prove/prove-nomi.js` controlla i suggerimenti della 16.2: la regola dei nomi, la scheda nuova, «Modifica dati», «Annulla», e i nomi cambiati mentre una scarica è in corso.
- `node prove/prove-copia.js` controlla che la pagina si apra dalla copia sul tablet quando la rete è lenta o non c'è.
- `node prove/prove-regole.js` controlla undici regole che le altre prove non toccano (pinze, limiti, ordine dei comandi, blocco fra i due apparecchi).
- `node prove/prove-a-caso.js` fa otto giri di gesti a caso (cariche, scariche, manopole, batterie cambiate, SPEGNI nei momenti peggiori) e segna ogni regola di sicurezza che si rompe.
- `prove/banco.js` è il banco comune: apre la pagina con gli apparecchi finti attaccati, da un indirizzo locale (`http://127.0.0.1`) come sul tablet.
- `node prove/prove-ebc.js` prova il linguaggio dell'EBC con gli esempi del documento di Kazhuu, e i conti di una scarica interrotta.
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
