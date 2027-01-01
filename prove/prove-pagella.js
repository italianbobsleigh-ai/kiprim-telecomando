/* La pagella della 16: quello che dice di una batteria deve essere vero, e quando non lo sa deve scriverlo.
   Le scariche vengono da curve-celle.json: modelli pubblici di celle vere (PyBaMM), di cui conosco la capacità esatta.
   Una è vera: curva-vera-mil02.json, la prima scarica completa fatta col vero EBC-A20.
   Uso:  node prove-pagella.js          tutti i casi, tre alla volta (circa un minuto)
         node prove-pagella.js 3 5      solo il terzo e il quinto
         SEME=9 node prove-pagella.js 11      altre batterie a caso
         REPO=<cartella> node prove-pagella.js     prova un'altra pagina */
const {apri, aspetta} = require('./banco.js');
const CURVE = require('./curve-celle.json'), VERA = require('./curva-vera-mil02.json');
const CASI = {}, G = 86400000;

// Dentro la pagina, prima di ogni caso.
const attrezzi = () => {
  window.batt = (codice, piu) => salvaBatteria(Object.assign({codice, tipo: 'pacco', sistema: codice.slice(0, 3), pacco: +codice.slice(4, 6), pos: 0, marca: 'M', modello: 'M18', dati: '', cella: '', capMah: 5000, chimica: 'li-ion', celleSerie: 5, note: '', creato: 1}, piu));
  /* Una scarica già finita. c = curva di una cella (volt, parte di capacità uscita), con la sua capacità vera e gli ohm di contatti e cavi.
     La curva si ferma dove la vedrebbe fermarsi l'EBC: quando ai coccodrilli ci sono i volt dello stacco. */
  window.prova = (c, o) => {
    const n = o.n || 5, a = c.C * o.cap / 1000, vs = o.vs || 3.4 * n, p = [];
    for (const [t, v, q] of c.punti) { p.push([t, n * v - a * o.rc, a, q * o.cap]); if (p[p.length - 1][1] <= vs) break; }
    const z = p[p.length - 1], w = p[p.length - 2], f = (w[1] - vs) / (w[1] - z[1]);
    [0, 3].forEach(k => { z[k] = w[k] + f * (z[k] - w[k]); }); z[1] = vs;
    const curva = p.map(([t, v, a, m]) => [Math.round(t), +v.toFixed(3), +a.toFixed(3), Math.round(m)]), fine = curva[curva.length - 1], t = o.t || Date.now() - 3600000;
    return Object.assign({id: o.id || 'p' + Math.random(), codice: o.codice || 'MIL-02', tipo: 'scarica', t, tInizio: t - fine[0] * 1000, durataMs: fine[0] * 1000, vPrima: +(n * o.v0).toFixed(2), vInizio: curva[0][1], vFine: vs, vStacco: vs,
      aSet: +a.toFixed(3), mah: fine[3], wh: +(fine[3] * 0.0037 * n).toFixed(1), minuti: 600, bucoS: 0, avvio: 'app', curva, ohm: +((n * o.v0 - curva[1][1]) / a).toFixed(3), motivo: 'stacco raggiunto (' + vs.toFixed(2) + ' V)'}, o.piu);
  };
  // La stessa cella, dopo anni: la capacità scende ma gli ampere restano quelli. Allungo il tempo, i volt cambiano di pochi millesimi.
  window.salvaProva = async (c, o) => { const e = prova(c, o); if (o.a) { const k = e.aSet / o.a; e.curva.forEach(q => { q[0] = Math.round(q[0] * k); q[2] = o.a; }); e.aSet = o.a; e.durataMs *= k; e.tInizio = e.t - e.durataMs; e.ohm = +((e.vPrima - e.curva[1][1]) / o.a).toFixed(3); } await salvaEvento(e); return e; };
  window.letta = () => { const r = document.querySelector('#scheda .pagella'); return r ? r.innerText.replace(/\n+/g, ' | ') : ''; };
  window.voto = c => { const p = pagella(c); return p ? p.voto : null; };
};
const NCA = CURVE['NCA_Kim2011 0.4/4.1'];
const vai = async (x, codice = 'MIL-02') => { await x.vista('reg'); await x.page.evaluate(c => { reg.scelta = c; disegnaElenco(); disegnaScheda(); }, codice); await aspetta(150); };
const salvaP = (x, o, c = NCA) => x.page.evaluate(([c, o]) => salvaProva(c, Object.assign({a: 2, cap: 4800, rc: 0.15, v0: 4.1}, o)).then(e => e.mah), [c, o]);

CASI[1] = ['Quali scariche contano, e perché le altre no', {}, async (x, vero) => {
  const {page} = x; await page.evaluate(() => batt('MIL-02')); await vai(x);
  vero(/Pagella: arriva con la prima scarica completa/.test(await x.testo('scheda')) && !await page.evaluate(() => letta()), 'senza scariche: dice cosa serve per averla');
  const r = await page.evaluate(async c => {
    const fuori = [], prove = {
      'non ne ho visto la fine': {parziale: true}, 'si è fermata prima dello stacco': {vFine: 18.2}, 'interrotta: si è fermata prima dello stacco': {interrotta: 'colpo'}, 'è durata troppo poco': {curva: [[0, 20, 2], [5, 19.9, 2]]},
      'non partiva da piena (3.96 V per cella)': {vPrima: 19.8}, 'non c\'è scritto con che corrente o con che stacco': {vStacco: undefined}};
    for (const [perche, piu] of Object.entries(prove)) {
      reg.eventi = []; const e = prova(c, {cap: 4800, rc: 0.15, v0: 4.1, piu}); await salvaEvento(e); disegnaScheda();
      fuori.push([perche.replace('interrotta: ', ''), percheNonVale(e), letta(), voto('MIL-02'), pagellaBreve('MIL-02')]);
    }
    return fuori;
  }, NCA);
  r.forEach(([atteso, detto, testo, v, breve]) => vero(detto === atteso && testo.includes('non conta: ' + atteso) && /Ancora niente/.test(testo) && v === '' && breve === '', '«' + atteso + '»: niente giudizio, e lo spiega'));
  // una prova buona, poi una interrotta: resta il giudizio della buona, e si dice che l'ultima non conta
  await page.evaluate(() => { reg.eventi = []; }); await salvaP(x, {t: Date.now() - 9 * G, id: 'buona', cap: 5000}); await salvaP(x, {id: 'corta', piu: {vFine: 19}}); await vai(x);
  const t = await page.evaluate(() => [letta(), pagella('MIL-02').e.id]);
  vero(t[1] === 'buona' && /non conta: si è fermata prima dello stacco/.test(t[0]) && /Sembra buona/.test(t[0]), 'dopo una prova interrotta resta il giudizio di quella buona');
}];

