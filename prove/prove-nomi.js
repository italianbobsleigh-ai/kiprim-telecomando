/* Prove della 16.2: i campi imparano dalle batterie già scritte. Pagina vera, registro vero.
   node prove/prove-nomi.js [numero del caso] */
const {apri, aspetta} = require('./banco.js');
let ok = 0, no = 0;
const MIL = `async (n, nome, cap, piu) => salvaBatteria(Object.assign({codice: 'MIL-' + String(n).padStart(2, '0'), tipo: 'pacco', sistema: 'MIL', pacco: n, pos: 0, marca: 'Milwaukee', modello: nome, dati: '', cella: '',
  capMah: cap, chimica: 'li-ion', celleSerie: 5, note: '', creato: 1e12 + n}, piu || {}))`;
const CASI = [];

CASI[1] = ['La regola dei nomi', async (x, vero) => {
  const {page} = x;
  const r = await page.evaluate(async src => {
    const mil = eval(src), prova = async schede => {              // un registro con solo queste, e cosa propone l'app
      reg.batterie.clear(); localStorage.removeItem('kiprim3.nomiLasciati');
      for (const s of schede) await mil(...s);
      const da = nomiDaSistemare(); for (const d of da) await rinomina(d.b, d.nome);
      return {da: da.map(d => d.b.codice + ':' + d.prima + '>' + d.nome).join(' '), ancora: nomiDaSistemare().length};
    };
    const DW = {sistema: 'DEW', marca: 'DeWalt'};
    return {
      tre: await prova([[1, 'M18', 5000], [2, 'M2', 5000], [4, 'M04', 12000]]),
      vuoti: await prova([[1, '', 5000], [2, 'MIL-02', 5000]]),
      marcaNumero: await prova([[3, 'Milwaukee 3', 5000]]),
      giusti: await prova([[1, 'M18 5 Ah', 5000], [2, 'm18 5,0ah', 5000], [4, 'M18 HB12', 12000]]),
      maggioranza: await prova([[1, 'M18 XC5', 5000], [2, 'M18 XC5', 5000], [3, 'grande', 5000]]),
      pari: await prova([[1, 'rossa', 5000], [2, 'nera', 5000]]),
      stessoNome: await prova([[1, 'M18 5 Ah', 5000], [2, 'M18 5 Ah', 12000]]),
      senzaDati: await prova([[1, 'M1', null], [2, 'M2', 5000, {celleSerie: 0}], [3, 'M3', 5000, {chimica: ''}]]),
      diciotto: await prova([[18, 'M18', 5000]]),
      dodici: await prova([[1, 'M1', 2000, {celleSerie: 3}]]),
      altri: await prova([[1, 'XR 5 Ah', 5000, {codice: 'DEW-01', ...DW}], [2, 'D2', 2000, {codice: 'DEW-02', ...DW}]]),
      piombo: await prova([[1, '1', 60000, {codice: 'TRA-01', sistema: 'TRA', marca: 'Varta', chimica: 'piombo', celleSerie: 6}]])
    };
  }, MIL);
  vero(r.tre.da === 'MIL-01:M18>M18 5 Ah MIL-02:M2>M18 5 Ah MIL-04:M04>M18 12 Ah', 'tre nomi diversi: ' + r.tre.da);
  vero(r.vuoti.da === 'MIL-01:>M18 5 Ah MIL-02:MIL-02>M18 5 Ah', 'nome vuoto o uguale al codice: ' + r.vuoti.da);
  vero(r.marcaNumero.da === 'MIL-03:Milwaukee 3>M18 5 Ah', 'marca e numero del pacco: ' + r.marcaNumero.da);
  vero(r.giusti.da === '', 'nomi già giusti, anche scritti un po\' diversi o col nome dell\'etichetta: non tocca niente (' + r.giusti.da + ')');
  vero(r.maggioranza.da === 'MIL-03:grande>M18 XC5', 'se due uguali hanno già un nome buono, vince quello: ' + r.maggioranza.da);
  vero(r.pari.da === 'MIL-01:rossa>M18 5 Ah MIL-02:nera>M18 5 Ah', 'uno contro uno: il nome dai volt e dagli Ah: ' + r.pari.da);
  vero(/MIL-02:M18 5 Ah>M18 12 Ah/.test(r.stessoNome.da), 'due modelli diversi con lo stesso nome: ' + r.stessoNome.da);
  vero(r.senzaDati.da === '', 'se mancano capacità, celle o tipo non inventa (' + r.senzaDati.da + ')');
  vero(r.diciotto.da === 'MIL-18:M18>M18 5 Ah', 'M18 sulla MIL-18 è la famiglia, non il numero: ' + r.diciotto.da);
  vero(r.dodici.da === 'MIL-01:M1>M12 2 Ah', '3 celle Milwaukee: ' + r.dodici.da);
  vero(r.altri.da === 'DEW-02:D2>XR 2 Ah', 'segue lo stile delle altre dello stesso sistema: ' + r.altri.da);
  vero(r.piombo.da === 'TRA-01:1>12 V 60 Ah', 'senza altri appigli, volt e Ah: ' + r.piombo.da);
  vero(Object.values(r).every(y => y.ancora === 0), 'messi i nomi, il riquadro non propone altro');
}];

