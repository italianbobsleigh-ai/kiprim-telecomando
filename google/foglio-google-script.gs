/** @OnlyCurrentDoc */   // lo script può toccare SOLO questo foglio, nient altro del tuo account
/* Registro batterie Kiprim: riceve le righe dall'app del tablet e le aggiunge al foglio "Registro".
   COME SI USA
   Versione SENZA parola segreta: chi non conosce l'indirizzo /exec non può scrivere.
   (Se un giorno la vuoi: scrivila fra le virgolette di SEGRETO e la stessa nell'app.)
   1. Salva.
   2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
   3. Copia l'indirizzo che finisce con /exec e incollalo nell'app, scheda "Claude e Google". */

const SEGRETO = '';   // vuota = nessuna parola segreta

const COLONNE = ['id', 'quando', 'codice', 'tipo', 'volt_inizio', 'volt_fine', 'mAh', 'Wh', 'durata_min', 'cc_min', 'cv_min',
                 'V_impostati', 'A_impostati', 'fine_sotto_A', 'spenta_da', 'volt_misurati', 'momento', 'testo'];

function doPost(e) {
  const blocco = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (SEGRETO !== '' && d.segreto !== SEGRETO) return risposta({ok: false, errore: 'parola segreta sbagliata'});
    blocco.waitLock(20000);                       // due invii insieme non devono scrivere sulla stessa riga
    const foglio = prendiFoglio();
    const ultima = foglio.getLastRow();
    const visti = new Set(ultima > 1 ? foglio.getRange(2, 1, ultima - 1, 1).getValues().map(r => String(r[0])) : []);
    const nuove = (d.righe || [])
      .filter(r => r && r.id && !visti.has(String(r.id)))      // una riga già scritta non si ripete
      .slice(0, 2000)
      .map(r => COLONNE.map(c => pulisci(r[c])));
    if (nuove.length) foglio.getRange(ultima + 1, 1, nuove.length, COLONNE.length).setValues(nuove);
    return risposta({ok: true, scritte: nuove.length});
  } catch (err) {
    return risposta({ok: false, errore: String(err)});
  } finally {
    try { blocco.releaseLock(); } catch (err) {}
  }
}

// Aprendo l'indirizzo /exec nel browser si vede se lo script è pubblicato.
function doGet() { return risposta({ok: true, cosa: 'registro batterie Kiprim: lo script risponde'}); }

function prendiFoglio() {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  let foglio = file.getSheetByName('Registro');
  if (!foglio) foglio = file.insertSheet('Registro');
  if (foglio.getLastRow() === 0) {
    foglio.getRange(1, 1, 1, COLONNE.length).setValues([COLONNE]).setFontWeight('bold');
    foglio.setFrozenRows(1);
  }
  return foglio;
}

// I numeri restano numeri. Un testo che comincia con = + - @ viene scritto come testo, non come formula.
function pulisci(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number') return isFinite(v) ? v : '';
  v = String(v).slice(0, 5000);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function risposta(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