CASI[2] = ['Il giudizio alla prima prova, su celle nuove e invecchiate di cui so la verità', {}, async (x, vero) => {
  // Ogni curva in un pacco da 5 (contatti buoni e cattivi) e in una cella sola (due stacchi). legge = quanto legge l'EBC rispetto al vero; cella = quanto tiene la cella rispetto all'etichetta.
  const prove = (leggi, celle) => x.page.evaluate(async ([curve, leggi, celle]) => {
    await batt('MIL-02'); await batt('LIB-01', {celleSerie: 1, tipo: 'sfusa', capMah: 2500});
    const nomi = ['Chen2020', 'ORegan2022', 'NCA_Kim2011', 'Ecker2015', 'Mohtat2020', 'Ai2020'], tipi = RIPOSO_RESTA.slice(), righe = [];
    for (const senza of [false, true]) for (const [nome, c] of Object.entries(curve)) for (const [codice, n, etichetta, rc, vs] of [['MIL-02', 5, 5000, 0.15, 17], ['MIL-02', 5, 5000, 0.05, 17], ['LIB-01', 1, 2500, 0.03, 3.4], ['LIB-01', 1, 2500, 0.03, 3]]) for (const legge of leggi) for (const cella of celle) {
      const k = nomi.indexOf(nome.split(' ')[0]); RIPOSO_RESTA.length = 0; RIPOSO_RESTA.push(...tipi.filter((_, i) => !senza || i !== k));      // senza = quel tipo di cella non è nell'elenco dell'app
      const e = prova(c, {codice, n, cap: etichetta * cella * (c.salute || 1), rc, vs: vs / legge, v0: c.salute ? 4.1 : +nome.split('/')[1]});
      e.vPrima = +(e.vPrima * legge).toFixed(2); e.curva.forEach(q => { q[1] = +(q[1] * legge).toFixed(3); }); e.vFine = e.vStacco = vs;
      if (e.vPrima / n < PIENA_V) continue;
      reg.eventi = [e]; const p = pagella(codice);
      righe.push({nome, senza, nuova: !c.salute, salute: c.salute || 1, n, vs, voto: p.voto, frase: nomeVoto(p), breve: pagellaBreve(codice)});
    }
    RIPOSO_RESTA.length = 0; RIPOSO_RESTA.push(...tipi); return righe;
  }, [CURVE, leggi, celle]);
  const conta = l => ['buona', 'capire', 'consumata'].map(v => l.filter(q => q.voto === v).length + ' «' + {buona: 'Sembra buona', capire: 'Da capire', consumata: 'Sembra consumata'}[v] + '»').join(', '), chi = l => ': NO ' + l.slice(0, 6).map(q => q.nome + ' ' + Math.round(100 * q.salute) + '% ' + q.n + ' celle a ' + q.vs + ' V').join('; ');
  let r = await prove([0.994, 1], [1]);                            // l'EBC del banco legge lo 0,6% in meno del multimetro
  const nuove = r.filter(q => q.nuova), finite = r.filter(q => q.salute < 0.8), mezze = r.filter(q => !q.nuova && q.salute >= 0.8);
  vero(r.length === 768 && r.every(q => ['buona', 'capire', 'consumata'].includes(q.voto)), r.length + ' prove, un giudizio per ognuna');
  const b = finite.filter(q => q.voto === 'buona'), c = nuove.filter(q => q.voto === 'consumata');
  vero(!b.length, 'sotto l\'80% di salute nessuna è promossa: su ' + finite.length + ', ' + conta(finite) + (b.length ? chi(b) : ''));
  vero(!c.length && nuove.filter(q => q.voto === 'buona').length > 0.85 * nuove.length, 'nuove, nessuna è bocciata: su ' + nuove.length + ', ' + conta(nuove) + (c.length ? chi(c) : ''));
  vero(mezze.filter(q => q.voto === 'consumata').length < 0.03 * mezze.length, 'fra l\'80 e il 96%: su ' + mezze.length + ', ' + conta(mezze));
  vero(r.every(q => q.voto === 'capire' ? q.frase === 'Da capire' : /^Sembra (buona|consumata)$/.test(q.frase) && q.breve === q.frase.toLowerCase()), 'dice «Sembra», perché è una stima');
  // più lontano dal vero: volt letti fino all'1,2% in meno o allo 0,6% in più, celle il 3% sopra o sotto l'etichetta
  r = await prove([0.988, 0.994, 1, 1.006], [0.97, 1, 1.03]);
  const giu = r.filter(q => q.salute < 0.8), su = giu.filter(q => q.voto === 'buona').length, no = r.filter(q => q.nuova && q.voto === 'consumata').length;
  vero(su < 0.02 * giu.length && !no, 'con letture sbagliate e celle diverse dall\'etichetta, ' + r.length + ' prove: sotto l\'80% ne sfuggono ' + su + ' su ' + giu.length + ' (' + (100 * su / giu.length).toFixed(1) + '%), nuove bocciate ' + no);
}];

