/* I conti della 15.4: i casi in cui la 15.3 scriveva mAh, minuti o motivi sbagliati, rifatti sulla pagina vera con gli apparecchi finti.
   Il tablet che dorme è un salto dell'orologio; l'app chiusa è una pagina ricaricata mentre gli apparecchi vanno avanti da soli.
   Uso:  node prove-conti.js          tutti, quattro alla volta (circa un minuto)
         node prove-conti.js 3 5      solo il terzo e il quinto
         REPO=<cartella> node prove-conti.js     prova un'altra pagina */
const {apri, aspetta} = require('./banco.js');
const CASI = {}, MIN = 60000;

// Il foglio Google finto: tiene le righe come il vero script, che scarta gli id già visti. rete.giu = true: manca internet.
const foglio = () => {
  window.rete = {giu: false, invii: 0, righe: []};
  window.__fetchDiProva = async (url, opz) => {
    rete.invii++;
    if (rete.giu) throw new TypeError('Failed to fetch');
    const nuove = JSON.parse(opz.body).righe.filter(r => !rete.righe.some(x => x.id === r.id));
    rete.righe.push(...nuove);
    return {ok: true, status: 200, json: async () => ({ok: true, scritte: nuove.length})};
  };
  localStorage.setItem('kiprim3.gUrl', '"https://script.google.com/macros/s/AKfycbFINTO_123-abc/exec"'); localStorage.setItem('kiprim3.gOn', 'true');
};
const eventi = (x, tipo, codice) => x.page.evaluate(([t, c]) => reg.eventi.filter(e => e.tipo === t && (!c || e.codice === c)).map(e => Object.assign({}, e, {curva: (e.curva || []).length})), [tipo, codice]);
const righe = (x, codice) => x.page.evaluate(c => rete.righe.filter(r => r.codice === c), codice);
const scheda = async (x, codice) => { await x.vista('reg'); await x.page.evaluate(c => { reg.scelta = c; disegnaElenco(); disegnaScheda(); }, codice); return x.testo('scheda'); };
const vicino = (a, b, quanto) => Math.abs(a - b) <= quanto;
const n1 = v => v == null ? v : +Number(v).toFixed(1);
const sposta = (x, ms) => x.page.evaluate(ms => sposta(ms), ms);
// Kiprim in carica a 1 A su una cella
const inCarica = async (x, codice, emf = 3.7) => {
  await x.collegaKiprim(); await x.page.evaluate(emf => batteria({emf, r: 0.12}), emf);
  await x.scrivi('cellaSel', codice); await x.imposta(4.15, 1);
  return x.accendi();
};
// EBC in scarica a 1 A su una cella piena
const inScarica = async (x, codice, cap = 2200) => {
  await x.collegaEbc(); await x.allePinze(4.15); await x.page.evaluate(cap => { __ebcFinto.capMah = cap; }, cap);
  await x.scrivi('ebcCella', codice); await x.scrivi('ebcSetA', 1); await x.scrivi('ebcSetV', '3.00'); await x.scrivi('ebcSetMin', 0);
  const ok = await x.scarica(); await aspetta(1500); return ok;
};
const conta = x => x.page.evaluate(() => __ebcFinto.contatore());
const ricollegaEbc = async x => { await x.page.evaluate(() => navigator.usb.riattacca(__chipEbc)); await x.collegaEbc(); await aspetta(500); };

CASI[1] = ['Carica: i minuti in cui il tablet ha dormito si vedono', {prima: foglio}, async (x, vero) => {
  vero(await inCarica(x, 'VES-01-C3'), 'carica partita a 1 A'); await aspetta(2500);
  await sposta(x, 31 * MIN); await aspetta(2500);
  vero(/31 min non misurati: mancano circa 51\d mAh/.test(await x.testo('cBuco')), 'il tablet dorme 31 minuti: sotto i contatori «' + await x.testo('cBuco') + '»');
  await x.spegni(); await x.finche(() => reg.eventi.some(e => e.tipo === 'carica'));
  const [c] = await eventi(x, 'carica');
  vero(c && vicino(c.bucoS, 1860, 8) && c.mahMancanti && vicino(c.mahMancanti[0], 517, 6) && vicino(c.mahMancanti[1], 517, 6) && c.mah < 5, 'nel registro: ' + c.mah + ' mAh misurati, ' + c.bucoS + ' s non misurati, mAh mancanti ' + JSON.stringify(c.mahMancanti));
  vero(/non misurati/.test(await x.testo('fineCaricaTesto')) && /I mAh veri sono di più/.test(await scheda(x, 'VES-01-C3')), 'lo dicono il riquadro di fine carica e la scheda della cella');
  await x.finche(() => rete.righe.length); const [r] = await righe(x, 'VES-01-C3');
  vero(r && /31 min non misurati/.test(r.testo), 'e la riga del foglio Google: «' + (r && r.testo) + '»');
}];