CASI[2] = ['Rimettere in ordine con un tocco, annullare, lasciare così', async (x, vero) => {
  const {page} = x, nomi = () => page.evaluate(() => [...reg.batterie.values()].filter(b => b.sistema === 'MIL').map(b => b.modello).join('|'));
  await page.evaluate(async src => { const mil = eval(src); await mil(1, 'M18', 5000); await mil(2, 'M2', 5000); await mil(4, 'M04', 12000); riempiCellaSel(); }, MIL);
  await x.vista('reg');
  vero(await x.siVede('nomiBox') && /3 nomi da mettere in ordine/.test(await x.testo('nomiBox')) && await nomi() === 'M18|M2|M04', 'li mostra e non cambia niente da solo');
  await page.click('#nomiBox button:has-text("Metti questi nomi")'); await x.finche(() => /Nomi cambiati/.test(nomiBox.textContent));
  vero(await nomi() === 'M18 5 Ah|M18 5 Ah|M18 12 Ah', 'un tocco: ' + await nomi());
  await page.click('#nomiBox button:has-text("Annulla")'); await x.finche(() => /da mettere/.test(nomiBox.textContent));
  vero(await nomi() === 'M18|M2|M04', '«Annulla» rimette quelli di prima');
  await page.click('#nomiBox button:has-text("Metti questi nomi")'); await x.finche(() => /Nomi cambiati/.test(nomiBox.textContent)); await page.click('#nomiBox button:has-text("Va bene")');
  vero(!await x.siVede('nomiBox'), '«Va bene» chiude il riquadro');
  await x.ricarica(); await x.vista('reg');
  vero(await nomi() === 'M18 5 Ah|M18 5 Ah|M18 12 Ah' && !await x.siVede('nomiBox'), 'chiusa e riaperta l\'app restano');
  vero(await page.evaluate(() => [...reg.batterie.values()].filter(b => b.sistema === 'VES').every(b => b.modello === 'X30-B1' && b.capMah === 2600)), 'le Vesco non sono cambiate');
  await page.evaluate(async src => { const mil = eval(src); await mil(5, 'M5', 5000); riempiCellaSel(); disegnaElenco(); }, MIL);
  await page.click('#nomiBox button:has-text("Lascia così")'); vero(!await x.siVede('nomiBox'), '«Lascia così» chiude'); await x.ricarica(); await x.vista('reg');
  vero(!await x.siVede('nomiBox') && /M5/.test(await nomi()), 'e non lo richiede più');
}];

CASI[3] = ['Una batteria nuova uguale a una che c\'è già', async (x, vero) => {
  const {page} = x;
  await page.evaluate(async src => { const mil = eval(src); await mil(1, 'M18 5 Ah', 5000); await mil(2, 'M18 5 Ah', 5000); await mil(4, 'M18 12 Ah', 12000); riempiCellaSel(); }, MIL);
  await x.vista('reg'); await page.click('#regNuova');
  vero(/Milwaukee M18 5 Ah.*come MIL-01, MIL-02/.test(await x.testo('nModelli')) && /Vesco X30-B1/.test(await x.testo('nModelli')), 'propone i modelli che ho: ' + await x.testo('nModelli'));
  await page.click('#nModelli button:has-text("M18 5 Ah")');
  vero(await x.testo('nCodice') === 'Codice: MIL-03' && await page.isEnabled('#nSalva'), 'due tocchi e il codice c\'è: ' + await x.testo('nCodice'));
  vero(/controlla/.test(await x.testo('nProposte')) && /21\.00 V/.test(await x.testo('nLimiti')), 'dice di controllare l\'etichetta e mostra i limiti');
  vero(await page.evaluate(() => [...nPaccoSu.children].map(b => b.textContent).join()) === '3,5', 'numeri proposti: 3 (libero) e 5 (dopo l\'ultima)');
  await page.click('#nPaccoSu button:has-text("5")'); vero(await x.testo('nCodice') === 'Codice: MIL-05', 'col tasto 5 diventa MIL-05');
  await x.scrivi('nCap', 8000); vero(await page.inputValue('#nModello') === 'M18 8 Ah', 'cambiata la capacità, il nome la segue');
  await page.click('#nSalva'); await x.finche(() => reg.batterie.has('MIL-05'));
  vero(await page.evaluate(() => { const b = reg.batterie.get('MIL-05'); return b.marca === 'Milwaukee' && b.modello === 'M18 8 Ah' && b.capMah === 8000 && b.celleSerie === 5 && b.chimica === 'li-ion' && b.tipo === 'pacco'; }), 'salvata coi dati giusti');
  await page.click('#regNuova'); vero(await page.evaluate(() => CAMPI_NUOVA.every(i => !document.getElementById(i).value)), 'la scheda dopo riparte vuota');
}];

