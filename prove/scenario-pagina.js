/* Prova della pagina intera: preme i tasti veri contro il finto alimentatore. */
(async () => {
  const $ = id => document.getElementById(id);
  const aspetta = ms => new Promise(r => setTimeout(r, ms));
  const out = []; let ok = 0, ko = 0;
  const vero = (c, cosa) => { if (c) ok++; else ko++; out.push((c ? 'ok   ' : 'NO   ') + cosa); };
  const scrivi = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event('input')); $(id).dispatchEvent(new Event('change')); };
  const spunta = (id, si) => { $(id).checked = si; $(id).dispatchEvent(new Event('change')); };
  const cmd = c => window.__finto.ricevuti.filter(x => x.cmd === c).length;
  const visibile = id => !$(id).hidden;
  try {
    $('btnConn').click(); await aspetta(2500);
    let f = window.__finto;
    const allarmeVecchi = () => visibile('allarme') && /sono vecchi/.test($('allarmeTesto').textContent);
    vero($('state').textContent === 'Kiprim: collegato' && /5\.00 V · limite 0\.500 A/.test($('veri').textContent), 'collega, legge identità e valori veri');
    vero(/spenta/.test($('statoUscita').textContent), 'uscita letta come spenta');
    vero(['accesa', 'rifiutata'].includes(app.veglia) && /secondo piano/.test($('vegliaStato').textContent), 'versione 14: collegando parte la veglia in secondo piano (' + app.veglia + ')');

    document.querySelectorAll('#chips .chip')[2].click(); await aspetta(1500);
    vero(f.v === 12 && f.i === 1, 'memoria a uscita spenta: applica 12 V · 1 A');

    $('btnAccendi').click(); await aspetta(1200);
    vero(visibile('confAccendi') && /12\.00 V/.test($('confAccendiTesto').textContent) && !f.acceso, 'Accendi mostra la conferma con i valori veri e non accende ancora');
    $('btnAccSi').click(); await aspetta(2500);
    vero(f.acceso && /ACCESA/.test($('statoUscita').textContent), 'dopo la conferma l\'uscita è accesa');
    vero(/^CV/.test($('mode').textContent) && $('mA').textContent === '0.600', '12 V su 20 ohm: 0.600 A in CV');

    document.querySelectorAll('#chips .chip')[0].click(); await aspetta(1200);
    vero(f.v === 12 && $('setV').value === '3.30' && visibile('notaSporchi'), 'memoria a uscita ACCESA: riempie i campi ma non manda niente');

    // --- novità della versione 9: memorie con nome ---
    scrivi('setV', '4.15'); scrivi('setA', '1');
    $('btnEditMem').click(); await aspetta(100);
    document.querySelectorAll('#chips .chip')[1].click(); await aspetta(100);
    vero(visibile('memForm') && /4\.15 V · 1\.000 A/.test($('memCosa').textContent) && f.v === 12, 'cambia memoria: si apre il modulo e dice cosa salverà, senza mandare niente');
    $('memNome').value = '  Cella <b>Vesco</b>  '; $('memSalva').click(); await aspetta(100);
    const ch1 = document.querySelectorAll('#chips .chip')[1];
    vero(!visibile('memForm') && ch1.querySelector('.nome').textContent === 'Cella <b>Vesco</b>' && !ch1.querySelector('b') && /4\.15 V · 1\.000 A/.test(ch1.querySelector('.val').textContent), 'memoria salvata col nome, mostrato come testo e non come HTML');
    const salvate = JSON.parse(localStorage.getItem('kiprim3.mem'));
    vero(salvate[1].nome === 'Cella <b>Vesco</b>' && salvate[1].v === 4.15 && salvate[1].a === 1, 'nome e valori salvati nella memoria del tablet');
    $('btnEditMem').click(); document.querySelectorAll('#chips .chip')[3].click(); $('memAnnulla').click(); await aspetta(100);
    vero(!visibile('memForm') && JSON.parse(localStorage.getItem('kiprim3.mem'))[3].v === 4.15 && !document.querySelector('#chips .chip.save'), 'Annulla chiude il modulo senza cambiare niente');

    scrivi('setV', '24'); scrivi('setA', '1'); $('btnApply').click(); await aspetta(1200);
    vero(visibile('confApplica') && f.v === 12, 'alzare la tensione a uscita accesa chiede conferma, e intanto non manda');
    $('btnAppNo').click(); await aspetta(200);
    $('btnRead').click(); await aspetta(1200);

    f.i = 0.3; await aspetta(4500);                       // qualcuno gira la manopola
    vero(/limite 0\.300 A/.test($('veri').textContent) && /^CC/.test($('mode').textContent), 'manopola girata sul frontale: il limite a schermo si aggiorna e il modo diventa CC');
    vero(/manopole/.test($('eventi').textContent), 'e lo scrive nel registro');

    const prima1 = cmd('output 1');
    $('btnSpegni').click(); $('btnSpegni').click(); await aspetta(1500);
    vero(!f.acceso && cmd('output 1') === prima1, 'due tocchi su SPEGNI: resta spenta, nessun "output 1"');

    spunta('pMahOn', true); scrivi('pMah', '');
    $('btnAccendi').click(); await aspetta(1200);
    vero(!visibile('confAccendi') && /non accendo/.test($('esito').textContent) && visibile('limNo'), 'limite spuntato ma vuoto: Accendi si rifiuta');

    scrivi('pMah', '0.5');
    $('btnAccendi').click(); await aspetta(1200); $('btnAccSi').click(); await aspetta(9000);
    vero(!f.acceso && visibile('protMsg') && /0\.5 mAh/.test($('protMsg').textContent), 'spegnimento automatico a 0,5 mAh, verificato');

    spunta('pMahOn', false); spunta('pTimeOn', true); scrivi('pTime', '30');
    $('btnAccendi').click(); await aspetta(1200); $('btnAccSi').click(); await aspetta(2500);
    f.guasto.muto = true; await aspetta(6000);            // le risposte smettono
    vero(visibile('allarme') && $('meas').classList.contains('vecchi') && /VECCHI/.test($('eta').textContent), 'misure ferme: allarme, numeri barrati, scritta "NUMERI VECCHI"');
    await aspetta(9000);
    vero(!f.acceso, 'con le misure ferme da più di 10 s e una protezione attiva, la pagina spegne');
    f.guasto.muto = false; await aspetta(8000);
    vero($('state').textContent === 'Kiprim: collegato' && !$('meas').classList.contains('vecchi'), 'quando l\'apparecchio torna a rispondere, la pagina si riprende da sola');

    // --- novità della versione 4 ---
    document.querySelector('#finestre button[data-s="0"]').click(); await aspetta(300);
    vero(document.querySelector('#finestre button[data-s="0"]').classList.contains('sel') && /mostrati: \d+ (s|min)/.test($('durata').textContent) && campioni.length > 30,
      'grafico: scelta la finestra "Tutto", mostra tutta la sessione (' + $('durata').textContent + ', ' + campioni.length + ' misure)');

    await aspetta(30000);                                 // lascio passare il minuto del salvataggio automatico
    const st = JSON.parse(localStorage.getItem('kiprim3.storia') || 'null');
    vero(st && st.p.length > 10, 'la storia del grafico viene salvata da sola ogni minuto (' + (st ? st.p.length : 0) + ' punti)');
    $('btnDisc').click(); await aspetta(1500);
    const nScoll = f.ricevuti.length; await aspetta(2500);
    vero($('state').textContent === 'Kiprim: non collegato' && f.ricevuti.length === nScoll, 'Scollega: la pagina chiude e non manda più niente');
    vero(app.veglia === 'spenta' && (!vegliaAudio || vegliaAudio.paused), 'Scollega: la veglia in secondo piano si spegne');
    campioni = [];                                        // come dopo un ricaricamento della pagina
    $('btnConn').click(); await aspetta(2500);
    f = window.__finto;
    vero(campioni.length > 10 && /ripreso anche il grafico/.test($('eventi').textContent), 'dopo un ricaricamento il grafico lungo viene ripreso dal salvataggio (' + campioni.length + ' punti)');

    // --- novità della versione 13: pinze sbagliate ---
    f.ohm = 0.2;                                          // come le pinze sul punto sbagliato: 1 A passa, volt quasi zero
    $('btnAccendi').click(); await aspetta(1200); $('btnAccSi').click(); await aspetta(6000);
    vero(!f.acceso && visibile('protMsg') && /pinze invertite/.test($('protMsg').textContent), 'corrente che passa con i volt quasi a zero: spegne da sola in pochi secondi e dice "pinze"');
    f.ohm = 20;

    $('btnAccendi').click(); await aspetta(1200); $('btnAccSi').click(); await aspetta(2500);
    f.staccaCavo(); await aspetta(1500);
    vero(/ANCORA ACCESA/.test($('allarmeTesto').textContent) && $('btnSpegni').disabled && !$('btnConn').disabled, 'cavo staccato: allarme "può essere ANCORA ACCESA", tasti spenti, Collega di nuovo attivo');
    vero(/sconosciuto/.test($('statoUscita').textContent), 'e lo stato dell\'uscita diventa "sconosciuto", non "spenta"');
    vero(app.veglia === 'spenta', 'cavo staccato: la veglia si spegne');
  } catch (e) { ko++; out.push('NO   errore nello scenario: ' + (e && e.stack || e)); }
  const pre = document.createElement('pre'); pre.id = 'RISULTATI';
  pre.textContent = out.join('\n') + '\n' + ok + ' passate, ' + ko + ' fallite';
  document.body.appendChild(pre);
})();