CASI[2] = ['Spegnimenti automatici: contano dall\'accensione, anche il tempo non visto', {}, async (x, vero) => {
  await x.collegaKiprim(); await x.page.evaluate(() => batteria({emf: 3.7, r: 0.12})); await x.scrivi('cellaSel', 'VES-01-C3'); await x.imposta(4.15, 1);
  await x.scrivi('pTime', 30); await x.scrivi('pTimeOn', true);
  await x.accendi(); await aspetta(1500); await sposta(x, 29 * MIN); await aspetta(2500);
  vero(await x.acceso(), 'limite 30 minuti, tablet addormentato per 29: resta accesa');
  await sposta(x, 2 * MIN);
  vero(await x.finche(() => !__finto.acceso, 5000), 'altri 2 minuti di sonno: spenta appena si sveglia');
  await x.finche(() => app.uscitaVista === false); await aspetta(500);
  await x.scrivi('pTimeOn', false); await x.scrivi('pMah', 500); await x.scrivi('pMahOn', true);
  await x.accendi(); await aspetta(1500); await sposta(x, 20 * MIN); await aspetta(2500);
  vero(await x.acceso(), 'limite 500 mAh, 20 minuti di sonno a 1 A (333 mAh): resta accesa, i minuti e i mAh di prima non contano');
  await sposta(x, 11 * MIN);
  vero(await x.finche(() => !__finto.acceso, 5000), 'altri 11 minuti: possono essere passati 517 mAh, spenta');
}];

CASI[3] = ['«Fine carica» solo quando è vera', {prima: foglio}, async (x, vero) => {
  const {page} = x;
  await x.scrivi('pMin', '0.10'); await x.scrivi('pMinOn', true);
  await inCarica(x, 'VES-01-C1'); await page.evaluate(() => corri(6)); await aspetta(4000);
  await page.evaluate(() => corri(1)); await aspetta(1500);                       // i momenti che contano vanno alla velocità vera
  await page.evaluate(() => batteria({emf: 0, r: 1e9})); await aspetta(2500);     // la pinza si stacca: da 1 A a zero in un colpo
  await page.evaluate(() => corri(6));
  vero(await x.finche(() => !__finto.acceso, 25000), 'pinza staccata a metà carica: l\'app spegne');
  await x.finche(() => reg.eventi.some(e => e.tipo === 'carica')); await aspetta(300);
  let [c] = await eventi(x, 'carica', 'VES-01-C1');
  vero(c && c.interrotta === 'colpo' && /sparita di colpo.*NON è finita/.test(c.motivo) && !/\(fine carica\)/.test(c.motivo), 'il motivo dice la verità: «' + (c && c.motivo) + '»');
  vero(/NON è finita/.test(await x.allarmi()) && /NON finita/.test(await x.testo('fineCaricaTesto')), 'suona, e il riquadro dice «Carica NON finita»');
  await scheda(x, 'VES-01'); const elenco = await x.testo('regLista');
  vero(/caricata il \d\d\/\d\d \(interrotta\)/.test(elenco) && /celle caricate: 0 su 4/.test(elenco), 'nell\'elenco è «(interrotta)» e non conta fra le celle caricate');
  await x.finche(() => rete.righe.some(r => r.codice === 'VES-01-C1')); const [r] = await righe(x, 'VES-01-C1');
  vero(r && r.tipo === 'carica (interrotta)', 'nel foglio Google: «' + (r && r.tipo) + '»');
  await x.vista('tele'); await page.click('#btnVisto'); await page.click('#fcNo');

  // una carica vera: la corrente cala piano mentre la cella si riempie
  const cala = (da, a, ms) => page.evaluate(([da, a, ms]) => new Promise(fatto => { const t0 = performance.now(), giro = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); batteria({emf: 4.15 - 0.12 * (da + (a - da) * k), r: 0.12}); if (k === 1) { clearInterval(giro); fatto(); } }, 100); }), [da, a, ms]);
  await page.evaluate(() => corri(1)); await x.scrivi('cellaSel', 'VES-01-C2'); await page.evaluate(() => batteria({emf: 3.9, r: 0.12})); await x.accendi();
  await page.evaluate(() => corri(6)); await cala(1, 0.16, 9000); await page.evaluate(() => corri(1)); await cala(0.16, 0.085, 8000);
  vero(await x.acceso(), 'carica vera, la corrente cala piano fin sotto 0,10 A: per i primi 20 secondi resta accesa');
  await page.evaluate(() => corri(6)); vero(await x.finche(() => !__finto.acceso, 20000), 'poi l\'app spegne');
  await x.finche(() => reg.eventi.some(e => e.tipo === 'carica' && e.codice === 'VES-01-C2')); await aspetta(300);
  [c] = await eventi(x, 'carica', 'VES-01-C2');
  vero(c && !c.interrotta && /\(fine carica\)/.test(c.motivo) && /^Carica salvata/.test(await x.testo('fineCaricaTesto')), 'questa sì: «' + (c && c.motivo) + '»');
  await page.click('#fcNo');

  // batteria già piena, o pinze che non toccano: non è mai passata corrente
  await page.evaluate(() => corri(1)); await x.scrivi('cellaSel', 'VES-01-C4'); await page.evaluate(() => batteria({emf: 4.15, r: 0.12})); await x.accendi(); await page.evaluate(() => corri(6));
  await x.finche(() => !__finto.acceso, 25000); await x.finche(() => !document.getElementById('fineCarica').hidden); await aspetta(300);
  vero(!(await eventi(x, 'carica', 'VES-01-C4')).length && /mai passata corrente: non è una carica/.test(await x.testo('fineCaricaTesto')), 'corrente mai passata: non finisce nel registro da sola («' + (await x.testo('fineCaricaTesto')).slice(0, 96) + '…»)');
  await page.click('#fcSalva'); await x.finche(() => reg.eventi.some(e => e.codice === 'VES-01-C4' && e.tipo === 'carica')); [c] = await eventi(x, 'carica', 'VES-01-C4');
  await x.vista('reg'); vero(c && c.interrotta === 'mai' && /batteria già piena, o pinze che non fanno contatto/.test(c.motivo) && !/VES-01-C4[^V]*caricata il/.test(await x.testo('regLista')), 'chi vuole la salva lo stesso, ma la cella non risulta caricata: «' + (c && c.motivo) + '»');
}];

