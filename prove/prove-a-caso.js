/* Tocchi a caso: per 40 secondi una mano distratta carica, scarica, gira manopole, cambia batteria e preme SPEGNI nei momenti peggiori.
   Intanto un controllo guarda i due apparecchi finti ogni 100 ms e segna ogni regola di sicurezza che si rompe.
     node prove/prove-a-caso.js          otto giri insieme (semi da 1 a 8); quelli multipli di 4 anche con i guasti di linea
     node prove/prove-a-caso.js 9 16     solo i semi da 9 a 16
   Stesso seme = stessi gesti nello stesso ordine; i tempi possono cambiare di poco. GESTI=1 li elenca tutti; REPO=<cartella> prova un'altra index.html. */
const {apri} = require('./banco.js');
const DA = +process.argv[2] || 1, A = +process.argv[3] || (process.argv[2] ? DA : 8), SECONDI = +process.env.SECONDI || 40;

// Gira tutta dentro la pagina.
async function mano({seme, guasti, secondi}) {
  let s = seme * 7919 + 13;
  const caso = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, uno = a => a[Math.floor(caso() * a.length)], forse = p => caso() < p;
  const $ = id => document.getElementById(id), dorme = ms => new Promise(r => setTimeout(r, ms));
  const attendi = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms && !f()) await dorme(25); return !!f(); };
  const t0 = Date.now(), ora = () => ((Date.now() - t0) / 1000).toFixed(1), gesti = [], guai = [], conto = {accese: 0, scariche: 0, disturbi: 0};
  const segna = t => gesti.push(ora() + ' ' + t);
  const guaio = t => { if (guai.length < 5) guai.push(ora() + ' s: ' + t + '\n        prima: ' + gesti.slice(-7).join(' · ')); };
  const scrivi = (id, v) => { const e = $(id); e.value = v; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, {bubbles: true})); segna(id + '=' + v); };
  const premi = id => { const b = $(id); if (b.disabled || b.closest('[hidden]')) return false; b.click(); segna(id); return true; };
  const vista = v => document.querySelector('#viste button[data-v=' + v + ']').click();
  const K = __finto, E = __ebcFinto;

  // ---- le regole: quanto può durare al massimo una situazione pericolosa (con i guasti di linea si concede di più)
  let tConferma = 0, tSpegni = 0, tAvvia = 0, tFerma = 0;
  const T = guasti ? 2.2 : 1, da = {};
  const dura = (nome, vero, ms, testo) => { if (!vero) { delete da[nome]; return; } da[nome] = da[nome] || Date.now(); if (Date.now() - da[nome] > ms * T) { guaio(testo()); da[nome] = Infinity; } };
  const manda = K.scrivi.bind(K);
  K.scrivi = b => {
    if (new TextDecoder().decode(b).trim() === 'output 1') {
      conto.accese++;
      if (!tConferma || Date.now() - tConferma > 6000) guaio('«output 1» senza conferma'); else if (tSpegni > tConferma) guaio('«output 1» partito dopo SPEGNI');
    }
    return manda(b);
  };
  $('btnAccSi').addEventListener('click', () => { tConferma = Date.now(); }, true);
  $('btnSpegni').addEventListener('click', () => { tSpegni = Date.now(); }, true);
  $('ebcSi').addEventListener('click', () => { tAvvia = Date.now(); }, true);
  $('ebcFerma').addEventListener('click', () => { tFerma = Date.now(); }, true);
  let tTastoK = 0, tTastoE = 0;                                     // ultima accensione dal frontale: dopo quella SPEGNI/FERMA non c'entrano più
  const occhio = setInterval(() => {
    const sentoK = app.aperto && app.linea && !app.linea.persa && !K.guasto.muto, sentoE = ebc.aperto && !E.muto;
    const b = sentoK ? reg.batterie.get($('cellaSel').value) : null, t = b ? tipoDi(b) : null, n = t ? serieDi(b) : 0;
    dura('volt', K.acceso && n && K.v > t.max * n + 0.01, 3600, () => 'Kiprim acceso a ' + K.v + ' V su ' + b.codice);
    dura('ampere', K.acceso && t && ampereMax(b) && K.i > ampereMax(b) * 1.03, 3600, () => 'Kiprim acceso con limite ' + K.i + ' A su ' + b.codice);
    dura('guasta', K.acceso && b && bloccoGuasta(b), 3600, () => 'Kiprim acceso sulla batteria guasta ' + b.codice);
    dura('spegni', sentoK && K.acceso && tSpegni > Math.max(tConferma, tTastoK), 3000, () => 'premuto SPEGNI, uscita ancora accesa');
    dura('scrittaK', sentoK && K.acceso && app.uscitaVista === false, 2700, () => 'uscita accesa e la pagina dice spenta');
    const g = E.stato === 'attivo', c = sentoE && ebc.sess && ebc.sess.aperta ? reg.batterie.get(ebc.sess.codice) : null, q = c ? tipoDi(c) : null, m = q ? serieDi(c) : 0;
    // subito dopo l'avvio l'app aspetta fino a 3 secondi che l'EBC ripeta lo stacco appena mandato: il conto parte da lì
    dura('stacco', g && m && E.vStacco < q.min * m - 0.01 && Date.now() - tAvvia > 3000, 2700, () => 'EBC scarica ' + c.codice + ' con stacco a ' + E.vStacco + ' V');
    dura('altra', g && m && E.vVuota() > (q.max + 0.12) * m, 2700, () => 'EBC scarica ' + c.codice + ' ma alle pinze ci sono ' + E.vVuota().toFixed(2) + ' V');
    dura('ferma', sentoE && g && tFerma > Math.max(tTastoE, tAvvia), 3000, () => 'premuto FERMA, EBC ancora in scarica');
    dura('scrittaE', sentoE && g && !ebcAttivo(), 2700, () => 'EBC in scarica e la pagina dice fermo');
    dura('insieme', sentoK && c && g && K.acceso && b && codicePacco(b.codice) === codicePacco(c.codice), 2700, () => 'Kiprim ed EBC insieme sullo stesso pacco: ' + b.codice + ' e ' + c.codice);
  }, 100);

  // ---- la mano distratta
  const TUTTE = ['', 'VES-01', 'VES-01-C1', 'VES-01-C3', 'VES-02', 'VES-02-C1', 'VES-04-C2'], pacco = b => !!b && !/-C\d/.test(b);
  const disturbiK = [
    () => { K.v = uno([5, 16.6, 20]); segna('manopola ' + K.v + ' V'); }, () => { K.i = uno([5, 10]); segna('manopola ' + K.i + ' A'); },
    () => { K.acceso = !K.acceso; tTastoK = Date.now(); segna('tasto del Kiprim: ' + (K.acceso ? 'acceso' : 'spento')); },
    () => scrivi('cellaSel', uno(TUTTE)), () => { scrivi('setV', uno([5, 12, 16.6])); premi('btnApply'); }, () => premi('btnAppSi'),
    () => { K.guasto.ritardaProssima = 700; segna('linea lenta'); }, () => premi('btnSpegni'), () => vista(uno(['reg', 'ebc', 'imp']))];
  const disturbiE = [
    () => { E.vStacco = uno([3, 5]); E.stato = 'attivo'; tTastoE = Date.now(); segna('dal tasto dell\'EBC, stacco ' + E.vStacco + ' V'); }, () => { E.vStacco = 5; segna('stacco 5 V'); },
    () => { const v = uno([4.1, 16.2]), g = E.stato; allePinze(v); E.stato = g; segna('alle pinze ' + v + ' V'); }, () => scrivi('ebcCella', uno(TUTTE)), () => scrivi('ebcSetV', uno([3, 5, 13.6])),
    () => { K.acceso = true; tTastoK = Date.now(); segna('tasto del Kiprim: acceso'); }, () => premi('ebcFerma'), () => vista(uno(['reg', 'tele', 'imp'])),
    () => { if (typeof apriConfronto !== 'function' || forse(0.3)) premi('ebcConfronta'); else if (typeof disegnaClassifica === 'function' && forse(0.5)) { vista('reg'); premi('regClassifica'); } else { apriConfronto('', ''); segna('due batterie a confronto'); } }];      // guardare non deve cambiare niente
  if (guasti) {
    disturbiK.push(() => { K.guasto.perdiProssima = uno([1, 2]); segna('messaggi persi'); }, () => { K.guasto.muto = true; setTimeout(() => { K.guasto.muto = false; }, uno([1500, 5000])); segna('Kiprim muto'); });
    disturbiE.push(() => { E.muto = true; setTimeout(() => { E.muto = false; }, uno([1000, 5000])); segna('EBC muto'); });
  }
  const disturba = (p, quali) => { if (forse(p)) { conto.disturbi++; try { uno(quali)(); } catch (e) { guaio('errore nella pagina: ' + e.message); } } };
  const viste = [...document.querySelectorAll('#viste button')].map(b => b.dataset.v); for (const l of [disturbiK, disturbiE]) for (const v of ['tele', 'reg', 'ebc', 'imp']) if (!viste.includes(v)) throw new Error('scheda ' + v + ' non trovata: ' + viste);

  async function carica(b) {
    vista('tele'); if (app.uscitaVista !== false) { premi('btnSpegni'); await attendi(() => app.uscitaVista === false, 2500); }
    const v = pacco(b) ? 16.6 : b ? 4.15 : 5; batteria({emf: v * 0.89, r: 0.2});
    scrivi('cellaSel', b); scrivi('setV', v); scrivi('setA', b ? 1 : 0.5); premi('btnApply'); await attendi(() => K.v === v && !app.applicoIo, 2500);
    disturba(0.15, disturbiK); vista('tele'); premi('btnAccendi'); if (!await attendi(() => !$('confAccendi').hidden, 2500)) return;
    disturba(0.3, disturbiK); await dorme(uno([0, 60, 500])); vista('tele'); if (forse(0.4)) K.guasto.ritardaProssima = 700; if (!premi('btnAccSi')) return;
    await dorme(uno([0, 40, 250, 1300])); if (forse(0.35)) premi('btnSpegni'); else disturba(0.9, disturbiK);
    await dorme(4600 * T);
  }
  async function scarica(b) {
    vista('ebc'); if (ebcAttivo()) { premi('ebcFerma'); await attendi(() => !ebcAttivo(), 2500); }
    allePinze(pacco(b) !== forse(0.25) ? 16.2 : 4.1); segna('alle pinze ' + E.vPieno + ' V'); scrivi('ebcCella', b); await dorme(300);
    disturba(0.15, disturbiE); vista('ebc'); premi('ebcAvvia'); if (!await attendi(() => !$('ebcConf').hidden, 400)) return;
    disturba(0.3, disturbiE); await dorme(uno([0, 60, 500])); vista('ebc'); if (!premi('ebcSi')) return;
    conto.scariche++; await dorme(uno([0, 40, 250, 1300])); if (forse(0.2)) premi('ebcFerma'); else disturba(0.9, disturbiE);
    await dorme(3700 * T);
  }
  while (Date.now() - t0 < secondi * 1000) {
    const b = uno(TUTTE);
    if (!app.aperto || !ebc.aperto) { guaio('collegamento caduto da solo'); break; }
    if (forse(0.5)) await carica(b); else await scarica(b);
    if (forse(0.3)) await (forse(0.5) ? carica : scarica)(b);       // spesso i due apparecchi sulla stessa batteria
    if (forse(0.5)) premi('btnVisto');
  }
  clearInterval(occhio);
  return {conto, guai, gesti: gesti.length, elenco: gesti};
}

