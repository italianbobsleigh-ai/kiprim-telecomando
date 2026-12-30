/* Il grafico della 15.5: quello che c'è scritto sulla tela deve essere vero, e le scritte non devono toccarsi.
   Per saperlo registro ogni scritta che la pagina mette su una tela, col suo posto.
   Uso:  node prove-grafico.js          tutti i casi, tre alla volta (circa un minuto)
         node prove-grafico.js 3 5      solo il terzo e il quinto
         REPO=<cartella> node prove-grafico.js     prova un'altra pagina */
const {apri, aspetta} = require('./banco.js');
const CASI = {};

// Dentro la pagina: scritte(canvas) = quello che si legge adesso su quella tela, [{t, x0, x1, y0, y1}]
const spia = () => {
  const P = CanvasRenderingContext2D.prototype, scrivi = P.fillText, larga = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {configurable: true, get: larga.get, set(v) { this.__s = []; larga.set.call(this, v); }});       // cambiare la larghezza cancella la tela
  P.fillText = function (t, x, y) {
    const w = this.measureText(t).width, x0 = this.textAlign === 'right' ? x - w : this.textAlign === 'center' ? x - w / 2 : x;
    (this.canvas.__s = this.canvas.__s || []).push({t: String(t), x0, x1: x0 + w, y0: y - 9, y1: y + 2});
    return scrivi.apply(this, arguments);
  };
  window.scritte = c => c.__s || [];
};
const leggi = (x, quale = '#ebcCurva') => x.page.evaluate(q => scritte(document.querySelector(q)).map(s => s.t), quale);
const M18 = x => x.page.evaluate(async () => {
  await salvaBatteria({codice: 'MIL-02', tipo: 'pacco', sistema: 'MIL', pacco: 2, pos: 0, marca: 'Milwaukee', modello: 'M18', dati: '', cella: '', capMah: 5000, chimica: 'li-ion', celleSerie: 5, note: '', creato: Date.now()}); riempiCellaSel();
});
// un'M18 alle pinze: volt a riposo, ohm coi contatti; poi parte la scarica
const scaricaM18 = async (x, o = {}) => {
  await M18(x); await x.collegaEbc(); await x.allePinze(20.51); await x.page.evaluate(o => Object.assign(__ebcFinto, {vVuoto: 15, capMah: 5000, rInt: 0.22}, o), o);
  await x.scrivi('ebcCella', 'MIL-02'); await x.scrivi('ebcSetA', '2.00'); await x.scrivi('ebcSetV', '17.00'); await x.scrivi('ebcSetMin', '180');
  return x.scarica();
};
// una scarica già nel registro: 2 A, da v0 a 17 V in tot secondi
const vecchia = (x, piu = {}, tot = 8000, v0 = 20.2) => x.page.evaluate(([piu, tot, v0]) => {
  const c = []; for (let s = 0; s <= tot; s += tot / 200) c.push([Math.round(s), +(v0 - (v0 - 17) * s / tot).toFixed(3), 2, Math.round(s / 1.8)]);
  const t0 = (piu.t || Date.now() - 30 * 86400000) - tot * 1000;
  return salvaEvento(Object.assign({id: 'v' + Math.random(), codice: 'MIL-02', t: t0 + tot * 1000, tInizio: t0, durataMs: tot * 1000, tipo: 'scarica', vInizio: v0, vFine: 17, vPrima: 20.6, mah: Math.round(tot / 1.8), wh: 80, aSet: 2, vStacco: 17, minuti: 180,
    motivo: 'stacco raggiunto (17.00 V)', bucoS: 0, curva: c}, piu));
}, [piu, tot, v0]);
const vai = async (x, codice) => { await x.vista('reg'); await x.page.evaluate(c => { reg.scelta = c; disegnaElenco(); disegnaScheda(); }, codice); await aspetta(300); };