CASI[4] = ['Scrivendo a mano: i suggerimenti aiutano e non comandano', async (x, vero) => {
  const {page} = x, tasti = id => page.evaluate(i => { const d = document.getElementById(i); return d.hidden ? '' : [...d.children].map(b => b.textContent).join('|'); }, id);
  await page.evaluate(async src => { const mil = eval(src); await mil(1, 'M18 5 Ah', 5000); await mil(2, 'M2', 5000); riempiCellaSel(); }, MIL);
  await x.vista('reg'); await page.click('#regNuova');
  await x.scrivi('nSist', 'mil');
  vero(await page.inputValue('#nMarca') === 'Milwaukee' && await page.inputValue('#nPacco') === '3', 'scritto il sistema: marca e numero già pronti');
  vero(await page.inputValue('#nChim') === '' && await page.inputValue('#nVolt') === '' && await page.inputValue('#nSerie') === '' && await page.isDisabled('#nSalva'), 'tipo, volt e celle NO: da quelli dipendono i limiti, li dice la persona');
  vero(await tasti('nModelloSu') === 'M18 5 Ah', 'fra i nomi non c\'è «M2», che ripete il codice: ' + await tasti('nModelloSu'));
  vero(await tasti('nCellaSu') === '', 'la pila delle Vesco non viene proposta per una Milwaukee');
  await page.fill('#nMarca', 'mil'); vero(await tasti('nMarcaSu') === 'Milwaukee', 'scritte tre lettere, resta la marca che ci assomiglia');
  await x.scrivi('nChim', 'li-ion'); await x.scrivi('nVolt', 18); await x.scrivi('nCap', 9000);
  vero(await page.inputValue('#nMarca') === 'mil', 'quello che ho scritto io non lo cambia');
  await page.click('#nMarcaSu button'); vero(await page.inputValue('#nMarca') === 'Milwaukee', 'un tocco e la marca è scritta bene');
  vero(await page.inputValue('#nModello') === 'M18 9 Ah', 'nome da volt e capacità: ' + await page.inputValue('#nModello'));
  await page.fill('#nModello', 'HD9'); await x.scrivi('nCap', 5000); vero(await page.inputValue('#nModello') === 'HD9', 'un nome scritto a mano resta anche se cambio la capacità');
  await page.fill('#nModello', 'm18 5ah'); await page.click('#nSalva'); await x.finche(() => reg.batterie.has('MIL-03'));
  vero(await page.evaluate(() => reg.batterie.get('MIL-03').modello) === 'M18 5 Ah', 'scritto «m18 5ah»: salvato come le altre');
  // una cella prende i dati dal suo pacco, l'app non ci mette niente di suo
  await page.click('#regNuova'); await x.scrivi('nSist', 'MIL'); await x.scrivi('nTipo', 'cella');
  vero(await page.inputValue('#nPacco') === '' && await page.inputValue('#nModello') === '' && await page.inputValue('#nMarca') === '', 'per una cella non propone un pacco nuovo');
  await x.scrivi('nPacco', 1); await x.scrivi('nPos', 1); await page.click('#nSalva'); await x.finche(() => reg.batterie.has('MIL-01-C1'));
  vero(await page.evaluate(() => { const b = reg.batterie.get('MIL-01-C1'); return b.modello === 'M18 5 Ah' && b.marca === 'Milwaukee' && b.capMah === 5000 && b.chimica === 'li-ion'; }), 'e la cella eredita nome, marca e capacità');
  // un sistema mai visto
  await page.click('#regNuova'); await x.scrivi('nSist', 'BOS'); vero(await page.inputValue('#nMarca') === '' && await page.inputValue('#nPacco') === '', 'sistema nuovo: non inventa né marca né numero');
  await page.click('#nAnnulla'); await page.click('#regNuova'); vero(await page.inputValue('#nSist') === '', '«Annulla» svuota');
}];

