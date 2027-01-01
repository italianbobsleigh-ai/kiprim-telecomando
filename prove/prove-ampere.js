/* Prove della 16.3: gli ampere proposti sono quelli della batteria scelta, non quelli rimasti da un'altra.
   node prove/prove-ampere.js */
const {apri, aspetta} = require('./banco.js');
let ok = 0, no = 0;
const FAI = `async (codice, capMah, piu) => { const [s, n] = codice.split('-'); await salvaBatteria(Object.assign({codice, tipo: 'pacco', sistema: s, pacco: +n, pos: 0, marca: '', modello: '', dati: '', cella: '',
  capMah, chimica: 'li-ion', celleSerie: 5, note: '', creato: 1e12 + (+n)}, piu || {})); riempiCellaSel(); }`;
const campi = page => page.evaluate(() => ['ebcSetA', 'ebcSetV', 'ebcSetMin'].map(i => document.getElementById(i).value).join(' '));
const CASI = [];

CASI[1] = ['Quanti ampere per ogni batteria', async (x, vero) => {
  const t = await x.page.evaluate(() => {
    const a = (capMah, celleSerie, chimica = 'li-ion', tipo = 'pacco') => ampereConsigliati({codice: 'X-01', tipo, capMah, celleSerie, chimica});
    return {cella: a(2600, 1, 'li-ion', 'cella'), vesco: a(2600, 4), due: a(2000, 5), tre: a(3000, 5), cinque: a(5000, 5), otto: a(8000, 5), dodici: a(12000, 5), sette: a(8000, 7), piccola: a(100, 1), ferro: a(6000, 4, 'LiFePO4'),
      piomboPiccola: a(7000, 6, 'piombo'), trattore: a(100000, 6, 'piombo'), nimh: a(2000, 10, 'NiMH'), senzaCap: a(null, 5), inAh: a(5, 5), senzaCelle: a(5000, 0), niente: ampereConsigliati(null)};
  });
  vero(t.cella === 1 && t.vesco === 1, 'cella e pacco Vesco da 2600 mAh: 1 A, come nelle prove già fatte');
  vero(t.due === 0.8 && t.tre === 1.2 && t.cinque === 2, 'M18 da 2, 3 e 5 Ah: 0,8, 1,2 e 2 A');
  vero(t.otto === 3 && t.dodici === 3, 'da 8 e 12 Ah: 3 A, non di più');
  vero(t.sette === 2.1 && t.sette * 29.4 < 85, 'sette celle: 2,1 A, dentro i watt dell\'EBC');
  vero(t.piccola === 0.1 && t.ferro === 2.4, 'cella piccolissima 0,1 A, LiFePO4 da 6 Ah 2,4 A');
  vero(t.piomboPiccola === 0.7 && t.trattore === 3, 'piombo: 0,1 volte la capacità, mai più di 3 A');
  vero([t.nimh, t.senzaCap, t.inAh, t.senzaCelle, t.niente].every(v => v === null), 'se mancano dati o non conosco il tipo: nessuna proposta');
}];

CASI[2] = ['Dalla 12 Ah alla 3 Ah: i 3 A non restano', async (x, vero) => {
  const {page} = x;
  await page.evaluate(async f => { const fai = eval(f); await fai('MIL-04', 12000); await fai('MIL-03', 3000); await fai('MIL-02', 5000); }, FAI);
  const tasti = () => page.evaluate(() => ebcRicette.hidden ? '' : [...ebcRicette.children].map(t => (t.classList.contains('sel') ? '*' : '') + t.textContent).join(' | '));
  await x.vista('ebc'); let t = await tasti();
  vero(/M18 3 Ah · 1\.20 A · 17\.00 V · 195 minuti/.test(t) && /M18 5 Ah · 2\.00 A/.test(t) && /M18 12 Ah · 3\.00 A · 17\.00 V · 312 minuti/.test(t) && /Vesco X30-B1 · 1\.00 A · 13\.60 V/.test(t) && /Cella 18650 · 1\.00 A · 3\.00 V/.test(t), 'senza batteria scelta, un tasto per ogni modello che ho: ' + t);
  await page.click('#ebcRicette button:has-text("M18 3 Ah")'); vero(await campi(page) === '1.20 17.00 195', 'un tocco e mette i valori di quel modello: ' + await campi(page));
  await x.scrivi('ebcCella', 'MIL-04'); vero(await campi(page) === '3.00 17.00 312', 'MIL-04: ' + await campi(page));
  vero(/scalderebbero/.test(await x.testo('ebcCellaNota')), 'e dice perché non di più');
  await x.scrivi('ebcCella', 'MIL-03'); vero(await campi(page) === '1.20 17.00 195', 'MIL-03: ' + await campi(page));
  vero(/Propongo 1\.20 A/.test(await x.testo('ebcCellaNota')), 'lo scrive accanto alla batteria');
  vero(await tasti() === '*Valori per MIL-03: 1.20 A · 17.00 V · 195 minuti', 'e il tasto è uno solo, il suo: ' + await tasti());
  await x.scrivi('ebcCella', 'MIL-02'); vero(await campi(page) === '2.00 17.00 195', 'MIL-02: ' + await campi(page));
  await x.scrivi('ebcCella', 'VES-01'); vero(await campi(page) === '1.00 13.60 203', 'VES-01: ' + await campi(page));
  await x.scrivi('ebcCella', 'MIL-03'); await x.scrivi('ebcSetA', 0.5); vero(await campi(page) === '0.5 17.00 468', 'gli ampere si possono sempre cambiare, e il tempo li segue');
  vero(!/^\*/.test(await tasti()), 'coi valori cambiati il tasto si spegne'); await page.click('#ebcRicette button'); vero(await campi(page) === '1.20 17.00 195' && /^\*/.test(await tasti()), 'e un tocco li rimette');
  await x.scrivi('ebcCella', 'MIL-04'); await x.ricarica(); await x.vista('ebc'); vero(await campi(page) === '3.00 17.00 312', 'chiusa e riaperta l\'app: ancora quelli di MIL-04');
  await x.scrivi('ebcCella', ''); vero(/M18 5 Ah/.test(await tasti()), 'tolta la batteria, tornano i tasti dei modelli');
}];