CASI[1] = ['I conti: buchi, punti in mezzo, mAh ricavati', {}, async (x, vero) => {
  const r = await x.page.evaluate(() => {
    const c = []; for (let s = 0; s <= 6000; s += 25) if (s <= 2400 || s >= 3300) c.push([s, 4 - s / 6000, 1]);
    const b = buchiDi(c), k = [...b][0], piena = c.filter(q => q[0] <= 2400), m = coiMah(piena, 666.7);
    const misto = []; for (let s = 0; s <= 3000; s += 38) misto.push([s, 4, 1]); for (let s = misto[misto.length - 1][0] + 1; s < 3600; s++) misto.push([s, 4, 1]);
    return {buco: b.size === 1 && c[k][0] === 2400 && c[k + 1][0] === 3300, dentro: puntoA(c, 3000, b), bordo: puntoA(c, 2400, b), meta: puntoA(c, 1012.5, b), fuori: puntoA(c, 7000, b),
      misto: buchiDi(misto).size, mah: m[m.length - 1][3], mezzo: m[48][3], strano: coiMah(piena, 100)[5][3], gia: coiMah([[0, 1, 1, 7], [1, 1, 1, 8]], 99)[1][3], corti: [0, 45, 90, 600, 3600, 4500].map(tempoCorto).join(' | ')};
  });
  vero(r.buco && r.dentro === null && r.bordo[1] === 3.6 && Math.abs(r.meta[1] - (4 - 1012.5 / 6000)) < 1e-9 && r.fuori === null, 'il buco di 15 minuti si vede, dentro non c\'è nessun valore; fra due punti si prende la via di mezzo');
  vero(r.misto === 0, 'una curva mezza rada e mezza fitta (app riaperta a metà) non ha buchi finti');
  vero(Math.abs(r.mah - 666.7) < 0.1 && Math.abs(r.mezzo - 333.4) < 0.5 && r.strano === null && r.gia === 8, 'mAh ricavati da ampere e tempo: ' + r.mah.toFixed(1) + ' in fondo; se non tornano col totale non li scrive; se ci sono già li lascia');
  vero(r.corti === '0 | 45 s | 1 min 30 | 10 min | 1 h | 1 h 15', 'i tempi sotto le tacche: ' + r.corti);
}];

