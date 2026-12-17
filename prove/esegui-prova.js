/* Apre una pagina di prova in Chrome col tempo vero e stampa i risultati.
   Uso: node esegui-prova.js /tmp/prova.html
   Serve per la prova del registro: la memoria grande del browser (IndexedDB) non va d'accordo col tempo accelerato. */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const errori = [];
  p.on('pageerror', e => errori.push('ERRORE DI PAGINA: ' + e.message));
  await p.goto('file://' + require('path').resolve(process.argv[2]));
  try { await p.waitForSelector('#RISULTATI', {state: 'attached', timeout: +(process.env.ATTESA || 480000)}); }
  catch (e) { console.log('TEMPO SCADUTO. Fin qui:\n' + (await p.evaluate(() => (window.__out || []).join('\n')))); await b.close(); return; }
  console.log(await p.textContent('#RISULTATI'));
  const e2 = await p.$$eval('.ERRPAGINA', x => x.map(y => y.textContent));
  [...errori, ...e2].forEach(x => console.log(x));
  await b.close();
})();