CASI[5] = ['Modificare una batteria già fatta', async (x, vero) => {
  const {page} = x, scheda = '#scheda .modulo:not([hidden]) ';
  await page.evaluate(async src => { const mil = eval(src); await mil(1, 'M18 5 Ah', 5000); await mil(2, 'M2', 5000); riempiCellaSel(); }, MIL);
  await x.vista('reg'); await page.click('#regLista button:has-text("MIL-02")');
  const y = await page.evaluate(() => { const t = document.querySelector('.testaScheda button').getBoundingClientRect(); return t.bottom < innerHeight && t.height >= 40; });
  vero(y, '«Modifica dati» si vede subito, accanto al codice');
  await page.click('.testaScheda button');
  vero(await page.locator(scheda + '.sugg:not([hidden]) button', {hasText: 'M18 5 Ah'}).count() === 1 && /non si cambia/.test(await page.textContent(scheda)), 'propone il nome dell\'altra uguale, e dice che il codice resta');
  await page.locator(scheda + '.sugg button', {hasText: 'M18 5 Ah'}).click(); await page.click(scheda + 'button:has-text("Salva")');
  vero(await x.finche(() => { const b = reg.batterie.get('MIL-02'); return b.modello === 'M18 5 Ah' && b.capMah === 5000 && b.celleSerie === 5 && nomiBox.hidden; }), 'salvato: un tocco e «Salva», e il riquadro dei nomi sparisce');
  // un pacco con le sue celle
  await page.click('#regLista button.pacco:has-text("VES-02")'); await page.click('.testaScheda button');
  await page.fill(scheda + 'input[data-campo=modello]', 'X30-B2'); await page.click(scheda + 'button:has-text("Salva")');
  vero(await x.finche(() => reg.batterie.get('VES-02').modello === 'X30-B2' && figli('VES-02').every(c => c.modello === 'X30-B2')), 'cambiato il nome del pacco, cambia anche quello delle sue celle');
  vero(await page.evaluate(() => figli('VES-01').every(c => c.modello === 'X30-B1')), 'le celle degli altri pacchi no');
  await page.click('#regLista button:has-text("VES-01-C1")'); await page.click('.testaScheda button');
  await page.fill(scheda + 'input[data-campo=note]', 'x').catch(() => {}); await page.click(scheda + 'button:has-text("Salva")');
  vero(await page.evaluate(() => reg.batterie.get('VES-01').modello === 'X30-B1' && reg.batterie.get('VES-01-C1').modello === 'X30-B1'), 'salvare una cella non tocca il pacco');
}];

CASI[6] = ['Cambiare i nomi mentre una scarica è in corso', async (x, vero) => {
  const {page} = x;
  await page.evaluate(async src => { const mil = eval(src); await mil(4, 'M04', 12000); riempiCellaSel(); }, MIL);
  await x.collegaEbc(); await x.allePinze(20.5); await x.scrivi('ebcCella', 'MIL-04'); await x.scrivi('ebcSetA', 3);
  vero(await x.scarica(), 'MIL-04 a 3 A: parte');
  await x.vista('reg'); await page.click('#nomiBox button:has-text("Metti questo nome")'); await x.finche(() => reg.batterie.get('MIL-04').modello === 'M18 12 Ah'); await page.evaluate(() => corri(60)); await aspetta(2500); await page.evaluate(() => corri(1));
  vero(await x.statoEbc() === 'attivo' && !(await x.allarmi()) && await page.evaluate(() => ebcCella.value === 'MIL-04' && ebc.sess.codice === 'MIL-04'), 'la scarica continua, sulla stessa batteria');
  await x.vista('ebc'); await page.click('#ebcFerma'); vero(await x.finche(() => !ebcAttivo(), 4000), 'e FERMA funziona');
  vero(await x.finche(() => reg.eventi.some(e => e.tipo === 'scarica' && e.codice === 'MIL-04'), 6000), 'la scarica è nel registro di MIL-04');
}];