CASI[3] = ['Il confronto con la prima prova', {}, async (x, vero) => {
  const {page} = x; await page.evaluate(() => batt('MIL-02'));
  const caso = async (o, atteso, dice) => {
    await page.evaluate(() => { reg.eventi = []; }); await salvaP(x, {t: Date.now() - 400 * G, id: 'prima'}); if (o.mezzo) await salvaP(x, Object.assign({t: Date.now() - 200 * G}, o.mezzo)); await salvaP(x, Object.assign({id: 'ora'}, o)); await vai(x);
    const r = await page.evaluate(() => { const p = pagella('MIL-02'); return {voto: p.voto, parte: p.parte, nuda: p.e.mah / p.prima.mah, prima: p.prima.id, testo: letta(), breve: pagellaBreve('MIL-02'), elenco: document.querySelector('#regLista .voce.sel').textContent}; });
    vero(r.prima === 'prima' && r.voto === atteso, dice + ': vera ' + Math.round(100 * o.cap / 4800) + '%, sui mAh ' + (100 * r.nuda).toFixed(0) + '%, in pagella ' + Math.round(100 * r.parte) + '%, «' + r.voto + '»'); return r;
  };
  let r = await caso({cap: 4560}, 'buona', 'ha perso il 5%'); vero(Math.abs(r.parte - 0.95) < 0.02 && /circa il 9\d% della prima prova/.test(r.testo) && r.elenco.includes('pagella: buona 9'), 'si legge: «' + r.testo.split(' | ').slice(4, 6).join(' ') + '»; nell\'elenco «' + r.breve + '»');
  r = await caso({cap: 4080, mezzo: {cap: 4400}}, 'stanca', 'ha perso il 15%'); vero(/In mezzo: \d+ il/.test(r.testo) && /sei mesi/.test(r.testo), 'in mezzo c\'era un\'altra prova, e si vede');
  r = await caso({cap: 3360}, 'consumata', 'ha perso il 30%'); vero(/80% di solito una batteria si considera a fine vita/.test(r.testo), 'dice cosa farne');
  r = await caso({cap: 4800, rc: 0.28}, 'buona', 'stessa capacità, contatti peggiori'); vero(r.nuda < 0.96 && Math.abs(r.parte - 1) < 0.03 && /frenavano di più/.test(r.testo), 'i contatti peggiori non le abbassano il voto, e lo dice');
  r = await caso({cap: 4800, rc: 0.03}, 'buona', 'stessa capacità, contatti migliori'); vero(r.parte < 1.03 && /come la prima prova/.test(r.testo), 'e quelli migliori non glielo alzano');
  await page.evaluate(() => { reg.eventi = []; }); await salvaP(x, {t: Date.now() - 400 * G}); await salvaP(x, {cap: 4800, v0: 4.15}, CURVE['NCA_Kim2011 0.4/4.15']); await vai(x);
  r = await page.evaluate(() => ({p: pagella('MIL-02').parte, n: pagella('MIL-02').e.mah / pagella('MIL-02').prima.mah, t: letta()})); vero(r.n > 1.04 && Math.abs(r.p - 1) < 0.02 && /partiva da 20\.75 V e non da 20\.50/.test(r.t), 'partita più piena: sui mAh ' + (100 * r.n).toFixed(0) + '%, in pagella ' + Math.round(100 * r.p) + '%');
  await page.evaluate(() => { reg.eventi = []; }); await salvaP(x, {t: Date.now() - 400 * G, a: 1}); await salvaP(x, {});
  vero(await page.evaluate(() => !pagella('MIL-02').prima && !!pagella('MIL-02').sana), 'con altri ampere non si confronta: vale come prima prova');
}];

CASI[13] = ['Il confronto per ogni tipo di cella, quando cambiano contatti e volt di partenza', {}, async (x, vero) => {
  const r = await x.page.evaluate(async curve => {
    await batt('MIL-02'); const righe = [], TIPI = ['Chen2020', 'ORegan2022', 'NCA_Kim2011', 'Ecker2015', 'Mohtat2020', 'Ai2020'];
    const una = (c, cap, rc, v0, t) => { const e = prova(c, {cap, rc, v0, t}), k = e.aSet / 2; e.curva.forEach(q => { q[0] = Math.round(q[0] * k); q[2] = 2; }); e.aSet = 2; e.durataMs *= k; e.tInizio = e.t - e.durataMs; e.ohm = +((e.vPrima - e.curva[1][1]) / 2).toFixed(3); return e; };
    const mette = (gruppo, come, prima, dopo, vera) => { reg.eventi = [prima, dopo]; const p = pagella('MIL-02'); righe.push({gruppo, come, vera, sbaglia: p.parte - vera, nuda: p.e.mah / p.prima.mah - vera}); };
    const allora = Date.now() - 4e10, ora = Date.now() - 1e6;
    // la stessa curva, ma con meno capacità: quanto ne ha persa lo so esattamente
    for (const tipo of TIPI) for (const salute of [1, 0.85, 0.7]) for (const [r1, v1, r2, v2] of [[0.15, 4.1, 0.15, 4.1], [0.15, 4.1, 0.27, 4.1], [0.22, 4.1, 0.1, 4.1], [0.15, 4.1, 0.15, 4.15], [0.22, 4.15, 0.1, 4.1]])
      mette('stessa curva', tipo + ', ' + r1 + ' ohm e ' + v1 + ' V → ' + r2 + ' e ' + v2 + ', vera ' + 100 * salute + '%', una(curve[tipo + ' 0.4/' + v1], 4800, r1, v1, allora), una(curve[tipo + ' 0.4/' + v2], 4800 * salute, r2, v2, ora), salute);
    // celle invecchiate, con la curva cambiata: la verità è quello che darebbero nella stessa prova, con gli stessi contatti e gli stessi volt di partenza
    for (const [nome, c] of Object.entries(curve)) if (c.salute) {
      const tipo = nome.split(' ')[0], nuova = curve[tipo + ' 0.4/4.1'], cap = 5000 * c.salute, vera = una(c, cap, 0.15, 4.1, ora).mah / una(nuova, 5000, 0.15, 4.1, ora).mah;
      for (const [r1, v1, r2] of [[0.15, 4.1, 0.15], [0.1, 4.1, 0.25], [0.25, 4.1, 0.1], [0.15, 4.15, 0.15]])
        mette('invecchiate', nome + ', ' + r1 + ' ohm e ' + v1 + ' V → ' + r2 + ' e 4.1, vera ' + Math.round(100 * vera) + '%', una(curve[tipo + ' 0.4/' + v1], 5000, r1, v1, allora), una(c, cap, r2, 4.1, ora), vera);
    }
    return righe;
  }, CURVE);
  for (const [gruppo, limite, solito] of [['stessa curva', 0.025, 0.01], ['invecchiate', 0.095, 0.035]]) {
    const l = r.filter(q => q.gruppo === gruppo), peggio = l.reduce((a, q) => Math.abs(q.sbaglia) > Math.abs(a.sbaglia) ? q : a), tipico = k => Math.sqrt(l.reduce((s, q) => s + q[k] ** 2, 0) / l.length);
    vero(Math.abs(peggio.sbaglia) <= limite && tipico('sbaglia') <= solito, (gruppo === 'invecchiate' ? 'celle invecchiate, con la curva cambiata' : 'stessa curva, meno capacità') + ', ' + l.length + ' confronti: di solito sbaglia di ' + (100 * tipico('sbaglia')).toFixed(1) + ' punti su cento, al peggio di ' + (100 * Math.abs(peggio.sbaglia)).toFixed(0) + ' (' + peggio.come + '); coi soli mAh ' + (100 * tipico('nuda')).toFixed(1) + ' e ' + (100 * Math.max(...l.map(q => Math.abs(q.nuda)))).toFixed(0));
  }
}];

