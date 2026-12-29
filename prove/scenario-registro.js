/* Prova del registro, di Claude e del foglio Google: tasti veri, alimentatore finto, internet finto. */
(async () => {
  const $ = id => document.getElementById(id);
  const aspetta = ms => new Promise(r => setTimeout(r, ms));
  const out = []; window.__out = out; let ok = 0, ko = 0;
  const vero = (c, cosa) => { if (c) ok++; else ko++; out.push((c ? 'ok   ' : 'NO   ') + cosa); };
  const scrivi = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event('input')); $(id).dispatchEvent(new Event('change')); };
  const visibile = id => !$(id).hidden;
  // La memoria grande del browser lavora col tempo vero, non con quello accelerato della prova: aspetto che la cosa succeda.
  const finche = async (cond, max) => { for (let i = 0; i < (max || 300) && !cond(); i++) await aspetta(100); return cond(); };

  // --- internet finto: Claude e Google ---
  const rete = {claude: [], google: [], rifiutaPieno: true, ricetta: null, foto: null};
  window.__fetchDiProva = async (url, opt) => {
    const corpo = JSON.parse(opt.body);
    const risp = (stato, j) => ({ok: stato >= 200 && stato < 300, status: stato, json: async () => j});
    if (url.includes('api.anthropic.com')) {
      rete.claude.push({corpo, testate: opt.headers});
      if (opt.headers['x-api-key'] !== 'sk-ant-api03-FINTAFINTAFINTAFINTA1234') return risp(401, {error: {message: 'invalid x-api-key'}});
      if (corpo.fallbacks && rete.rifiutaPieno) return risp(400, {error: {message: 'fallbacks: non accettato in questa prova'}});
      const schema = corpo.output_config.format && corpo.output_config.format.schema;
      let testo = 'REFERTO FINTO: la cella ha preso poca carica perché era quasi piena.';
      if (schema && schema.required.includes('si_puo_fare')) testo = JSON.stringify(rete.ricetta);
      else if (schema && schema.required.includes('cosa')) testo = JSON.stringify(rete.foto);
      return risp(200, {stop_reason: 'end_turn', content: [{type: 'thinking', thinking: ''}, {type: 'text', text: testo}]});
    }
    if (url.includes('script.google.com')) { rete.google.push(corpo); return risp(200, corpo.segreto === 'pippo' ? {ok: true, scritte: corpo.righe.length} : {ok: false, errore: 'parola segreta sbagliata'}); }
    throw new TypeError('rete finta: indirizzo sconosciuto');
  };

  try {
    await finche(() => reg.pronto && $('cellaSel').options.length > 1);
    vero(reg.pronto && reg.batterie.size === 20 && $('cellaSel').options.length === 21, 'registro pronto: 4 pacchi Vesco e 16 celle, tutte scegliibili nel telecomando');
    vero(faiCodice('ves', 1, 'cella', 3) === 'VES-01-C3' && faiCodice('MIL', 2, 'gruppo', 4) === 'MIL-02-G4' && faiCodice('sfu', 7, 'sfusa') === 'SFU-007' && faiCodice('AUT', 1, 'pacco') === 'AUT-01', 'i codici si compongono come deciso: VES-01-C3, MIL-02-G4, SFU-007, AUT-01');

    $('btnConn').click(); await aspetta(2500);
    const f = window.__finto;
    scrivi('cellaSel', 'VES-01-C2');
    $('btnAccendi').click(); await aspetta(1200);
    vero(!visibile('confAccendi') && /litio/.test($('esito').textContent) && !f.acceso, 'cella al litio scelta e 5 V nell\'apparecchio: Accendi si rifiuta');

    // --- cella guasta: l'app non accende ---
    await finche(() => guasta(reg.batterie.get('VES-04-C2')));
    const c2 = reg.batterie.get('VES-04-C2');
    vero(guasta(c2) && /pinze invertite/.test(c2.guastaPerche) && reg.eventi.some(e => e.id === 'guasta-VES-04-C2-20261215' && e.tipo === 'nota' && /GUASTA/.test(e.testo)) && carica('kiprim3.migr14', false) === true,
      'al primo avvio della versione 14 VES-04-C2 è segnata guasta, con la nota del 15/12 nella sua scheda');
    vero([...$('cellaSel').options].some(o => o.value === 'VES-04-C2' && /GUASTA/.test(o.textContent)), 'nel menu «Collegato ai morsetti» la cella guasta è scritta GUASTA');
    scrivi('cellaSel', 'VES-04-C2');
    vero(/GUASTA/.test($('cellaNota').textContent) && $('cellaNota').classList.contains('guasta'), 'scelta la cella guasta, sotto il menu compare l\'avviso');
    $('btnAccendi').click(); await aspetta(1200);
    vero(!visibile('confAccendi') && /GUASTA/.test($('esito').textContent) && /Non accendo/.test($('esito').textContent) && !f.acceso, 'cella guasta scelta: Accendi si rifiuta');
    scrivi('cellaSel', 'VES-04');
    $('btnAccendi').click(); await aspetta(1200);
    vero(!visibile('confAccendi') && /cella segnata come GUASTA \(VES-04-C2\)/.test($('esito').textContent) && !f.acceso, 'batteria intera con dentro una cella guasta: Accendi si rifiuta');
    scrivi('cellaSel', 'VES-01-C2');

    document.querySelectorAll('#chips .chip')[3].click(); await aspetta(1500);
    vero(f.v === 4.15 && f.i === 1 && $('pMinOn').checked && parseFloat($('pMin').value) === 0.10, 'la memoria «Cella Vesco» applica 4.15 V · 1 A e spunta da sola «se scende sotto 0.10»');

    $('pMinOn').checked = false; $('pMinOn').dispatchEvent(new Event('change'));
    $('btnAccendi').click(); await aspetta(1200);
    vero(visibile('confAccendi') && /nessuno spegnimento automatico è attivo/.test($('confAccendiTesto').textContent), 'senza nessuna condizione di fine, la conferma di Accendi lo dice chiaramente');
    $('btnAccNo').click();
    $('pMinOn').checked = true; $('pMinOn').dispatchEvent(new Event('change'));
    $('btnAccendi').click(); await aspetta(1200);
    vero(visibile('confAccendi') && !/nessuno spegnimento/.test($('confAccendiTesto').textContent), 'con la fine carica spuntata l\'avviso non c\'è');

    // chiave di Claude e foglio Google
    scrivi('cKey', 'chiave-sbagliata'); $('cSalva').click();
    vero(!carica('kiprim3.claudeKey', ''), 'una chiave che non sembra di Anthropic non viene salvata');
    scrivi('cKey', 'sk-ant-api03-FINTAFINTAFINTAFINTA1234'); $('cSalva').click();
    vero(carica('kiprim3.claudeKey', '').endsWith('1234') && $('cKey').value === '' && /…1234/.test($('cMsg').textContent) && $('cReferto').checked, 'chiave salvata: il campo si svuota e a schermo restano solo le ultime 4 lettere');
    scrivi('gUrl', 'https://esempio.it/exec'); $('gSalva').click();
    vero(!carica('kiprim3.gUrl', ''), 'un indirizzo che non è uno script di Google non viene salvato');
    scrivi('gUrl', 'https://script.google.com/macros/s/AKfycbFINTO_123-abc/exec'); scrivi('gSeg', 'pippo'); $('gOn').checked = true; $('gSalva').click();
    vero(carica('kiprim3.gOn', false) === true, 'foglio Google collegato');

    $('btnAccSi').click(); await aspetta(45000);
    vero(f.acceso, 'carica in corso sul finto alimentatore');
    vero(caricaAperta && caricaAperta.codice === 'VES-01-C2' && carica('kiprim3.caricaAperta', null).c.mah > 1, 'mentre carica, la carica in corso viene messa da parte ogni 5 secondi');
    $('btnSpegni').click(); await finche(() => reg.eventi.some(e => e.tipo === 'referto') && rete.google.length >= 2); await aspetta(300);
    const car = reg.eventi.find(e => e.tipo === 'carica'), ref = reg.eventi.find(e => e.tipo === 'referto');
    vero(car && visibile('fineCarica') && /Carica salvata nel registro di VES-01-C2/.test($('fineCaricaTesto').textContent) && /mAh/.test($('fineCaricaTesto').textContent) && /Spenta: spenta a mano col tasto SPEGNI/.test($('fineCaricaTesto').textContent),
      'a uscita spenta la carica è GIÀ nel registro, senza toccare niente, e il riquadro dice chi l\'ha spenta');
    vero(car.motivo === 'spenta a mano col tasto SPEGNI' && !car.parziale && caricaAperta === null && carica('kiprim3.caricaAperta', null) === null, 'la carica salvata porta il motivo dello spegnimento e non resta niente in sospeso');
    vero(car && car.codice === 'VES-01-C2' && car.mah > 1 && car.curva.length > 5 && car.vSet === 4.15 && car.fineA === 0.10 && car.durataMs > 40000, 'carica salvata con mAh, curva, valori impostati e soglia di fine');
    vero(ref && /REFERTO FINTO/.test(ref.testo) && /REFERTO FINTO/.test($('fcReferto').textContent) && ref.rif === car.id, 'referto automatico di Claude mostrato e salvato nella stessa scheda');
    vero(rete.claude.length === 2 && rete.claude[0].corpo.fallbacks === 'default' && !rete.claude[1].corpo.fallbacks && rete.claude[1].corpo.model === 'claude-opus-5-5', 'se la richiesta completa viene rifiutata, l\'app riprova con quella semplice');
    const ultimo = rete.claude[1];
    vero(ultimo.testate['anthropic-dangerous-direct-browser-access'] === 'true' && /VES-01-C2/.test(JSON.stringify(ultimo.corpo.messages)) && !/sk-ant/.test(JSON.stringify(ultimo.corpo)), 'a Claude arrivano i dati della cella e mai la chiave dentro il testo');
    vero(rete.google.length === 2 && rete.google[0].righe[0].tipo === 'carica' && rete.google[0].righe[0].codice === 'VES-01-C2' && rete.google[1].righe[0].tipo === 'referto' && !/sk-ant/.test(JSON.stringify(rete.google)), 'al foglio Google arrivano una riga per la carica e una per il referto, senza la chiave');
    vero(car.nelFoglio === true, 'la carica è segnata come già scritta nel foglio');
    vero(motivoChiaro('spegnimento automatico: corrente sotto 0.1 A per 20 s (fine carica)') === 'corrente sotto 0.1 A per 20 s (fine carica)' && /frontale/.test(motivoChiaro('letto dall\'apparecchio')), 'i motivi vengono scritti in chiaro: fine carica, frontale');

    // il riquadro adesso serve solo per la nota
    scrivi('fcNota', 'cella tiepida al tatto'); $('fcSalva').click(); await finche(() => reg.eventi.some(e => e.tipo === 'nota' && /cella tiepida/.test(e.testo)) && rete.google.length >= 3); await aspetta(200);
    const nota = reg.eventi.find(e => e.tipo === 'nota' && /cella tiepida/.test(e.testo));
    vero(nota && nota.codice === 'VES-01-C2' && nota.rif === car.id && rete.google[2].righe[0].tipo === 'nota' && reg.eventi.filter(e => e.tipo === 'carica').length === 1, 'la nota scritta nel riquadro finisce nella scheda e nel foglio, e la carica non viene salvata due volte');

    // seconda carica: la spegne il limite di tempo, senza nessuno davanti
    scrivi('cellaSel', 'VES-01-C3'); $('btnZero').click();
    scrivi('pTime', '0.75'); $('pTimeOn').checked = true; $('pTimeOn').dispatchEvent(new Event('change'));
    $('btnAccendi').click(); await aspetta(1200); $('btnAccSi').click();
    await finche(() => reg.eventi.filter(e => e.tipo === 'carica').length === 2 && reg.eventi.filter(e => e.tipo === 'referto').length === 2, 900); await aspetta(300);
    const car2 = reg.eventi.filter(e => e.tipo === 'carica')[1];
    vero(car2 && !f.acceso && car2.codice === 'VES-01-C3' && /raggiunti 0\.75 minuti/.test(car2.motivo) && !car2.parziale && car2.durataMs > 40000 && /Spenta: raggiunti 0\.75 minuti/.test($('fineCaricaTesto').textContent),
      'spegnimento automatico per tempo: la carica si salva da sola col motivo «raggiunti 0.75 minuti»');
    $('pTimeOn').checked = false; $('pTimeOn').dispatchEvent(new Event('change')); $('fcNo').click();
    scrivi('cellaSel', 'VES-01-C2');

    // --- scheda della cella ---
    mostraVista('reg'); reg.scelta = 'VES-01-C2'; disegnaElenco(); disegnaScheda(); await aspetta(300);
    vero($('vistaTele').hidden && !$('vistaReg').hidden && $('scheda').querySelectorAll('.ev').length === 3 && $('scheda').querySelector('.ev canvas'), 'la scheda di VES-01-C2 mostra carica (con la curva), referto e nota');
    const campo = n => $('scheda').querySelector('[data-campo=' + n + ']');
    campo('volt').value = '4.165'; campo('volt').closest('.modulo').querySelector('button').click(); await finche(() => reg.eventi.some(e => e.volt === 4.165)); await aspetta(300);
    vero(reg.eventi.some(e => e.tipo === 'misura' && e.volt === 4.165 && e.codice === 'VES-01-C2') && /4\.165 V/.test($('regLista').textContent), 'misura del multimetro salvata e visibile nell\'elenco');
    const riga = [...$('regLista').querySelectorAll('.voce')].find(b => /VES-01-C2/.test(b.textContent)), rigaP = [...$('regLista').querySelectorAll('.voce.pacco')].find(b => /VES-01/.test(b.textContent));
    vero(/4\.165 V · caricata il \d\d\/\d\d/.test(riga.textContent) && /celle caricate: 2 su 4/.test(rigaP.textContent) && [...$('regLista').querySelectorAll('.voce')].some(b => /VES-01-C1/.test(b.textContent) && /mai caricata/.test(b.textContent)),
      'nell\'elenco ogni cella dice ultima misura e data dell\'ultima carica, e il pacco quante celle sono state caricate');
    await salvaEvento({id: 'x1', codice: 'VES-01-C2', t: Date.now(), tipo: 'nota', testo: '<img src=x onerror="window.BUCATO=1"><b>ciao</b>'}); disegnaScheda(); await aspetta(300);
    vero(!window.BUCATO && !$('scheda').querySelector('.ev b') && /<b>ciao<\/b>/.test($('scheda').textContent), 'una nota con dentro dell\'HTML resta testo e non viene eseguita');

    for (const [c, v] of [['VES-01-C1', 4.150], ['VES-01-C3', 4.042], ['VES-01-C4', 4.006]]) await salvaEvento({id: nuovoId(), codice: c, t: Date.now(), tipo: 'misura', volt: v, quando: 'a riposo'});
    const d = sbilancio('VES-01');
    reg.scelta = 'VES-01'; disegnaElenco(); disegnaScheda(); await aspetta(200);
    vero(d && Math.abs(d.delta - 0.159) < 0.001 && /sbilanciate/.test(d.giudizio) && /Differenza/.test($('scheda').textContent) && $('scheda').querySelectorAll('.tab tr').length === 5, 'scheda del pacco: tabella delle 4 celle e giudizio «sbilanciate» con 0,159 V di differenza');

    // --- segnare una cella come guasta dalla scheda, e toglierlo ---
    reg.scelta = 'VES-02-C4'; disegnaElenco(); disegnaScheda(); await aspetta(200);
    const tastoScheda = t => [...$('scheda').querySelectorAll('button')].find(b => b.textContent === t);
    tastoScheda('Segna come guasta').click();
    campo('perche').value = 'non tiene la carica'; campo('perche').closest('.modulo').querySelector('.row button').click(); await finche(() => guasta(reg.batterie.get('VES-02-C4'))); await aspetta(300);
    vero(/GUASTA dal/.test($('scheda').textContent) && /non tiene la carica/.test($('scheda').textContent) && /GUASTA/.test($('regLista').textContent) && reg.eventi.some(e => e.codice === 'VES-02-C4' && /Segnata come GUASTA/.test(e.testo)) &&
      rete.google.some(g => g.righe.some(r => r.codice === 'VES-02-C4' && /GUASTA/.test(r.testo))), 'dalla scheda: «Segna come guasta» chiede il motivo, lo scrive nella scheda e nel foglio');
    reg.scelta = 'VES-02'; disegnaScheda(); await aspetta(100);
    vero(/cella segnata come GUASTA \(VES-02-C4\)/.test($('scheda').textContent), 'la scheda del pacco avvisa che dentro c\'è una cella guasta');
    reg.scelta = 'VES-02-C4'; disegnaScheda(); await aspetta(100);
    tastoScheda('Non è più guasta').click(); await aspetta(100);
    vero(guasta(reg.batterie.get('VES-02-C4')) && /Tocca ancora/.test($('scheda').textContent), 'togliere il segno di guasta chiede un secondo tocco');
    [...$('scheda').querySelectorAll('button')].find(b => /Tocca ancora/.test(b.textContent)).click(); await finche(() => !guasta(reg.batterie.get('VES-02-C4')));
    vero(!guasta(reg.batterie.get('VES-02-C4')) && !controlloRegistro(4.15, 1).vieta, 'al secondo tocco la cella torna normale');

    // --- ricetta ---
    mostraVista('tele');
    rete.ricetta = {si_puo_fare: true, tensione_V: 4.30, corrente_A: 1, fine_sotto_A: 0.1, minuti_massimi: null, spiegazione: 's', avvertenze: 'a'};
    scrivi('ricTesto', 'caricala più che puoi'); $('ricVai').click(); await finche(() => !$('ricVai').disabled); await aspetta(100);
    vero(/scartata/.test($('ricEsito').textContent) && $('setV').value === '4.15' && f.v === 4.15, 'ricetta con 4,30 V su una cella al litio: scartata dall\'app, campi non toccati');
    rete.ricetta.tensione_V = 4.10; rete.ricetta.corrente_A = 5;
    $('ricVai').click(); await finche(() => !$('ricVai').disabled); await aspetta(100);
    vero(/scartata/.test($('ricEsito').textContent) && $('setA').value === '1.000', 'ricetta con 5 A su una cella da 2,6 Ah: scartata');
    rete.ricetta = {si_puo_fare: true, tensione_V: 4.10, corrente_A: 0.8, fine_sotto_A: 0.08, minuti_massimi: 240, spiegazione: 'piano e sicuro', avvertenze: 'tocca la cella'};
    $('ricVai').click(); await finche(() => !$('ricVai').disabled); await aspetta(100);
    vero($('setV').value === '4.10' && $('setA').value === '0.800' && f.v === 4.15 && f.i === 1 && visibile('notaSporchi') && parseFloat($('pMin').value) === 0.08 && $('pTimeOn').checked && $('pTime').value === '240',
      'ricetta buona: riempie campi e spegnimenti, ma all\'apparecchio non manda niente');
    rete.ricetta = {si_puo_fare: false, tensione_V: null, corrente_A: null, fine_sotto_A: null, minuti_massimi: null, spiegazione: '', avvertenze: 'Serve sapere quanti Ah ha la batteria.'};
    scrivi('setV', '4.15'); $('ricVai').click(); await finche(() => !$('ricVai').disabled); await aspetta(100);
    vero(/non propone valori/.test($('ricEsito').textContent) && /quanti Ah/.test($('ricEsito').textContent) && $('setV').value === '4.15', 'se a Claude manca un dato lo chiede, e i campi restano come sono');

    // --- domanda ---
    scrivi('domTele', 'è normale?'); $('domTeleVai').click(); await finche(() => reg.eventi.some(e => e.tipo === 'domanda')); await aspetta(300);
    const dom = rete.claude[rete.claude.length - 1];
    vero(/REFERTO FINTO/.test($('domTeleRisp').textContent) && /telecomando_adesso/.test(JSON.stringify(dom.corpo.messages)) && reg.eventi.some(e => e.tipo === 'domanda' && e.domanda === 'è normale?'), 'domanda dal telecomando: parte con le misure del momento e resta nella scheda');

    // --- foto letta da Claude ---
    const cv = document.createElement('canvas'); cv.width = cv.height = 4; cv.getContext('2d').fillRect(0, 0, 4, 4);
    const foto = {id: 'f1', codice: 'VES-01-C2', t: Date.now(), tipo: 'foto', foto: cv.toDataURL('image/jpeg'), testo: ''};
    await salvaEvento(foto);
    rete.foto = {cosa: 'multimetro', volt: 4.151, marca: null, modello: null, capacita_mAh: null, chimica: null, testo_letto: 'display 4.151 V', sicuro: true};
    const dove = document.createElement('div'), tasto = document.createElement('button');
    await leggiFoto(foto, dove, tasto);
    const img = rete.claude[rete.claude.length - 1].corpo.messages[0].content[0];
    vero(img.type === 'image' && img.source.media_type === 'image/jpeg' && /Salva 4\.151 V/.test(dove.textContent) && !reg.eventi.some(e => e.volt === 4.151), 'foto del multimetro: Claude legge 4,151 V e l\'app chiede prima di salvarla');
    dove.querySelector('button').click(); await finche(() => reg.eventi.some(e => e.volt === 4.151));
    vero(reg.eventi.some(e => e.tipo === 'misura' && e.volt === 4.151 && e.quando === 'letta dalla foto'), 'dopo il tocco di conferma la misura letta dalla foto è nella scheda');
    vero(!rete.google.some(g => g.righe.some(r => r.tipo === 'foto' || /base64/.test(JSON.stringify(r)))), 'le foto non partono mai verso il foglio Google');

    // --- chiave sbagliata, importazione ---
    salva('kiprim3.claudeKey', 'sk-ant-api03-ALTRAALTRAALTRAALTRA9999');
    const r401 = await chiediClaude('prova', null, 100);
    vero(!r401.ok && /non è valida/.test(r401.perche), 'chiave rifiutata da Anthropic: messaggio chiaro');
    const msg = await importaRegistro({batterie: [{codice: 'AUT-01', tipo: 'pacco', sistema: 'AUT', pacco: 1, pos: 0, marca: 'Varta'}, {codice: '<script>', tipo: 'pacco'}],
      eventi: [{id: 'imp1', codice: 'AUT-01', t: Date.now(), tipo: 'misura', volt: 12.61}, {id: 'imp2', codice: 'NON-ESISTE', t: 1, tipo: 'nota'}]});
    vero(reg.batterie.has('AUT-01') && !reg.batterie.has('<script>') && reg.eventi.some(e => e.id === 'imp1') && !reg.eventi.some(e => e.id === 'imp2') && /1 schede e 1 voci/.test(msg), 'importazione: entra solo ciò che ha un codice valido');

    // --- il cavo si stacca durante una carica: resta la traccia ---
    salva('kiprim3.claudeReferto', false);
    scrivi('cellaSel', 'VES-01-C4'); $('btnZero').click();
    $('btnAccendi').click(); await aspetta(1200); $('btnAccSi').click(); await aspetta(40000);
    const quanteG = rete.google.length;
    f.staccaCavo(); await finche(() => reg.eventi.some(e => e.tipo === 'carica' && e.parziale)); await aspetta(500);
    const tr = reg.eventi.find(e => e.tipo === 'carica' && e.parziale);
    vero(tr && tr.codice === 'VES-01-C4' && /collegamento perso/.test(tr.motivo) && /può essere rimasta accesa/.test(tr.motivo) && tr.mah > 1 && caricaAperta && caricaAperta.salvataId === tr.id && /Collegamento perso durante la carica di VES-01-C4/.test($('fineCaricaTesto').textContent),
      'cavo staccato a uscita accesa: nel registro resta la traccia con i dati fino all\'ultima misura');
    // dalla 15.4 la traccia aspetta: se la carica riprende, nel foglio va solo quella intera (prima ci andavano tutte e due, coi mAh doppi)
    vero(rete.google.length === quanteG && tr.daMandare && !tr.nelFoglio, 'finché la carica può riprendere, nel foglio Google la traccia non va');
    $('fcNo').click(); scordaCarica(); await svuotaCoda();
    vero(rete.google.length === quanteG + 1 && rete.google[quanteG].righe[0].tipo === 'carica (traccia)' && tr.nelFoglio && !tr.daMandare, 'quando è definitiva ci va, scritta come «carica (traccia)»');

    // --- l'app era stata chiusa a metà carica: alla riapertura la annota da sola ---
    const T0 = Date.now() - 3 * 3600e3;
    caricaAperta = {codice: 'VES-02-C1', tInizio: T0, salvataId: null, c: {tipo: 'carica', t: T0 + 600000, tInizio: T0, durataMs: 600000, ccMs: 600000, cvMs: 0, vInizio: 3.3, vFine: 3.6, aInizio: 1, aFine: 1, vPrima: null,
      mah: 166, wh: 0.57, vSet: 4.15, aSet: 1, fineA: 0.1, motivo: '', bucoS: 0, curva: [[0, 3.3, 1], [600, 3.6, 1]]}};
    await cercaCarichePerse();
    const ch = reg.eventi.find(e => e.codice === 'VES-02-C1' && e.tipo === 'carica');
    vero(ch && ch.parziale && /app chiusa o tablet spento/.test(ch.motivo) && ch.mah === 166 && /si è chiusa durante una carica di VES-02-C1/.test($('fineCaricaTesto').textContent), 'app chiusa a metà carica: alla riapertura la traccia è nel registro senza chiedere niente');
    await cercaCarichePerse();
    vero(reg.eventi.filter(e => e.codice === 'VES-02-C1' && e.tipo === 'carica').length === 1, 'riaprendo ancora, la stessa traccia non viene scritta due volte');
    $('fcNo').click(); scordaCarica();

    // --- una carica rimasta solo nel grafico salvato (come quella della notte): la propone ---
    const T1 = Date.now() - 8 * 3600e3, punti = [];
    for (let k = 0; k <= 120; k++) punti.push([T1 + k * 30000, +(3.3 + k * 0.007).toFixed(3), k < 100 ? 1 : 0.5, k < 118 ? 1 : 0, +(k * 8.3).toFixed(1), +(k * 0.03).toFixed(3), k < 100 ? 'CC' : 'CV']);
    salva('kiprim3.storia', {quando: T1 + 3600e3, p: punti});
    scrivi('cellaSel', '');
    await cercaCarichePerse();
    vero(visibile('fineCarica') && /Ho trovato nella memoria del tablet una carica/.test($('fineCaricaTesto').textContent) && /Scegli la cella/.test($('fineCaricaTesto').textContent) && $('fcSalva').textContent === 'Salva nel registro' && !reg.eventi.some(e => e.codice === 'VES-03-C1'),
      'carica rimasta solo nel grafico salvato: l\'app la trova e la PROPONE, senza salvarla da sola');
    $('fcSalva').click(); await aspetta(200);
    vero(visibile('fineCarica') && !reg.eventi.some(e => /recuperata/.test(e.motivo || '')), 'senza una cella scelta non la salva');
    scrivi('cellaSel', 'VES-03-C1');
    vero(/La salvo nel registro di VES-03-C1/.test($('fineCaricaTesto').textContent), 'scelta la cella, il riquadro dice dove la salverà');
    $('fcSalva').click(); await finche(() => reg.eventi.some(e => e.codice === 'VES-03-C1' && e.tipo === 'carica')); await aspetta(300);
    const rec = reg.eventi.find(e => e.codice === 'VES-03-C1' && e.tipo === 'carica');
    vero(rec && /recuperata dalla memoria del tablet/.test(rec.motivo) && /l'uscita risultava spenta/.test(rec.motivo) && !rec.parziale && Math.abs(rec.mah - 971.1) < 0.2 && rec.vSet === null && rec.curva.length > 50 && carica('kiprim3.caricaPersa', null) === null,
      'dopo il tocco la carica recuperata è nel registro, con mAh, curva e la scritta «recuperata»');
    $('fcNo').click(); await cercaCarichePerse();
    vero(!visibile('fineCarica'), 'una carica già recuperata non viene proposta di nuovo');
    punti.forEach(r => { r[0] -= 86400e3; }); salva('kiprim3.storia', {quando: T1, p: punti});
    await cercaCarichePerse();
    const proposta = visibile('fineCarica');
    $('fcNo').click(); await cercaCarichePerse();
    vero(proposta && !visibile('fineCarica') && reg.eventi.filter(e => /recuperata/.test(e.motivo || '')).length === 1, '«Non salvare» viene ricordato: quella carica non torna più fuori');

    // --- passaggio alla versione 14: le voci del 15/12 seguono il pacco rinominato ---
    await salvaEvento({id: 'vecchia1', codice: 'VES-01-C2', t: new Date(2026, 11, 15, 15, 22).getTime(), tipo: 'misura', volt: 3.227, quando: 'a riposo'});
    await salvaEvento({id: 'nuova1', codice: 'VES-01-C3', t: new Date(2026, 11, 16, 21, 40).getTime(), tipo: 'misura', volt: 3.12, quando: 'a riposo'});
    salva('kiprim3.migr14', false); await passaggio14();
    vero(reg.eventi.find(e => e.id === 'vecchia1').codice === 'VES-04-C2' && reg.eventi.find(e => e.id === 'nuova1').codice === 'VES-01-C3' && reg.eventi.filter(e => e.id === 'guasta-VES-04-C2-20261215').length === 1,
      'passaggio alla versione 14: la misura del 15/12 va sotto VES-04-C2, quelle del 16/12 restano su VES-01');

    // --- versione 15.2: la prima lettura a uscita accesa può essere 0 V (misura non ancora aggiornata) ---
    { const t0 = Date.now() - 600000, l = [];
      for (let k = 0; k < 10; k++) l.push({t: t0 + k * 1000, acceso: true, v: k === 0 ? 0 : 3.8 + k * 0.01, a: k === 0 ? 0 : 1, mah: k * 0.28, wh: k * 0.001, modo: 'CC'});
      const c = riassumiCarica('prova', l, 0);
      vero(c && c.vInizio === 3.81 && c.aInizio === 1, 'carica: i volt iniziali sono la prima lettura vera, non lo 0 di prima che il Kiprim aggiorni la misura (' + (c && c.vInizio) + ' V)'); }

    // --- rimane dopo un ricaricamento? rileggo dalla memoria grande ---
    const quante = reg.eventi.length;
    reg.batterie.clear(); reg.eventi = []; await caricaRegistro();
    vero(reg.batterie.size === 21 && reg.eventi.length === quante, 'tutto il registro si rilegge dalla memoria del tablet (' + quante + ' voci)');
  } catch (e) { ko++; out.push('ERRORE NELLO SCENARIO: ' + (e && e.stack || e)); }
  out.push('', ok + ' passate, ' + ko + ' fallite');
  const pre = document.createElement('pre'); pre.id = 'RISULTATI'; pre.textContent = out.join('\n'); document.body.appendChild(pre);
})();