CASI[3] = ['Troppi ampere per una batteria piccola: avvisa, e decide la persona', async (x, vero) => {
  const {page} = x, domanda = () => x.testo('ebcConfTesto');
  await page.evaluate(async f => { await eval(f)('MIL-03', 3000); }, FAI);
  await x.collegaEbc(); await x.allePinze(20.4); await x.scrivi('ebcCella', 'MIL-03');
  vero(await x.chiediScarica() && !/ATTENZIONE/.test(await domanda()) && /a 1\.20 A/.test(await domanda()), 'coi valori proposti nessun avviso');
  await x.scrivi('ebcSetA', 3); vero(await x.chiediScarica() && /per MIL-03 propongo 1\.20 A\. Con 3\.00 A/.test(await domanda()), 'con 3 A la domanda lo dice');
  await page.click('#ebcSi'); vero(await x.finche(() => ebcAttivo(), 4000) && await page.evaluate(() => __ebcFinto.aSet) === 3, 'ma se conferma parte, a 3 A');
  await page.click('#ebcFerma'); await x.finche(() => !ebcAttivo(), 4000);
}];

CASI[4] = ['Una batteria già provata: gli ampere di allora', async (x, vero) => {
  const {page} = x;
  await page.evaluate(async f => {
    await eval(f)('MIL-03', 3000); const curva = []; for (let s = 0; s <= 5400; s += 60) curva.push([s, 20 - 3 * s / 5400, 1.5, Math.round(s * 1.5 / 3.6)]);
    await salvaEvento({id: 'e1', codice: 'MIL-03', t: Date.now() - 864e5, tInizio: Date.now() - 864e5 - 54e5, tipo: 'scarica', mah: 2250, wh: 41, vInizio: 20, vFine: 17, vPrima: 20.4, durataMs: 54e5, aSet: 1.5, vStacco: 17, ohm: 0.2, motivo: 'stacco raggiunto (17.00 V)', curva});
  }, FAI);
  const vista = await page.evaluate(() => !!daRifare(reg.batterie.get('MIL-03')));
  vero(vista, 'la prova di ieri è completa');
  await x.collegaEbc(); await x.allePinze(20.4); await x.scrivi('ebcCella', 'MIL-03');
  vero(/^1\.50 17\.00/.test(await campi(page)) && /rifalla con gli stessi valori/.test(await x.testo('ebcCellaNota')) && !/Propongo/.test(await x.testo('ebcCellaNota')), 'propone 1,50 A come ieri, non 1,20');
  vero(/Valori per MIL-03: 1\.50 A/.test(await x.testo('ebcRicette')), 'e il tasto anche: ' + await x.testo('ebcRicette'));
  vero(await x.chiediScarica() && !/ATTENZIONE/.test(await x.testo('ebcConfTesto')), 'uguale a ieri: nessun avviso');
  await x.scrivi('ebcSetA', 1.2); vero(await x.chiediScarica() && /era a 1\.50 A\. Con 1\.20 A la pagella non le può confrontare/.test(await x.testo('ebcConfTesto')), 'con ampere diversi avvisa che non si confronta');
}];

CASI[5] = ['Scheda senza capacità', async (x, vero) => {
  const {page} = x;
  await page.evaluate(async f => { const fai = eval(f); await fai('MIL-04', 12000); await fai('MIL-06', null); }, FAI);
  await x.collegaEbc(); await x.allePinze(20.4); await x.scrivi('ebcCella', 'MIL-04'); await x.scrivi('ebcCella', 'MIL-06');
  vero(/^ 17\.00/.test(await campi(page)) && /manca la capacità/.test(await x.testo('ebcCellaNota')), 'campo vuoto e detto perché, non i 3 A di prima'); vero(!await x.siVede('ebcRicette'), 'e nessun tasto con valori inventati');
  vero(!await x.chiediScarica() && /La corrente deve stare/.test(await x.testo('ebcEsito')), 'e senza ampere non parte');
  await page.evaluate(async () => { const b = reg.batterie.get('MIL-06'); b.capMah = 3000; await salvaBatteria(b); riempiCellaSel(); });
  vero(await campi(page) === '1.20 17.00 195', 'scritta la capacità, arriva la proposta: ' + await campi(page));
}];

(async () => {
  await Promise.all(CASI.map(async ([titolo, f], n) => {
    const righe = [], x = await apri({larghezza: 1205, altezza: 753}), vero = (c, t) => { c ? ok++ : no++; righe.push((c ? '  ok ' : '  NO ') + t); };
    try { await f(x, vero); } catch (e) { vero(false, 'il caso si è interrotto: ' + String(e && e.message || e).split('\n')[0]); }
    vero(!x.errori.length, 'nessun errore nella pagina' + (x.errori.length ? ': ' + x.errori[0] : ''));
    await x.browser.close(); console.log('Caso ' + n + ': ' + titolo + '\n' + righe.join('\n'));
  }));
  console.log(ok + ' passate, ' + no + ' fallite'); process.exit(no ? 1 : 0);
})();
