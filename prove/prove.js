/* Prove ripetibili del cuore. Si lanciano con:  node prove.js
   Ogni prova provoca un guasto e controlla che il programma non menta. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const {FintoAlimentatore} = require('./finto-alimentatore.js');
const file = process.argv[2] || path.join(__dirname, '..', 'kiprim-telecomando-v5.html');
let sorgente = fs.readFileSync(file, 'utf8');
if (/\.html$/.test(file)) sorgente = sorgente.match(/<script>\n(\/\* =+\n\s+CUORE[\s\S]*?)<\/script>/)[1];   // prende il cuore dalla pagina vera
const core = {};
vm.runInNewContext(sorgente + '\n;Object.assign(esporta, {Linea, Apparecchio, passo, nuovaSessione, pausa, riprendiConti});',
  {esporta: core, setTimeout, clearTimeout, TextEncoder, TextDecoder, Date, Promise, Math, Number, console});
const {Linea, Apparecchio, passo, nuovaSessione, pausa, riprendiConti} = core;

let ok = 0, ko = 0;
function vero(cond, cosa) { if (cond) { ok++; console.log('  ok   ' + cosa); } else { ko++; console.log('  NO   ' + cosa); } }
function banco(opzFinto = {}) {
  const finto = new FintoAlimentatore(Object.assign({ritardo: 3}, opzFinto));
  const stati = [], eventi = [];
  const linea = new Linea(finto, {timeout: 120, silenzio: 40, assestamento: 15, timeoutIdn: 300,
    onStato: s => stati.push(s), onEvento: e => eventi.push(e)});
  return {finto, linea, dev: new Apparecchio(linea), stati, eventi};
}
const LIM = {minuti: 0, mah: 0, aMax: 0, aMin: 0, sottoMs: 20000, graziaMs: 60000, bucoMaxMs: 10000, ciecoMs: 10000, armato: false};

(async () => {
  console.log('1. Tutto funziona');
  { const {finto, dev} = banco({acceso: true, v: 5, i: 0.1});
    const id = await dev.identita();
    vero(id.ok && /DC310S/.test(id.valore), 'legge l\'identità');
    const v = await dev.tensioneMisurata(), a = await dev.correnteMisurata(), o = await dev.uscita();
    vero(v.ok && Math.abs(v.valore - 5) < 0.01, 'tensione misurata 5 V');
    vero(a.ok && Math.abs(a.valore - 0.023) < 0.001, 'corrente misurata 23 mA su 220 ohm');
    vero(o.ok && o.valore === true, 'uscita accesa');
    const s = await dev.impostaTensione(12.004);
    vero(s.ok && finto.v === 12, 'imposta 12.004 V arrotondando a 12.00 e lo rilegge');
  }

  console.log('2. Una risposta arriva in ritardo');
  { const {finto, dev} = banco({acceso: true, v: 5, i: 0.5, ohm: 20});   // 5 V, 0.25 A
    finto.guasto.ritardaProssima = 200;                // oltre il timeout di 120 ms
    const v1 = await dev.tensioneMisurata();
    vero(!v1.ok, 'la domanda in ritardo viene data per persa');
    const a = await dev.correnteMisurata();
    vero(a.ok && Math.abs(a.valore - 0.25) < 0.001, 'la domanda dopo riceve la SUA risposta (0.25 A), non i 5 V in ritardo');
    const v2 = await dev.tensioneMisurata();
    vero(v2.ok && Math.abs(v2.valore - 5) < 0.01, 'e quella dopo ancora è giusta');
  }

  console.log('3. L\'identità arriva in ritardo al collegamento');
  { const {finto, dev} = banco({v: 4.2, i: 0.1});
    finto.guasto.ritardaProssima = 400;
    const id = await dev.identita();                   // timeout proprio = 2500: qui arriva
    const v = await dev.tensioneImpostata(), a = await dev.correnteImpostata();
    vero(id.ok, 'identità letta');
    vero(v.ok && v.valore === 4.2 && a.ok && a.valore === 0.1, 'i valori impostati sono 4.2 V e 0.1 A, non 310 e 4.2');
  }

  console.log('4. "KIPRIM,DC310S" non viene mai letto come numero');
  { vero(Apparecchio.numero('KIPRIM,DC310S,1,FV') === undefined, 'testo rifiutato');
    vero(Apparecchio.numero('5.000') === 5, 'numero accettato');
    vero(Apparecchio.acceso('1') === true && Apparecchio.acceso('OFF') === false && Apparecchio.acceso('boh') === undefined, 'ON/OFF/1/0 accettati, il resto no');
  }

  console.log('5. L\'apparecchio risponde ERR a un valore fuori scala');
  { const {finto, dev, linea} = banco({acceso: true, v: 5, i: 0.5, ohm: 20});
    const r = await linea.imposta('voltage 31.000');
    vero(!r.ok && r.err, 'l\'impostazione risulta rifiutata');
    const v = await dev.tensioneMisurata(), o = await dev.uscita();
    vero(v.ok && Math.abs(v.valore - 5) < 0.01 && o.ok && o.valore === true, 'le domande dopo restano in fase');
    const fuori = await dev.impostaTensione(31);
    vero(!fuori.ok && finto.ricevuti.filter(x => x.cmd === 'voltage 31.000').length === 1, 'impostaTensione(31) è fermata prima di partire');
  }

  console.log('6. Le risposte smettono di arrivare (lettura morta, scrittura buona)');
  { const {finto, dev, stati} = banco({acceso: true});
    await dev.identita();
    finto.guasto.muto = true;
    for (let k = 0; k < 4; k++) await dev.tensioneMisurata();
    vero(stati.includes('perso'), 'dopo tre domande senza risposta lo stato diventa "perso"');
    // intanto qualcuno continua a chiedere misure, e arriva lo spegnimento
    const giri = []; for (let k = 0; k < 5; k++) giri.push(dev.tensioneMisurata());
    const t0 = Date.now();
    dev.spegni();
    await pausa(450);
    const arrivo = finto.ricevuti.find(x => x.cmd === 'output 0' && x.t >= t0);
    vero(!!arrivo && arrivo.t - t0 < 50, 'output 0 arriva all\'apparecchio in ' + (arrivo ? arrivo.t - t0 : '?') + ' ms, davanti alle 5 domande in fila');
    vero(finto.acceso === false, 'l\'uscita è davvero spenta');
    finto.guasto.muto = false;
    await Promise.all(giri);
    const v = await dev.tensioneMisurata();
    vero(v.ok && stati.at(-1) === 'ok', 'quando le risposte tornano, la linea si riprende da sola');
  }

  console.log('7. Due tocchi su SPEGNI');
  { const {finto, dev} = banco({acceso: true});
    const [a, b] = await Promise.all([dev.spegni(), dev.spegni()]);
    vero(a.ok && b.ok && finto.acceso === false, 'restano due "output 0": l\'uscita resta spenta');
    vero(!finto.ricevuti.some(x => x.cmd === 'output 1'), 'nessun "output 1" è partito');
  }

  console.log('8. Spegnimento che non si riesce a verificare');
  { const {finto, dev} = banco({acceso: true});
    finto.guasto.muto = true;
    const r = await dev.spegni();
    vero(!r.ok, 'spegni() dice che NON ha potuto verificare');
    vero(finto.ricevuti.filter(x => x.cmd === 'output 0').length === 4, 'ma ha mandato output 0 quattro volte (una subito, tre in fila)');
  }

  console.log('9. Cavo staccato');
  { const {finto, dev, stati} = banco({acceso: true});
    await dev.identita();
    finto.staccaCavo();
    const v = await dev.tensioneMisurata();
    vero(stati.includes('chiuso') && !v.ok, 'stato "chiuso" e le domande falliscono subito, senza restare appese');
  }

  console.log('10. Contatori: un\'ora a 5 V e 0,5 A');
  { const s = nuovaSessione(); let t = 1e6;
    passo(s, {v: 5, a: 0.5, acceso: true}, t, LIM);
    for (let k = 0; k < 3600; k++) { t += 1000; passo(s, {v: 5, a: 0.5, acceso: true}, t, LIM); }
    vero(Math.abs(s.mah - 500) < 0.01 && Math.abs(s.wh - 2.5) < 0.001 && s.msAcceso === 3600000, '500.0 mAh, 2.50 Wh, 01:00:00 (ho ' + s.mah.toFixed(2) + ' mAh)');
  }

  console.log('11. Contatori con una lettura persa ogni 5');
  { const s = nuovaSessione(); let t = 1e6;
    passo(s, {v: 5, a: 0.5, acceso: true}, t, LIM);
    for (let k = 1; k <= 3600; k++) { t += 1000; const persa = k % 5 === 0 && k !== 3600;
      passo(s, persa ? {v: NaN, a: NaN, acceso: null} : {v: 5, a: 0.5, acceso: true}, t, LIM); }
    vero(Math.abs(s.mah - 500) < 0.01, 'sempre 500 mAh: i buchi brevi vengono coperti (ho ' + s.mah.toFixed(2) + ')');
  }

  console.log('12. Pagina congelata per 10 minuti');
  { const s = nuovaSessione(); let t = 1e6; let az;
    passo(s, {v: 5, a: 0.5, acceso: true}, t, LIM);
    t += 1000; passo(s, {v: 5, a: 0.5, acceso: true}, t, LIM);
    t += 600000; az = passo(s, {v: 5, a: 0.5, acceso: true}, t, LIM);
    vero(s.mah < 0.2 && s.sBuco > 590, 'i 10 minuti non entrano nei mAh e risultano come buco (' + Math.round(s.sBuco) + ' s)');
    vero(az.some(a => a.tipo === 'evento'), 'e viene segnalato');
    vero(s.msAcceso === 601000, 'ma il tempo acceso li conta: l\'uscita era accesa davvero');
  }

  console.log('13. Limite a tempo senza nessuna misura valida');
  { const s = nuovaSessione(); let t = 1e6; let spento = null;
    const lim = Object.assign({}, LIM, {minuti: 5, armato: true, ciecoMs: 1e12});
    passo(s, {v: 5, a: 0.5, acceso: true}, t, lim);
    for (let k = 0; k < 400 && !spento; k++) { t += 1000; const az = passo(s, {v: NaN, a: NaN, acceso: null}, t, lim); spento = az.find(a => a.tipo === 'spegni') || null; }
    vero(spento && s.msAcceso >= 300000 && s.msAcceso < 302000, 'scatta a 5 minuti di orologio: ' + (spento && spento.motivo));
  }

  console.log('14. Non riesco più a misurare, protezioni attive');
  { const s = nuovaSessione(); let t = 1e6; let spento = null, n = 0;
    const lim = Object.assign({}, LIM, {mah: 50, armato: true});
    passo(s, {v: 5, a: 0.5, acceso: true}, t, lim);
    for (let k = 0; k < 60 && !spento; k++) { t += 1000; n++; const az = passo(s, {v: NaN, a: NaN, acceso: null}, t, lim); spento = az.find(a => a.tipo === 'spegni') || null; }
    vero(spento && n <= 12, 'chiede lo spegnimento dopo ' + n + ' s: ' + (spento && spento.motivo));
  }

  console.log('15. Fine carica sotto soglia');
  { const s = nuovaSessione(); let t = 1e6; let quando = null;
    const lim = Object.assign({}, LIM, {aMin: 0.1, armato: true});
    passo(s, {v: 4.2, a: 0.02, acceso: true}, t, lim);            // appena acceso, corrente ancora bassa
    for (let k = 1; k <= 30; k++) { t += 1000; const az = passo(s, {v: 4.2, a: 0.02, acceso: true}, t, lim); if (az.some(a => a.tipo === 'spegni')) quando = quando || k; }
    vero(quando === null, 'nel primo minuto non scatta, anche se la corrente è bassa');
    for (let k = 31; k <= 200; k++) { t += 1000; const a = k < 100 ? 0.8 : 0.05; const az = passo(s, {v: 4.2, a, acceso: true}, t, lim); if (az.some(x => x.tipo === 'spegni')) { quando = quando || k; } }
    vero(quando >= 120 && quando <= 121, 'scatta 20 s dopo che la corrente è scesa sotto 0,1 A (al secondo ' + quando + ')');
  }

  console.log('16. Limite scritto male');
  { const s = nuovaSessione(); let t = 1e6;
    const lim = Object.assign({}, LIM, {minuti: NaN});
    passo(s, {v: 5, a: 0.5, acceso: true}, t, lim); t += 1000;
    const az = passo(s, {v: 5, a: 0.5, acceso: true}, t, lim);
    vero(az.length === 0 && Number.isNaN(lim.minuti), 'il cuore non scatta: è la pagina che deve rifiutare di accendere (vedi prova della pagina)');
  }

  console.log('17. SPEGNI annulla i valori ancora in fila');
  { const {finto, dev} = banco({acceso: true, v: 5, i: 0.5, ohm: 20});
    finto.guasto.ritardaProssima = 80;                 // una lettura lenta: intanto si forma la fila
    const lettura = dev.tensioneMisurata(), v = dev.impostaTensione(12), a = dev.impostaCorrente(3), on = dev.accendi();
    await pausa(20); const off = dev.spegni();
    const [rv, ra, ron, roff] = await Promise.all([v, a, on, off]); await lettura;
    const dopo = finto.ricevuti.map(x => x.cmd).slice(finto.ricevuti.findIndex(x => x.cmd === 'output 0') + 1);
    vero(roff.ok && finto.acceso === false && finto.v === 5 && finto.i === 0.5, 'spenta, e nell\'apparecchio restano 5 V e 0.5 A');
    vero(!dopo.some(c => /^(output 1|voltage \d|current \d)/.test(c)), 'dopo «output 0» non arriva nessun comando che cambia qualcosa (' + dopo.join(', ') + ')');
    vero(rv.annullato && ra.annullato && ron.annullato, 'e chi li aveva chiesti sa che sono stati annullati');
    const poi = await dev.impostaTensione(6); vero(poi.ok && finto.v === 6, 'un valore chiesto dopo passa');
  }

  console.log('18. SPEGNI mentre un comando aspetta che la linea si riallinei');
  { const {finto, dev} = banco({acceso: true, v: 5, i: 0.5, ohm: 20});
    finto.guasto.perdiProssima = 1; await dev.tensioneMisurata();      // risposta persa: il prossimo comando prima riallinea
    finto.guasto.ritardaProssima = 80;
    const v = dev.impostaTensione(12); await pausa(60); const off = await dev.spegni(), rv = await v;
    vero(off.ok && finto.acceso === false && finto.v === 5 && !rv.ok, 'il comando già pronto a partire non parte più: spenta, 5 V');
  }

  // Una carica: corrente(k) = gli ampere al secondo k (null = lettura mancata). Ritorna lo spegnimento chiesto, se c'è.
  const carica = (corrente, secondi, lim, s = nuovaSessione(), t = 1e6) => {
    for (let k = 0; k <= secondi; k++, t += 1000) {
      const a = corrente(k), az = passo(s, a === null ? {v: NaN, a: NaN, acceso: null} : {v: 4.15, a, acceso: true}, t, lim).find(x => x.tipo === 'spegni');
      if (az) return Object.assign({k, s}, az);
    }
    return {k: null, s};
  };

  console.log('19. Fine carica vera, pinza staccata, batteria già piena');
  { const lim = Object.assign({}, LIM, {aMin: 0.1, armato: true});
    const piano = carica(k => Math.max(0.02, 1 - k * 0.002), 900, lim);                 // 2 mA in meno ogni secondo
    vero(piano.interrotta === '' && /\(fine carica\)/.test(piano.motivo) && piano.k >= 470 && piano.k <= 472, 'la corrente cala piano: ' + piano.motivo);
    const ripida = carica(k => 0.02 + 0.98 * Math.exp(-Math.max(0, k - 100) / 40), 900, lim);     // cella vecchia: si dimezza ogni 28 secondi
    vero(ripida.interrotta === '', 'cala in fretta, ma piano: resta una fine carica');
    const colpo = carica(k => k < 200 ? 1 : 0.003, 900, lim);
    vero(colpo.interrotta === 'colpo' && colpo.k >= 219 && colpo.k <= 221 && /da 1\.00 a 0\.00 A.*NON è finita/.test(colpo.motivo), 'da 1 A a zero in un secondo: ' + colpo.motivo);
    const presto = carica(k => k < 10 ? 1 : 0, 900, lim);
    vero(presto.interrotta === 'colpo' && presto.k >= 80, 'pinza staccata nel primo minuto: se lo ricorda fino allo spegnimento');
    const mai = carica(k => 0.01, 900, lim);
    vero(mai.interrotta === 'mai' && mai.k === 80, 'corrente mai passata: ' + mai.motivo);
    const cieca = carica(k => k < 200 ? 1 : k < 209 ? null : 0, 900, Object.assign({}, lim, {ciecoMs: 1e9}));
    vero(cieca.interrotta === '', 'sparita mentre non misuravo: non lo so, e non accuso le pinze');
  }

  console.log('20. Il buco dice quanti mAh possono mancare');
  { const s = nuovaSessione(); let t = 1e6;
    passo(s, {v: 4, a: 1, acceso: true}, t, LIM); t += 1000; passo(s, {v: 4, a: 1, acceso: true}, t, LIM);
    t += 1800000; passo(s, {v: 4.15, a: 0.4, acceso: true}, t, LIM);
    vero(Math.abs(s.persiMin - 200) < 0.5 && Math.abs(s.persiMax - 500) < 0.5 && s.mah < 0.3, 'mezz\'ora fra 1 A e 0,4 A: da ' + Math.round(s.persiMin) + ' a ' + Math.round(s.persiMax) + ' mAh');
  }

  console.log('21. I limiti contano dall\'accensione');
  { const lim = Object.assign({}, LIM, {minuti: 10, mah: 300, armato: true}), s = nuovaSessione();
    Object.assign(s, {mah: 900, msAcceso: 3600000});                                    // contatori rimasti da prima
    const r = carica(() => 1, 700, lim, s);
    vero(r.k === 600 && /10 minuti/.test(r.motivo), 'coi contatori già a 900 mAh e un\'ora, spegne dopo 10 minuti di QUESTA accensione (' + r.k + ' s)');
    const s2 = nuovaSessione(); let t = 1e6, az;
    passo(s2, {v: 4, a: 1, acceso: true}, t, lim); t += 1000; passo(s2, {v: 4, a: 1, acceso: true}, t, lim);
    t += 9 * 60000; az = passo(s2, {v: 4, a: 0.9, acceso: true}, t, Object.assign({}, lim, {mah: 100}));
    vero(az.some(a => a.tipo === 'spegni' && /raggiunti 100 mAh, contando i 150/.test(a.motivo)), 'limite 100 mAh e 9 minuti non visti a 1 A: spegne contando quelli possibili');
  }

  console.log('22. App chiusa e riaperta: i conti ripartono da dov\'erano');
  { const s = nuovaSessione(); let t = 1e6;
    for (let k = 0; k < 600; k++, t += 1000) passo(s, {v: 4, a: 1, acceso: true}, t, LIM);
    const p = riprendiConti(JSON.parse(JSON.stringify(s)));                               // passa dalla memoria del tablet
    t += 1200000; passo(p, {v: NaN, a: NaN, acceso: null}, t, LIM);
    vero(p.ripresa && p.msAcceso === s.msAcceso && p.sBuco === 0, 'finché l\'apparecchio non dice se è acceso, non conto niente');
    t += 1000; passo(p, {v: 4.1, a: 1, acceso: true}, t, LIM); t += 1000; passo(p, {v: 4.1, a: 1, acceso: true}, t, LIM);
    vero(Math.abs(p.mah - 166.4 - 0.28) < 0.3 && Math.abs(p.sBuco - 1202) < 2 && Math.abs(p.persiMax - 334) < 2 && Math.abs(p.msAcceso - s.msAcceso - 1203000) < 2000, 'era rimasta accesa: ' + p.mah.toFixed(1) + ' mAh, ' + Math.round(p.sBuco) + ' s non misurati');
    const q = riprendiConti(JSON.parse(JSON.stringify(s)));
    passo(q, {v: 0, a: 0, acceso: false}, t, LIM);
    vero(q.sBuco === 0 && q.msAcceso === s.msAcceso && !q.ripresa, 'era spenta: nessun buco, e il tempo acceso resta quello');
  }

  console.log('23. La pagina si sveglia e la prima lettura va persa');
  { const lim = Object.assign({}, LIM, {mah: 5000, armato: true}), s = nuovaSessione(); let t = 1e6, az = [];
    passo(s, {v: 4, a: 1, acceso: true}, t, lim); t += 1000; passo(s, {v: 4, a: 1, acceso: true}, t, lim);
    t += 1800000; az = az.concat(passo(s, {v: NaN, a: NaN, acceso: null}, t, lim)); t += 1000; az = az.concat(passo(s, {v: 4, a: 1, acceso: true}, t, lim));
    vero(!az.some(a => a.tipo === 'spegni') && s.sBuco > 1790, 'non spegne per una lettura persa: riprova, e segna il buco');
  }

  console.log('\n' + ok + ' passate, ' + ko + ' fallite');
  process.exit(ko ? 1 : 0);
})();
