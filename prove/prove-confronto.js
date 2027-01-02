/* Le prove della 16.4: due batterie a confronto, nel grafico e nella pagina affiancata.
   Le scariche vengono da curve-celle.json (celle di cui conosco la capacità) e da curva-vera-mil02.json, fatta col vero EBC-A20.
   Uso:  node prove/prove-confronto.js [numero del caso]        REPO=<cartella> prova un'altra pagina */
const {apri, aspetta} = require('./banco.js');
const CURVE = require('./curve-celle.json'), VERA = require('./curva-vera-mil02.json');
const CASI = {}, NCA = CURVE['NCA_Kim2011 0.4/4.1'], NCA15 = CURVE['NCA_Kim2011 0.4/4.15'], LG = CURVE['ORegan2022 0.4/4.1'];

const attrezzi = () => {
  window.batt = (codice, modello, piu) => salvaBatteria(Object.assign({codice, tipo: 'pacco', sistema: codice.slice(0, 3), pacco: +codice.slice(4, 6), pos: 0, marca: 'Milwaukee', modello, dati: '', cella: '', capMah: 5000, chimica: 'li-ion', celleSerie: 5, note: '', creato: 1}, piu));
  // Una scarica finita: c = curva di una cella (secondi, volt, parte uscita), cap = quanto tiene, a = ampere, rc = ohm di cavi e contatti.
  window.scarica = async (codice, c, o) => {
    const n = o.n || 5, a = o.a || 2, vs = o.vs || 3.4 * n, k = c.C * o.cap / 1000 / a, p = [];
    for (const [t, v, q] of c.punti) { p.push([t * k, n * v - a * o.rc, a, q * o.cap]); if (p[p.length - 1][1] <= vs) break; }
    const z = p[p.length - 1], w = p[p.length - 2], f = (w[1] - vs) / (w[1] - z[1]);
    [0, 3].forEach(i => { z[i] = w[i] + f * (z[i] - w[i]); }); z[1] = vs;
    const curva = p.map(([t, v, a, m]) => [Math.round(t), +v.toFixed(3), a, Math.round(m)]), fine = curva[curva.length - 1], t = o.t || Date.now() - 3600000, e = Object.assign({id: 'p' + Math.random(), codice, tipo: 'scarica', t, tInizio: t - fine[0] * 1000, durataMs: fine[0] * 1000,
      vPrima: +(n * o.v0).toFixed(2), vInizio: curva[0][1], vFine: vs, vStacco: vs, aSet: a, mah: fine[3], wh: +(fine[3] * 0.0037 * n).toFixed(1), minuti: 600, bucoS: 0, avvio: 'app', curva, ohm: +((n * o.v0 - curva[1][1]) / a).toFixed(3), motivo: 'stacco raggiunto'}, o.piu);
    await salvaEvento(e); return e;
  };
  window.vera = V => salvaEvento({id: 'vera', codice: 'MIL-02', tipo: 'scarica', t: Date.now() - 3 * 864e5, tInizio: Date.now() - 3 * 864e5 - V.secondi * 1000, durataMs: V.secondi * 1000, vPrima: V.vPrima, vInizio: V.vPrima, vFine: 17, vStacco: 17, aSet: 2, mah: V.mah, wh: V.wh, minuti: 180, bucoS: 0, gradi: 20,
    curva: [[0, V.vPrima, 0], ...V.punti.map(([s, v]) => [s, v, 2])], motivo: 'stacco raggiunto (17.00 V)'});
  // le scritte sulle tele, come in prove-grafico.js
  const P = CanvasRenderingContext2D.prototype, scrivi = P.fillText, larga = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {configurable: true, get: larga.get, set(v) { this.__s = []; larga.set.call(this, v); }});
  P.fillText = function (t, x, y) { const w = this.measureText(t).width, x0 = this.textAlign === 'right' ? x - w : this.textAlign === 'center' ? x - w / 2 : x; (this.canvas.__s = this.canvas.__s || []).push({t: String(t), x0, x1: x0 + w, y0: y - 9, y1: y + 2}); return scrivi.apply(this, arguments); };
  window.toccano = id => { const s = document.getElementById(id).__s; return s.flatMap((a, i) => s.slice(i + 1).filter(b => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 && b.y0 < a.y1).map(b => a.t + ' / ' + b.t)); };
};
const quattro = x => x.page.evaluate(async ([NCA, LG, V]) => {
  await batt('MIL-01', 'M18 5 Ah'); await batt('MIL-02', 'M18 5 Ah'); await batt('MIL-04', 'M18 12 Ah', {capMah: 12000}); await batt('MIL-05', 'M18 5 Ah');
  await vera(V); await scarica('MIL-01', NCA, {cap: 4500, rc: 0.2, v0: 4.1}); await scarica('MIL-04', LG, {cap: 11500, rc: 0.05, v0: 4.1, a: 3}); await scarica('VES-01', NCA, {cap: 2300, rc: 0.1, v0: 4.1, a: 1, n: 4}); riempiCellaSel();
}, [NCA, LG, VERA]);
const tela = (x, id) => x.page.evaluate(id => document.getElementById(id).__s.map(s => s.t), id);

