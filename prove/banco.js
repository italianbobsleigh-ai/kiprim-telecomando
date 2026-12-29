/* Banco di prova: apre la pagina VERA (index.html) in Chromium, con un finto Kiprim e un finto EBC-A20 attaccati allo stesso
   finto USB, come sul tablet. Il tempo è quello vero. Lo usano prove-sicurezza.js e prove-regole.js.

   Dentro la pagina (page.evaluate) si trovano:
     __finto, __ebcFinto         i due apparecchi finti (stati, valori, guasti, comandi ricevuti)
     __chip, __chipEbc           i loro chip CH340;  navigator.usb.stacca(__chipEbc) = cavo strappato
     __scelte.push('kiprim')     cosa sceglie la persona nella finestra USB ('kiprim' oppure 'ebc')
     batteria({emf, r})          attacca al Kiprim una batteria (volt a vuoto e resistenza interna) al posto della resistenza
     allePinze(v)                attacca all'EBC una batteria che a vuoto ha v volt
     segna(); comandiK()         i comandi arrivati al Kiprim da segna() in poi, solo quelli che cambiano qualcosa
     app, sess, reg, ebc         lo stato vero della pagina */
const fs = require('fs'), os = require('os'), path = require('path');
const {chromium} = require('playwright');
const aspetta = ms => new Promise(r => setTimeout(r, ms));

function monta(repo) {
  let p = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  const leggi = n => fs.readFileSync(path.join(__dirname, n), 'utf8');
  // il finto EBC parla la lingua vera: la prendo dalla pagina, con un altro nome
  const lingua = p.slice(p.indexOf('const EBC = {'), p.indexOf('/* ---------------- da qui in giù')).replace(/\bEBC\b/g, 'EBCP').replace(/\bLettoreEbc\b/g, 'LettoreEbcP');
  const i = p.indexOf('<script>');
  p = p.slice(0, i) + '<script>\n' + lingua + leggi('finto-alimentatore.js') + leggi('finto-usb.js') + leggi('finto-ebc.js') + '(' + attrezzi + ')();\n</script>\n' + p.slice(i);
  p = p.replace('<head>', '<head><base href="file://' + path.resolve(repo) + '/">');            // caratteri e icone restano quelli del repository
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'banco-')), 'banco.html');
  fs.writeFileSync(f, p);
  return f;
}

// Gira dentro la pagina, prima del programma.
function attrezzi() {
  window.batteria = o => {
    const f = window.__finto, b = Object.assign({emf: 3.70, r: 0.12}, o);
    const misura = () => {                                          // con uscita spenta il Kiprim legge 0 V
      if (!f.acceso) return {v: 0, a: 0};
      const a = Math.min(f.i, Math.max(0, (f.v - b.emf) / b.r));
      return {v: b.emf + a * b.r, a};
    };
    f._rispondi = c => c === 'measure:voltage?' ? misura().v.toFixed(3) : c === 'measure:current?' ? misura().a.toFixed(3) : FintoAlimentatore.prototype._rispondi.call(f, c);
  };
  window.allePinze = v => Object.assign(window.__ebcFinto, {vPieno: v, vVuoto: v * 0.7, capMah: 2600, rInt: v > 6 ? 0.4 : 0.05, mah: 0, stato: 'fermo', pinze: 'giuste'});
  let daQui = 0;
  window.segna = () => { daQui = window.__finto.ricevuti.length; };
  window.comandiK = () => window.__finto.ricevuti.slice(daQui).map(x => x.cmd).filter(c => /^(output [01]|(voltage|current) [\d.]+)$/.test(c));
}

async function apri(opz = {}) {
  const file = monta(opz.repo || process.env.REPO || path.join(__dirname, '..'));            // REPO=<cartella> prova un'altra pagina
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
  await page.goto('file://' + file); await pronta();

  const x = {browser, page, errori, aspetta};
  x.finche = (f, ms = 5000, arg) => page.waitForFunction(f, arg, {timeout: ms}).then(() => true, () => false);
  x.testo = id => page.evaluate(i => document.getElementById(i).textContent, id);
  x.siVede = id => page.evaluate(i => !document.getElementById(i).closest('[hidden]'), id);
  x.vista = v => page.click('#viste button[data-v=' + v + ']');
  x.allarmi = () => page.evaluate(() => [...app.allarmi.values()].join(' '));
  x.ricarica = async () => { await page.reload(); await pronta(); };                             // la pagina riparte con la memoria del tablet intatta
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
