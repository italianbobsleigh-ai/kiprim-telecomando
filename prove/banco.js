/* Banco di prova: apre la pagina VERA (index.html) in Chromium, con un finto Kiprim e un finto EBC-A20 attaccati allo stesso
   finto USB, come sul tablet. Il tempo è quello vero, se la prova non sposta l'orologio.
   Lo usano prove-sicurezza.js, prove-regole.js, prove-a-caso.js e prove-conti.js.

   Dentro la pagina (page.evaluate) si trovano:
     __finto, __ebcFinto         i due apparecchi finti (stati, valori, guasti, comandi ricevuti)
     __chip, __chipEbc           i loro chip CH340;  navigator.usb.stacca(__chipEbc) = cavo strappato
     __scelte.push('kiprim')     cosa sceglie la persona nella finestra USB ('kiprim' oppure 'ebc')
     batteria({emf, r})          attacca al Kiprim una batteria (volt a vuoto e resistenza interna) al posto della resistenza
     allePinze(v)                attacca all'EBC una batteria che a vuoto ha v volt
     segna(); comandiK()         i comandi arrivati al Kiprim da segna() in poi, solo quelli che cambiano qualcosa
     sposta(ms)                  l'orologio salta avanti: è il tablet che ha dormito. Gli apparecchi intanto hanno lavorato
     corri(k)                    l'orologio va k volte più veloce (con k fino a 8 fra due misure del Kiprim passano meno di 10 secondi)
     app, sess, reg, ebc         lo stato vero della pagina */
const fs = require('fs'), path = require('path'), http = require('http');
const {chromium} = require('playwright');
const aspetta = ms => new Promise(r => setTimeout(r, ms));

/* La pagina arriva da un indirizzo (http://127.0.0.1), come sul tablet, e non da un file: con le pagine aperte come file, a computer carico,
   ogni tanto Chromium perde la memoria (localStorage) quando la pagina si ricarica, e sembra un difetto dell'app. */
let casa = null, quante = 0;
const pagine = new Map(), TIPI = {'.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript'};
function servi(repo, html) {
  casa = casa || new Promise(pronta => {
    const s = http.createServer((q, r) => {
      const [, n, file] = /^\/(\d+)\/([^?]*)/.exec(q.url) || [], p = pagine.get(n), dove = p && file && path.join(p.repo, path.normalize('/' + decodeURIComponent(file)));
      if (p && !file) { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(p.html); }
      else if (dove && fs.existsSync(dove) && fs.statSync(dove).isFile()) { r.setHeader('content-type', TIPI[path.extname(dove)] || 'application/octet-stream'); r.end(fs.readFileSync(dove)); }
      else { r.statusCode = 404; r.end(); }
    }).listen(0, '127.0.0.1', () => { s.unref(); pronta(s.address().port); });
  });
  const n = String(++quante);
  pagine.set(n, {repo: path.resolve(repo), html});
  return casa.then(porta => 'http://127.0.0.1:' + porta + '/' + n + '/');
}

function monta(repo) {
  let p = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  const leggi = n => fs.readFileSync(path.join(__dirname, n), 'utf8');
  // il finto EBC parla la lingua vera: la prendo dalla pagina, con un altro nome
  const lingua = p.slice(p.indexOf('const EBC = {'), p.indexOf('/* ---------------- da qui in giù')).replace(/\bEBC\b/g, 'EBCP').replace(/\bLettoreEbc\b/g, 'LettoreEbcP');
  const i = p.indexOf('<script>');
  p = p.slice(0, i) + '<script>\n' + lingua + leggi('finto-alimentatore.js') + leggi('finto-usb.js') + leggi('finto-ebc.js') + '(' + attrezzi + ')();\n</script>\n' + p.slice(i);
  return servi(repo, p);                                                                        // caratteri e icone restano quelli del repository
}

// Gira dentro la pagina, prima del programma.
function attrezzi() {
  // L'orologio e gli apparecchi di prima, se la pagina è stata chiusa e riaperta con x.riapri()
  const seme = JSON.parse(sessionStorage.getItem('banco') || 'null'), orologio = Date.now.bind(Date);
  sessionStorage.removeItem('banco');
  let piu = seme ? seme.piu : 0, k = 1, da = orologio();
  Date.now = () => Math.round(da + (orologio() - da) * k + piu);
  window.sposta = ms => { piu += ms; };
  window.corri = n => { const ora = Date.now(); da = orologio(); piu = ora - da; k = n; };
  window.chiudi = ms => {
    corri(1);
    const {v, i, acceso} = window.__finto, e = Object.assign({}, window.__ebcFinto);
    ['onDati', 'giro', 'ricevuti', 'firmwareFino'].forEach(x => { delete e[x]; });
    sessionStorage.setItem('banco', JSON.stringify({piu: piu + ms, finto: {v, i, acceso}, pila: window.__pila, ebc: e}));
  };
  window.batteria = o => {
    const f = window.__finto, b = window.__pila = Object.assign({emf: 3.70, r: 0.12}, o);
    const misura = () => {                                          // con uscita spenta il Kiprim legge 0 V
      if (!f.acceso) return {v: 0, a: 0};
      const a = Math.min(f.i, Math.max(0, (f.v - b.emf) / b.r));
      return {v: b.emf + a * b.r, a};
    };
    f._rispondi = c => c === 'measure:voltage?' ? misura().v.toFixed(3) : c === 'measure:current?' ? misura().a.toFixed(3) : FintoAlimentatore.prototype._rispondi.call(f, c);
  };
  window.allePinze = v => Object.assign(window.__ebcFinto, {vPieno: v, vVuoto: v * 0.7, capMah: 2600, rInt: v > 6 ? 0.4 : 0.05, mah: 0, stato: 'fermo', pinze: 'giuste', mahPartenza: 0, modo: 'CC'});
  let daQui = 0;
  window.segna = () => { daQui = window.__finto.ricevuti.length; };
  if (seme) { Object.assign(window.__finto, seme.finto); Object.assign(window.__ebcFinto, seme.ebc); if (seme.pila) window.batteria(seme.pila); }
  window.comandiK = () => window.__finto.ricevuti.slice(daQui).map(x => x.cmd).filter(c => /^(output [01]|(voltage|current) [\d.]+)$/.test(c));
}