CASI[4] = ['I gradi della stanza: si scrivono, si correggono, contano', {}, async (x, vero) => {
  const {page} = x; await page.evaluate(() => batt('MIL-02')); await salvaP(x, {t: Date.now() - 400 * G, id: 'prima', piu: {gradi: 20}}); await salvaP(x, {id: 'ora', cap: 4150}); await vai(x);
  vero(/Un po' stanca/.test(await page.evaluate(() => letta())) && await page.locator('#scheda .gradi label').textContent() === 'Quanti gradi c\'erano nella stanza?', 'senza gradi: «Un po\' stanca», e li chiede');
  const scrivi = async g => { await page.fill('#scheda .gradi input', g); await page.click('#scheda .gradi button'); await aspetta(200); return page.evaluate(() => [letta(), reg.eventi.find(e => e.id === 'ora').gradi]); };
  let r = await scrivi('500'); vero(r[1] === undefined && await page.evaluate(() => document.activeElement.id.startsWith('gradi-')), '500 gradi non li prende');
  r = await scrivi('8'); vero(r[1] === 8 && /Da capire/.test(r[0]) && /12 gradi in meno: col freddo una batteria dà meno/.test(r[0]) && /Rifai la prova con la stanza a circa 20 gradi/.test(r[0]) && /Nella stanza: 8 °C/.test(r[0]), 'con 12 gradi in meno non la boccia: «Da capire», e dice di rifarla a 20');
  await page.click('#scheda .gradi button'); vero(await page.inputValue('#scheda .gradi input') === '8', '«Cambia» fa correggere il numero');
  r = await scrivi('19'); vero(r[1] === 19 && /Un po' stanca/.test(r[0]) && !/col freddo/.test(r[0]), 'con 19 gradi torna il giudizio di prima');
  const copia = await page.evaluate(() => JSON.parse(JSON.stringify({batterie: [...reg.batterie.values()], eventi: reg.eventi})));
  await x.ricarica(); vero(await page.evaluate(() => reg.eventi.find(e => e.id === 'ora').gradi) === 19, 'restano anche riaprendo l\'app');
  copia.eventi.forEach(e => { delete e.gradi; }); await page.evaluate(d => importaRegistro(d), copia);
  vero(await page.evaluate(() => reg.eventi.find(e => e.id === 'ora').gradi) === 19, 'e importando una copia più vecchia non si perdono');
}];

CASI[5] = ['Quanto frena, e le prove fatte prima della 15.5', {}, async (x, vero) => {
  const {page} = x; await page.evaluate(() => batt('MIL-02')); await salvaP(x, {t: Date.now() - 400 * G, rc: 0.1}); await salvaP(x, {rc: 0.4}); await vai(x);
  let r = await page.evaluate(() => [letta(), pagella('MIL-02')]); vero(r[1].voto === 'capire' && r[1].perche === 'ohm' && /il doppio o più della prima prova/.test(r[0]) && /Pulisci i contatti e rifai la prova/.test(r[0]), 'gli ohm sono più che doppi e i mAh buoni: «Da capire», prima si puliscono i contatti (' + r[1].ohmPrima + ' → ' + r[1].ohm + ')');
  await page.evaluate(() => { reg.eventi = []; }); await salvaP(x, {t: Date.now() - 400 * G, rc: 0.3}); await salvaP(x, {rc: 0.05}); await vai(x);
  vero(/di solito sono i contatti, che stavolta facevano meglio/.test(await page.evaluate(() => letta())), 'se frena meno, sono i contatti: una batteria non migliora');
  // la 15.4 non salvava né gli ohm né i mAh di ogni punto, teneva un punto ogni mezzo minuto e il primo lo prendeva prima che l'EBC cominciasse a tirare
  r = await page.evaluate(async curve => Object.entries(curve).filter(([k]) => / 0\.4\/4\.1$/.test(k)).map(([k, c]) => {
    const con = prova(c, {cap: 5000, rc: 0.15, v0: 4.1}), punti = []; for (let s = 33; s < con.durataMs / 1000; s += 33) punti.push([s, ...puntoA(con.curva, s, new Set()).slice(1, 3)]);
    const senza = Object.assign({}, con, {ohm: undefined, curva: [[0, con.vPrima, 0.1], ...punti, con.curva[con.curva.length - 1].slice(0, 3)]});
    reg.eventi = [senza]; const p = pagella('MIL-02'); reg.eventi = [con]; const q = pagella('MIL-02');
    // un anno dopo, con l'app nuova e la stessa batteria: non deve sembrare cambiata
    const poi = Object.assign({}, con, {id: 'poi', t: con.t + 9e5}); reg.eventi = [poi, senza]; const z = pagella('MIL-02'); return [k, con.ohm, p.ohm, p.voto, q.voto, z.parte, z.frena, z.voto];
  }), CURVE);
  vero(r.length === 6 && r.every(q => q[2] >= q[1] && q[2] < 1.1 * q[1] && q[3] === q[4]), 'una prova della 15.4, sei tipi di cella: gli ohm ricavati dalla curva sono giusti (' + r.map(q => q[1] + '→' + q[2]).join(', ') + ') e il giudizio è lo stesso' + (r.every(q => q[3] === q[4]) ? '' : ': NO ' + JSON.stringify(r)));
  vero(r.every(q => Math.abs(q[5] - 1) <= 0.01 && Math.abs(q[6] - 1) < 0.1 && q[7] === 'buona'), 'e confrontata con una prova uguale fatta con l\'app nuova risulta uguale (' + r.map(q => Math.round(100 * q[5]) + '%').join(', ') + ')');
  r = await page.evaluate(async c => { const e = prova(c, {cap: 4800, rc: 0.15, v0: 4.1, piu: {vPrima: null, ohm: undefined}}); reg.eventi = [e]; disegnaScheda(); return [letta(), voto('MIL-02')]; }, NCA);
  vero(r[1] === 'prima' && /Prima prova/.test(r[0]) && /Il confronto comincia da qui/.test(r[0]) && !/frena/.test(r[0]), 'senza i volt a riposo non si inventa niente: «Prima prova»');
}];

CASI[6] = ['Guasta, spostata, cancellata; piombo, NiMH, senza etichetta', {}, async (x, vero) => {
  const {page} = x; await page.evaluate(async () => { await batt('MIL-02'); await batt('MIL-03'); }); await salvaP(x, {id: 'una', cap: 5000});
  let r = await page.evaluate(async () => { await spostaEvento(reg.eventi.find(e => e.id === 'una'), 'MIL-03'); return [pagella('MIL-02'), voto('MIL-03'), pagellaBreve('MIL-03')]; }); vero(r[0] === null && r[1] === 'buona' && r[2] === 'sembra buona', 'spostata su un\'altra scheda, la pagella va con lei');
  r = await page.evaluate(async () => { const b = reg.batterie.get('MIL-03'); metteGuasta(b, 'cella a terra'); await salvaBatteria(b); reg.scelta = 'MIL-03'; disegnaElenco(); disegnaScheda(); return [voto('MIL-03'), letta(), pagellaBreve('MIL-03')]; });
  vero(r[0] === 'guasta' && /Guasta/.test(r[1]) && /non va ricaricata/.test(r[1]) && r[2] === '', 'segnata guasta: vince sul resto, e non la fa ricaricare');
  r = await page.evaluate(async c => {
    const fuori = {}, uno = async (nome, b, n, vs, v0) => { await batt('ALT-0' + (Object.keys(fuori).length + 1), b); const codice = 'ALT-0' + (Object.keys(fuori).length + 1); reg.eventi = [prova(c, {codice, n, vs, v0, cap: 4800, rc: 0.15})]; reg.scelta = codice; disegnaScheda(); fuori[nome] = [voto(codice), letta()]; };
    await uno('piombo', {chimica: 'piombo', celleSerie: 5}, 5, 17, 4.1); await uno('NiMH', {chimica: 'NiMH'}, 5, 17, 4.1); await uno('litio ferro fosfato', {chimica: 'LiFePO4'}, 5, 17, 4.1); await uno('senza mAh in scheda', {capMah: null}, 5, 17, 4.1); return fuori;
  }, NCA);
  Object.entries(r).forEach(([nome, [v, t]]) => vero(v === 'prima' && /Il confronto comincia da qui/.test(t) && !/una sana|Sembra/.test(t), nome + ': dà i mAh misurati, senza dire se è sana'));
  // una voce salvata sulla scheda sbagliata, poi spostata: la forma della curva va riletta col numero di celle giusto
  r = await page.evaluate(async c => { reg.eventi = []; await salvaEvento(prova(c, {id: 'persa', cap: 5000, rc: 0.15, v0: 4.1})); const giusto = JSON.stringify(parteDallaForma(reg.eventi[0], 5)); await batt('MIL-09', {celleSerie: 4}); await batt('MIL-08');
    await spostaEvento(reg.eventi[0], 'MIL-09'); pagella('MIL-09'); await spostaEvento(reg.eventi.find(e => e.id === 'persa'), 'MIL-08'); const p = pagella('MIL-08'); return [p.voto, JSON.stringify(parteDallaForma(p.e, 5)) === giusto, JSON.stringify(parteDallaForma(p.e, 4)) === giusto]; }, NCA);
  vero(r[0] === 'buona' && r[1] && !r[2], 'passata da un pacco da 4 celle a uno da 5, il conto si rifà');
  // il freddo alla prima prova, e una cella dentro un pacco
  r = await page.evaluate(async ([c, k]) => { const uno = async (codice, piu, cap, gradi) => { await batt(codice, piu); const n = piu.celleSerie || 5; reg.eventi = [prova(c, {codice, n, vs: 3.4 * n, cap, rc: 0.03 * n, v0: 4.1, piu: {gradi}})]; reg.scelta = codice; disegnaScheda(); return letta(); };
    const f = [await uno('MIL-07', {}, 4200, 6), await uno('MIL-07', {}, 4200, 18), await uno('MIL-07', {}, 5000, 6)], cella = {tipo: 'cella', celleSerie: 1, capMah: 2600}; c = k; for (const cap of [2600, 2000, 1400]) f.push(await uno('VES-01-C1', cella, cap, 18)); return f; }, [NCA, CURVE['Ecker2015 0.4/4.1']]);
  vero(/Con 6 °C nella stanza una batteria dà meno/.test(r[0]) && !/°C nella stanza/.test(r[1]) && /Sembra buona/.test(r[2]) && !/°C nella stanza/.test(r[2]), 'prima prova al freddo: lo ricorda solo se il giudizio non è buono');
  vero(/Sembra buona/.test(r[3]) && /Può restare nel pacco/.test(r[3]) && /Da capire/.test(r[4]) && /un'altra cella uguale/.test(r[4]) && /Sembra consumata/.test(r[5]) && /la cella più debole decide per tutte: questa andrebbe sostituita/.test(r[5]) && !/lavori corti/.test(r[5]), 'di una cella dice se può restare nel pacco');
}];

CASI[7] = ['Le batterie uguali si aiutano', {}, async (x, vero) => {
  const {page} = x; await page.evaluate(async () => { for (const c of ['MIL-01', 'MIL-02', 'MIL-03', 'MIL-04', 'MIL-05']) await batt(c, c === 'MIL-05' ? {capMah: 12000} : {}); });
  // celle come quelle di Ecker: alla prima prova la forma non basta, il giudizio resta «Da capire»
  const E = CURVE['Ecker2015 0.4/4.15'], metti = l => page.evaluate(async ([l, c]) => { reg.eventi = []; for (const [codice, cap, piu] of l) await salvaProva(c, Object.assign({codice, cap, rc: 0.15, v0: 4.15, a: 2}, piu)); reg.scelta = 'MIL-02'; disegnaElenco(); disegnaScheda(); return [voto('MIL-02'), letta()]; }, [l, E]);
  let r = await metti([['MIL-02', 3700]]); vero(r[0] === 'capire' && /Prova allo stesso modo un'altra batteria uguale/.test(r[1]), 'da sola: «Da capire», e consiglia di provarne un\'altra uguale');
  r = await metti([['MIL-02', 3700], ['MIL-01', 4900]]); vero(r[0] === 'capire' && /MIL-01 ha la stessa etichetta e dà molto di più: è probabile che questa sia consumata/.test(r[1]) && /Le altre uguali, con la stessa prova: MIL-01 \d+/.test(r[1]), 'la sorella dà molto di più: probabilmente è consumata');
  r = await metti([['MIL-02', 3700], ['MIL-01', 4300]]); vero(/MIL-01 ha la stessa etichetta e dà di più: questa forse/.test(r[1]), 'dà un po\' di più: forse');
  r = await metti([['MIL-02', 3700], ['MIL-01', 3750], ['MIL-03', 3000], ['MIL-05', 9000]]); vero(/Dà quanto la migliore delle altre uguali/.test(r[1]) && !/MIL-05/.test(r[1]) && /MIL-01 \d+, MIL-03 \d+\./.test(r[1]), 'dà quanto la migliore; quella da 12000 mAh non c\'entra');
  r = await metti([['MIL-02', 4900], ['MIL-01', 5000]]); const sola = r[0]; r = await metti([['MIL-02', 4900], ['MIL-01', 6400]]);
  vero(sola === 'buona' && r[0] === 'capire' && /MIL-01 ha la stessa etichetta e dà molto di più/.test(r[1]), 'sembrava buona, ma una sorella dà molto di più: «Da capire»');
  await metti([['MIL-02', 3700], ['MIL-01', 3750], ['MIL-03', 3000]]);
  r = await page.evaluate(async c => { const b = reg.batterie.get('MIL-01'); metteGuasta(b, 'x'); await salvaBatteria(b); disegnaScheda(); return letta(); }); vero(!/MIL-01/.test(r) && /MIL-03/.test(r), 'una guasta non fa da paragone');
}];

CASI[8] = ['Nella scheda «Scarica (EBC)»: compare alla fine, col consiglio di ricaricare', {}, async (x, vero) => {
  const {page} = x, vista = () => page.evaluate(() => { const c = document.getElementById('ebcPagella'); return c.hidden ? '' : c.innerText.replace(/\n+/g, ' | '); });
  await page.evaluate(async () => { await batt('MIL-02'); await batt('MIL-03'); riempiCellaSel(); }); await salvaP(x, {t: Date.now() - 300 * G, cap: 5000}); await salvaP(x, {codice: 'MIL-03', t: Date.now() - 30 * G, cap: 5000});
  await x.collegaEbc(); await x.allePinze(20.51); await page.evaluate(() => Object.assign(__ebcFinto, {vVuoto: 15, capMah: 36, rInt: 0.22}));
  await x.scrivi('ebcSetA', '1.00'); await x.scrivi('ebcSetV', '16.00'); await x.scrivi('ebcCella', 'MIL-02');
  const proposta = await page.evaluate(() => ['ebcSetA', 'ebcSetV'].map(i => document.getElementById(i).value).join(' ') + ' | ' + document.getElementById('ebcCellaNota').textContent);
  vero(/^2\.00 17\.00 \|/.test(proposta) && /L'ultima prova completa era a 2\.00 A fino a 17\.00 V: rifalla con gli stessi valori/.test(proposta), 'scelta la batteria propone gli ampere e lo stacco dell\'ultima prova');
  vero(/Sembra buona/.test(await vista()) && !/ricarica MIL-02/.test(await vista()), 'scelta la batteria, si vede la sua ultima pagella');
  vero(await x.scarica(), 'la scarica parte'); await aspetta(600); vero(await vista() === '', 'durante la prova non c\'è: conta la curva');
  vero(await x.finche(() => ebc.sess && !ebc.sess.aperta, 45000), 'arriva allo stacco da sola'); await x.finche(() => !document.getElementById('ebcPagella').hidden, 8000);   // salva e poi disegna: a computer carico ci mette di più
  const t = await vista(); vero(/^PAGELLA DI MIL-02 \| Consumata/.test(t) && /Adesso ricarica MIL-02, se non l'hai già fatto: una batteria al litio non va lasciata scarica/.test(t) && /della prima prova/.test(t), 'finita: «' + t.slice(0, 200) + '…»');
  const posto = await page.evaluate(() => ({su: document.getElementById('ebcPagella').getBoundingClientRect().bottom <= document.getElementById('ebcAndamento').getBoundingClientRect().top, id: reg.eventi.filter(e => e.codice === 'MIL-02' && e.tipo === 'scarica').length}));
  vero(posto.su && posto.id === 2, 'sta sopra la curva');
  await page.fill('#ebcPagella .gradi input', '1'); await aspetta(1500); vero(await page.inputValue('#ebcPagella .gradi input') === '1', 'mentre scrivi i gradi non si cancella, anche se l\'EBC continua a parlare');
  await page.fill('#ebcPagella .gradi input', '18'); await page.click('#ebcPagella .gradi button'); await aspetta(400); vero(/Nella stanza: 18 °C/.test(await vista()), 'i gradi si salvano anche da qui');
  await x.scrivi('ebcCella', 'MIL-03'); await aspetta(200); const altra = await page.evaluate(() => [document.getElementById('ebcPagella').innerText, document.querySelector('#ebcAndamento .lettura').textContent]);
  vero(/Sembra buona/.test(altra[0]) && !/ricarica MIL/.test(altra[0]) && /^Ultima scarica di MIL-03/.test(altra[1]), 'scelta un\'altra batteria, pagella e curva sono le sue');
  await x.scrivi('ebcCella', 'MIL-02'); await aspetta(200); vero(/Adesso ricarica MIL-02/.test(await vista()) && /^MIL-02 · 2\.00 A/.test(await page.evaluate(() => document.querySelector('#ebcAndamento .lettura').textContent)), 'tornando a quella di prima, si rivede la prova appena finita');
  await page.evaluate(() => salvaEvento({id: 'car', codice: 'MIL-02', tipo: 'carica', t: Date.now(), durataMs: 6e6, mah: 3000, wh: 60, vInizio: 17.5, vFine: 20.8, curva: []}).then(() => disegnaEbc())); vero(!/Adesso ricarica/.test(await vista()), 'dopo la ricarica il consiglio va via, la pagella resta');
  await x.vista('reg'); vero(/pagella: consumata/.test(await page.evaluate(() => document.getElementById('regLista').innerText)), 'nell\'elenco del registro: «pagella: consumata»');
}];

CASI[14] = ['«Adesso ricarica» solo quando serve', {}, async (x, vero) => {
  const {page} = x; await page.evaluate(async () => { for (const [c, piu] of [['MIL-02', {}], ['PIO-01', {chimica: 'piombo', celleSerie: 6}], ['NIM-01', {chimica: 'NiMH'}], ['VES-04', {celleSerie: 4}]]) await batt(c, piu); await batt('VES-04-C2', {tipo: 'cella', pos: 2, celleSerie: 1, padre: 'VES-04'}); riempiCellaSel(); }); await x.vista('ebc');
  const caso = async (codice, piu) => page.evaluate(async ([codice, piu, c]) => { reg.eventi = []; await salvaEvento(prova(c, {codice, cap: 5000, rc: 0.15, v0: 4.1, piu})); document.getElementById('ebcCella').value = codice; disegnaEbc(); const a = document.querySelector('#ebcPagella .alert'); return [a ? a.textContent : '', document.getElementById('ebcPagella').innerText.replace(/\n+/g, ' | ')]; }, [codice, piu, NCA]);
  let r = await caso('MIL-02', {}); vero(/^Adesso ricarica MIL-02, se non l'hai già fatto: una batteria al litio non va lasciata scarica\.$/.test(r[0]), 'arrivata allo stacco: «' + r[0] + '»');
  r = await caso('MIL-02', {parziale: true}); vero(/^Adesso ricarica/.test(r[0]) && /non ne ho visto la fine/.test(r[1]), 'non ne ho visto la fine, può essere scarica: lo dice');
  r = await caso('MIL-02', {vFine: 19.4, interrotta: 'colpo'}); vero(!r[0] && /Ancora niente/.test(r[1]), 'fermata a 19,40 V, quasi piena: non lo dice');
  r = await caso('PIO-01', {}); vero(/una batteria al piombo non va lasciata scarica/.test(r[0]), 'al piombo dice «al piombo»'); r = await caso('NIM-01', {}); vero(!r[0], 'una NiMH non ha fretta');
  r = await caso('VES-04', {}); const prima = r[0];
  const g = await page.evaluate(async () => { const c = reg.batterie.get('VES-04-C2'); metteGuasta(c, {perche: 'rotta'}); await salvaBatteria(c); disegnaEbc(); return [!!document.querySelector('#ebcPagella .alert'), document.getElementById('ebcPagella').innerText.replace(/\n+/g, ' | '), voto('VES-04'), pagellaBreve('VES-04')]; });
  vero(/^Adesso ricarica VES-04/.test(prima) && !g[0] && g[2] === 'guasta' && g[3] === '' && /c'è una cella segnata come GUASTA \(VES-04-C2\): la batteria intera non va caricata/.test(g[1]) && !/senza pensieri/.test(g[1]), 'con una cella guasta dentro non fa ricaricare il pacco, e lo spiega');
}];

CASI[15] = ['La prima scarica vera: un pacco Milwaukee, 3407 mAh', {}, async (x, vero) => {
  // Com'è stata salvata dalla 15.4: senza ohm, senza i mAh di ogni punto, il primo punto prima che l'EBC cominci a tirare.
  // storta = di quanto può essere sbagliata la rilettura dalla foto; mah = se con la stessa curva ne avesse dati di più o di meno.
  const prova = o => x.page.evaluate(async ([v, o]) => { await batt('MIL-02'); const T = v.secondi, piu = {no: () => 0, sotto: s => -0.02 * Math.min(1, (T - s) / 600), sopra: s => 0.04 * Math.min(1, (T - s) / 600), pende: s => 0.056 * (1 - s / T)}[o.storta || 'no'], t = Date.now() - 3600000;
    const legge = o.legge || 1, n = q => +(q * legge).toFixed(3), lunga = (o.mah || v.mah) / v.mah;          // agli stessi ampere, più mAh vogliono dire più tempo
    const curva = [[0, v.vPrima, 0], ...v.punti.map(([s, w], k) => [Math.round(s * lunga), k && s < T ? +(w + piu(s)).toFixed(3) : w, v.aSet])];
    reg.eventi = [{id: 'vera', codice: 'MIL-02', tipo: 'scarica', t, tInizio: t - 1000 * T * lunga, durataMs: 1000 * T * lunga, vPrima: +n(v.vPrima).toFixed(2), vInizio: n(v.vPrima), vFine: n(v.vStacco), vStacco: n(v.vStacco), aSet: v.aSet, mah: o.mah || v.mah, wh: v.wh, minuti: 180, bucoS: 0, avvio: 'app',
      curva: curva.map(q => [q[0], n(q[1]), q[2]]), motivo: 'stacco raggiunto (17.00 V)'}]; reg.scelta = 'MIL-02'; disegnaScheda(); const p = pagella('MIL-02'); return [p.voto, letta(), p.ohm, p.sana.da, p.sana.a]; }, [VERA, o || {}]);
  let r = await prova(); vero(r[0] === 'buona' && /Sembra buona/.test(r[1]) && /3407 mAh/.test(r[1]) && /come una sana/.test(r[1]) && r[2] > 0.2 && r[2] < 0.26, 'si legge: «' + r[1].slice(0, 330) + '…»');
  const letture = []; for (const o of [{storta: 'sotto'}, {storta: 'sopra'}, {storta: 'pende'}, {legge: 0.994}, {legge: 1.006}]) letture.push((await prova(o))[0]);
  vero(letture.every(v => v === 'buona'), 'il giudizio non dipende dagli errori della rilettura, né dallo 0,6% che l\'EBC legge in meno (' + letture.join(', ') + ')');
  // con la stessa curva, dare più mAh non può mai far scendere il giudizio
  const scala = []; for (let mah = 1600; mah <= 4600; mah += 100) scala.push([mah, (await prova({mah}))[0]]);
  const ordine = ['consumata', 'capire', 'buona'], salti = scala.filter(([, v], k) => !k || v !== scala[k - 1][1]).map(([mah, v]) => v + ' da ' + mah);
  vero(scala.every(([, v], k) => !k || ordine.indexOf(v) >= ordine.indexOf(scala[k - 1][1])) && salti.length === 3, 'più mAh, giudizio uguale o migliore: ' + salti.join(', '));
}];

for (const [k, nome, larghezza, altezza] of [[9, 'orizzontale', 1205, 700], [10, 'verticale e telefono', 753, 1150]])
  CASI[k] = ['Come si vede (' + nome + ')', {larghezza, altezza}, async (x, vero) => {
    const {page} = x; await page.evaluate(async () => { for (const c of ['MIL-02', 'ZZZ-09']) await batt(c); }); await salvaP(x, {t: Date.now() - 400 * G, codice: 'ZZZ-09'}); await salvaP(x, {cap: 3900, rc: 0.32, codice: 'ZZZ-09'}); await x.vista('reg'); await page.evaluate(() => { reg.scelta = ''; disegnaElenco(); disegnaScheda(); });
    const guarda = () => page.evaluate(() => {
      const r = document.querySelector('#scheda .pagella'), q = r.getBoundingClientRect(), pila = r.querySelector('.pila'), i = pila.querySelector('i').getBoundingClientRect(), pp = pila.getBoundingClientRect(), h = r.querySelector('h2').getBoundingClientRect(), b = r.querySelector('.badge').getBoundingClientRect(), tacca = pila.querySelector('b').getBoundingClientRect();
      return {lato: document.documentElement.scrollWidth <= innerWidth, dentro: [...r.querySelectorAll('*')].every(e => { const c = e.getBoundingClientRect(); return !c.width || c.left >= q.left - 1 && c.right <= q.right + 1; }), testa: h.right < b.left || h.bottom < b.top, pieno: i.width / (pp.width - 4), tacca: (tacca.left + tacca.width / 2 - pp.left - 2) / (pp.width - 4), su: q.top, voce: pila.getAttribute('aria-label')};
    });
    await page.evaluate(() => [...document.querySelectorAll('#regLista .voce')].pop().scrollIntoView({block: 'center'})); await aspetta(150);
    await page.evaluate(() => [...document.querySelectorAll('#regLista .voce')].find(v => v.textContent.startsWith('ZZZ-09')).click()); await aspetta(900);
    const r = await guarda(); vero(r.su >= 0 && r.su < altezza * 0.75, 'toccata l\'ultima voce dell\'elenco, la sua pagella si vede (a ' + Math.round(r.su) + ' punti dall\'alto)');
    vero(r.lato && r.dentro && r.testa, 'niente esce dal riquadro'); vero(Math.abs(r.pieno - 0.81) < 0.025 && Math.abs(r.tacca - 0.8) < 0.01, 'la pila è piena all\'' + (100 * r.pieno).toFixed(0) + '%, la tacca è all\'80%; per chi non vede: «' + r.voce + '»');
    if (larghezza < 900) { await page.setViewportSize({width: 390, height: 800}); await aspetta(200); const t = await guarda(); vero(t.lato && t.dentro && t.testa, 'anche sul telefono'); }
    const temi = await page.evaluate(async () => { const fuori = []; for (const b of document.querySelectorAll('#temi button')) { b.click(); await new Promise(f => setTimeout(f, 60)); const c = getComputedStyle(document.querySelector('#scheda .pila')).color, s = getComputedStyle(document.querySelector('#scheda .pagella')).backgroundColor; fuori.push([b.dataset.t, c !== s && c !== 'rgba(0, 0, 0, 0)']); } return fuori; });
    vero(temi.length >= 5 && temi.every(t => t[1]), 'in tutti i ' + temi.length + ' aspetti la pila ha il suo colore');
  }];

CASI[11] = ['Seicento batterie a caso, anche con voci storte: mai una scritta senza senso', {}, async (x, vero) => {
  const r = await x.page.evaluate(async ([curve, seme]) => {
    let z = seme; const caso = (a, b) => { z = (z * 1103515245 + 12345) % 2147483648; return a + (b - a) * z / 2147483648; }, uno = l => l[Math.floor(caso(0, l.length))], male = [], voti = {}, tutte = Object.values(curve);
    for (let k = 0; k < 600; k++) {
      const n = uno([1, 3, 4, 5, 10]), chimica = uno(['li-ion', 'li-ion', 'li-ion', 'li-ion', 'LiFePO4', 'piombo', 'NiMH', 'altro']), cap = uno([1500, 2600, 5000, 12000]);
      await batt('CAS-01', {celleSerie: n, chimica, capMah: uno([cap, cap, cap, null, 0]), tipo: n === 1 ? 'sfusa' : 'pacco'}); reg.eventi = [];
      for (let j = Math.floor(caso(0, 5)); j >= 0; j--) {
        const e = prova(uno(tutte), {codice: 'CAS-01', n, cap: cap * caso(0.3, 1.1), rc: caso(0, 0.05) * n, v0: uno([4.1, 4.15, 4.2, 4.0]), vs: uno([3, 3.2, 3.4, 3.4]) * n, t: Date.now() - caso(0, 900) * 86400000, piu: caso(0, 1) < 0.4 ? {gradi: Math.round(caso(-5, 40))} : {}});
        if (caso(0, 1) < 0.35) { const c = uno(['ohm', 'vPrima', 'aSet', 'vStacco', 'vFine', 'gradi', 'curva', 'mah', 'parziale']); e[c] = c === 'curva' ? uno([[], [null, 1, [0, 'x']], e.curva.map(q => [q[0], null, q[2]]), e.curva.slice(0, 3), e.curva.map(q => q.slice(0, 3))]) : c === 'mah' ? uno([0, -5, 1e-9]) : uno([undefined, null, 0, -1, 'x', NaN, Infinity]); }
        if (voceSana(e)) reg.eventi.push(e);
      }
      reg.eventi.sort((a, b) => b.t - a.t); reg.scelta = 'CAS-01';
      try {
        disegnaScheda(); const t = document.querySelector('#scheda .pagella') ? document.querySelector('#scheda .pagella').innerText : '', p = pagella('CAS-01');
        if (p) voti[p.voto || 'niente'] = (voti[p.voto || 'niente'] || 0) + 1;
        const storta = /.{0,40}(NaN|undefined|Infinity|null|-\d+ mAh|\d{8}).{0,30}/.exec([t, pagellaBreve('CAS-01'), pagellaInRiga('CAS-01') || ''].join(' # '));
        if (storta) male.push(k + ': «' + storta[0] + '»');
        if (p && p.e && !(p.voto in VOTI)) male.push(k + ': voto ' + p.voto);
        if (p && p.sana && !(p.sana.da > 0 && p.sana.a >= p.sana.da)) male.push(k + ': una sana ' + JSON.stringify(p.sana));
      } catch (e) { male.push(k + ': ' + e.stack.split('\n').slice(0, 3).join(' ')); }
    }
    return {male, voti};
  }, [CURVE, +process.env.SEME || 7]);
  vero(!r.male.length, r.male.length ? r.male.length + ' cose storte: ' + r.male.slice(0, 8).join('\n         ') : 'tutte a posto: ' + JSON.stringify(r.voti));
}];

CASI[12] = ['A Claude arriva la stessa pagella', {}, async (x, vero) => {
  await x.page.evaluate(() => batt('MIL-02')); await salvaP(x, {t: Date.now() - 300 * G, piu: {gradi: 18}}); await salvaP(x, {cap: 4100, piu: {gradi: 17}});
  const r = await x.page.evaluate(() => pagellaInRiga('MIL-02')), tutto = await x.page.evaluate(() => { const f = Object.entries(window).length; return typeof contestoBatteria === 'function' ? JSON.stringify(contestoBatteria('MIL-02')) : ''; });
  vero(/^Un po' stanca\. Prova del .* 2\.00 A fino a 17\.00 V, stanza a 17 °C: \d+ mAh, circa l'8\d% della prima prova/.test(r) && !/undefined/.test(r), '«' + r + '»'); if (tutto) vero(tutto.includes('"pagella":"Un po\' stanca'), 'ed è nei dati che gli mando');
}];

(async () => {
  const chiesti = process.argv.slice(2).map(Number), elenco = Object.keys(CASI).map(Number).filter(n => !chiesti.length || chiesti.includes(n));
  let ok = 0, ko = 0;
  const uno = async n => {
    const [nome, opz, fai] = CASI[n], righe = []; let x = null, male = 0;
    const vero = (c, t) => { if (c) ok++; else { ko++; male++; } righe.push((c ? '  ok   ' : '  NO   ') + t); };
    try { x = await apri(opz); await x.page.evaluate(attrezzi); await fai(x, vero); } catch (e) { vero(false, 'la prova si è fermata: ' + String(e && e.message || e).split('\n').slice(0, 3).join(' ')); }
    if (x) { if (x.errori.length) vero(false, 'errori nella pagina: ' + x.errori.join(' | ')); await x.browser.close(); }
    console.log(n + '. ' + nome + (male ? '   <<< ' + male + ' NON VANNO' : '') + '\n' + righe.join('\n'));
  };
  await Promise.all([0, 1, 2].map(async () => { while (elenco.length) await uno(elenco.shift()); }));
  console.log('\n' + ok + ' passate, ' + ko + ' fallite');
  process.exit(ko ? 1 : 0);
})();
