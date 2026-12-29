/* Prova della pagina «Scarica (EBC)»: finto Kiprim + finto EBC-A20 sullo stesso finto USB. Tempo vero (~1 minuto). */
(async () => {
  const $ = id => document.getElementById(id);
  const aspetta = ms => new Promise(r => setTimeout(r, ms));
  const out = window.__out = []; let ok = 0, ko = 0;
  const vero = (c, cosa) => { if (c) ok++; else ko++; out.push((c ? 'ok   ' : 'NO   ') + cosa); };
  const finchE = async (f, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (f()) return true; await aspetta(100); } return f(); };
  const E = window.__ebcFinto, eb = window.__ebc;
  try {
    E.capMah = 11;
    await finchE(() => typeof reg !== 'undefined' && reg.pronto, 5000);
    $('via').value = 'usb'; $('via').dispatchEvent(new Event('change'));
    document.querySelector('#viste button[data-v=ebc]').click();
    vero(!$('vistaEbc').hidden && $('vistaTele').hidden, 'la scheda «Scarica (EBC)» si apre');
    vero([...$('ebcCella').options].some(o => o.value === 'VES-01-C1'), 'l\'elenco delle batterie c\'è anche nella pagina EBC');

    // Kiprim collegato per primo
    window.__scelte.push('kiprim'); $('btnConn').click();
    await finchE(() => $('state').textContent === 'Kiprim: collegato', 4000);
    vero($('state').textContent === 'Kiprim: collegato', 'Kiprim collegato via USB');

    // la persona sceglie per sbaglio il cavo del Kiprim
    window.__scelte.push('kiprim'); $('ebcConn').click();
    await finchE(() => !$('ebcEsito').hidden, 4000);
    vero(/già in uso/.test($('ebcEsito').textContent), 'scelto il cavo del Kiprim: la pagina lo dice (' + $('ebcEsito').textContent + ')');
    vero($('state').textContent === 'Kiprim: collegato', 'il Kiprim resta collegato');

    // ora il cavo giusto; la persona ci mette 5 secondi a premere OK sul permesso di Android
    window.__chipEbc.permesso = 5000;
    window.__scelte.push('ebc'); $('ebcConn').click();
    await finchE(() => eb.aperto && eb.ultimo, 12000);
    vero(eb.aperto, 'permesso di Android lento (5 s): si collega lo stesso al primo colpo (' + $('ebcEsito').textContent + ')');
    const c = window.__chipEbc;
    vero(eb.aperto && c.reg[0x1312] === 0xb282 && c.reg[0x2518] === 0xcb, 'EBC collegato: chip a 9600 baud, 8 bit, parità dispari');
    vero(E.ricevuti[0] === 'fa 05 00 00 00 00 00 00 05 f8', 'mandato «collega» (sull\'EBC compare -PC-)');
    await aspetta(600);
    vero(/EBC-A20/.test($('ebcIdent').textContent), 'riconosciuto: ' + $('ebcIdent').textContent);
    vero(/^4\.1/.test($('ebcV').textContent) && $('ebcA').textContent === '0.000', 'misura la batteria a riposo: ' + $('ebcV').textContent + ' V');

    // controlli prima di avviare
    $('ebcCella').value = 'VES-01-C1'; $('ebcCella').dispatchEvent(new Event('change'));
    vero($('ebcSetV').value === '3.00', 'scelta una cella al litio: stacco proposto 3,00 V');
    $('ebcSetV').value = '2.00'; $('ebcAvvia').click();
    vero(/sotto 2\.50/.test($('ebcEsito').textContent) && $('ebcConf').hidden, 'stacco 2,00 V su una cella al litio: rifiutato');
    $('ebcSetV').value = '3.00'; $('ebcSetA').value = '25'; $('ebcAvvia').click();
    vero(/tra 0,01 e 20/.test($('ebcEsito').textContent), 'corrente 25 A rifiutata');
    E.pinze = 'staccate'; await aspetta(400);
    $('ebcSetA').value = '1.00'; $('ebcAvvia').click();
    vero(/INVERTITE/.test($('ebcEsito').textContent), 'pinze staccate (0 V): non avvia e parla di pinze invertite');
    E.pinze = 'giuste'; await aspetta(400);

    // avvio con conferma
    $('ebcAvvia').click();
    vero(!$('ebcConf').hidden && /1\.00 A/.test($('ebcConfTesto').textContent) && /multimetro/.test($('ebcConfTesto').textContent), 'chiede conferma e ricorda il multimetro');
    $('ebcSi').click();
    await finchE(() => /partita/.test($('ebcEsito').textContent), 4000);
    vero(E.stato === 'attivo' && E.aSet === 1 && E.vStacco === 3, 'scarica partita a 1 A, stacco 3 V');
    vero(/scarica in corso/.test($('ebcStato').textContent) && $('ebcA').textContent === '1.000', 'la pagina mostra la scarica in corso a 1.000 A');

    // blocco reciproco: il Kiprim non si accende mentre l'EBC scarica (batteria del Kiprim non scelta)
    document.querySelector('#viste button[data-v=tele]').click();
    $('btnAccendi').click(); await aspetta(1500);
    vero(/EBC/.test($('esito').textContent) && $('confAccendi').hidden && !window.__finto.acceso, 'Kiprim: Accendi bloccato mentre l\'EBC scarica');
    document.querySelector('#viste button[data-v=ebc]').click();

    // fine da sola allo stacco
    await finchE(() => E.stato === 'finito' && !eb.sess.aperta, 60000);
    await aspetta(500);
    vero(/stacco raggiunto/.test($('ebcEsito').textContent), 'finita da sola: ' + $('ebcEsito').textContent);
    vero(E.ricevuti.some(x => x === 'fa 0a 00 01 00 00 00 00 0b f8') === (eb.sess.campioni.slice(-1)[0].t - eb.sess.tInizio >= 61000), 'segnale del minuto mandato solo se la scarica ha passato il minuto');
    { const e = eb.sess, wh = e.campioni.reduce((t, x, i, c) => i ? t + (x.v * x.a) * (x.t - c[i - 1].t) / 3600000 : 0, 0);
      vero(Math.abs(e.wh - wh) < 0.01 + wh * 0.1, 'Wh giusti (' + e.wh.toFixed(3) + ' contro ' + wh.toFixed(3) + ' dai campioni)'); }
    const s = reg.eventi.filter(e => e.tipo === 'scarica' && e.codice === 'VES-01-C1');
    vero(s.length === 1 && s[0].mah >= 2 && s[0].curva.length > 5, 'scarica salvata nel registro di VES-01-C1 con mAh e curva (' + (s[0] && s[0].mah) + ' mAh)');
    document.querySelector('#viste button[data-v=reg]').click();
    reg.scelta = 'VES-01-C1'; disegnaScheda(); await aspetta(300);
    vero(/Scarica \(EBC-A20\)/.test($('scheda').textContent), 'nel registro la voce si vede come «Scarica (EBC-A20)»');
    document.querySelector('#viste button[data-v=ebc]').click();

    // seconda scarica e FERMA
    E.mah = 0; E.stato = 'fermo'; E.capMah = 100; await aspetta(400);
    $('ebcAvvia').click(); $('ebcSi').click();
    await finchE(() => E.stato === 'attivo', 3000);
    await aspetta(1500);
    $('ebcFerma').click();
    await finchE(() => !eb.sess.aperta, 3000);
    vero(E.stato === 'fermo' && /FERMA/.test($('ebcEsito').textContent), 'FERMA: fermata e controllata (' + $('ebcEsito').textContent + ')');
    vero(E.ricevuti.some(x => x === 'fa 02 00 00 00 00 00 00 02 f8'), 'mandato il comando di arresto');

    // Kiprim acceso: l'EBC non parte
    document.querySelector('#viste button[data-v=tele]').click();
    $('setV').value = '4.15'; $('setA').value = '1.000'; $('btnApply').click();      // volt da cella: coi 5 V del finto la sentinella spegnerebbe subito
    await finchE(() => window.__finto.v === 4.15 && !app.applicoIo, 4000);
    $('btnAccendi').click(); await aspetta(1500); $('btnAccSi').click();
    await finchE(() => app.uscitaVista === true, 4000);
    document.querySelector('#viste button[data-v=ebc]').click();
    $('ebcAvvia').click();
    vero(/Kiprim/.test($('ebcEsito').textContent) && $('ebcConf').hidden && E.stato !== 'attivo', 'Kiprim acceso, batterie non scelte: l\'EBC non parte (' + $('ebcEsito').textContent + ' | kiprim: ' + $('esito').textContent + ')');
    // con due batterie diverse (pacchi diversi) si può
    $('cellaSel').value = 'VES-02-C1'; $('cellaSel').dispatchEvent(new Event('change'));
    $('ebcAvvia').click();
    vero(!$('ebcConf').hidden, 'Kiprim su VES-02-C1 ed EBC su VES-01-C1: si può, chiede conferma');
    $('ebcNo').click();
    // a uscita accesa la batteria del Kiprim non si cambia: prima si spegne
    $('cellaSel').value = 'VES-01-C2'; $('cellaSel').dispatchEvent(new Event('change'));
    vero($('cellaSel').value === 'VES-02-C1' && /non si cambia/.test($('esito').textContent), 'a uscita accesa il menu della batteria torna su quella con cui ho acceso');
    $('btnSpegni').click(); await finchE(() => app.uscitaVista === false, 4000);
    $('cellaSel').value = 'VES-01-C2'; $('cellaSel').dispatchEvent(new Event('change'));
    $('btnAccendi').click(); await finchE(() => !$('confAccendi').hidden, 4000); $('btnAccSi').click();
    await finchE(() => app.uscitaVista === true, 4000);
    // stesso pacco: no
    $('ebcAvvia').click();
    vero(/stesso pacco/.test($('ebcEsito').textContent), '(' + $('ebcEsito').textContent + ') Kiprim su VES-01-C2 ed EBC su VES-01-C1: stesso pacco, rifiutato');
    $('btnSpegni').click(); await finchE(() => app.uscitaVista === false, 4000);

    // l'EBC tace: allarme
    E.muto = true; await aspetta(5500);
    vero(app.allarmi.has('ebcMuto'), 'l\'EBC non manda più misure: allarme');
    E.muto = false; await aspetta(800);
    vero(!app.allarmi.has('ebcMuto'), 'tornano le misure: allarme via');

    // cavo staccato durante una scarica
    E.mah = 0; E.stato = 'fermo'; await aspetta(400);
    $('ebcAvvia').click(); $('ebcSi').click();
    await finchE(() => E.stato === 'attivo', 3000); await aspetta(1200);
    navigator.usb.stacca(window.__chipEbc); await aspetta(800);
    vero(app.allarmi.has('ebcPerso') && /continua da solo/.test($('allarmeTesto').textContent), 'cavo EBC staccato durante la scarica: allarme e spiegazione');
    vero($('state').textContent === 'Kiprim: collegato', 'il Kiprim non ne risente');
    $('btnAccendi').click(); await aspetta(1500);
    vero(/EBC/.test($('esito').textContent) && $('confAccendi').hidden, 'con l\'EBC perso a metà scarica il Kiprim resta bloccato (non so se sta ancora scaricando)');
  } catch (e) { vero(false, 'eccezione: ' + e.message + ' ' + e.stack); }
  const pre = document.createElement('pre'); pre.id = 'RISULTATI';
  pre.textContent = out.join('\n') + '\n' + ok + ' passate, ' + ko + ' fallite';
  document.body.appendChild(pre);
})();
