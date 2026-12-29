/* I nove casi pericolosi trovati nell'analisi della 15.2, uno per uno, sulla pagina vera con gli apparecchi finti.
   Ogni prova fa quello che farebbe una persona (tocca, scrive, gira la manopola, stacca il cavo) e guarda che cosa
   è ARRIVATO agli apparecchi, non solo cosa c'è scritto sullo schermo.
   Uso:  node prove-sicurezza.js          tutti e nove, tre alla volta (circa un minuto e mezzo)
         node prove-sicurezza.js 3 5      solo il terzo e il quinto */
const {apri, aspetta} = require('./banco.js');
const CASI = {};

CASI[1] = ['I limiti della batteria valgono anche a uscita accesa', {}, async (x, vero) => {
  const {page} = x;
  await page.evaluate(() => { window.__bip = 0; const b = bip; bip = () => { __bip++; b(); }; });
  await x.collegaKiprim(); await page.evaluate(() => batteria({emf: 3.6, r: 0.12}));
  await x.scrivi('cellaSel', 'VES-01-C3'); await x.imposta(4.15, 1);
  vero(await x.accendi() && await x.acceso(), 'cella al litio a 4,15 V e 1 A: si accende');

  await page.evaluate(() => segna());
  await x.scrivi('setV', 12); await page.click('#btnApply'); await aspetta(1200);
  vero(/4\.20 V.*Non applico/.test(await x.testo('esito')) && !(await page.evaluate(() => comandiK().length)), '12 V scritti nel campo e «Applica»: rifiutati, al Kiprim non arriva niente');
  await x.scrivi('setV', 4.15); await x.scrivi('setA', 5); await page.click('#btnApply'); await aspetta(1200);
  vero(/2\.60 A.*Non applico/.test(await x.testo('esito')) && !(await page.evaluate(() => comandiK().length)), '5 A su una cella da 2,6 Ah: rifiutati');
  vero(await x.imposta(4.10, 0.5) && await x.acceso(), 'scendere a 4,10 V e 0,5 A: si può, senza domande');

  await page.evaluate(() => { __finto.v = 5; });
  vero(await x.finche(() => !__finto.acceso, 6000), 'manopola girata a 5 V: l\'app spegne da sola');
  await x.finche(() => app.uscitaVista === false);
  vero(/5\.00 V sono troppi per VES-01-C3/.test(await x.allarmi()) && await x.finche(() => __bip > 0, 2000), 'dice perché e suona');
  vero(await x.siVede('btnVisto'), 'l\'allarme resta scritto finché non si tocca «Ho visto»'); await page.click('#btnVisto');
  vero(!(await x.allarmi()), 'toccato «Ho visto»: l\'allarme va via');

  await page.evaluate(() => { __finto.acceso = true; });
  vero(await x.finche(() => !__finto.acceso, 6000), 'uscita accesa dal tasto del frontale con 5 V su una cella: spenta');
  await x.finche(() => app.uscitaVista === false);

  await x.scrivi('cellaSel', ''); await page.evaluate(() => batteria({emf: 9, r: 6})); await x.imposta(12, 1);
  vero(await x.accendi(), '12 V senza batteria scelta (per esempio una striscia LED): si accende');
  await x.scrivi('cellaSel', 'VES-01-C3');
  vero(await x.finche(() => !__finto.acceso, 6000), 'poi scelgo nel menu una cella al litio: spenta');
}];

