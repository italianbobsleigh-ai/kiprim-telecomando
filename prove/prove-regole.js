/* Undici regole che le altre prove non toccavano: ognuna, tolta apposta dal programma, passava inosservata.
   Uso:  node prove-regole.js      (meno di un minuto) */
const {apri, aspetta} = require('./banco.js');
let ok = 0, ko = 0; const vero = (c, t) => { c ? ok++ : ko++; console.log((c ? '  ok   ' : '  NO   ') + t); };
(async () => {
  const x = await apri(), {page} = x;
  try {
    // --- il cuore: fine carica e corrente massima
    const c = await page.evaluate(() => {
      const L = {minuti: 0, mah: 0, aMax: 0, aMin: 0.1, sottoMs: 20000, graziaMs: 60000, bucoMaxMs: 10000, ciecoMs: 10000, armato: true};
      const s = nuovaSessione(); let t = 1e6, spento = 0;
      const giro = (a, n) => { for (let i = 0; i < n; i++) { t += 1000; if (passo(s, {v: 4.1, a, acceso: true}, t, L).some(x => x.tipo === 'spegni')) spento++; } };
      giro(1, 90); giro(0.05, 1); giro(0.5, 40); giro(0.05, 1);
      const calo = spento; giro(0.05, 25);
      const s2 = nuovaSessione(), L2 = {...L, aMin: 0, aMax: 1}; passo(s2, {v: 4, a: 0.5, acceso: true}, 1000, L2);
      return {calo, fine: spento, sopra: passo(s2, {v: 4, a: 1.2, acceso: true}, 2000, L2).some(x => x.tipo === 'spegni')};
    });
    vero(c.calo === 0 && c.fine > 0, 'fine carica: due cali di un secondo lontani fra loro non spengono, venti secondi di fila sì');
    vero(c.sopra, '«se supera 1 A»: a 1,2 A spegne subito');
    const mah = await page.evaluate(() => { const l = [], t0 = Date.now() - 200000; for (let i = 0; i < 100; i++) l.push({t: t0 + i * 1000, v: 4, a: i < 5 ? 0 : 1, acceso: i >= 5, mah: 500 + Math.max(0, i - 5) * 0.28, wh: 2, modo: 'CC'}); return riassumiCarica('prova', l, 0).mah; });
    vero(mah < 30, 'seconda carica senza azzerare i contatori: nel registro vanno solo i suoi mAh (' + mah + ')');

    // --- il Kiprim: ordine dei comandi e limiti
    await x.collegaKiprim();
    const ordine = async (v, a) => { await page.evaluate(() => segna()); await x.imposta(v, a); return (await page.evaluate(() => comandiK())).map(c => c.split(' ')[0]).join(', '); };
    vero(await ordine(12, 1) === 'current, voltage' && await ordine(4, 2) === 'voltage, current', '«Applica»: se la tensione sale prima la corrente, se scende prima la tensione');
    await x.scrivi('cellaSel', 'VES-01-C1'); await x.imposta(4.22, 1); vero(!await x.chiediAccendi() && /litio/.test(await x.testo('esito')), 'cella al litio a 4,22 V: rifiutata');
    await x.scrivi('cellaSel', 'VES-01'); await x.imposta(17.5, 1); vero(!await x.chiediAccendi() && /16\.80/.test(await x.testo('esito')), 'pacco 4S a 17,5 V: rifiutato (massimo 16,80)');

    // --- le pinze
    const pinze = async (v, a) => {
      await page.evaluate(() => batteria({emf: 3.6})); await x.scrivi('cellaSel', 'VES-01-C1'); await x.imposta(4.15, 1); await x.accendi();
      await page.evaluate(([v, a]) => { const o = __finto._rispondi; __finto._rispondi = c => !__finto.acceso ? o(c) : c === 'measure:voltage?' ? v : c === 'measure:current?' ? a : o(c); }, [v, a]);
      await x.finche(() => !__finto.acceso, 6000); await aspetta(200);
      return {spenta: !await x.acceso(), msg: await x.testo('protMsg')};
    };
    const basse = await pinze('2.000', '1.000'); vero(basse.spenta && /2\.5 V/.test(basse.msg), 'cella al litio a 2,0 V con 1 A che passa: spegne');
    const girate = await pinze('-1.200', '1.000'); vero(girate.spenta && /NEGATIVA/.test(girate.msg), 'tensione negativa: spegne e dice che le pinze sono invertite');

    // --- l'EBC
    await x.collegaEbc(); await x.allePinze(16.6); await x.scrivi('ebcCella', 'VES-01');
    await x.scrivi('ebcSetV', '5'); vero(!await x.chiediScarica() && /sotto 10\.00/.test(await x.testo('ebcEsito')), 'pacco 4S con stacco a 5 V: rifiutato (minimo 10 V)');
    await x.scrivi('ebcSetV', '13.6'); await x.scrivi('ebcSetA', '6'); vero(!await x.chiediScarica() && /85/.test(await x.testo('ebcEsito')), '16,6 V per 6 A sono 100 W: rifiutato (massimo 85)');
    await x.allePinze(4.18); await x.scrivi('ebcCella', 'VES-01-C1'); await x.scrivi('cellaSel', 'VES-01-C2'); await x.scrivi('ebcSetA', '1'); await x.scarica();
    await page.evaluate(() => { batteria({emf: 3.6}); __finto.v = 4.1; __finto.acceso = true; });
    vero(await x.finche(() => __ebcFinto.stato === 'fermo', 6000), 'Kiprim acceso dal frontale sullo stesso pacco: l\'EBC si ferma');
    if (x.errori.length) vero(false, 'errori nella pagina: ' + x.errori.join(' | '));
  } catch (e) { vero(false, 'la prova si è fermata: ' + String(e.message).split('\n').slice(0, 2).join(' ')); }
  await x.browser.close();
  console.log('\n' + ok + ' passate, ' + ko + ' fallite'); process.exit(ko ? 1 : 0);
})();
