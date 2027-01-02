/* Le prove della 16.5: la classifica delle batterie.
   I numeri delle quattro Milwaukee sono quelli veri (prove del 29, 30 e 31 dicembre 2026); le curve vengono da curve-celle.json.
   Uso:  node prove/prove-classifica.js [numero del caso]        REPO=<cartella> prova un'altra pagina */
const {apri, aspetta} = require('./banco.js');
const CURVE = require('./curve-celle.json'), NCA = CURVE['NCA_Kim2011 0.4/4.1'], CASI = {};

const attrezzi = () => {
  window.batt = (codice, modello, piu) => salvaBatteria(Object.assign({codice, tipo: 'pacco', sistema: codice.slice(0, 3), pacco: +codice.slice(4, 6), pos: 0, marca: 'Milwaukee', modello, dati: '', cella: '', capMah: 5000, chimica: 'li-ion', celleSerie: 5, note: '', creato: 1}, piu));
  // Una scarica finita, coi numeri che voglio io: la curva serve solo a farla valere come prova.
  window.scarica = async (codice, c, o) => {
    const n = o.n || 5, a = o.a || 2, vs = o.vs || 3.4 * n, t = o.t || Date.now() - 3600000, fine = o.mah * 3.6 / a, u = c.punti[c.punti.length - 1], q = c.punti.filter((_, k) => k % 3 === 0 || k === c.punti.length - 1);
    const curva = q.map(([s, v]) => [Math.round(s / u[0] * fine), +Math.max(vs, n * v).toFixed(3), a, Math.round(o.mah * s / u[0])]); curva[curva.length - 1][1] = vs;
    const e = Object.assign({id: 'p' + Math.random(), codice, tipo: 'scarica', t, tInizio: t - fine * 1000, durataMs: fine * 1000, vPrima: o.v0 || 4.1 * n, vInizio: curva[0][1], vFine: vs, vStacco: vs, aSet: a, mah: o.mah, wh: o.wh, minuti: 600, bucoS: 0, avvio: 'app', curva, ohm: o.ohm, motivo: 'stacco raggiunto'}, o.piu);
    await salvaEvento(e); return e;
  };
  window.fila = () => [...document.querySelectorAll('#clasLista .posto')].map(r => r.querySelector('.num').textContent + ' ' + r.querySelector('.capo b').textContent);
  window.rigaDi = c => [...document.querySelectorAll('#clasLista .posto')].find(r => r.querySelector('.capo b').textContent === c);
};
const quattro = x => x.page.evaluate(async c => {
  await batt('MIL-01', 'M18 5 Ah'); await batt('MIL-02', 'M18 5 Ah'); await batt('MIL-03', 'M18 3 Ah', {capMah: 3000}); await batt('MIL-04', 'M18 12 Ah', {capMah: 12000});
  await scarica('MIL-01', c, {mah: 2984, wh: 54.42, ohm: 0.22, v0: 20.33}); await scarica('MIL-02', c, {mah: 3407, wh: 62.65, ohm: 0.23, v0: 20.51});
  await scarica('MIL-03', c, {mah: 2432, wh: 45.68, ohm: 0.14, v0: 20.70, a: 1.2}); await scarica('MIL-04', c, {mah: 8906, wh: 166.98, ohm: 0.08, v0: 20.53, a: 3}); riempiCellaSel();
}, NCA);
const ordina = async (x, per) => { await x.page.click('#clasPer button[data-p="' + per + '"]'); await aspetta(80); return x.page.evaluate(() => fila().join()); };