CASI[7] = ['L\'elenco delle batterie: una riga sola per ognuna', async (x, vero) => {
  const {page} = x;
  await page.evaluate(async src => { const mil = eval(src); await mil(1, 'M18 5 Ah', 5000); await mil(2, 'M18 5 Ah', 5000); await mil(5, '', null, {marca: ''}); await mil(6, 'M18 2 Ah', 2000, {stato: 'guasta'});
    await salvaBatteria({codice: 'SFU-001', tipo: 'sfusa', sistema: 'SFU', pacco: 1, pos: 0, marca: 'Samsung', modello: '26E', capMah: 2600, chimica: 'li-ion', celleSerie: 1, note: '', creato: 1e12}); riempiCellaSel(); }, MIL);
  const leggi = id => page.evaluate(id => [...document.getElementById(id).children].map(r => r.tagName === 'OPTGROUP' ? {titolo: r.label, dentro: [...r.children].map(o => o.value + '|' + o.textContent)} : r.value + '|' + r.textContent), id);
  const e = await leggi('ebcCella'), k = await leggi('cellaSel'), righe = e.filter(r => typeof r === 'string'), titoli = e.filter(r => r.titolo);
  vero(JSON.stringify(e) === JSON.stringify(k), 'le due liste, EBC e Kiprim, sono uguali');
  vero(righe.includes('MIL-01|MIL-01 · Milwaukee M18 5 Ah') && righe.includes('MIL-02|MIL-02 · Milwaukee M18 5 Ah'), '«MIL-01 · Milwaukee M18 5 Ah» è una riga che si sceglie');
  vero([...righe, ...titoli.map(t => t.titolo), ...titoli.flatMap(t => t.dentro)].filter(r => /MIL-01/.test(r)).length === 1, 'e MIL-01 compare una volta sola');
  vero(righe.includes('MIL-05|MIL-05') && righe.includes('SFU-001|SFU-001 · Samsung 26E') && righe.includes('MIL-06|MIL-06 · Milwaukee M18 2 Ah · GUASTA'), 'senza nome resta il codice; una cella sfusa ha una riga; la guasta è scritta');
  vero(righe.includes('VES-01|VES-01 · Vesco X30-B1 (batteria intera)') && titoli.length === 4 && titoli[0].titolo === 'celle di VES-01' && titoli[0].dentro[0] === 'VES-01-C1|VES-01-C1 (cella 1 dal meno)' && titoli[0].dentro.length === 4, 'un pacco con le sue celle: il pacco intero, e sotto «celle di VES-01»');
  const tutti = [...righe, ...titoli.flatMap(t => t.dentro)].map(r => r.split('|')[0]).filter(Boolean);
  vero(new Set(tutti).size === tutti.length && tutti.length === await page.evaluate(() => reg.batterie.size), 'ci sono tutte le batterie del registro, nessuna due volte');
  await x.vista('ebc'); await x.scrivi('ebcCella', 'MIL-02');
  vero(await page.evaluate(() => ebcBatteria().codice) === 'MIL-02' && await page.inputValue('#ebcSetV') === '17.00', 'scelta MIL-02: lo stacco è il suo');
  await page.evaluate(() => rinomina(reg.batterie.get('MIL-02'), 'M18 5 Ah B')); await page.evaluate(() => riempiCellaSel());
  vero(await page.evaluate(() => ebcCella.value === 'MIL-02' && ebcCella.selectedOptions[0].textContent) === 'MIL-02 · Milwaukee M18 5 Ah B', 'cambiato il nome, resta scelta e la riga si aggiorna');
}];

(async () => {
  const soli = process.argv.slice(2).map(Number).filter(Boolean);
  const fai = async (n) => {
    const [titolo, f] = CASI[n], righe = [], x = await apri({larghezza: 1205, altezza: 753});
    const vero = (c, t) => { c ? ok++ : no++; righe.push((c ? '  ok ' : '  NO ') + t); };
    try { await f(x, vero); } catch (e) { vero(false, 'il caso si è interrotto: ' + String(e && e.message || e).split('\n')[0]); }
    vero(!x.errori.length, 'nessun errore nella pagina' + (x.errori.length ? ': ' + x.errori[0] : ''));
    await x.browser.close(); console.log('Caso ' + n + ': ' + titolo + '\n' + righe.join('\n'));
  };
  await Promise.all(CASI.map((c, n) => n).filter(n => n && (!soli.length || soli.includes(n))).map(fai));
  console.log(ok + ' passate, ' + no + ' fallite'); process.exit(no ? 1 : 0);
})();