CASI[2] = ['La domanda si chiude da sola se cambia qualcosa', {}, async (x, vero) => {
  const {page} = x, si = () => page.evaluate(() => document.getElementById('btnAccSi').click());            // il tocco che arriva comunque, anche a domanda appena chiusa
  await x.collegaKiprim(); await page.evaluate(() => batteria({emf: 15.6, r: 0.4}));
  await x.scrivi('cellaSel', 'VES-01'); await x.imposta(16.6, 1); await page.evaluate(() => segna());
  vero(await x.chiediAccendi() && /16\.60 V.*VES-01 \(litio, 4 celle in serie\)/.test(await x.testo('confAccendiTesto')), 'la domanda dice volt, ampere e batteria');
  await x.scrivi('cellaSel', 'VES-01-C3'); await si(); await aspetta(900);
  vero(!await x.siVede('confAccendi') && !await x.acceso() && /hai cambiato la batteria/.test(await x.testo('esito')), 'cambiata la batteria (da pacco a cella): domanda chiusa, «Conferma» non accende');

  await x.scrivi('cellaSel', 'VES-01'); await x.chiediAccendi();
  await page.evaluate(() => { __finto.v = 30; document.getElementById('btnAccSi').click(); }); await aspetta(1500);
  vero(!await x.acceso() && /cambiato qualcosa/.test(await x.testo('esito')), 'manopola girata un attimo prima di «Conferma»: rilegge, se ne accorge e non accende');
  await x.imposta(16.6, 1); await x.chiediAccendi(); await page.evaluate(() => { __finto.v = 16; });
  vero(await x.finche(() => document.getElementById('confAccendi').hidden, 6000) && /manopole/.test(await x.testo('esito')), 'manopola girata mentre la domanda è aperta: si chiude da sola');

  await x.imposta(16.6, 1); await x.chiediAccendi(); await x.scrivi('pMinOn', true); await si(); await aspetta(900);
  vero(!await x.acceso(), 'cambiato uno spegnimento automatico: non accende');
  await x.chiediAccendi(); await aspetta(15600); await si(); await aspetta(500);
  vero(!await x.siVede('confAccendi') && !await x.acceso() && /15 secondi/.test(await x.testo('esito')), 'nessuna risposta per 15 secondi: la domanda scade');
  vero(!(await page.evaluate(() => comandiK().includes('output 1'))), 'in tutto questo al Kiprim non è mai arrivato «output 1»');
}];