CASI[2] = ['Una scarica in corso: M18 a 2 A, stacco 17 V, 180 minuti', {}, async (x, vero) => {
  const {page} = x;
  const prima = await page.evaluate(() => { mostraVista('ebc'); return new Promise(f => setTimeout(() => f({t: scritte(document.getElementById('ebcCurva')).map(s => s.t).join(), sotto: document.querySelector('#ebcAndamento details').hidden}), 200)); });
  vero(/appena parte una scarica/.test(prima.t) && prima.sotto, 'senza prove: «' + prima.t + '»');
  vero(await scaricaM18(x), 'la scarica parte'); await aspetta(500);
  const posto = await page.evaluate(() => { const r = document.getElementById('ebcCurva').getBoundingClientRect(); return {su: r.top, giu: r.bottom <= document.getElementById('barra').getBoundingClientRect().top, w: r.width, h: r.height}; });
  await aspetta(700); const dopo = await page.evaluate(() => { const r = document.getElementById('ebcCurva').getBoundingClientRect(); return r.top >= 0 && r.bottom <= document.getElementById('barra').getBoundingClientRect().top; });
  vero(posto.w >= 650 && posto.h >= 360 && dopo, 'largo ' + Math.round(posto.w) + ' e alto ' + Math.round(posto.h) + ' (prima 426 × 170); dopo «Conferma» si vede tutto, senza scorrere');
  vero(await x.finche(() => ebc.sess.ohm !== undefined, 14000), 'dopo 10 secondi c\'è la resistenza'); await aspetta(1100);
  const t = await leggi(x), r = await page.evaluate(() => ({v: ebc.ultimo.v, ohm: document.getElementById('ebcOhm').textContent, cel: document.getElementById('ebcCel').textContent, entro: document.getElementById('ebcEntro').textContent,
    atteso: oraMinuti(ebc.sess.tInizio + 180 * 60000), sana: (q => [q.da, q.a].map(mah => oraMinuti(ebc.sess.tInizio + mah / 2 * 3600)))(daSana(reg.batterie.get('MIL-02'), 20.51, 17, 2, ebc.sess.ohm)), testo: document.getElementById('ebcAttesa').textContent, sopra: document.querySelector('#ebcAndamento .lettura').textContent}));
  vero(['volt', 'ampere', 'per cella', 'mAh', 'a riposo 20.51 V', 'stacco 17.00 V', '17.0', '20.5', '3.4', '4.1', '0', '1 min', '5 min'].every(s => t.includes(s)), 'sulla tela: ' + t.join(' · '));
  vero(t.some(s => s === r.v.toFixed(2) + ' V' || s === (r.v + 0.01).toFixed(2) + ' V'), 'in fondo alla curva il valore di adesso, ' + r.v.toFixed(2) + ' V');
  vero(r.ohm === '0.22' && Math.abs(r.cel - r.v / 5) < 0.003 && r.entro === r.atteso, 'ohm ' + r.ohm + ', per cella ' + r.cel + ', finisce entro le ' + r.entro);
  vero(r.testo.includes('Si ferma da sola a 17.00 V, o al più tardi alle ' + r.atteso) && r.testo.includes('Una sana da 5000 mAh ci arriva fra le ' + r.sana.join(' e le ') + ', secondo il tipo di celle') && r.sana[0] < r.sana[1], '«' + r.testo + '»');
  // tocco un punto: quello che leggo è quello che è stato misurato
  const b = await page.locator('#ebcCurva').boundingBox(); await page.touchscreen.tap(b.x + 46 + (b.width - 94) * 5 / 300, b.y + b.height / 2); await aspetta(150);
  const q = await page.evaluate(() => { const s = ebc.sess, l = document.querySelector('#ebcAndamento .lettura').textContent, m = /^00:00:0([456]) .* ([\d.]+) V · ([\d.]+) per cella · ([\d.]+) A · ([\d.]+) W · (\d+) mAh$/.exec(l); if (!m) return {l}; const c = s.campioni.reduce((a, c) => Math.abs(c.t - s.tInizio - m[1] * 1000) < Math.abs(a.t - s.tInizio - m[1] * 1000) ? c : a); return {l, ok: Math.abs(c.v - m[2]) < 0.02 && Math.abs(m[2] / 5 - m[3]) < 0.003 && Math.abs(c.a - m[4]) < 0.002 && Math.abs(c.mah - m[6]) <= 1}; });
  vero(q.ok, 'toccando si legge «' + q.l + '»');
  await page.click('#ebcAndamento summary'); await aspetta(200);
  const tab = await page.evaluate(() => [...document.querySelectorAll('#ebcAndamento tr')].map(r => [...r.children].map(c => c.textContent)));
  vero(tab[0].join() === 'tempo,ora,volt,per cella,ampere,mAh' && tab[1][0] === 'a riposo' && tab[1][2] === '20.51' && tab[2][0] === '00:00:00' && tab.length >= 4, 'la tabella: ' + tab.slice(0, 4).map(r => r.join(' ')).join(' | '));
}];

CASI[3] = ['Il confronto con la prima prova', {}, async (x, vero) => {
  const {page} = x; await M18(x);
  await vecchia(x, {id: 'altri-ampere', aSet: 1, t: Date.now() - 90 * 864e5}); await vecchia(x, {id: 'interrotta', interrotta: 'colpo', t: Date.now() - 80 * 864e5}); await vecchia(x, {id: 'traccia', parziale: true, t: Date.now() - 70 * 864e5});
  await vecchia(x, {id: 'corta', vFine: 19, t: Date.now() - 65 * 864e5}); await vecchia(x, {id: 'buona', t: Date.now() - 60 * 864e5}); await vecchia(x, {id: 'seconda', t: Date.now() - 50 * 864e5});
  const chi = await page.evaluate(() => (primaProva('MIL-02', {aSet: 2, vStacco: 17}, Date.now()) || {}).id);
  vero(chi === 'buona', 'termine di paragone: la prima finita allo stacco con gli stessi ampere («' + chi + '»), non quelle interrotte, a metà, corte o con altri ampere');
  vero(await scaricaM18(x), 'la scarica parte'); await aspetta(1600);
  const t = await leggi(x), nome = await page.evaluate(() => 'prima prova, ' + dataOra(Date.now() - 60 * 864e5).slice(0, 10)), testo = await x.testo('ebcAttesa');
  vero(t.includes(nome) && t.includes('2 h'), 'in grigio «' + nome + '», e il grafico arriva fin dove era arrivata lei');
  vero(/La prima prova aveva dato 4444 mAh in 2 h 13 min: a questo punto era a 20\.\d\d V, adesso 20\.\d\d V/.test(testo), '«' + testo.slice(testo.indexOf('La prima')) + '»');
  await vai(x, 'MIL-02');
  const reg = await page.evaluate(() => [...document.querySelectorAll('#scheda .ev canvas')].map(c => scritte(c).some(s => /prima prova/.test(s.t))));
  vero(reg.length === 6 && reg.filter(Boolean).length === 1 && reg[0], 'nel registro il grigio ce l\'ha solo la prova venuta dopo con gli stessi ampere (' + reg.map(Number).join(' ') + ')');
}];