CASI[1] = ['Chi dà di più: il conto, su celle di cui so la verità', {}, async (x, vero) => {
  const {page} = x;
  const dice = (a, b) => page.evaluate(async ([a, b]) => { reg.eventi = []; const due = []; for (const [c, curva, o, piu] of [a, b]) { await batt(c, 'M18', piu); due.push({b: reg.batterie.get(c), e: await scarica(c, curva, o)}); } return [...inBreve(...due), inBreveOhm(...due), 100 * (1 - due[1].e.mah / due[0].e.mah)]; }, [a, b]);
  let r = await dice(['MIL-01', NCA15, {cap: 4800, rc: 0.15, v0: 4.15}], ['MIL-02', NCA, {cap: 4800, rc: 0.15, v0: 4.1}]);
  vero(r[0] === 'Stanno più o meno uguali' && /MIL-01 partiva più piena \(20\.75 V contro 20\.50\) e questo l'ho tolto dal conto/.test(r[1]) && r[3] > 5, 'la stessa cella, una partita più piena: uguali, anche se i mAh da soli dicono ' + r[3].toFixed(0) + '% in meno');
  r = await dice(['MIL-01', NCA15, {cap: 4800, rc: 0.15, v0: 4.15}], ['MIL-02', NCA, {cap: 3840, rc: 0.15, v0: 4.1}]);
  const n = +/MIL-02 dà circa (?:il |l')(\d+)% in meno di MIL-01/.exec(r[0])[1]; vero(Math.abs(n - 20) <= 3 && /Se dentro hanno le stesse celle, MIL-02 è (un po'|molto) più consumata/.test(r[1]), 'ne tiene il 20% in meno: dice ' + n + '%');
  r = await dice(['MIL-02', NCA, {cap: 3840, rc: 0.15, v0: 4.1}], ['MIL-01', NCA, {cap: 4800, rc: 0.15, v0: 4.1}]); vero(r[0] === 'MIL-02 dà circa il 20% in meno di MIL-01' && !/da soli/.test(r[1]), 'scambiate di posto e con la stessa partenza: 20% esatto, senza correzioni');
  r = await dice(['MIL-01', NCA, {cap: 4800, rc: 0.1, v0: 4.1}], ['MIL-02', NCA, {cap: 4700, rc: 0.3, v0: 4.1}]); vero(/^MIL-02 dà circa/.test(r[0]) && /non è detto che sia più consumata/.test(r[1]) && !/è un po' più consumata/.test(r[1]) && /^MIL-02 frena di più la corrente \(0\.\d+ contro 0\.\d+ ohm\): può essere la batteria, oppure i contatti/.test(r[2]), 'contatti peggiori: non dà la colpa alla batteria, «' + r[2] + '»');
  r = await dice(['MIL-02', NCA, {cap: 4800, rc: 0.15, v0: 4.1}], ['MIL-04', NCA, {cap: 11500, rc: 0.05, v0: 4.1, a: 3}, {capMah: 12000}]); vero(r[0] === 'Etichette diverse: conta quanta parte danno' && /dei mAh scritti/.test(r[1]) && /MIL-04 però lavorava con meno ampere/.test(r[1]) && !r[2], 'una da 12 Ah: conta la parte, e dice che lavorava meno');
  r = await dice(['MIL-01', NCA, {cap: 4800, rc: 0.15, v0: 4.1}], ['MIL-02', NCA, {cap: 4800, rc: 0.15, v0: 4.1, vs: 15}]); vero(r[0] === 'Le due prove non sono uguali' && /MIL-01 2\.00 A fino a 17\.00 V; MIL-02 2\.00 A fino a 15\.00 V/.test(r[1]), 'stacchi diversi: lo dice e non giudica');
  r = await dice(['MIL-01', NCA, {cap: 4800, rc: 0.15, v0: 4.1}], ['MIL-02', NCA, {cap: 4800, rc: 0.15, v0: 4.1, a: 3}]); vero(r[0] === 'Le due prove non sono uguali', 'stessa etichetta, 2 e 3 ampere: non giudica');
  r = await dice(['MIL-01', NCA, {cap: 4800, rc: 0.15, v0: 4.1}], ['MIL-02', NCA, {cap: 4800, rc: 0.15, v0: 4.1, piu: {interrotta: 'colpo'}}]); vero(r[0] === 'I mAh non si possono confrontare' && /MIL-02 del .* non vale come prova: si è fermata prima/.test(r[1]), 'una fermata a metà: niente confronto dei mAh, e dice perché');
  r = await dice(['MIL-01', NCA, {cap: 4800, rc: 0.15, v0: 4.1, piu: {gradi: 20}}], ['MIL-02', NCA, {cap: 4300, rc: 0.15, v0: 4.1, piu: {gradi: 8}}]); vero(/12 gradi di differenza: quella provata al freddo \(MIL-02\) dà meno del vero/.test(r[1]), 'una provata al freddo: avvisa');
  r = await dice(['MIL-01', NCA, {cap: 4800, rc: 0.15, v0: 4.1}], ['LFP-01', NCA, {cap: 4800, rc: 0.15, v0: 4.1}, {chimica: 'LiFePO4'}]); vero(r[0] === 'Sono batterie di tipo diverso', 'chimica diversa: non giudica');
  r = await dice(['MIL-01', NCA, {cap: 4800, rc: 0.15, v0: 4.1}], ['MIL-02', NCA, {cap: 4800, rc: 0.15, v0: 4.1}, {capMah: null}]); vero(r[0] === 'Manca un dato' && /Nella scheda di MIL-02/.test(r[1]), 'senza la capacità nella scheda: dice dove manca');
}];

CASI[2] = ['Il pulsante e il menu nel grafico', {}, async (x, vero) => {
  const {page} = x; await quattro(x); await x.vista('ebc'); await x.scrivi('ebcCella', 'MIL-02');
  vero(!await x.siVede('ebcAltra') && !(await tela(x, 'ebcCurva')).includes('MIL-01'), 'prima di toccare non c\'è niente di nuovo');
  await page.click('#ebcConfronta'); await aspetta(200);
  const voci = await page.evaluate(() => [...ebcAltra.options].map(o => o.textContent)), t = await tela(x, 'ebcCurva');
  vero(voci[1] === 'MIL-01 · Milwaukee M18 5 Ah · ' + await page.evaluate(() => provaPerConfronto('MIL-01').mah) + ' mAh' && /^MIL-04/.test(voci[2]) && /^VES-01/.test(voci[3]) && voci.length === 4, 'il menu: prima quella uguale, e solo batterie con una scarica: ' + voci.join(' | '));
  vero(await page.inputValue('#ebcAltra') === 'MIL-01' && t.includes('MIL-02') && t.some(s => /^MIL-01, \d\d\/\d\d\/\d{4}$/.test(s)) && t.includes('MIL-01') && !t.includes('volt'), 'un tocco solo: sopra c\'è già la curva dell\'altra uguale, e la legenda dice chi è chi');
  vero(!(await page.evaluate(() => toccano('ebcCurva'))).length, 'le scritte non si toccano');
  // la curva dell'altra sta dove MIL-02 aveva gli stessi mAh, non allo stesso tempo
  await x.scrivi('ebcAltra', 'MIL-04'); await aspetta(150);
  let r = await page.evaluate(() => { const p = provaInVista(), e = provaPerConfronto('MIL-04'), v = e.curva[e.curva.length - 2], q = p.altra.punti[p.altra.punti.length - 2]; return {ok: Math.abs(q[0] * 2 / 3.6 - v[3]) < 0.01 && q[1] === v[1], s: q[0], suo: v[0], nota: ebcAltraNota.textContent}; });
  vero(r.ok && r.s > 1.4 * r.suo && /a 3\.00 A\. Gli ampere sono diversi: le curve sono messe a parità di mAh/.test(r.nota), 'la 12 Ah a 3 A è messa a parità di mAh, e lo dice');
  await x.scrivi('ebcAltra', 'VES-01'); await aspetta(150);
  r = await page.evaluate(() => { const p = provaInVista(), e = provaPerConfronto('VES-01'); return {ok: Math.abs(p.altra.punti[9][1] - e.curva[9][1] * 5 / 4) < 1e-9, legge: leggiPunto(p, {s: 600, q: puntoA(p.punti, 600, new Set()), r: puntoA(p.altra.punti, 600, new Set())}), nota: ebcAltraNota.textContent}; });
  vero(r.ok && /Ha 4 celle in serie e non 5: i suoi volt sono riportati a 5/.test(r.nota) && /\(VES-01 \d\.\d{3} per cella\)/.test(r.legge), 'una da 4 celle: volt riportati, e toccando si legge per cella: «' + r.legge + '»');
  await page.click('#ebcAndamento summary'); await aspetta(150); const capo = await page.evaluate(() => [...document.querySelectorAll('#ebcAndamento th')].map(c => c.textContent).join()); vero(/^tempo,ora,volt,per cella,ampere,mAh,VES-01, /.test(capo), 'c\'è anche nella tabella: ' + capo);
  await x.scrivi('ebcCella', 'MIL-01'); await aspetta(150); vero(await page.evaluate(() => ![...ebcAltra.options].some(o => o.value === 'MIL-01') && [...ebcAltra.options].some(o => o.value === 'MIL-02')), 'cambio batteria: nel menu non c\'è lei stessa');
  await page.click('#ebcConfronta'); await aspetta(150); vero(!await x.siVede('ebcAltra') && !(await tela(x, 'ebcCurva')).some(s => /VES-01/.test(s)), 'un altro tocco e il confronto va via');
  await x.scrivi('ebcCella', 'MIL-05'); await page.click('#ebcConfronta'); await aspetta(150); vero(/compare con la prima curva/.test(await x.testo('ebcAltraNota')), 'una batteria senza curva: dice che il confronto compare dopo');
}];

CASI[3] = ['Durante una scarica vera e propria', {}, async (x, vero) => {
  const {page} = x; await quattro(x); await x.collegaEbc(); await x.allePinze(20.5); await page.evaluate(() => Object.assign(__ebcFinto, {vVuoto: 15, capMah: 5000, rInt: 0.2}));
  await x.scrivi('ebcCella', 'MIL-05'); await x.scrivi('ebcSetA', '2.00'); await x.scrivi('ebcSetV', '17.00'); vero(await x.scarica(), 'MIL-05 parte'); await aspetta(1500);
  await page.click('#ebcConfronta'); await aspetta(400);
  const t = await tela(x, 'ebcCurva'); vero(await page.inputValue('#ebcAltra') === 'MIL-01' && t.includes('MIL-05') && t.some(s => /^MIL-01, /.test(s)) && await page.evaluate(() => provaInVista().viva), 'in corso: sotto si vede già la curva intera di MIL-01');
  const prima = await page.evaluate(() => { const s = ebcAltra.options[1]; s.__mia = 1; return ebc.sess.campioni.length; }); await aspetta(2500);
  vero(await page.evaluate(n => ebcAltra.options[1].__mia === 1 && ebc.sess.campioni.length > n, prima), 'la prova va avanti e il menu non si rifà sotto il dito');
  await page.click('#ebcFinestre button[data-s="600"]'); await aspetta(200); vero(!(await page.evaluate(() => toccano('ebcCurva'))).length, 'anche con la finestra di 10 minuti');
  await page.click('#ebcAffianca'); await aspetta(300);
  vero(await x.siVede('confTabella') && await page.evaluate(() => ebcAttivo() && !ebcFerma.disabled), 'aperta la pagina affiancata: la scarica continua e FERMA è lì');
  vero(/Servono due|MIL-/.test(await x.testo('vistaConf')) && !await page.evaluate(() => [conf.a, conf.b].includes('MIL-05')), 'MIL-05 non ha ancora una scarica finita: la pagina mostra altre due');
  await page.click('#ebcFerma'); vero(await x.finche(() => !ebcAttivo(), 4000) && await x.statoEbc() !== 'attivo', 'FERMA funziona anche da questa pagina');
  await page.click('#confIndietro'); vero(await x.finche(() => !document.getElementById('vistaEbc').hidden && document.getElementById('vistaConf').hidden), '«Indietro» torna a «Scarica (EBC)»');
}];

CASI[4] = ['La pagina: le due pagelle una accanto all\'altra', {}, async (x, vero) => {
  const {page} = x; await quattro(x); await x.vista('reg'); await page.evaluate(() => apriVoce('MIL-02'));
  await page.click('#scheda .pagella button:has-text("Confronta con un\'altra")'); await aspetta(300);
  const leggi = () => page.evaluate(() => { const c = [...confTabella.children], r = {}; for (let i = 0; i < c.length; i++) if (c[i].className === 'materia') r[c[i].textContent] = [c[i + 1].innerText.replace(/\n+/g, ' '), c[i + 2].innerText.replace(/\n+/g, ' ')]; return {r, su: c.slice(0, 2).map(q => q.innerText.replace(/\n+/g, ' ')), titolo: confTitolo.textContent, spiega: confSpiega.textContent, x: [c[0], c[1], c[6], c[7]].map(q => Math.round(q.getBoundingClientRect().left)), y: [c[6], c[7]].map(q => Math.round(q.getBoundingClientRect().top))}; });
  let p = await leggi(); const mah = await page.evaluate(() => provaPerConfronto('MIL-01').mah);
  vero(/^MIL-02 Milwaukee M18 5 Ah$/.test(p.su[0]) && /^MIL-01/.test(p.su[1]) && p.x[0] < p.x[1] && p.x[2] === p.x[0] && p.x[3] === p.x[1] && p.y[0] === p.y[1], 'MIL-02 a sinistra, MIL-01 a destra, ogni riga alla stessa altezza');
  vero(p.r['Capacità uscita'][0].startsWith('3407 mAh') && /68% dei 5000 scritti/.test(p.r['Capacità uscita'][0]) && p.r['Capacità uscita'][1].startsWith(mah + ' mAh') && /Sembra buona/.test(p.r.Giudizio[0]) && p.r['Partiva da'][0].startsWith('20.51 V 4.10') && /2\.00 A fino a 17\.00 V durata 1 h 42 min, stanza a 20 °C/.test(p.r['La prova'][0]) && /62\.6 Wh/.test(p.r['Energia uscita'][0]), 'i numeri sono quelli delle due prove: ' + JSON.stringify(p.r['Capacità uscita']));
  vero(p.r.Giudizio[0].startsWith(await page.evaluate(() => nomeVoto(pagella('MIL-02')))) && p.r.Giudizio[1].startsWith(await page.evaluate(() => nomeVoto(pagella('MIL-01')))), 'il giudizio è lo stesso della pagella');
  vero(/^MIL-01 dà circa il \d+% in meno di MIL-02$/.test(p.titolo), '«' + p.titolo + '. ' + p.spiega + '»');
  let t = await tela(x, 'confCurva'); vero(t.filter(s => s === 'MIL-02').length === 2 && t.filter(s => s === 'MIL-01').length === 2 && t.includes('mAh') && t.includes('3000') && !t.includes('ampere') && !(await page.evaluate(() => toccano('confCurva'))).length, 'le due curve sui mAh, ognuna col suo nome in fondo: ' + t.join(' · '));
  const q = await page.locator('#confCurva').boundingBox(); await page.touchscreen.tap(q.x + 46 + (q.width - 92) * 1000 / 3407, q.y + q.height / 2); await aspetta(150);
  const letto = await page.evaluate(() => document.querySelector('#confCurvaQui .lettura').textContent), m = /^(\d+) mAh · MIL-02 ([\d.]+) V · MIL-01 ([\d.]+) V · differenza/.exec(letto);
  vero(m && Math.abs(m[1] - 1000) < 15 && await page.evaluate(([s, v]) => { const e = provaPerConfronto('MIL-01'), q = puntiDi(e), k = q.findIndex(x => x[3] >= s); return v <= q[k - 1][1] + 0.01 && v >= q[k][1] - 0.01; }, [+m[1], +m[3]]), 'toccando si leggono tutte e due: «' + letto + '»');
  await page.click('#confCurvaQui summary'); await aspetta(100); vero(await page.evaluate(() => { const r = [...document.querySelectorAll('#confCurvaQui tr')].map(r => [...r.children].map(c => c.textContent)); return r[0].join() === 'mAh usciti,MIL-02, volt,MIL-01, volt' && r[r.length - 1][2] === 'già finita' && /^\d\d\.\d\d$/.test(r[r.length - 1][1]) && r.length <= 14; }), 'e la tabella dice dove MIL-01 era già finita');
  // i menu
  await x.scrivi('confB', 'MIL-04'); await aspetta(150); p = await leggi(); t = await tela(x, 'confCurva');
  vero(/Etichette diverse/.test(p.titolo) && t.includes('%') && await x.siVede('confAsse') && /^MIL-04/.test(p.su[1]), 'con la 12 Ah il grafico parte dalla percentuale dell\'etichetta');
  await page.click('#confAsse button[data-p="0"]'); await aspetta(150); t = await tela(x, 'confCurva'); vero(t.includes('mAh') && t.includes('6000'), 'e si può passare ai mAh');
  await x.scrivi('confA', 'MIL-04'); await aspetta(150); p = await leggi(); vero(/^MIL-04/.test(p.su[0]) && /^MIL-02/.test(p.su[1]), 'scelta a sinistra quella di destra: si scambiano');
  await x.scrivi('confB', 'VES-01'); await aspetta(150); vero(/I volt sono per cella/.test(await page.evaluate(() => document.querySelector('#confCurvaQui .lettura').textContent)) && (await tela(x, 'confCurva')).includes('3.6'), 'celle diverse: i volt sono per cella');
  await page.goBack(); vero(await x.finche(() => !document.getElementById('vistaReg').hidden && document.getElementById('vistaConf').hidden), 'il tasto Indietro di Android torna al registro, l\'app resta aperta');
  // una seconda prova di MIL-02: nella pagina compare il confronto con la sua prima prova
  await page.evaluate(c => scarica('MIL-02', c, {cap: 4300, rc: 0.2, v0: 4.1}), NCA); await page.evaluate(() => apriConfronto('MIL-02', 'MIL-01')); await aspetta(200); p = await leggi();
  vero(/rispetto alla sua prima prova/.test(p.r.Giudizio[0]) && /della prima prova/.test(p.r['Capacità uscita'][0]) && /una prova sola/.test(p.r.Giudizio[1]), 'con due prove dice anche quanto resta della prima');
  await page.evaluate(async () => { const b = reg.batterie.get('MIL-01'); metteGuasta(b, 'x'); await salvaBatteria(b); ridisegnaRegistro(); }); p = await leggi(); vero(/^Guasta/.test(p.r.Giudizio[1]), 'una segnata guasta resta guasta anche qui');
}];

CASI[5] = ['Casi strani e schermi stretti', {larghezza: 390, altezza: 844}, async (x, vero) => {
  const {page} = x; await page.evaluate(() => apriConfronto('', '')); await aspetta(150);
  vero(await x.siVede('confNiente') && !await x.siVede('confTabella'), 'senza scariche: dice cosa serve');
  await page.evaluate(async c => { await batt('MIL-01', 'M18 5 Ah'); await scarica('MIL-01', c, {cap: 4500, rc: 0.2, v0: 4.1}); riempiCellaSel(); apriVoce('MIL-01'); disegnaConfronto(); }, NCA);
  vero(await x.siVede('confNiente') && await page.evaluate(() => ![...document.querySelectorAll('#scheda button')].some(b => /Confronta/.test(b.textContent))), 'con una sola: niente pulsante nella pagella, e la pagina lo spiega');
  await page.evaluate(() => mostraVista('ebc')); await x.scrivi('ebcCella', 'MIL-01'); await page.click('#ebcConfronta'); vero(/nessun'altra batteria ha una scarica/.test(await x.testo('ebcAltra')) && await page.isDisabled('#ebcAltra'), 'e il menu del grafico dice che non ce ne sono altre');
  await quattro(x); await page.evaluate(async () => { await batt('MIL-06', '<b>Nome</b> lungo lungo lungo lungo lungo'); const e = reg.eventi.find(e => e.codice === 'MIL-04'); await salvaEvento(Object.assign({}, e, {id: 'vecchia', codice: 'MIL-06', ohm: undefined, wh: undefined, vPrima: undefined, interrotta: 'colpo', curva: e.curva.map(q => q.slice(0, 3)), mah: 50})); riempiCellaSel(); });
  await page.evaluate(() => apriConfronto('MIL-02', 'MIL-06')); await aspetta(200);
  const r = await page.evaluate(() => ({t: confTabella.innerText, titolo: confTitolo.textContent, b: confTabella.querySelector('.chi b + span b'), vuota: confCurva.__s.map(s => s.t).join(), largo: document.documentElement.scrollWidth <= innerWidth, escono: [...confTabella.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > innerWidth).length}));
  vero(/<b>Nome<\/b>/.test(r.t) && !r.b && r.titolo === 'I mAh non si possono confrontare' && /Senza giudizio/.test(r.t) && /non lo so/.test(r.t) && !/undefined|NaN/.test(r.t), 'una voce vecchia e rovinata: la pagina regge e dice cosa non sa');
  vero(/non so i mAh punto per punto/.test(r.vuota), 'senza i mAh di ogni punto la curva non si disegna, e lo dice: «' + r.vuota + '»');
  vero(r.largo && !r.escono, 'sul telefono sta tutto nello schermo');
  await x.scrivi('confB', 'MIL-01'); await aspetta(200); vero(!(await page.evaluate(() => toccano('confCurva'))).length && await page.evaluate(() => confTabella.scrollWidth <= confTabella.clientWidth), 'e le scritte sul grafico non si toccano');
  for (const t of ['m', 'a', 'b', 'c', 'scuro', 'n']) { await page.evaluate(t => { mettiTema(t); disegnaConfronto(); }, t); const k = await page.evaluate(() => [tema().altra, getComputedStyle(document.querySelector('#confTabella i.due')).backgroundColor]); if (!/^#/.test(k[0]) || !/^rgb\(/.test(k[1])) vero(false, 'tema ' + t + ': ' + k); }
  vero(true, 'in tutti gli aspetti la seconda batteria ha il suo colore');
}];

CASI[6] = ['Guardare non comanda niente', {}, async (x, vero) => {
  const {page} = x; await quattro(x); await x.collegaKiprim(); await x.collegaEbc(); await x.allePinze(20.5); await x.scrivi('ebcCella', 'MIL-02');
  const prima = await page.evaluate(() => { segna(); return {n: reg.eventi.length, b: JSON.stringify([...reg.batterie.values()]), a: ebcSetA.value + ebcSetV.value + ebcSetMin.value, cella: cellaSel.value}; });
  await page.click('#ebcConfronta'); await x.scrivi('ebcAltra', 'VES-01'); await page.click('#ebcAffianca'); await x.scrivi('confA', 'MIL-04'); await x.scrivi('confB', 'MIL-01'); await aspetta(600); await page.click('#confIndietro'); await aspetta(300);
  const dopo = await page.evaluate(() => ({n: reg.eventi.length, b: JSON.stringify([...reg.batterie.values()]), a: ebcSetA.value + ebcSetV.value + ebcSetMin.value, cella: cellaSel.value, k: comandiK().length, e: __ebcFinto.stato, scelta: ebcCella.value}));
  vero(dopo.n === prima.n && dopo.b === prima.b && dopo.a === prima.a && dopo.cella === prima.cella && dopo.scelta === 'MIL-02', 'registro, batteria scelta e valori della scarica restano come prima');
  vero(dopo.k === 0 && dopo.e !== 'attivo', 'ai due apparecchi non è partito nessun comando');
}];

(async () => {
  const soli = process.argv.slice(2).map(Number).filter(Boolean), fila = Object.keys(CASI).map(Number).filter(n => !soli.length || soli.includes(n)); let ok = 0, no = 0;
  const fai = async n => {
    const [titolo, opz, f] = CASI[n], righe = [], x = await apri(Object.assign({larghezza: 1205, altezza: 753}, opz)); await x.page.evaluate(attrezzi);
    const vero = (c, t) => { c ? ok++ : no++; righe.push((c ? '  ok ' : '  NO ') + t); };
    try { await f(x, vero); } catch (e) { vero(false, 'il caso si è interrotto: ' + String(e && e.message || e).split('\n')[0]); }
    vero(!x.errori.length, 'nessun errore nella pagina' + (x.errori.length ? ': ' + x.errori[0] : ''));
    await x.browser.close(); console.log('Caso ' + n + ': ' + titolo + '\n' + righe.join('\n'));
  };
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) await fai(fila.shift()); }));
  console.log(ok + ' passate, ' + no + ' fallite'); process.exit(no ? 1 : 0);
})();