CASI[1] = ['Le quattro batterie vere, nei tre ordini', {}, async (x, vero) => {
  const {page} = x; await quattro(x); await x.vista('reg'); await page.click('#regClassifica'); await aspetta(150);
  vero(await x.siVede('clasLista') && !await x.siVede('regLista') && await page.evaluate(() => document.querySelector('#viste .sel').dataset.v === 'reg'), 'il pulsante «Classifica» apre la pagina, dentro il registro');
  vero(await page.evaluate(() => fila().join()) === '1 MIL-04,2 MIL-02,3 MIL-01,4 MIL-03', 'per energia: 04, 02, 01, 03');
  vero(await x.testo('clasTitolo') === 'MIL-04 fa più lavoro di tutte' && /^167 Wh contro 62\.\d Wh di MIL-02, la seconda: 2,7 volte tanto\.$/.test(await x.testo('clasSpiega')), '«' + await x.testo('clasSpiega') + '»');
  const t = await page.evaluate(() => rigaDi('MIL-04').innerText.replace(/\s+/g, ' ')); vero(/167 Wh energia, di 216 Wh 77% resa 0\.080 ohm resistenza/.test(t) && /3\.00 A fino a 17\.00 V, partiva da 20\.53 V/.test(t), 'i tre numeri e la prova: ' + t);
  vero(await page.evaluate(() => ['MIL-01 60%', 'MIL-02 70%', 'MIL-03 85%', 'MIL-04 77%'].every(s => rigaDi(s.slice(0, 6)).querySelectorAll('.tre b')[1].textContent === s.slice(7))), 'la resa: 60, 70, 85 e 77%');
  let b = await page.evaluate(() => ['MIL-04', 'MIL-02'].map(c => { const s = rigaDi(c).querySelector('.striscia'); return [s.offsetWidth / s.parentElement.offsetWidth, s.firstChild.getBoundingClientRect().width / s.clientWidth]; }));
  vero(Math.abs(b[0][0] - 1) < 0.01 && Math.abs(b[1][0] - 90 / 216) < 0.01 && Math.abs(b[0][1] - 166.98 / 216) < 0.01 && Math.abs(b[1][1] - 62.65 / 90) < 0.01, 'le barre: lunghe quanto l\'etichetta, piene quanto è uscito');
  vero(await ordina(x, 'resa') === '1 MIL-03,2 MIL-04,3 MIL-02,4 MIL-01' && await x.testo('clasTitolo') === 'MIL-03 dà la parte più grande della sua etichetta' && await x.testo('clasSpiega') === 'L\'85% contro il 77% di MIL-04, la seconda.', 'per resa: 03, 04, 02, 01');
  vero(/La resa non è la salute/.test(await x.testo('clasNota')) && /meno ampere per la sua misura/.test(await page.evaluate(() => rigaDi('MIL-04').innerText)) && !await page.evaluate(() => ['MIL-01', 'MIL-02', 'MIL-03'].some(c => /meno ampere/.test(rigaDi(c).innerText))), 'dice che la resa non è la salute, e che la 12 Ah lavorava meno');
  vero(await ordina(x, 'ohm') === '1 MIL-04,2 MIL-03,3 MIL-01,4 MIL-02' && await x.testo('clasTitolo') === 'MIL-04 frena meno la corrente' && /pinze e i contatti/.test(await x.testo('clasNota')), 'per resistenza: 04, 03, 01, 02, e avvisa dei contatti');
  vero(/Quasi alla pari con MIL-01/.test(await page.evaluate(() => rigaDi('MIL-02').innerText)) && !/Quasi/.test(await page.evaluate(() => rigaDi('MIL-03').innerText)), '0.22 e 0.23 ohm sono quasi alla pari, 0.080 e 0.14 no');
  b = await page.evaluate(() => ['MIL-04', 'MIL-02'].map(c => { const s = rigaDi(c).querySelector('.striscia'); return s.offsetWidth / s.parentElement.offsetWidth; })); vero(Math.abs(b[0] - 0.08 / 0.23) < 0.01 && Math.abs(b[1] - 1) < 0.01, 'qui la barra corta è la migliore');
  const dida = await page.evaluate(() => [...document.querySelectorAll('#clasDida > div')].map(d => d.dataset.p + (d.classList.contains('sel') ? '*' : '') + ' ' + d.innerText.replace(/\s+/g, ' ')));
  vero(dida.length === 3 && /^wh Energia \(Wh\) Quanto lavoro/.test(dida[0]) && /^resa Resa \(%\) Quanta dell'energia scritta/.test(dida[1]) && /^ohm\* Resistenza \(ohm\) Quanto la batteria frena/.test(dida[2]), 'la didascalia spiega tutte e tre le parole, in evidenza quella scelta: ' + dida.join(' | '));
  vero(await page.evaluate(() => clasDida.getBoundingClientRect().bottom <= document.querySelector('.posto').getBoundingClientRect().top && clasPer.getBoundingClientRect().bottom <= clasDida.getBoundingClientRect().top), 'sta sotto i pulsanti e prima della classifica');
  vero(await page.evaluate(() => ['MIL-01', 'MIL-02', 'MIL-03', 'MIL-04'].every(c => rigaDi(c).querySelector('.badge').textContent === nomeVoto(pagella(c)))), 'il giudizio accanto è quello della pagella');
  await page.evaluate(() => rigaDi('MIL-03').click()); vero(await x.finche(() => !document.getElementById('vistaReg').hidden && /Pagella di MIL-03/.test(document.getElementById('scheda').textContent)), 'toccando una riga si apre la sua scheda');
  await page.click('#regClassifica'); await page.goBack(); vero(await x.finche(() => !document.getElementById('vistaReg').hidden && document.getElementById('vistaClas').hidden), 'il tasto Indietro di Android torna al registro');
  await page.click('#regClassifica'); vero(await page.evaluate(() => clas.per === 'ohm' && fila()[0] === '1 MIL-04'), 'e riaprendola ricorda l\'ordine scelto');
  await page.click('#clasIndietro'); vero(await x.finche(() => !document.getElementById('vistaReg').hidden), '«Indietro» fa lo stesso');
}];

CASI[2] = ['Il conto e le parole', {}, async (x, vero) => {
  const {page} = x;
  const t = await page.evaluate(() => [['li-ion', 5, 5000], ['li-ion', 4, 2600], ['li-ion', 5, 12000], ['LiFePO4', 4, 10000], ['piombo', 6, 60000], ['li-ion', 0, 5000], ['li-ion', 5, null], ['altro', 5, 5000], ['li-ion', 5, 5]].map(([chimica, celleSerie, capMah]) => targaWh({codice: 'X', tipo: 'pacco', chimica, celleSerie, capMah})));
  vero(t.map(v => v == null ? '-' : Math.round(v * 100) / 100).join() === '90,37.44,216,128,720,-,-,-,-', 'i Wh dell\'etichetta: ' + t.join());
  const dice = (per, ...v) => page.evaluate(([per, v]) => chiVince(v.map(([c, k, piu]) => Object.assign({b: {codice: c}, intera: true, diversa: '', [per]: k}, piu)), per).join(' | '), [per, v]);
  vero(/^A e B sono quasi alla pari \| 100 Wh contro 96\.0 Wh di B\.$/.test(await dice('wh', ['A', 100], ['B', 96])), 'sotto il 5% non c\'è un vincitore');
  vero(/^A fa più lavoro di tutte \| 100 Wh contro 90\.0 Wh di B, la seconda: l'11% in più\.$/.test(await dice('wh', ['A', 100], ['B', 90])), 'l\'11% in più: parole giuste');
  vero(/quasi alla pari \| L'80% contro il 76% di B\.$/.test(await dice('resa', ['A', 80], ['B', 76])) && /quasi alla pari/.test(await dice('ohm', ['A', 0.2], ['B', 0.24])) && /^A frena meno/.test(await dice('ohm', ['A', 0.2], ['B', 0.26])), 'le soglie di resa e ohm');
  vero(/^Per ora c'è solo A \|/.test(await dice('wh', ['A', 100])) && /^Ancora nessuna/.test(await dice('wh')), 'una sola, o nessuna');
  const altri = await page.evaluate(() => { const b = {codice: 'X', tipo: 'pacco', chimica: 'li-ion', celleSerie: 5, capMah: 5000}; return [[2, 17], [2.5, 17], [1.4, 17], [4, 17], [1, 17], [2, 16.5]].map(([aSet, vStacco]) => valoriDiversi(b, {aSet, vStacco}) ? 1 : 0).join() + '|' + valoriDiversi(b, {wSet: 40, vStacco: 17}); });
  vero(/^0,0,0,1,1,1\|Prova fatta con altri valori \(40 W fino a 17\.00 V\)/.test(altri), 'per una 5 Ah valgono da 1.4 a 2.5 A fino a 17 V; 1 e 4 A, 16.5 V e i watt fissi sono altri valori');
  vero(/Attenzione: la prova di B è stata fatta con altri valori\.$/.test(await dice('wh', ['A', 100], ['B', 50, {diversa: 'x'}])) && /le prove di A e B sono state fatte/.test(await dice('wh', ['A', 100, {diversa: 'x'}], ['B', 50, {diversa: 'x'}])), 'se una delle prime due è stata provata in un altro modo lo dice');
}];

CASI[3] = ['Chi resta fuori, e i casi storti', {}, async (x, vero) => {
  const {page} = x; await quattro(x);
  await page.evaluate(async c => {
    await batt('MIL-05', 'M18 5 Ah'); await scarica('MIL-05', c, {mah: 1000, wh: 19, ohm: 0.2, piu: {interrotta: 'colpo'}});                     // fermata a metà
    await batt('MIL-06', 'M18 5 Ah', {capMah: null}); await scarica('MIL-06', c, {mah: 3000, wh: 55, ohm: undefined, piu: {vPrima: undefined}});    // scheda senza capacità, ohm non si sanno
    await batt('MIL-07', 'M18 2 Ah', {capMah: 2000}); await scarica('MIL-07', c, {mah: 3900, wh: 73, ohm: 0.2, a: 0.8});                          // l'etichetta è sbagliata: dà più del 100%
    await batt('MIL-08', 'M18 5 Ah'); await scarica('MIL-08', c, {mah: 4300, wh: 80, ohm: 0.2, vs: 15});                                          // stacco più basso delle altre
    await batt('MIL-09', 'M18 5 Ah'); await scarica('MIL-09', c, {mah: 3300, wh: 200, ohm: 0.01}); const b = reg.batterie.get('MIL-09'); metteGuasta(b, 'x'); await salvaBatteria(b);
    await batt('VES-01', 'X30-B1', {marca: 'Vesco', celleSerie: 4, capMah: 2600}); await scarica('VES-01', c, {mah: 1900, wh: 28, ohm: 0.4, n: 4, a: 1});
    await scarica('VES-01-C1', c, {mah: 2200, wh: 7.9, ohm: 0.1, n: 1, a: 1, vs: 3}); await scarica('VES-01-C3', c, {mah: 2000, wh: 7.2, ohm: 0.12, n: 1, a: 1, vs: 3});
    // una prova più nuova di MIL-02, interrotta: vale ancora quella di prima. E una più nuova completa di MIL-01: vale la nuova
    await scarica('MIL-02', c, {mah: 300, wh: 6, ohm: 0.3, t: Date.now(), piu: {interrotta: 'colpo'}}); await scarica('MIL-01', c, {mah: 2900, wh: 53, ohm: 0.2, t: Date.now()});
    riempiCellaSel(); mostraVista('reg'); regClassifica.click();
  }, NCA);
  await aspetta(150); let f = await page.evaluate(() => fila().join()), fuori = await x.testo('clasFuori');
  vero(f === '1 MIL-04,2 MIL-08,3 MIL-07,4 MIL-02,5 MIL-06,6 MIL-01,7 MIL-03,8 VES-01,1 VES-01-C1,2 VES-01-C3', 'pacchi e celle in due elenchi, ognuno col suo primo posto: ' + f);
  vero(/Celle da sole/.test(await x.testo('clasLista')) && await x.testo('clasTitolo') === 'MIL-04 fa più lavoro di tutte', 'il titolo parla dei pacchi');
  vero(/MIL-05: la scarica del .* non vale: si è fermata prima dello stacco/.test(fuori) && /Guaste, o con una cella guasta: MIL-09, VES-04\./.test(fuori) && /Senza una scarica completa: .*VES-02/.test(fuori) && !/MIL-0[1-4]/.test(fuori), 'chi è fuori e perché: ' + fuori.replace(/\s+/g, ' '));
  vero(await page.evaluate(() => /^6[23]/.test(rigaDi('MIL-02').querySelector('.tre b').textContent) && /^53/.test(rigaDi('MIL-01').querySelector('.tre b').textContent)), 'conta l\'ultima completa: una interrotta dopo non la scalza');
  vero(await page.evaluate(() => /altri valori \(2\.00 A fino a 15\.00 V\)/.test(rigaDi('MIL-08').innerText) && !/altri valori/.test(rigaDi('MIL-07').innerText + rigaDi('VES-01').innerText + rigaDi('VES-01-C1').innerText)) && /la prova di MIL-08 è stata fatta con altri valori/.test(await x.testo('clasSpiega')), 'uno stacco più basso dà più energia: lo dice sulla riga e nel titolo');
  vero(await page.evaluate(() => /più di quanto c'è scritto/.test(rigaDi('MIL-07').innerText) && !/più di quanto/.test(rigaDi('MIL-08').innerText)), 'oltre il 100% manda a controllare la capacità nella scheda');
  f = await ordina(x, 'resa'); vero(!/MIL-06/.test(f) && /MIL-06: nella scheda manca la capacità/.test(await x.testo('clasFuori')), 'senza la capacità non c\'è resa, e dice dove manca');
  f = await ordina(x, 'ohm'); vero(!/MIL-06/.test(f) && /MIL-06: non so quanto frena/.test(await x.testo('clasFuori')) && await page.evaluate(() => /4 celle in serie: gli ohm/.test(rigaDi('VES-01').innerText)), 'gli ohm: una da 4 celle non si confronta alla pari, e lo dice');
  vero(!/undefined|NaN|null|Infinity/.test(await x.testo('vistaClas')), 'nessuna parola storta');
  await ordina(x, 'wh'); await page.evaluate(() => { reg.eventi.forEach(e => { if (/^MIL-0[48]$/.test(e.codice)) { e.ohm = null; e.vPrima = null; } }); disegnaClassifica(); }); vero(await page.evaluate(() => fila()[0]) === '1 MIL-04' && /—/.test(await page.evaluate(() => rigaDi('MIL-04').innerText)), 'le prime due senza ohm: la classifica dell\'energia regge lo stesso');
  await page.evaluate(() => { reg.eventi = reg.eventi.filter(e => /^VES-01-C/.test(e.codice)); disegnaClassifica(); }); vero(await page.evaluate(() => fila().join()) === '1 VES-01-C1,2 VES-01-C3' && !/Celle da sole/.test(await x.testo('clasLista')), 'con sole celle la classifica è delle celle');
}];

CASI[4] = ['Telefono, aspetti, nomi lunghi', {larghezza: 360, altezza: 780}, async (x, vero) => {
  const {page} = x; await page.evaluate(() => { mostraVista('reg'); regClassifica.click(); }); await aspetta(100);
  vero(/Ancora nessuna in classifica/.test(await x.testo('clasTitolo')) && await x.siVede('clasDida') && !await page.evaluate(() => fila().length) && !(await x.testo('clasNota')), 'senza scariche: dice cosa serve');
  await quattro(x); await page.evaluate(async () => { await batt('MIL-02', '<b>Nome</b> lungolungolungolungolungolungolungolungolungo'); disegnaClassifica(); });
  for (const per of ['wh', 'resa', 'ohm']) { await ordina(x, per); const r = await page.evaluate(() => ({largo: document.documentElement.scrollWidth <= innerWidth, escono: [...document.querySelectorAll('#vistaClas .posto *')].filter(e => { const p = e.closest('.posto').getBoundingClientRect(), q = e.getBoundingClientRect(); return q.right > p.right - 1 || q.left < p.left; }).map(e => e.textContent)}));
    vero(r.largo && !r.escono.length, per + ': sul telefono sta tutto nello schermo ' + r.escono.join('|')); }
  vero(await page.evaluate(() => /<b>Nome<\/b>/.test(rigaDi('MIL-02').innerText)), 'un nome strano resta una scritta');
  const male = []; for (const t of ['m', 'a', 'b', 'c', 'scuro', 'n']) { const c = await page.evaluate(t => { mettiTema(t); const s = document.querySelector('.striscia'), r = s.closest('.posto'), l = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }, a = l(getComputedStyle(s.firstChild).backgroundColor), b = l(getComputedStyle(r).backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }, t); if (c < 3) male.push(t + ' ' + c.toFixed(1)); }
  vero(!male.length, 'in tutti gli aspetti la barra si stacca dallo sfondo ' + male.join());
}];

CASI[5] = ['Guardare non comanda niente, e FERMA resta a portata di mano', {}, async (x, vero) => {
  const {page} = x; await quattro(x); await x.collegaKiprim(); await x.collegaEbc(); await x.allePinze(20.5); await x.scrivi('ebcCella', 'MIL-02');
  const foto = () => page.evaluate(() => JSON.stringify([reg.eventi.length, [...reg.batterie.values()], ebcSetA.value, ebcSetV.value, ebcSetMin.value, cellaSel.value, ebcCella.value])), prima = await foto(); await page.evaluate(() => segna());
  await x.vista('reg'); await page.click('#regClassifica'); for (const p of ['resa', 'ohm', 'wh']) await ordina(x, p); await page.evaluate(() => rigaDi('MIL-04').click()); await aspetta(500);
  vero(await foto() === prima && await page.evaluate(() => comandiK().length === 0 && __ebcFinto.stato !== 'attivo'), 'registro, scelte e valori come prima, e nessun comando partito');
  await page.evaluate(() => Object.assign(__ebcFinto, {vVuoto: 15, capMah: 5000, rInt: 0.2})); await x.scrivi('ebcCella', 'MIL-02'); await x.scrivi('ebcSetA', '2.00'); await x.scrivi('ebcSetV', '17.00'); vero(await x.scarica(), 'parte una scarica di MIL-02'); await aspetta(1000);
  await x.vista('reg'); await page.click('#regClassifica'); await aspetta(400); vero(await page.evaluate(() => fila().length === 4 && /^6[23]/.test(rigaDi('MIL-02').querySelector('.tre b').textContent)) && await x.siVede('ebcFerma'), 'in corso: la classifica usa ancora la prova finita, e FERMA è lì');
  await page.click('#ebcFerma'); vero(await x.finche(() => !ebcAttivo(), 4000), 'FERMA funziona anche da questa pagina');
  await page.evaluate(c => scarica('MIL-03', c, {mah: 9800, wh: 190, ohm: 0.1, a: 1.2, t: Date.now() + 1000}), NCA); await page.evaluate(() => ridisegnaRegistro()); vero(await page.evaluate(() => fila()[0]) === '1 MIL-03', 'salvata una prova nuova, la classifica aperta si aggiorna');
}];

(async () => {
  const quali = process.argv[2] ? [process.argv[2]] : Object.keys(CASI); let si = 0, no = 0;
  const esiti = await Promise.all(quali.map(async n => {
    const [titolo, opz, fai] = CASI[n], righe = ['Caso ' + n + ': ' + titolo]; let x;
    try { x = await apri(opz); await x.page.evaluate(attrezzi); await fai(x, (ok, che) => { ok ? si++ : no++; righe.push((ok ? '  ok  ' : '  NO  ') + che); }); if (x.errori && x.errori.length) { no++; righe.push('  NO  errori nella pagina: ' + x.errori.slice(0, 3).join(' | ')); } }
    catch (e) { no++; righe.push('  NO  interrotto: ' + e.message.split('\n')[0]); } finally { if (x) await x.browser.close(); }
    return righe.join('\n');
  }));
  console.log(esiti.join('\n') + '\n\n' + si + ' passate, ' + no + ' fallite'); process.exit(no ? 1 : 0);
})();