CASI[4] = ['Carica: app chiusa e riaperta con l\'uscita accesa', {prima: foglio}, async (x, vero) => {
  await inCarica(x, 'VES-01-C3'); await sposta(x, 9000); await aspetta(1200); await sposta(x, 9000); await aspetta(5500);
  const [prima, gia] = await x.page.evaluate(() => [sess.mah, sess.sBuco]), chiusa = Date.now();       // gia: a computer carico uno dei due salti da 9 s può passare i 10, e allora era già tempo non visto
  await x.riapri(10 * MIN);
  await x.finche(() => reg.eventi.some(e => e.parziale), 4000);
  const tracce = await eventi(x, 'carica'); await aspetta(3500);
  vero(tracce.length <= 1 && !(await righe(x, 'VES-01-C3')).length, 'app chiusa a metà carica: alla riapertura c\'è al massimo una traccia, e nel foglio Google ancora niente');
  await x.collegaKiprim();
  const finoA = gia + 600 + (Date.now() - chiusa) / 1000 + 6, giusto = s => s >= gia + 598 && s <= finoA;       // i 10 minuti, più quello che è passato davvero fino al collegamento (a computer carico è di più), più i 5 secondi fra due salvataggi
  await aspetta(2500);
  const m = await x.page.evaluate(() => ({mah: sess.mah, buco: sess.sBuco, cella: document.getElementById('cellaSel').value}));
  vero(m.cella === 'VES-01-C3' && m.mah > prima && giusto(m.buco), 'ricollegata: riprende da ' + n1(prima) + ' mAh, adesso ' + n1(m.mah) + ', e segna ' + Math.round(m.buco) + ' s non visti');
  await x.spegni(); await x.finche(() => reg.eventi.some(e => e.tipo === 'carica' && !e.parziale)); await aspetta(400);
  if (process.env.VEDI) console.log(await x.page.evaluate(() => JSON.stringify(campioni.map(c => [Math.round((c.t - campioni[0].t) / 1000), c.a, +c.acceso, +c.mah.toFixed(2), Math.round(c.buco)]))));
  const c = await eventi(x, 'carica');
  vero(c.length === 1 && !c[0].parziale && c[0].durataMs > 10 * MIN && giusto(c[0].bucoS) && c[0].mahMancanti[1] >= (gia + 598) / 3.6 - 2 && c[0].mahMancanti[1] <= finoA / 3.6 + 2, 'nel registro una carica sola e intera: ' + JSON.stringify(c.map(e => [e.parziale || false, n1(e.mah), e.bucoS, e.mahMancanti, Math.round(e.durataMs / 1000)])));
  await x.finche(() => rete.righe.some(r => r.tipo === 'carica')); await aspetta(300);
  vero((await righe(x, 'VES-01-C3')).map(r => r.tipo).join() === 'carica', 'e nel foglio una riga sola, quella intera');
}];

