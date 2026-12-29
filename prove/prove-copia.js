/* La copia sul tablet (sw.js): la pagina si apre senza internet e con una rete che non risponde, e la versione nuova arriva appena può.
   Uso:  node prove-copia.js        (REPO=<cartella> prova un'altra pagina; dieci secondi circa) */
const http = require('http'), fs = require('fs'), path = require('path');
const {chromium} = require('playwright');
const repo = path.resolve(process.env.REPO || path.join(__dirname, '..'));
const TIPI = {'.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};
let ok = 0, ko = 0;
const vero = (c, t) => { if (c) ok++; else ko++; console.log((c ? '  ok   ' : '  NO   ') + t); };

(async () => {
  let ritardo = 0, versione = 'UNO', chieste = 0;
  const server = http.createServer((q, r) => {
    chieste++;
    const f = path.join(repo, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
    setTimeout(() => {
      if (!fs.existsSync(f)) { r.writeHead(404); return r.end('non c\'è'); }
      let b = fs.readFileSync(f);
      if (f.endsWith('index.html')) b = Buffer.from(b.toString('utf8').replace(/Versione [\d.]+/, 'Versione ' + versione));
      r.writeHead(200, {'content-type': TIPI[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store'}); r.end(b);
    }, ritardo);
  });
  await new Promise(p => server.listen(0, '127.0.0.1', p));
  const url = 'http://127.0.0.1:' + server.address().port + '/', browser = await chromium.launch(), ctx = await browser.newContext(), page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const apre = async () => { const t = Date.now(); await page.goto(url, {waitUntil: 'commit'}); await page.waitForFunction(() => /Versione/.test(document.querySelector('.sub') && document.querySelector('.sub').textContent)); return [await page.textContent('.sub'), Date.now() - t]; };
  try {
    await apre();
    await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });      // la pagina lo fa da sola solo su https
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    versione = 'DUE';
    let [v, ms] = await apre();
    vero(v === 'Versione DUE' && ms < 2500, 'rete buona: si apre subito la versione nuova (' + v + ', ' + ms + ' ms)');
    versione = 'TRE'; ritardo = 8000;
    [v, ms] = await apre();
    vero(v === 'Versione DUE' && ms > 2500 && ms < 5500, 'rete che non risponde: dopo 3 secondi si apre la copia (' + v + ', ' + ms + ' ms)');
    await new Promise(p => setTimeout(p, 6500)); ritardo = 0; const c = await page.evaluate(async () => { const r = await caches.match('/'); return (await r.text()).match(/Versione (\w+)/)[1]; });
    vero(c === 'TRE', 'intanto la versione nuova si è scaricata: è pronta per la volta dopo (' + c + ')');
    vero(await page.evaluate(() => fetch('non-esiste.png').then(r => r.status)) === 404, 'un file che non esiste resta un errore, non diventa la pagina');
    await new Promise(p => { server.closeAllConnections(); server.close(p); });
    [v, ms] = await apre();
    vero(v === 'Versione TRE' && ms < 2500, 'senza rete: si apre la copia, subito (' + v + ', ' + ms + ' ms)');
  } catch (e) { vero(false, 'la prova si è fermata: ' + String(e.message).split('\n')[0]); }
  await browser.close(); server.close();
  console.log('\n' + ok + ' passate, ' + ko + ' fallite');
  process.exit(ko ? 1 : 0);
})();
