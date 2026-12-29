/* Prova della via USB: chip CH340 finto + alimentatore finto. */
(async () => {
  const $ = id => document.getElementById(id);
  const aspetta = ms => new Promise(r => setTimeout(r, ms));
  const out = []; let ok = 0, ko = 0;
  const vero = (c, cosa) => { if (c) ok++; else ko++; out.push((c ? 'ok   ' : 'NO   ') + cosa); };
  try {
    $('via').value = 'usb'; $('via').dispatchEvent(new Event('change'));
    vero(/USB diretto/.test($('viaNota').textContent), 'scelta "USB diretto": la pagina dice che userà il driver CH340');
    $('btnConn').click(); await aspetta(3000);
    const c = window.__chip, f = window.__finto;
    const sequenza = c.ctrl.map(x => x[0] + ':' + x[1].toString(16) + ':' + x[2].toString(16) + ':' + x[3].toString(16)).join(' ');
    vero(sequenza === 'in:5f:0:0 out:a1:0:0 out:9a:1312:cc83 out:9a:2518:c3 out:a4:ffff:0', 'chip preparato come il driver di Linux (' + sequenza + ')');
    vero($('state').textContent === 'Kiprim: collegato' && /KIPRIM/.test($('ident').textContent), 'collega via USB e legge l\'identità');
    vero(/5\.00 V · limite 0\.500 A/.test($('veri').textContent), 'legge i valori impostati anche con le risposte spezzate a pezzi');
    $('btnAccendi').click(); await aspetta(1200);
    $('btnAccSi').click(); await aspetta(2500);
    vero(f.acceso && /ACCESA/.test($('statoUscita').textContent), 'accende via USB dopo la conferma');
    vero($('mA').textContent === '0.250', 'misura 0.250 A su 20 ohm a 5 V');
    $('btnSpegni').click(); await aspetta(1500);
    vero(!f.acceso && /spenta/.test($('statoUscita').textContent), 'SPEGNI via USB');
    $('btnAccendi').click(); await aspetta(1200); $('btnAccSi').click(); await aspetta(2500);
    navigator.usb.staccaTutto(); await aspetta(1500);
    vero(!$('allarme').hidden && /ANCORA ACCESA/.test($('allarmeTesto').textContent), 'cavo USB staccato a uscita accesa: allarme rosso');
    vero(!$('btnConn').disabled, 'Collega di nuovo attivo');
  } catch (e) { vero(false, 'eccezione: ' + e.message); }
  const pre = document.createElement('pre'); pre.id = 'RISULTATI';
  pre.textContent = out.join('\n') + '\n' + ok + ' passate, ' + ko + ' fallite';
  document.body.appendChild(pre);
})();