CASI[5] = ['Scarica: il tablet dorme, i mAh finali sono quelli dell\'EBC', {}, async (x, vero) => {
  vero(await inScarica(x, 'VES-01-C1'), 'scarica partita a 1 A');
  await sposta(x, 35 * MIN); await aspetta(1500);
  vero(vicino(Number(await x.testo('ebcMah')), await conta(x), 2) && /35 min non misurati/.test(await x.testo('ebcBuco')), 'dopo 35 minuti di sonno: ' + await x.testo('ebcMah') + ' mAh sullo schermo, come sull\'EBC; «' + (await x.testo('ebcBuco')).slice(0, 40) + '…»');
  await sposta(x, 180 * MIN); await x.finche(() => reg.eventi.some(e => e.tipo === 'scarica'));
  const [s] = await eventi(x, 'scarica'), v = await x.page.evaluate(() => ({mah: __ebcFinto.contatore(), wh: __ebcFinto.wh, ms: __ebcFinto.tFine - __ebcFinto.tPartenza}));
  vero(s && vicino(s.mah, v.mah, 2) && v.mah > 1900, 'finita mentre dormiva: nel registro ' + (s && s.mah) + ' mAh, l\'EBC ne ha contati ' + v.mah.toFixed(0));
  vero(s && vicino(s.wh, v.wh, v.wh * 0.04), 'Wh ' + (s && s.wh.toFixed(2)) + ' contro ' + v.wh.toFixed(2) + ' veri');
  vero(s && vicino(s.durataMs, v.ms, 2 * MIN), 'durata ' + (s && Math.round(s.durataMs / MIN)) + ' min contro ' + Math.round(v.ms / MIN) + ' veri: la fine è quella dell\'EBC, non il risveglio');
  vero(s && /stacco raggiunto \(3\.00 V\), mentre l'app non guardava/.test(s.motivo) && s.vFine === 3 && !s.interrotta, 'motivo: «' + (s && s.motivo) + '»');
}];

CASI[6] = ['Scarica: cavo staccato e riattaccato', {prima: foglio}, async (x, vero) => {
  await inScarica(x, 'VES-01-C2'); await sposta(x, 40000); await aspetta(1200);
  await x.page.evaluate(() => navigator.usb.stacca(__chipEbc)); await x.finche(() => reg.eventi.some(e => e.parziale)); await aspetta(600);
  let s = await eventi(x, 'scarica');
  vero(s.length === 1 && s[0].parziale && /la fine non l'ho vista/.test(s[0].motivo), 'cavo staccato: nel registro resta la traccia');
  vero(!(await righe(x, 'VES-01-C2')).length, 'nel foglio Google non va ancora niente: la prova può continuare');
  await sposta(x, 20 * MIN); await aspetta(300); await ricollegaEbc(x);
  vero(await x.page.evaluate(() => ebc.sess && ebc.sess.aperta && ebc.sess.codice === 'VES-01-C2') && /ritrovato/.test(await x.testo('ebcEsito')), 'riattaccato dopo 20 minuti: «' + await x.testo('ebcEsito') + '»');
  vero(vicino(Number(await x.testo('ebcMah')), await conta(x), 2), 'i mAh ripartono dal contatore dell\'EBC: ' + await x.testo('ebcMah'));
  await x.page.click('#ebcFerma'); await x.finche(() => reg.eventi.some(e => e.tipo === 'scarica' && !e.parziale)); await aspetta(600);
  s = await eventi(x, 'scarica');
  vero(s.length === 1 && !s[0].parziale && vicino(s[0].mah, await conta(x), 2) && vicino(s[0].bucoS, 1240, 20) && s[0].durataMs > 20 * MIN, 'alla fine una scarica sola: ' + JSON.stringify(s.map(e => [e.parziale || false, e.mah, e.bucoS, Math.round(e.durataMs / 1000), e.motivo])));
  vero((await righe(x, 'VES-01-C2')).map(r => r.tipo + ' ' + r.mAh).join() === 'scarica ' + s[0].mah, 'e una riga sola nel foglio (prima erano due, coi mAh doppi)');
}];

CASI[7] = ['Scarica: cavo staccato, l\'EBC finisce da solo', {prima: foglio}, async (x, vero) => {
  await inScarica(x, 'VES-01-C2'); await sposta(x, 40000); await aspetta(1200);
  await x.page.evaluate(() => navigator.usb.stacca(__chipEbc)); await x.finche(() => reg.eventi.some(e => e.parziale)); await aspetta(300);
  await sposta(x, 240 * MIN); await aspetta(300); await ricollegaEbc(x); await x.finche(() => reg.eventi.some(e => e.tipo === 'scarica' && !e.parziale)); await aspetta(500);
  const s = await eventi(x, 'scarica'), v = await x.page.evaluate(() => ({mah: __ebcFinto.contatore(), ms: __ebcFinto.tFine - __ebcFinto.tPartenza}));
  vero(s.length === 1 && !s[0].parziale && vicino(s[0].mah, v.mah, 2) && vicino(s[0].durataMs, v.ms, 2 * MIN), 'ricollegato dopo 4 ore: la traccia diventa la prova intera, ' + JSON.stringify(s.map(e => [e.parziale || false, e.mah, Math.round(e.durataMs / MIN) + ' min', e.motivo])));
  vero((await righe(x, 'VES-01-C2')).map(r => r.tipo).join() === 'scarica', 'una riga sola nel foglio');
  vero(!await x.siVede('forseE') && !(await x.allarmi()), 'via anche il riquadro giallo e l\'allarme: adesso si sa che è fermo');
}];

CASI[8] = ['Scarica: app chiusa e riaperta', {prima: foglio}, async (x, vero) => {
  await inScarica(x, 'VES-02-C3'); await sposta(x, 40000); await aspetta(1200);
  await x.riapri(25 * MIN); await x.finche(() => reg.eventi.some(e => e.parziale), 4000); await aspetta(3500);
  vero((await eventi(x, 'scarica')).map(e => e.parziale + e.codice).join() === 'trueVES-02-C3' && !(await righe(x, 'VES-02-C3')).length, 'riaperta: la traccia c\'è, nel foglio ancora niente');
  await x.scrivi('ebcCella', ''); await x.collegaEbc(); await aspetta(600);
  vero(await x.page.evaluate(() => ebc.sess && ebc.sess.aperta && document.getElementById('ebcCella').value === 'VES-02-C3'), 'ricollegato: riprende la prova, e nel menu rimette la batteria giusta');
  await x.page.click('#ebcFerma'); await x.finche(() => reg.eventi.some(e => e.tipo === 'scarica' && !e.parziale)); await aspetta(500);
  const s = await eventi(x, 'scarica');
  vero(s.length === 1 && vicino(s[0].mah, await conta(x), 2) && s[0].mah > 400, 'una scarica sola, coi mAh dell\'EBC: ' + s.map(e => e.mah));
}];

CASI[9] = ['Scarica: intanto ne è partita un\'altra', {prima: foglio}, async (x, vero) => {
  await inScarica(x, 'VES-01-C2'); await sposta(x, 40000); await aspetta(1200); await sposta(x, 30 * MIN); await aspetta(1200);
  await x.page.evaluate(() => navigator.usb.stacca(__chipEbc)); await x.finche(() => reg.eventi.some(e => e.parziale)); await aspetta(300);
  await x.page.evaluate(() => { __ebcFinto.stato = 'fermo'; allePinze(4.1); __ebcFinto.dalFrontale({aSet: 0.5, vStacco: 3}); }); await sposta(x, 10 * MIN); await aspetta(300);
  await ricollegaEbc(x); await x.finche(() => rete.righe.length, 3000);
  const s = await eventi(x, 'scarica'), adesso = await x.page.evaluate(() => ({aperta: ebc.sess.aperta, codice: ebc.sess.codice, mah: ebc.sess.mah, min: (Date.now() - ebc.sess.tInizio) / 60000}));
  vero(s.length === 1 && s[0].parziale && s[0].mah > 500, 'la prova vecchia resta una traccia coi suoi ' + s[0].mah + ' mAh');
  vero(adesso.aperta && adesso.codice === '' && vicino(adesso.mah, 83, 2) && vicino(adesso.min, 10, 0.5), 'quella nuova la segue, ma senza inventarsi la batteria: ' + JSON.stringify(adesso));
  vero((await righe(x, 'VES-01-C2')).map(r => r.tipo).join() === 'scarica (traccia)', 'adesso la traccia è definitiva e va nel foglio');
}];

CASI[10] = ['Scarica: si stacca una pinza', {}, async (x, vero) => {
  await inScarica(x, 'VES-01-C1'); await sposta(x, 40000); await aspetta(1500);
  await x.page.evaluate(() => { __ebcFinto.pinze = 'staccate'; }); await x.finche(() => reg.eventi.some(e => e.tipo === 'scarica'));
  const [s] = await eventi(x, 'scarica');
  vero(s && s.interrotta === 'colpo' && /volt spariti di colpo.*NON è completa/.test(s.motivo) && s.vFine > 3.5, 'non «stacco raggiunto» ma: «' + (s && s.motivo) + '»');
  vero(/interrotta/.test(await x.allarmi()) && /INTERROTTA/.test(await x.testo('ebcEsito')) && /\(interrotta\)/.test(await scheda(x, 'VES-01-C1')), 'allarme, e nella scheda «(interrotta)»');
}];

CASI[11] = ['Batteria grande senza sceglierla: oltre 10 Ah, salvata dopo', {}, async (x, vero) => {
  await x.collegaEbc(); await x.allePinze(20.5); await x.page.evaluate(() => { __ebcFinto.capMah = 26000; });
  await x.scrivi('ebcCella', ''); await x.scrivi('ebcSetA', 4); await x.scrivi('ebcSetV', '15'); await x.scrivi('ebcSetMin', 0);
  await x.scarica(); await aspetta(1500); await sposta(x, 160 * MIN); await aspetta(1000); await sposta(x, 15 * MIN); await aspetta(1000);
  const letti = Number(await x.testo('ebcMah')), veri = await conta(x);
  vero(veri > 11000 && vicino(letti, veri, 11), 'oltre 10 Ah l\'app legge ' + letti + ' mAh, l\'EBC ne ha contati ' + veri.toFixed(0));
  await x.page.click('#ebcFerma'); await x.finche(() => !ebc.sess.aperta);
  vero(!(await eventi(x, 'scarica')).length && await x.siVede('ebcSenza'), 'nessuna batteria scelta: non è nel registro, ma si può ancora salvare');
  await x.ricarica(); await x.vista('ebc');
  vero(await x.siVede('ebcSenza'), 'anche dopo aver chiuso l\'app');
  await x.scrivi('ebcCella', 'VES-01-C1'); await x.scrivi('ebcSetA', 0.1);
  vero(await x.page.evaluate(() => document.getElementById('ebcSetMin').value) === '0', '2,6 Ah a 0,1 A sono più di 999 minuti: nessun tempo massimo, invece di fermarsi prima dello stacco');
  await x.scrivi('ebcCella', 'VES-01-C1'); await x.page.click('#ebcSalva'); await aspetta(300);
  vero(!(await eventi(x, 'scarica')).length && /Non può essere VES-01-C1/.test(await x.testo('ebcSenzaTesto')), '20,5 V su una cella: rifiuta');
  await x.page.evaluate(async () => { await salvaBatteria({codice: 'MIL-01', tipo: 'pacco', sistema: 'MIL', pacco: 1, pos: 0, chimica: 'li-ion', serie: 5, capMah: 12000}); riempiEbcCella(); });
  await x.scrivi('ebcCella', 'MIL-01'); await x.page.click('#ebcSalva'); await x.finche(() => reg.eventi.some(e => e.tipo === 'scarica'));
  const [s] = await eventi(x, 'scarica');
  vero(s && s.codice === 'MIL-01' && vicino(s.mah, veri, 12) && !await x.siVede('ebcSenza'), 'scelta la batteria giusta: salvata, ' + (s && s.mah) + ' mAh');
}];

CASI[12] = ['Carica fatta coi tasti dell\'EBC', {prima: foglio}, async (x, vero) => {
  await x.collegaEbc(); await x.allePinze(4.15); await x.page.evaluate(() => { Object.assign(__ebcFinto, {capMah: 2000, mah: 900}); }); await x.scrivi('ebcCella', 'VES-01-C3'); await aspetta(400);
  await x.page.evaluate(() => __ebcFinto.dalFrontale({modo: 'CV', aSet: 1, vSet: 4.15, aFine: 0.1})); await aspetta(1500);
  vero(/CARICA in corso/.test(await x.testo('ebcStato')) && await x.testo('ebcMahL') === 'mAh entrati', 'l\'app vede una carica: «' + await x.testo('ebcStato') + '», «' + await x.testo('ebcMahL') + '»');
  for (let k = 0; k < 12; k++) { await sposta(x, 20 * MIN); await aspetta(150); if (await x.statoEbc() === 'finito') break; }
  await x.finche(() => reg.eventi.some(e => e.codice === 'VES-01-C3' && e.tipo !== 'nota'));
  const c = await eventi(x, 'carica', 'VES-01-C3'), s = await eventi(x, 'scarica'), veri = await conta(x);
  vero(!s.length && c.length === 1 && c[0].conEbc && vicino(c[0].mah, veri, 2) && c[0].vSet === 4.15 && c[0].fineA === 0.1 && /carica finita/.test(c[0].motivo), 'nel registro è una carica, non una scarica: ' + JSON.stringify(c.map(e => [e.tipo, e.mah, e.vSet, e.motivo])));
  vero(/Carica \(EBC-A20\)/.test(await scheda(x, 'VES-01-C3')), 'e la scheda dice «Carica (EBC-A20)»');
}];

CASI[13] = ['Il cavo sbagliato', {}, async (x, vero) => {
  await x.collegaKiprim(); await x.page.click('#btnDisc'); await x.finche(() => !app.aperto); await x.vista('ebc');
  await x.page.evaluate(() => { __scelte.push('ebc'); }); await x.page.click('#ebcConn');
  vero(await x.finche(() => ebc.aperto && ebc.ultimo, 9000), 'Kiprim scollegato ma col cavo attaccato: l\'app non prova il suo cavo, chiede quello dell\'EBC (' + await x.testo('ebcEsito') + ')');
  await x.page.click('#ebcDisc'); await x.finche(() => !ebc.aperto); await x.ricarica(); await x.vista('ebc');
  await x.page.evaluate(() => { __scelte.push('kiprim'); }); await x.page.click('#ebcConn'); await x.finche(() => !document.getElementById('ebcConn').disabled, 12000);
  vero(/Scegli un altro cavo/.test(await x.testo('ebcEsito')) && await x.siVede('ebcAltro'), 'scelto il cavo sbagliato: lo dice, e c\'è il tasto «Scegli un altro cavo»');
  await x.page.evaluate(() => { __scelte.push('ebc'); }); await x.page.click('#ebcAltro');
  vero(await x.finche(() => ebc.aperto && ebc.ultimo, 9000) && !await x.siVede('ebcAltro'), 'toccato quello e scelto l\'altro: collegato');
  await x.vista('ebc'); await x.page.evaluate(() => { __ebcFinto.pinze = 'staccate'; }); await x.finche(() => ebc.ultimo.v < 0.1); await x.scrivi('ebcCella', ''); await x.scrivi('ebcSetV', '5'); await x.page.click('#ebcAvvia');
  vero(/INVERTITE.*Telecomando \(Kiprim\)/.test(await x.testo('ebcEsito')) && /Telecomando \(Kiprim\)/.test(await x.testo('viste')), 'pinze a vuoto e nessuna batteria: ricorda qual è la scheda del Kiprim');
}];

CASI[14] = ['Foglio Google: quello che non arriva viene rimandato', {prima: foglio}, async (x, vero) => {
  const {page} = x;
  await aspetta(3500); await page.evaluate(() => { rete.giu = true; rete.righe = []; });
  const misura = (id, volt) => page.evaluate(async ([id, volt]) => { const e = {id, codice: 'VES-01-C1', t: Date.now(), tipo: 'misura', volt, quando: 'a riposo'}; await salvaEvento(e); await mandaGoogle([e]); }, [id, volt]);
  await misura('m1', 4.01); await misura('m2', 4.02);
  vero(/2 righe non sono ancora arrivate/.test(await x.testo('gCoda')) && await x.testo('regCoda') === await x.testo('gCoda'), 'senza internet: «' + await x.testo('gCoda') + '»');
  await page.evaluate(() => { rete.giu = false; window.dispatchEvent(new Event('online')); });
  vero(await x.finche(() => rete.righe.length === 2, 3000) && await x.finche(() => !document.getElementById('gCoda').textContent, 2000), 'torna internet: partono da sole, e la scritta va via');
  await page.evaluate(() => { rete.giu = true; }); await misura('m3', 4.03); await x.ricarica();                      // l'app si chiude con la riga ancora in attesa
  vero(await x.finche(() => rete.righe.some(r => r.id === 'm3'), 8000), 'app chiusa con una riga in attesa: parte alla riapertura');
  await page.evaluate(() => { rete.giu = true; }); await misura('m4', 4.04); await page.evaluate(() => { rete.giu = false; }); await misura('m5', 4.05);
  vero(await x.finche(() => rete.righe.some(r => r.id === 'm4') && rete.righe.some(r => r.id === 'm5'), 3000), 'un invio che riesce si porta dietro quelli rimasti');
  // un registro con voci vecchie mai arrivate (la 15.3 non le segnava)
  await page.evaluate(async () => {
    await salvaMolti([{id: 'v0', codice: 'VES-01-C1', t: 1000, tipo: 'nota', testo: 'prima del foglio'}, {id: 'v1', codice: 'VES-01-C1', t: 2000, tipo: 'nota', testo: 'arrivata', nelFoglio: true}, {id: 'v2', codice: 'VES-01-C1', t: 3000, tipo: 'nota', testo: 'persa per strada'}]);
    localStorage.removeItem('kiprim3.migr154');
  });
  await x.ricarica(); await x.finche(() => rete.righe.some(r => r.id === 'v2'), 8000);
  const id = await page.evaluate(() => rete.righe.map(r => r.id).join());
  vero(/v2/.test(id) && !/v0|v1/.test(id), 'passaggio alla 15.4: rimanda le voci perse per strada, non quelle di prima del foglio (' + id + ')');
}];

CASI[15] = ['Registro: scritto davvero, anche se il browser chiude la memoria', {}, async (x, vero) => {
  const {page} = x;
  await page.evaluate(async () => { (await dbP).close(); await salvaEvento({id: 'z1', codice: 'VES-01-C1', t: Date.now(), tipo: 'misura', volt: 4.1}); }).catch(() => {});
  await x.ricarica();
  vero(await page.evaluate(() => reg.eventi.some(e => e.id === 'z1')), 'memoria chiusa dal browser: la riapre e la misura c\'è ancora dopo il riavvio');
  await page.evaluate(async () => { const vera = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = () => { throw new DOMException('spazio finito', 'QuotaExceededError'); };
    await salvaEvento({id: 'z2', codice: 'VES-01-C1', t: Date.now(), tipo: 'misura', volt: 4.2}).catch(() => {}); IDBDatabase.prototype.transaction = vera; });
  vero(/NON riesce a scrivere/.test(await x.allarmi()), 'tablet pieno: lo dice forte invece di far finta di niente');
}];

CASI[16] = ['Registro: «Sposta…» e le cariche vecchie', {prima: foglio}, async (x, vero) => {
  const {page} = x;
  await page.evaluate(async () => {
    const curva = []; let q = 0;                               // come quella del 17/12: 100 minuti, di cui 15 non misurati
    for (let t = 0; t <= 6000; t += 25) if (t <= 2400 || t >= 3300) { curva.push([t, 4.0, 1]); }
    await salvaMolti([{id: 'k17', codice: 'VES-03-C3', t: Date.now() - 1e9, tInizio: Date.now() - 1e9 - 6e6, durataMs: 6e6, tipo: 'carica', vInizio: 3.88, vFine: 4.139, mah: 610.1, wh: 2.49, aSet: 1, vSet: 4.15, fineA: 0.1, ccMs: 1218000, cvMs: 3894000, bucoS: 0, motivo: 'corrente sotto 0.1 A per 20 s (fine carica)', nelFoglio: true, curva},
      {id: 'k17n', codice: 'VES-03-C3', t: Date.now() - 1e9 + 1000, tipo: 'nota', testo: 'cella tiepida', rif: 'k17', nelFoglio: true}]);
  });
  await x.ricarica();
  const t = await scheda(x, 'VES-03-C3');
  vero(/L'app non ha visto tutto: 15 min non misurati: mancano circa 25\d mAh/.test(t), 'una carica vecchia col buco: la scheda lo ricava dalla curva');
  await page.evaluate(() => [...document.querySelectorAll('#scheda button')].filter(b => b.textContent === 'Sposta…').pop().click());
  const opz = await page.evaluate(() => { const s = [...document.querySelectorAll('#scheda select')].find(s => [...s.options].some(o => o.value === 'VES-03-C2')); s.value = 'VES-03-C2'; s.dispatchEvent(new Event('change')); [...document.querySelectorAll('#scheda button')].find(b => b.textContent === 'Sposta qui' && !b.disabled).click(); return s.options[1].value; });
  vero(await x.finche(() => reg.eventi.find(e => e.id === 'k17').codice === 'VES-03-C2', 3000) && /^VES-03/.test(opz), '«Sposta…» mette la carica nella scheda giusta (e propone per prime le celle dello stesso pacco)');
  await aspetta(600); await x.ricarica();
  const r = await page.evaluate(() => ({nota: reg.eventi.find(e => e.id === 'k17n').codice, carica: reg.eventi.find(e => e.id === 'k17').codice, scritta: (reg.eventi.find(e => /Spostata qui/.test(e.testo || '')) || {}).testo}));
  vero(r.carica === 'VES-03-C2' && r.nota === 'VES-03-C2' && /da VES-03-C3.*610 mAh.*foglio Google la riga vecchia dice ancora VES-03-C3/.test(r.scritta || ''), 'con lei va la sua nota, e resta scritto da dove arriva: «' + r.scritta + '»');
}];

CASI[17] = ['In testata c\'è l\'apparecchio che si sta usando', {}, async (x, vero) => {
  const {page} = x, testata = () => page.evaluate(() => [...document.querySelectorAll('.testata .badge')].filter(b => !b.hidden).map(b => b.textContent).join(' | '));
  const prima = await testata(); await x.vista('ebc'); const a = await testata(); await x.collegaEbc(); const b = await testata();
  vero(prima === 'Kiprim: non collegato' && a === 'EBC: non collegato' && b === 'EBC: collegato', 'scheda del Kiprim «' + prima + '»; scheda dell\'EBC «' + a + '», poi «' + b + '»: del Kiprim non si parla');
  await x.vista('reg'); const r = await testata(); await x.vista('tele'); const k = await testata();
  vero(r === 'EBC: collegato' && k === 'EBC: collegato | Kiprim: non collegato', 'nel registro «' + r + '», tornando alla scheda del Kiprim «' + k + '»');
  await x.collegaKiprim(); await x.finche(() => document.getElementById('state').textContent === 'Kiprim: collegato'); await x.vista('ebc'); vero(await testata() === 'EBC: collegato | Kiprim: collegato', 'attaccati tutti e due: «' + await testata() + '»');
  await page.evaluate(() => navigator.usb.stacca(__chip)); await x.finche(() => !app.aperto); await aspetta(700);
  vero(await testata() === 'EBC: collegato' && !(await x.allarmi()) && /era spenta/.test(await x.testo('esito')), 'tolto il cavo del Kiprim a uscita spenta: nessun allarme, la scritta sparisce');
  await page.evaluate(() => navigator.usb.riattacca(__chip)); await x.collegaKiprim(); await x.imposta(5, 0.5); await x.accendi(); await x.vista('ebc');
  await page.evaluate(() => navigator.usb.stacca(__chip)); await x.finche(() => !app.aperto); await aspetta(700);
  vero(await testata() === 'EBC: collegato | Kiprim: cavo staccato' && /ANCORA ACCESA/.test(await x.allarmi()), 'a uscita accesa invece l\'allarme c\'è, e la scritta resta in ogni scheda');
  await page.evaluate(() => { __ebcFinto.muto = true; }); const zitto = await x.finche(() => document.getElementById('stateE').textContent === 'EBC: non risponde', 8000);
  await page.evaluate(() => { __ebcFinto.muto = false; }); vero(zitto && await x.finche(() => document.getElementById('stateE').textContent === 'EBC: collegato', 3000), 'EBC che tace: «non risponde», e quando riprende torna «collegato»');
  await page.click('#ebcDisc'); await x.finche(() => !ebc.aperto); vero(/^EBC: non collegato/.test(await testata()), 'scollegato l\'EBC: «' + await testata() + '»');
}];

CASI[18] = ['SPEGNI mandato, ma l\'apparecchio non risponde', {}, async (x, vero) => {
  const {page} = x;
  await inCarica(x, 'VES-01-C3'); await aspetta(4000); await sposta(x, 70000); await aspetta(3000);
  await page.evaluate(() => { __finto.guasto.muto = true; }); await page.click('#btnSpegni');
  vero(await x.finche(() => app.allarmi.has('spegni'), 30000), 'lo spegnimento arriva ma la risposta no: dopo i tentativi, allarme');
  await page.evaluate(() => { __finto.guasto.muto = false; });
  vero(await x.finche(() => app.uscitaVista === false && !app.allarmi.has('spegni'), 9000), 'quando risponde di nuovo l\'uscita è spenta: l\'allarme va via da solo');
  await x.finche(() => reg.eventi.some(e => e.tipo === 'carica')); let [c] = await eventi(x, 'carica');
  vero(c && /col tasto SPEGNI \(l'ho potuto verificare solo dopo\)/.test(c.motivo), 'nel registro il motivo è quello vero: «' + (c && c.motivo) + '»');
  await x.accendi(); await aspetta(4000); await sposta(x, 70000); await aspetta(3000);
  await page.evaluate(() => { const vera = __finto._rispondi; __finto._rispondi = c => c === 'output 0' ? null : vera(c); __finto.guasto.muto = true; }); await page.click('#btnSpegni'); await x.finche(() => app.allarmi.has('spegni'), 30000);
  await page.evaluate(() => { __finto.guasto.muto = false; }); await x.finche(() => app.uscitaVista === true && !app.linea.persa, 9000); await aspetta(2500);
  vero(await x.acceso() && await page.evaluate(() => app.allarmi.has('spegni')), 'comando perso, uscita ancora accesa: l\'allarme resta');
  await page.evaluate(() => { __finto.acceso = false; });
  vero(await x.finche(() => app.uscitaVista === false && !app.allarmi.has('spegni'), 5000), 'spenta dal frontale come dice l\'allarme: va via');
  await x.finche(() => reg.eventi.filter(e => e.tipo === 'carica').length === 2); c = (await eventi(x, 'carica')).sort((a, b) => a.t - b.t).pop();
  vero(/dal frontale/.test(c.motivo), 'e il motivo non dà il merito al tasto SPEGNI: «' + c.motivo + '»');
}];

(async () => {
  const chiesti = process.argv.slice(2).map(Number), elenco = Object.keys(CASI).map(Number).filter(n => !chiesti.length || chiesti.includes(n));
  let ok = 0, ko = 0;
  const uno = async n => {
    const [nome, opz, fai] = CASI[n], righe = []; let x = null, male = 0;
    const vero = (c, t) => { if (c) ok++; else { ko++; male++; } righe.push((c ? '  ok   ' : '  NO   ') + t); };
    try { x = await apri(opz); await fai(x, vero); } catch (e) { vero(false, 'la prova si è fermata: ' + String(e && e.message || e).split('\n').slice(0, 3).join(' ')); }
    if (x) { if (x.errori.length) vero(false, 'errori nella pagina: ' + x.errori.join(' | ')); await x.browser.close(); }
    console.log(n + '. ' + nome + (male ? '   <<< ' + male + ' NON VANNO' : '') + '\n' + righe.join('\n'));
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (elenco.length) await uno(elenco.shift()); }));
  console.log('\n' + ok + ' passate, ' + ko + ' fallite');
  process.exit(ko ? 1 : 0);
})();