async function giro(seme) {
  const guasti = seme % 4 === 0, x = await apri({});
  try {
    await x.collegaKiprim(); await x.collegaEbc();
    const r = await x.page.evaluate(mano, {seme, guasti, secondi: SECONDI});
    const guai = r.guai.concat(x.errori.map(e => 'errore nella pagina: ' + e));
    console.log((guai.length ? '  NO ' : '  ok ') + ' seme ' + seme + (guasti ? ' con guasti' : '') + ': ' + r.gesti + ' gesti, ' + r.conto.accese + ' accensioni, ' + r.conto.scariche + ' scariche, ' + r.conto.disturbi + ' disturbi' + guai.map(g => '\n      ' + g).join(''));
    if (process.env.GESTI) console.log('      ' + r.elenco.join('\n      '));
    return guai.length;
  } finally { await x.browser.close(); }
}

(async () => {
  const semi = []; for (let i = DA; i <= A; i++) semi.push(i);
  const e = await Promise.all(semi.map(i => giro(i).catch(err => { console.log('  NO  seme ' + i + ': ' + err.message.split('\n')[0]); return 1; })));
  console.log('\n' + e.filter(n => !n).length + ' giri senza regole rotte, ' + e.filter(n => n).length + ' con guai');
  process.exit(e.some(n => n) ? 1 : 0);
})();