async function apri(opz = {}) {
  const indirizzo = await monta(opz.repo || process.env.REPO || path.join(__dirname, '..'));   // REPO=<cartella> prova un'altra pagina
  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: {width: opz.larghezza || 1205, height: opz.altezza || 700}, deviceScaleFactor: opz.dpr || 1, hasTouch: true, locale: 'it-IT', timezoneId: 'Europe/Rome'});
  const page = await ctx.newPage(), errori = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errori.push(e.message));
  if (opz.prima) await page.addInitScript(opz.prima);
  const pronta = async () => {
    await page.waitForFunction(() => typeof reg !== 'undefined' && reg.pronto);
    await page.evaluate(() => { const v = document.getElementById('via'); v.value = 'usb'; v.dispatchEvent(new Event('change')); });
  };
  await page.goto(indirizzo); await pronta();

  const x = {browser, page, errori, aspetta};
  x.finche = (f, ms = 5000, arg) => page.waitForFunction(f, arg, {timeout: ms}).then(() => true, () => false);
  x.testo = id => page.evaluate(i => document.getElementById(i).textContent, id);
  x.siVede = id => page.evaluate(i => !document.getElementById(i).closest('[hidden]'), id);
  x.vista = v => page.click('#viste button[data-v=' + v + ']');
  x.allarmi = () => page.evaluate(() => [...app.allarmi.values()].join(' '));
  x.ricarica = async () => { await page.reload(); await pronta(); };                             // la pagina riparte con la memoria del tablet intatta
  x.riapri = async (ms = 0) => { await page.evaluate(ms => chiudi(ms), ms); await x.ricarica(); };       // l'app resta chiusa per ms, gli apparecchi vanno avanti
  x.scrivi = (id, v) => page.evaluate(([id, v]) => {                                            // come una persona: scrive e poi esce dal campo
    const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = v; else e.value = v;
    e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true}));
  }, [id, v]);
  // --- Kiprim
  x.collegaKiprim = async () => {
    await x.vista('tele'); await page.evaluate(() => { __scelte.push('kiprim'); }); await page.click('#btnConn');
    await page.waitForFunction(() => app.aperto && (app.uscitaVista === true || app.uscitaVista === false));
  };
  x.imposta = async (v, a) => {
    await x.vista('tele'); await x.scrivi('setV', v); await x.scrivi('setA', a); await page.click('#btnApply');
    return x.finche(([v, a]) => __finto.v === v && __finto.i === a && !app.applicoIo && document.getElementById('notaSporchi').hidden, 5000, [v, a]);
  };
  x.chiediAccendi = async () => { await x.vista('tele'); await page.click('#btnAccendi'); return x.finche(() => !document.getElementById('confAccendi').hidden, 3000); };
  x.accendi = async () => { if (!await x.chiediAccendi()) return false; await page.click('#btnAccSi'); return x.finche(() => app.uscitaVista === true, 4000); };
  x.spegni = async () => { await page.click('#btnSpegni'); return x.finche(() => app.uscitaVista === false, 4000); };
  x.acceso = () => page.evaluate(() => __finto.acceso);
  // --- EBC
  x.collegaEbc = async () => {
    await x.vista('ebc'); await page.evaluate(() => { __scelte.push('ebc'); }); await page.click('#ebcConn');
    await page.waitForFunction(() => ebc.aperto && ebc.ultimo && !ebc.ultimo.firmware);
  };
  x.allePinze = async v => { await page.evaluate(v => allePinze(v), v); await x.finche(v => Math.abs(ebc.ultimo.v - v) < 0.02 && ebc.ultimo.stato !== 'attivo', 3000, v); };
  x.chiediScarica = async () => { await x.vista('ebc'); await page.click('#ebcAvvia'); return x.siVede('ebcConf'); };
  x.scarica = async () => { if (!await x.chiediScarica()) return false; await page.click('#ebcSi'); return x.finche(() => ebcAttivo(), 4000); };
  x.statoEbc = () => page.evaluate(() => __ebcFinto.stato);
  return x;
}
module.exports = {apri, monta, aspetta};