CASI[4] = ['Nel registro: cariche vecchie, col buco, storte', {}, async (x, vero) => {
  const {page} = x;
  await page.evaluate(async () => {
    const curva = buco => { const c = []; for (let s = 0; s <= 9000; s += 40) if (!buco || s < 3000 || s > 4500) c.push([s, s < 6000 ? 3.5 + s / 6000 * 0.65 : 4.15, s < 6000 ? 1 : Math.max(0.1, 1 - (s - 6000) / 3000)]); return c; };
    const e = (id, t, c, piu) => salvaEvento(Object.assign({id, codice: 'VES-01-C3', t, tInizio: t - 9e6, durataMs: 9e6, tipo: 'carica', vInizio: 3.5, vFine: 4.15, vPrima: 3.42, mah: 2087.5, wh: 8, vSet: 4.15, aSet: 1, fineA: 0.1, motivo: '', bucoS: 0, mahMancanti: null, curva: c}, piu));
    await e('intera', Date.now() - 4e8, curva(false)); await e('buco', Date.now() - 3e8, curva(true), {bucoS: 1500, mahMancanti: [410, 420], mah: 1700});
    await e('storta', Date.now() - 2e8, [null, 'x', [0, 3.5, 1], [60, null, 1], [120, 3.6, 1], [180, 3.7, 'a'], [240, 3.8, 1]], {mah: 66}); await e('vuota', Date.now() - 1e8, []);
  });
  await vai(x, 'VES-01-C3');
  const t = await page.evaluate(() => [...document.querySelectorAll('#scheda .ev')].map(d => { const c = d.querySelector('canvas'); return c ? scritte(c).map(s => s.t) : null; }));
  vero(t.length === 4 && t[0] === null, 'quattro voci; quella senza curva non ha il grafico, ma c\'è');
  vero(t[1] && t[1].includes('3.800 V'), 'quella coi punti storti si disegna coi punti buoni');
  vero(t[3].includes('arrivo 4.15 V') && t[3].includes('fine carica 0.10 A') && t[3].includes('a riposo 3.420 V') && t[3].includes('500') && !t[3].includes('per cella'), 'la carica intera: ' + t[3].join(' · '));
  vero(/non( · )?.?misurato/.test(t[2].join(' ')) && !t[2].includes('mAh') && !t[2].includes('500'), 'quella col buco: il pezzo non misurato si vede, e i mAh non se li inventa');
  await page.evaluate(() => document.querySelectorAll('#scheda .ev canvas')[1].scrollIntoView({block: 'center'})); const b = await page.locator('#scheda .ev canvas').nth(1).boundingBox();
  await page.touchscreen.tap(b.x + 46 + (b.width - 64) * 3750 / 9000, b.y + 60); await aspetta(150);
  vero(/qui l'app non ha misurato/.test(await page.locator('#scheda .ev .lettura').nth(1).textContent()), 'toccando dentro il buco: «' + await page.locator('#scheda .ev .lettura').nth(1).textContent() + '»');
}];

CASI[5] = ['Dopo la fine: cosa resta, e cosa si vede riaprendo l\'app', {}, async (x, vero) => {
  const {page} = x;
  vero(await scaricaM18(x), 'la scarica parte'); await aspetta(32000);
  await page.evaluate(() => Object.assign(__ebcFinto, {vPieno: 17.3, vVuoto: 17.2})); await x.finche(() => ebc.sess && !ebc.sess.aperta, 5000); await x.finche(() => / alle \d\d:\d\d$/.test(document.querySelector('#ebcAndamento .lettura').textContent), 5000);        // la batteria arriva in fondo, e il grafico si ridisegna
  const e = await page.evaluate(() => reg.eventi.find(e => e.tipo === 'scarica'));
  vero(e && e.curva.every(q => q.length === 4) && e.curva[e.curva.length - 1][3] === e.mah && Math.abs(e.ohm - 0.22) < 0.01, 'nel registro ogni punto ha i suoi mAh (ultimo ' + (e && e.curva[e.curva.length - 1][3]) + ' su ' + (e && e.mah) + '), e c\'è la resistenza: ' + (e && e.ohm) + ' ohm');
  const t = await leggi(x), s = await page.evaluate(() => ({su: document.querySelector('#ebcAndamento .lettura').textContent, l: document.getElementById('ebcEntroL').textContent, attesa: document.getElementById('ebcAttesa').hidden}));
  vero(!t.some(s => /prima prova/.test(s)) && /^MIL-02 · 2\.00 A, stacco 17\.00 V · dalle \d\d:\d\d alle \d\d:\d\d$/.test(s.su) && s.l === 'finita alle' && s.attesa, 'finita: non si confronta con sé stessa, e sopra c\'è «' + s.su + '»');
  await vai(x, 'MIL-02'); vero(/resistenza 0\.22 ohm, contatti compresi/.test(await x.testo('scheda')), 'la resistenza è scritta anche nella scheda');
  await x.ricarica(); await x.vista('ebc'); await aspetta(300);
  const su = await page.evaluate(() => document.querySelector('#ebcAndamento .lettura').textContent);
  vero(/^Ultima scarica di MIL-02, .*: \d+ mAh\.$/.test(su) && (await leggi(x)).includes('stacco 17.00 V'), 'riaperta l\'app il grafico non è vuoto: «' + su + '»');
  await page.click('#ebcFinestre button[data-s="600"]'); await x.ricarica(); vero(await page.evaluate(() => document.querySelector('#ebcFinestre .sel').dataset.s) === '600', 'la scelta «10 minuti» resta anche riaprendo');
}];

CASI[10] = ['Cavo staccato a metà: il grafico dice fin dove ha visto, poi riprende', {}, async (x, vero) => {
  const {page} = x, su = () => page.evaluate(() => document.querySelector('#ebcAndamento .lettura').textContent + ' | ' + document.getElementById('ebcEntroL').textContent);
  vero(await scaricaM18(x), 'la scarica parte'); await aspetta(5000); await page.evaluate(() => navigator.usb.stacca(__chipEbc)); await x.finche(() => !ebc.aperto); await aspetta(300);
  const a = await su(); vero(/stacco 17\.00 V · dalle \d\d:\d\d, vista fino alle \d\d:\d\d \| vista fino alle$/.test(a), 'staccato: «' + a + '»');
  await page.evaluate(() => sposta(20 * 60000)); await page.evaluate(() => navigator.usb.riattacca(__chipEbc)); await x.collegaEbc(); await aspetta(3500);
  const b = await su(), t = await leggi(x), n = await page.evaluate(() => buchiDi(provaEbc().punti).size);
  vero(/Tocca la curva per leggere un punto\. \| finisce entro le$/.test(b), 'ricollegato: «' + b + '»');
  vero(n === 1 && t.includes('non misurato') && t.includes('30 min'), 'i 20 minuti senza cavo sono un pezzo «non misurato», e il tempo è quello vero');
}];

for (const [k, nome, larghezza, altezza] of [[6, 'orizzontale', 1205, 700], [7, 'verticale', 753, 1150], [8, 'telefono', 390, 800]])
  CASI[k] = ['Ordine dei riquadri e «Ingrandisci» (' + nome + ')', {larghezza, altezza}, async (x, vero) => {
    const {page} = x, alto = () => page.evaluate(() => ['ebcMisure', 'ebcImposta', 'ebcAndamento'].sort((a, b) => document.getElementById(a).getBoundingClientRect().top - document.getElementById(b).getBoundingClientRect().top).join(' '));
    await x.vista('ebc'); const prima = await alto(), largo = larghezza > 979;
    vero(await scaricaM18(x), 'la scarica parte'); await aspetta(1300); const dopo = await alto();
    vero(largo || prima === 'ebcMisure ebcImposta ebcAndamento' && dopo === 'ebcMisure ebcAndamento ebcImposta', largo ? 'due colonne' : 'prima di partire le impostazioni stanno sopra il grafico, durante la prova sotto');
    vero(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'niente esce di lato');
    await page.click('#ebcGrande'); await aspetta(400);
    const g = await page.evaluate(() => { const c = document.getElementById('ebcCurva').getBoundingClientRect(), b = document.getElementById('barra').getBoundingClientRect(), f = document.getElementById('ebcFerma').getBoundingClientRect(); return {w: c.width, h: c.height, dentro: c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= b.top + 1, ferma: document.elementFromPoint(f.x + f.width / 2, f.y + f.height / 2).closest('#ebcFerma') !== null}; });
    vero(g.dentro && g.ferma && g.w > larghezza * 0.88 && g.h > altezza * 0.5, 'ingrandito: ' + Math.round(g.w) + ' × ' + Math.round(g.h) + ', FERMA resta sotto il dito');
    await page.evaluate(() => allarmeSu('fermata', 'PROVA: un allarme deve vedersi anche sopra il grafico ingrandito.')); await aspetta(100);
    vero(await page.evaluate(() => { const r = document.getElementById('btnVisto').getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && !!t && t.id === 'btnVisto'; }), 'un allarme gli sta sopra, col suo tasto');
    await page.click('#btnVisto'); await page.click('#ebcGrande'); await aspetta(200);
    vero(await x.testo('ebcGrande') === 'Ingrandisci' && await page.evaluate(() => getComputedStyle(document.getElementById('ebcAndamento')).position) !== 'fixed', '«Riduci» lo rimette al suo posto');
    await page.click('#ebcGrande'); await aspetta(200); await page.goBack(); await aspetta(200);
    vero(await x.testo('ebcGrande') === 'Ingrandisci' && await page.evaluate(() => ebcAttivo() && ebc.sess.aperta), 'il tasto Indietro lo rimpicciolisce, non chiude l\'app: la prova va avanti');
    await page.click('#ebcFerma'); vero(await x.finche(() => !ebcAttivo(), 4000), 'FERMA ferma');
  }];

CASI[9] = ['Trecento grafici a caso: scritte dentro la tela, e mai una sull\'altra', {}, async (x, vero) => {
  const r = await x.page.evaluate(async seme => {
    let z = seme; const caso = (a, b) => { z = (z * 1103515245 + 12345) % 2147483648; return a + (b - a) * z / 2147483648; }, uno = l => l[Math.floor(caso(0, l.length))];
    const cv = document.createElement('canvas'); document.body.append(cv); const male = [];
    for (let n = 0; n < 300; n++) {
      const [w, h] = uno([[657, 364], [715, 560], [510, 266], [1167, 490], [318, 416], [420, 240]]); cv.style.cssText = 'position:fixed;left:0;top:0;border:0;width:' + w + 'px;height:' + h + 'px';
      const celle = uno([1, 1, 3, 4, 5, 10]), carica = caso(0, 1) < 0.4, tot = Math.exp(caso(Math.log(3), Math.log(60000))), a = uno([0.1, 0.5, 1, 2, 4, 12]), viva = !carica && caso(0, 1) < 0.6;
      const alta = carica ? 4.15 : caso(3.45, 4.2), bassa = carica ? caso(2.9, 4.1) : viva ? caso(3.41, alta) : 3.4, quanti = Math.round(caso(2, 700)), senzaMah = caso(0, 1) < 0.2, punti = [];
      const buco = caso(0, 1) < 0.25 ? [caso(0.1, 0.4) * tot, caso(0.5, 0.9) * tot] : null;
      for (let k = 0; k < quanti; k++) { const s = k / (quanti - 1) * tot, f = s / tot; if (buco && s > buco[0] && s < buco[1]) continue; punti.push([s, celle * (carica ? Math.min(4.15, bassa + (4.15 - bassa) * f * 1.4) : alta - (alta - bassa) * f), carica && f > 0.7 ? a * (1 - (f - 0.7) * 3) : a, senzaMah ? null : a * s / 3.6]); }
      if (punti.length < 2) continue;
      const altra = !carica && caso(0, 1) < 0.4 ? {nome: 'prima prova, 02/07/2026', punti: [[0, celle * 4.1, a, 0], [tot * 0.6, celle * 3.7, a, 1], [tot * 1.3, celle * 3.4, a, 2]]} : null;
      const p = {punti, t0: Date.now(), titolo: '', carica, viva, vPrima: caso(0, 1) < 0.8 ? celle * (carica ? bassa - 0.05 : alta + 0.02) : null, vFino: celle * (carica ? 4.15 : 3.4), aFine: carica ? a * 0.1 : null, celle, altra, finestra: uno([0, 0, 600, 3600])};
      let scala; try { scala = graficoProva(cv, p, caso(0, tot)); } catch (e) { male.push(n + ': ' + e.message); continue; }
      const s = scritte(cv), dice = n + ' (' + w + '×' + h + ', ' + celle + ' celle, ' + (carica ? 'carica' : viva ? 'in corso' : 'scarica') + ', ' + Math.round(tot) + ' s, finestra ' + p.finestra + (altra ? ', confronto' : '') + '): ';
      if (!scala || !(scala.pw > 0) || s.some(q => /NaN|undefined|Infinity/.test(q.t))) male.push(dice + 'numeri storti ' + s.map(q => q.t).join(' '));
      s.filter(q => q.x0 < 0 || q.x1 > w + 0.5 || q.y0 < 0 || q.y1 > h).forEach(q => male.push(dice + '«' + q.t + '» esce dalla tela'));
      for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) if (s[i].x0 < s[j].x1 && s[j].x0 < s[i].x1 && s[i].y0 < s[j].y1 && s[j].y0 < s[i].y1) male.push(dice + '«' + s[j].t + '» e «' + s[i].t + '» si toccano');
    }
    cv.remove(); return male;
  }, +process.env.SEME || 7);
  vero(!r.length, r.length ? r.length + ' cose storte: ' + r.slice(0, 12).join('\n         ') : 'tutti a posto');
}];

(async () => {
  const chiesti = process.argv.slice(2).map(Number), elenco = Object.keys(CASI).map(Number).filter(n => !chiesti.length || chiesti.includes(n));
  let ok = 0, ko = 0;
  const uno = async n => {
    const [nome, opz, fai] = CASI[n], righe = []; let x = null, male = 0;
    const vero = (c, t) => { if (c) ok++; else { ko++; male++; } righe.push((c ? '  ok   ' : '  NO   ') + t); };
    try { x = await apri(Object.assign({prima: spia}, opz)); await fai(x, vero); } catch (e) { vero(false, 'la prova si è fermata: ' + String(e && e.message || e).split('\n').slice(0, 3).join(' ')); }
    if (x) { if (x.errori.length) vero(false, 'errori nella pagina: ' + x.errori.join(' | ')); await x.browser.close(); }
    console.log(n + '. ' + nome + (male ? '   <<< ' + male + ' NON VANNO' : '') + '\n' + righe.join('\n'));
  };
  await Promise.all([0, 1, 2].map(async () => { while (elenco.length) await uno(elenco.shift()); }));
  console.log('\n' + ok + ' passate, ' + ko + ' fallite');
  process.exit(ko ? 1 : 0);
})();