CASI[3] = ['L\'EBC non parte se i volt non tornano con la batteria scelta', {}, async (x, vero) => {
  const {page} = x;
  await x.collegaEbc(); await x.allePinze(16.4); await x.scrivi('ebcCella', 'VES-01-C1');
  vero(!await x.chiediScarica() && /un'altra batteria/.test(await x.testo('ebcEsito')), 'scelta una cella ma alle pinze ci sono 16,4 V: non parte');
  await x.allePinze(4.1); await x.scrivi('ebcCella', 'VES-01');
  vero(!await x.chiediScarica() && /Sembra un'altra batteria/.test(await x.testo('ebcEsito')), 'scelto il pacco ma alle pinze c\'è una cella: non parte');
  await x.scrivi('ebcCella', ''); await x.allePinze(16.4); await x.scrivi('ebcSetV', '3.00');
  vero(!await x.chiediScarica() && /troppo basso/.test(await x.testo('ebcEsito')), 'nessuna batteria scelta, 16,4 V e stacco a 3,00 V: non parte');

  await x.scrivi('ebcCella', 'VES-01'); vero(await x.chiediScarica(), 'pacco giusto e stacco giusto: chiede conferma');
  await page.evaluate(() => allePinze(12.5)); await aspetta(400); await page.click('#ebcSi'); await aspetta(500);
  vero(await x.statoEbc() !== 'attivo' && /Non avvio/.test(await x.testo('ebcEsito')), 'batteria cambiata fra la domanda e «Conferma»: non parte');
  await x.allePinze(16.4); await x.chiediScarica(); await x.scrivi('ebcSetA', '3');
  await page.evaluate(() => document.getElementById('ebcSi').click()); await aspetta(500);
  vero(!await x.siVede('ebcConf') && await x.statoEbc() !== 'attivo', 'cambiati gli ampere dopo la domanda: domanda chiusa, non parte');
  // seconda difesa: anche se la domanda restasse aperta, «Conferma» rilegge i valori sullo schermo
  await x.chiediScarica(); await page.evaluate(() => { document.getElementById('ebcSetA').value = '5'; }); await page.click('#ebcSi'); await aspetta(500);
  vero(await x.statoEbc() !== 'attivo' && /hai cambiato i valori/.test(await x.testo('ebcEsito')), 'valori diversi da quelli della domanda: «Conferma» rifiuta');
  await x.scrivi('ebcSetA', '1');

  // dal frontale dell'EBC, con lo stacco sbagliato
  await page.evaluate(() => { Object.assign(__ebcFinto, {vStacco: 3, aSet: 1, stato: 'attivo'}); });
  vero(await x.finche(() => __ebcFinto.stato !== 'attivo', 4000) && /10\.00 V/.test(await x.allarmi()), 'pacco scaricato dal frontale con stacco a 3,00 V: l\'app ferma l\'EBC e dice perché');
  await page.click('#btnVisto'); await aspetta(3200);
  await page.evaluate(() => { Object.assign(__ebcFinto, {vStacco: 13.6, stato: 'attivo'}); }); await aspetta(1500);
  vero(await x.statoEbc() === 'attivo' && !(await x.allarmi()), 'dal frontale con stacco a 13,60 V: la lascia andare');
  await x.scrivi('ebcCella', 'VES-02');
  vero(await page.evaluate(() => document.getElementById('ebcCella').value) === 'VES-01', 'durante la scarica la batteria nel menu non si cambia');
  await page.click('#ebcFerma');
  vero(await x.finche(() => !ebcAttivo(), 3000) && /EBC fermo, controllato|FERMA/.test(await x.testo('ebcEsito')), 'FERMA funziona');

  // a scarica già partita i volt diventano impossibili per la batteria scelta
  await aspetta(3100); await x.allePinze(4.1); await x.scrivi('ebcCella', 'VES-01-C1');
  vero(await x.scarica(), 'una cella con 4,1 V: la scarica parte');
  await page.evaluate(() => Object.assign(__ebcFinto, {vPieno: 16.4, vVuoto: 12}));
  vero(await x.finche(() => __ebcFinto.stato !== 'attivo', 5000) && /troppi per/.test(await x.allarmi()), 'a metà scarica alle pinze compaiono 16,4 V: l\'app ferma l\'EBC e dice perché');
}];

CASI[4] = ['Una batteria nuova dice tipo e celle, e i limiti vengono da lì', {}, async (x, vero) => {
  const {page} = x;
  await x.vista('reg'); await page.click('#regNuova');
  await x.scrivi('nSist', 'TRA'); await x.scrivi('nPacco', 1); await x.scrivi('nTipo', 'pacco');
  vero(await page.isDisabled('#nSalva') && /tipo di batteria/.test(await x.testo('nCodice')), 'senza il tipo di batteria «Crea» resta spento');
  await x.scrivi('nChim', 'piombo'); vero(await page.isDisabled('#nSalva'), 'senza volt né celle anche');
  await x.scrivi('nVolt', 12);
  vero(await page.inputValue('#nSerie') === '6' && /15\.00 V/.test(await x.testo('nLimiti')) && /10\.50 V/.test(await x.testo('nLimiti')), 'piombo da 12 V: conta 6 celle, limiti 15,00 e 10,50 V');
  await x.scrivi('nCap', 60);
  vero(await page.isDisabled('#nSalva') && /mAh/.test(await x.testo('nCodice')), 'capacità scritta in Ah al posto dei mAh: se ne accorge');
  await x.scrivi('nCap', 60000); await page.click('#nSalva');
  vero(await x.finche(() => reg.batterie.has('TRA-01') && reg.batterie.get('TRA-01').celleSerie === 6 && reg.batterie.get('TRA-01').chimica === 'piombo'), 'creata TRA-01');
  await page.click('#regNuova'); await x.scrivi('nSist', 'MIL'); await x.scrivi('nPacco', 1); await x.scrivi('nTipo', 'pacco'); await x.scrivi('nChim', 'li-ion'); await x.scrivi('nVolt', 18); await x.scrivi('nCap', 5000);
  vero(await page.inputValue('#nSerie') === '5' && /21\.00 V/.test(await x.testo('nLimiti')), 'M18 da 18 V: 5 celle, al massimo 21,00 V');
  await x.scrivi('nVolt', 16.8); vero(await page.inputValue('#nSerie') === '4' && /16\.80 V/.test(await x.testo('nLimiti')), 'scritti i volt di batteria piena (16,8): 4 celle, non 5');
  await x.scrivi('nVolt', 18); await x.scrivi('nSerie', 6); vero(/ATTENZIONE.*5 celle in serie, non 6/.test(await x.testo('nLimiti')), 'celle scritte a mano che non tornano coi volt: avvisa'); await x.scrivi('nSerie', 5); await page.click('#nSalva'); await x.finche(() => reg.batterie.has('MIL-01'));

  await x.collegaKiprim(); await page.evaluate(() => batteria({emf: 12.2, r: 0.05})); await x.scrivi('cellaSel', 'TRA-01'); await x.imposta(16, 5);
  vero(!await x.chiediAccendi() && /15\.00 V/.test(await x.testo('esito')), 'batteria al piombo a 16 V: rifiutata');
  await x.imposta(14.4, 5); vero(await x.accendi() && await x.acceso(), 'a 14,4 V: si accende'); await x.spegni();
  // una scheda vecchia, di quando il tipo non si chiedeva
  await page.evaluate(async () => { await salvaBatteria({codice: 'DEW-01', tipo: 'pacco', sistema: 'DEW', pacco: 1, pos: 0, marca: 'DeWalt', modello: '', dati: '18 V', cella: '', capMah: 5000, chimica: '', celleSerie: 0, note: '', creato: Date.now()}); riempiCellaSel(); });
  await x.scrivi('cellaSel', 'DEW-01'); await x.imposta(20, 1);
  vero(!await x.chiediAccendi() && /manca il tipo di batteria.*Modifica dati/.test(await x.testo('esito')), 'scheda vecchia senza tipo: non accende e dice dove scriverlo');
}];

CASI[5] = ['Un pacco non si scarica con le celle fuori pari, e lo stacco è più alto', {}, async (x, vero) => {
  const {page} = x;
  const misure = (volt, ore = 1) => page.evaluate(async ([volt, ore]) => {
    reg.eventi = reg.eventi.filter(e => !/^VES-01-C/.test(e.codice));
    for (let i = 0; i < volt.length; i++) if (volt[i]) await salvaEvento({id: nuovoId(), codice: 'VES-01-C' + (i + 1), t: Date.now() - ore * 3600000, tipo: 'misura', volt: volt[i], quando: 'a riposo'});
  }, [volt, ore]);
  await x.collegaEbc(); await x.allePinze(16.2); await x.scrivi('ebcCella', 'VES-01');
  vero(await page.inputValue('#ebcSetV') === '13.60', 'scelto un pacco Vesco: stacco proposto 13,60 V');
  await misure([4.05, 4.06, 3.88, 4.05]);
  vero(!await x.chiediScarica() && /VES-01-C2 ha 4\.060 V e VES-01-C3 3\.880 V/.test(await x.testo('ebcEsito')), 'celle a 0,18 V di differenza: non parte e dice quali');
  await misure([4.05, 4.06, 4.02, 4.05]);
  vero(await x.chiediScarica() && !/non so se sono in pari/.test(await x.testo('ebcConfTesto')), 'celle entro 0,10 V: parte'); await page.click('#ebcNo');
  await misure([4.05, 4.06, 0, 4.05]);
  vero(await x.chiediScarica() && /non so se sono in pari/.test(await x.testo('ebcConfTesto')), 'manca la misura di una cella: lo dice prima della conferma'); await page.click('#ebcNo');
  await x.scrivi('ebcSetV', '12.00');
  vero(await x.chiediScarica() && /stacco consigliato è 13\.60 V/.test(await x.testo('ebcConfTesto')), 'stacco abbassato a 12,00 V: avvisa'); await page.click('#ebcNo');
  await x.scrivi('ebcSetV', '9.00');
  vero(!await x.chiediScarica() && /sotto 10\.00 V/.test(await x.testo('ebcEsito')), 'stacco a 9,00 V: rifiutato');
  await x.scrivi('ebcCella', 'VES-01-C1'); vero(await page.inputValue('#ebcSetV') === '3.00', 'scelta una cella sola: stacco proposto 3,00 V');
}];

CASI[6] = ['«Non lo so» vale «acceso»', {}, async (x, vero) => {
  const {page} = x;
  await x.collegaEbc(); await x.allePinze(16.4); await x.scrivi('ebcCella', 'VES-01'); await x.scarica(); await aspetta(1000);
  await page.evaluate(() => navigator.usb.stacca(__chipEbc)); await aspetta(500);
  vero(/continua da solo/.test(await x.allarmi()) && await x.siVede('forseE'), 'cavo EBC staccato a metà scarica: allarme e riquadro giallo');
  await x.ricarica();
  vero(await x.siVede('forseE') && /VES-01/.test(await x.testo('forseETesto')), 'pagina riaperta: il riquadro c\'è ancora e dice quale batteria');
  await x.collegaKiprim(); await page.evaluate(() => batteria({emf: 15.6, r: 0.4})); await x.scrivi('cellaSel', 'VES-01'); await x.imposta(16.6, 1);
  vero(!await x.chiediAccendi() && /EBC.*stesso pacco/.test(await x.testo('esito')), 'Kiprim sullo stesso pacco: non si accende');
  await x.scrivi('cellaSel', 'VES-02'); vero(await x.chiediAccendi(), 'su un altro pacco: si può'); await page.click('#btnAccNo');
  await x.scrivi('cellaSel', 'VES-01'); await page.click('#forseEOk');
  vero(!await x.siVede('forseE') && await x.accendi(), 'la persona va a guardare e tocca «È fermo»: si può accendere');

  await x.scrivi('ebcCella', 'VES-02'); await x.collegaEbc(); await x.allePinze(16.4); await x.vista('tele');
  await page.click('#btnDisc'); await page.click('#btnDiscLascia'); await aspetta(700);
  vero(await x.siVede('forseK') && await x.acceso(), 'Kiprim scollegato lasciandolo acceso: riquadro giallo');
  vero(await x.chiediScarica(), 'EBC su un altro pacco: può partire'); await page.click('#ebcNo');
  await x.scrivi('ebcCella', 'VES-01');
  vero(!await x.chiediScarica() && /Kiprim.*stesso pacco/.test(await x.testo('ebcEsito')), 'EBC sullo stesso pacco: non parte');
  await x.collegaKiprim();
  vero(!await x.siVede('forseK') && await page.evaluate(() => document.getElementById('cellaSel').value) === 'VES-01', 'ricollegato: lo vede acceso, il riquadro va via');
  await x.spegni(); vero(await x.chiediScarica(), 'spento il Kiprim: l\'EBC può partire');
}];

CASI[7] = ['GUASTA vince sempre, anche se il registro viene cancellato', {prima: () => {
  Object.defineProperty(navigator, 'storage', {configurable: true, value: {persisted: async () => false, persist: async () => { window.__chiesto = true; return true; }}});
}}, async (x, vero) => {
  const {page} = x;
  vero(await x.finche(() => window.__chiesto && /Memoria protetta/.test(document.getElementById('regMemoria').textContent)), 'all\'avvio chiede ad Android di non cancellare il registro');
  const copia = await page.evaluate(() => JSON.stringify({app: 'kiprim-registro', versione: 1, batterie: [...reg.batterie.values()], eventi: [{id: 'x1', codice: 'VES-02-C3', t: Date.now() - 1e6, tipo: 'misura', volt: 3.9}]}));     // una copia di quando la cella era buona
  await page.evaluate(async () => { await segnaGuasta(reg.batterie.get('VES-02-C3'), 'scende da sola'); });
  await page.evaluate(async () => { (await apriDb()).close(); await new Promise((r, e) => { const d = indexedDB.deleteDatabase('kiprim-registro'); d.onsuccess = r; d.onerror = d.onblocked = e; }); });
  await x.ricarica();
  vero(await page.evaluate(() => reg.batterie.get('VES-02-C3').stato) === 'guasta', 'registro cancellato e rinato: VES-02-C3 è ancora GUASTA');
  vero(await x.siVede('avvisoReg') && /ripartito vuoto/.test(await x.testo('avvisoRegTesto')), 'e l\'app dice che il registro è ripartito vuoto');
  await x.vista('reg'); await page.setInputFiles('#regFile', {name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(copia)});
  await x.finche(() => /Importate/.test(document.getElementById('regMsg').textContent));
  vero(await page.evaluate(() => reg.batterie.get('VES-02-C3').stato) === 'guasta' && await page.evaluate(() => reg.eventi.some(e => e.id === 'x1')), 'importata una copia vecchia in cui era buona: le voci tornano, GUASTA resta (' + await x.testo('regMsg') + ')');
  await x.collegaKiprim(); await page.evaluate(() => batteria({emf: 3.6}));
  await x.scrivi('cellaSel', 'VES-02-C3'); await x.imposta(4.15, 1); vero(!await x.chiediAccendi() && /GUASTA.*Non accendo/.test(await x.testo('esito')), 'Kiprim sulla cella: non accende');
  await x.scrivi('cellaSel', 'VES-02'); await x.imposta(16.6, 1); vero(!await x.chiediAccendi() && /GUASTA/.test(await x.testo('esito')), 'Kiprim sul pacco che la contiene: non accende');
  await x.collegaEbc(); await x.allePinze(16.4); await x.scrivi('ebcCella', 'VES-02'); vero(!await x.chiediScarica() && /GUASTA/.test(await x.testo('ebcEsito')), 'EBC sul pacco che la contiene: non parte');
}];

for (const [k, nome, larghezza, altezza] of [[8, 'orizzontale', 1205, 700], [8.5, 'verticale', 753, 1150]])
  CASI[k] = ['SPEGNI e FERMA sempre nello stesso posto (tablet in ' + nome + ')', {larghezza, altezza}, async (x, vero) => {
    const {page} = x;
    const dove = id => page.evaluate(id => {                    // dov'è, se è tutto dentro lo schermo e se un dito lo tocca davvero
      const r = document.getElementById(id).getBoundingClientRect(), W = innerWidth, H = innerHeight, tocco = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return {posto: [r.x, r.y, r.width, r.height].map(Math.round).join(' '), dentro: r.width > 100 && r.height >= 48 && r.x >= 0 && r.y >= 0 && r.right <= W && r.bottom <= H, libero: !!tocco && !!tocco.closest('#' + id), sinistra: r.x < W * 0.1, destra: r.right > W * 0.9};
    }, id);
    await x.collegaKiprim(); await x.collegaEbc();
    const S = await dove('btnSpegni'), F = await dove('ebcFerma');
    vero(S.dentro && S.libero && S.destra && F.dentro && F.libero && F.sinistra, 'FERMA nell\'angolo a sinistra, SPEGNI nell\'angolo a destra (' + F.posto + ' | ' + S.posto + ')');
    const fermi = async quando => { const s = await dove('btnSpegni'), f = await dove('ebcFerma'); vero(s.posto === S.posto && s.libero && f.posto === F.posto && f.libero, quando + ': stesso posto, e il dito li tocca'); };
    for (const v of ['tele', 'ebc', 'reg', 'imp']) {
      await x.vista(v); await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await aspetta(150);
      await fermi('scheda «' + await x.page.textContent('#viste button.sel') + '», anche in fondo alla pagina');
      const sotto = await page.evaluate(v => { const c = [...document.querySelectorAll('#' + {tele: 'vistaTele', ebc: 'vistaEbc', reg: 'vistaReg', imp: 'vistaImp'}[v] + ' .card')].filter(e => e.offsetParent); return Math.max(...c.map(e => e.getBoundingClientRect().bottom)) <= document.getElementById('barra').getBoundingClientRect().top; }, v);
      vero(sotto, '   e la barra non copre l\'ultimo riquadro');
    }
    await page.evaluate(() => { allarmeSu('fermata', 'PROVA: un allarme lungo che occupa due righe in cima alla pagina, per vedere se sposta i tasti in basso. '.repeat(3)); }); await aspetta(150); await fermi('con un allarme in alto');
    await page.click('#btnVisto'); await page.evaluate(() => batteria({emf: 3.6})); await x.scrivi('cellaSel', 'VES-02-C1'); await x.imposta(4.15, 1); await x.chiediAccendi(); await fermi('con la domanda aperta');
    const domanda = await page.evaluate(() => document.getElementById('btnAccSi').getBoundingClientRect().bottom <= document.getElementById('barra').getBoundingClientRect().top);
    vero(domanda, 'la domanda «Conferma» si vede tutta, sopra la barra');
    await page.click('#btnAccSi'); await x.finche(() => app.uscitaVista === true); await x.vista('imp');
    vero(/ACCESO/.test(await x.testo('barraK1')) && await x.spegni() && !await x.acceso(), 'SPEGNI funziona anche dalla scheda «Opzioni»');
  }];

CASI[9] = ['SPEGNI svuota la coda: dopo «output 0» non arriva più niente', {}, async (x, vero) => {
  const {page} = x;
  await x.collegaKiprim(); await page.evaluate(() => batteria({emf: 3.6})); await x.scrivi('cellaSel', 'VES-01-C3'); await x.imposta(4.15, 1); await x.accendi();
  const cambia = c => /^(output 1|(voltage|current) [\d.]+)$/.test(c);
  // «Applica» mentre la linea è lenta, poi SPEGNI
  const r1 = await page.evaluate(async () => {
    const $ = id => document.getElementById(id), dorme = ms => new Promise(r => setTimeout(r, ms)), n = __finto.ricevuti.length;
    __finto.guasto.ritardaProssima = 900; while (__finto.guasto.ritardaProssima) await dorme(5);
    $('setV').value = '3.90'; $('setA').value = '0.300'; $('btnApply').click(); $('btnApply').click(); await dorme(200); $('btnSpegni').click(); await dorme(4000);
    return {cmd: __finto.ricevuti.slice(n).map(x => x.cmd), acceso: __finto.acceso, esito: $('esito').textContent};
  });
  const dopo1 = r1.cmd.slice(r1.cmd.indexOf('output 0') + 1).filter(cambia);
  vero(r1.cmd.includes('output 0') && !r1.acceso && !dopo1.length && /Uscita spenta/.test(r1.esito), '«Applica» due volte con la linea lenta, poi SPEGNI: dopo «output 0» nessun valore nuovo (' + (dopo1.join(', ') || 'niente') + ')');
  // «Conferma: accendi» e subito SPEGNI
  await x.imposta(4.15, 1);
  for (const pausa of [0, 60, 300]) {
    await x.chiediAccendi();
    const r2 = await page.evaluate(async pausa => {
      const $ = id => document.getElementById(id), dorme = ms => new Promise(r => setTimeout(r, ms)), n = __finto.ricevuti.length;
      __finto.guasto.ritardaProssima = 700; while (__finto.guasto.ritardaProssima) await dorme(5);
      $('btnAccSi').click(); await dorme(pausa); $('btnSpegni').click(); await dorme(3000);
      return {cmd: __finto.ricevuti.slice(n).map(x => x.cmd), acceso: __finto.acceso, stato: $('statoUscita').textContent};
    }, pausa);
    const dopo2 = r2.cmd.slice(r2.cmd.lastIndexOf('output 0') + 1).filter(cambia);
    vero(r2.cmd.includes('output 0') && !r2.acceso && !dopo2.length && /spenta/.test(r2.stato), '«Conferma: accendi» e SPEGNI dopo ' + pausa + ' ms: resta spenta');
  }
  vero(await x.accendi() && await x.acceso(), 'poi «Accendi…» funziona come sempre');
}];

CASI[10] = ['Una scarica giusta non viene fermata (15.3.1)', {}, async (x, vero) => {
  const {page} = x, ferma = () => page.evaluate(() => [...app.allarmi.keys()].join() + ' ' + document.getElementById('ebcEsito').textContent);
  // la prova del 29/12: pacco Milwaukee da 18 V, 2 A, stacco 17,00 V, 180 minuti. Prima c'erano impostati 12 V
  await x.collegaEbc(); await page.evaluate(() => { __ebcFinto.vStacco = 12; __ebcFinto.aSet = 1; __ebcFinto.minuti = 5; });
  await x.vista('reg'); await page.click('#regNuova');
  for (const [id, v] of [['nSist', 'MIL'], ['nPacco', 2], ['nTipo', 'pacco'], ['nChim', 'li-ion'], ['nVolt', 18], ['nCap', 5000]]) await x.scrivi(id, v);
  await page.click('#nSalva'); await x.finche(() => reg.batterie.has('MIL-02'));
  await x.vista('ebc'); await x.allePinze(20.51); await x.scrivi('ebcCella', 'MIL-02');
  vero(await page.evaluate(() => document.getElementById('ebcSetV').value) === '17.00', 'MIL-02 da 18 V: stacco proposto 17,00 V');
  await x.scrivi('ebcSetA', 2); await x.scrivi('ebcSetMin', 180); await x.scarica(); await aspetta(6000);
  vero(await x.statoEbc() === 'attivo' && /^ Scarica partita/.test(await ferma()), '2 A, stacco 17,00 V: dopo 6 secondi scarica ancora, nessun allarme (' + (await ferma()).trim() + ')');
  vero(await page.evaluate(() => ebc.ultimo.vStacco === 17 && __ebcFinto.vStacco === 17), 'lo stacco che l\'EBC ripete è letto giusto: 17,00 V');
  await page.click('#ebcFerma'); await x.finche(() => !ebcAttivo()); await aspetta(400);
  // l'EBC che per un attimo ripete ancora le impostazioni della prova di prima
  await page.evaluate(() => { __ebcFinto.vStacco = 12; __ebcFinto.ecoVecchio = 1500; }); await x.scarica(); await aspetta(6000);
  vero(await x.statoEbc() === 'attivo' && /^ Scarica partita/.test(await ferma()), 'se per un secondo e mezzo ripete ancora i 12 V di prima, non si spaventa');
  await page.click('#ebcFerma'); await x.finche(() => !ebcAttivo()); await aspetta(400); await page.evaluate(() => { __ebcFinto.ecoVecchio = 0; });
  // senza batteria scelta
  await x.scrivi('ebcCella', ''); await x.scrivi('ebcSetV', '17'); await x.scarica(); await aspetta(5000);
  vero(await x.statoEbc() === 'attivo' && /^ Scarica partita/.test(await ferma()), 'anche con «niente da registrare»');
  await page.click('#ebcFerma'); await x.finche(() => !ebcAttivo()); await aspetta(400);
  // il limite però c'è ancora: dal frontale con lo stacco troppo basso
  await x.scrivi('ebcCella', 'MIL-02'); await aspetta(3000);
  await page.evaluate(() => { __ebcFinto.dalFrontale({vStacco: 9, aSet: 2}); });
  vero(await x.finche(() => __ebcFinto.stato !== 'attivo', 5000) && /sotto 12\.50 V.*L'EBC dice: stacco 9\.00 V/.test(await x.allarmi()), 'partita dal frontale con stacco 9 V: la ferma lo stesso, e dice cosa ha letto');
}];

CASI[11] = ['Lo stacco lo controlla anche l\'app (15.4)', {}, async (x, vero) => {
  const {page} = x;
  await x.collegaEbc(); await x.allePinze(4.15); await page.evaluate(() => { Object.assign(__ebcFinto, {capMah: 3, vVuoto: 2.6}); });
  await x.scrivi('ebcCella', 'VES-01-C2'); await x.scrivi('ebcSetA', 1); await x.scrivi('ebcSetV', '3.00'); await x.scrivi('ebcSetMin', 0);
  await x.scarica(); vero(await x.finche(() => __ebcFinto.stato === 'finito', 20000) && !(await x.allarmi()), 'EBC che si ferma da solo allo stacco: l\'app non si mette in mezzo');
  await aspetta(500); await x.allePinze(4.15); await page.evaluate(() => { Object.assign(__ebcFinto, {capMah: 3, vVuoto: 2.6, sordo: true}); });
  await x.scarica(); await x.finche(() => ebc.ultimo.v < 2.95, 20000); await aspetta(1000);
  vero(await x.statoEbc() === 'attivo', 'EBC che tira dritto sotto i 3,00 V: per i primi secondi aspetta');
  vero(await x.finche(() => __ebcFinto.stato === 'fermo', 6000) && /Doveva fermarsi da solo a 3\.00 V, invece a 2\.\d+ V/.test(await x.allarmi()), 'poi lo ferma l\'app: «' + await x.allarmi() + '»');
}];

(async () => {
  const chiesti = process.argv.slice(2).map(Number), elenco = Object.keys(CASI).map(Number).sort((a, b) => a - b).filter(n => !chiesti.length || chiesti.includes(Math.floor(n)));
  let ok = 0, ko = 0;
  const uno = async n => {
    const [nome, opz, fai] = CASI[n], righe = []; let x = null, male = 0;
    const vero = (c, t) => { if (c) ok++; else { ko++; male++; } righe.push((c ? '  ok   ' : '  NO   ') + t); };
    try { x = await apri(opz); await fai(x, vero); } catch (e) { vero(false, 'la prova si è fermata: ' + String(e && e.message || e).split('\n').slice(0, 3).join(' ')); }
    if (x) { if (x.errori.length) vero(false, 'errori nella pagina: ' + x.errori.join(' | ')); await x.browser.close(); }
    console.log(Math.floor(n) + '. ' + nome + (male ? '   <<< ' + male + ' NON VANNO' : '') + '\n' + righe.join('\n'));
  };
  await Promise.all([0, 1, 2].map(async () => { while (elenco.length) await uno(elenco.shift()); }));
  console.log('\n' + ok + ' passate, ' + ko + ' fallite');
  process.exit(ko ? 1 : 0);
})();
