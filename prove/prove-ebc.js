/* Prova del linguaggio dell'EBC con gli esempi di FRAMES.md (Kazhuu/ebc-battery-tester).
   Uso: node prove/prove-ebc.js  (oppure: node prove/prove-ebc.js pagina.html) */
const fs = require('fs'), path = require('path');
// Prende il linguaggio da ebc.js (sorgenti) oppure dalla pagina finita (index.html nel repository).
const sorg = ['ebc.js', 'index.html'].map(n => path.join(__dirname, '..', n)).find(f => fs.existsSync(f));
const tutto = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : fs.readFileSync(sorg, 'utf8');
const testo = tutto.slice(tutto.indexOf('const EBC = {'), tutto.indexOf('/* ---------------- da qui in giù'));
const {EBC, LettoreEbc} = new Function(testo + '\nreturn {EBC, LettoreEbc};')();
let ok = 0, ko = 0;
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(' ');
const vero = (c, cosa) => { if (c) ok++; else ko++; console.log((c ? 'ok   ' : 'NO   ') + cosa); };
vero(hex(EBC.collega()) === 'fa 05 00 00 00 00 00 00 05 f8', 'collega');
vero(hex(EBC.scollega()) === 'fa 06 00 00 00 00 00 00 06 f8', 'scollega');
vero(hex(EBC.ferma()) === 'fa 02 00 00 00 00 00 00 02 f8', 'ferma');
// FRAMES.md scrive 4b, ma 01^14^01^5a fa 4e (il suo stesso codice Rust fa lo XOR semplice: è un errore di battitura del documento)
vero(hex(EBC.scaricaCC(0.2, 3.3, 0)) === 'fa 01 00 14 01 5a 00 00 4e f8', 'scarica 200 mA stacco 3,3 V');
vero(hex(EBC.comando(0x07, 20, 330, 0)) === 'fa 07 00 14 01 5a 00 00 48 f8', 'esempio 0x07 del documento (48)');
vero(hex(EBC.comando(0x08, 10, 330, 0)) === 'fa 08 00 0a 01 5a 00 00 59 f8', 'esempio 0x08 del documento (59)');
vero(hex(EBC.comando(0x28, 300, 420, 10)) === 'fa 28 01 3c 01 b4 00 0a aa f8', 'esempio 0x28 del documento (aa)');
{ const f = EBC.comando(0x21, 100, 420, 10); vero(f[8] < 0xf0, 'somma mai sopra EF: carica 1 A 4,20 V 0,1 A (' + hex(f) + ')'); }
vero(hex(EBC.minuto(1)) === 'fa 0a 00 01 00 00 00 00 0b f8', 'minuto 1');
vero(hex(EBC.minuto(3)) === 'fa 0a 00 03 00 00 00 00 09 f8', 'minuto 3');
vero(hex(EBC.scaricaCC(20, 30, 999)).split(' ').every(x => x === 'fa' || x === 'f8' || parseInt(x, 16) < 0xf0) , 'valori massimi senza byte FA/F8 in mezzo');
let errato = false; try { EBC.cod240(240 * 240); } catch (e) { errato = true; }
vero(errato, 'numero troppo grande rifiutato');
// messaggio dell'EBC costruito a mano: scarica attiva, 1,00 A, 3,912 V, 123 mAh, impostati 1,00 A, 3,00 V, 0 min, EBC-A20
const c = n => EBC.cod240(n);
const dati = [0x0a, ...c(100), ...c(3912), ...c(123), 0, 0, ...c(100), ...c(300), ...c(0), 0x09];
const msg = [0xfa, ...dati, EBC.somma(dati), 0xf8];
const L = new LettoreEbc();
const rumore = [0x11, 0xf8, 0xfa, 0x00];                 // spazzatura e un falso inizio
let tutti = [];
const flusso = [...rumore, ...msg, ...msg];
for (let i = 0; i < flusso.length; i += 5) tutti.push(...L.aggiungi(flusso.slice(i, i + 5)));   // a pezzi
vero(tutti.length === 2, 'due messaggi trovati tra spazzatura e pezzi (' + tutti.length + ')');
const r = tutti[0] || {};
vero(r.modo === 'CC' && r.stato === 'attivo' && r.sommaOk, 'scarica CC attiva, somma giusta');
vero(Math.abs(r.a - 1) < 1e-9 && Math.abs(r.v - 3.912) < 1e-9 && r.mah === 123, 'misure: 1,000 A · 3,912 V · 123 mAh');
vero(Math.abs(r.aSet - 1) < 1e-9 && Math.abs(r.vStacco - 3) < 1e-9 && r.minuti === 0 && r.modello === 'EBC-A20', 'impostazioni e modello');
// un messaggio VERO dell'EBC-A20, riportato da Kazhuu (REVERSE_ENGINEERING.md): 3747 mV, 0 mA, 9 mAh, 1 W, stacco 3300 mV. Lo stacco è in centesimi di volt
{ const v = new LettoreEbc().aggiungi('fa 01 00 00 0f 93 00 09 00 00 00 01 01 5a 00 00 09 c7 f8'.split(' ').map(x => parseInt(x, 16)))[0] || {};
  vero(v.modo === 'CP' && v.stato === 'fermo' && v.v === 3.747 && v.a === 0 && v.mah === 9 && v.wSet === 1 && v.vStacco === 3.3 && v.sommaOk, 'messaggio vero dell\'EBC: 3,747 V · 9 mAh · 1 W · stacco ' + v.vStacco + ' V'); }
{ const cv = [0x0c, ...c(150), ...c(3900), ...c(7), 0, 0, ...c(150), ...c(415), ...c(10), 0x09], q = new LettoreEbc().aggiungi([0xfa, ...cv, EBC.somma(cv), 0xf8])[0] || {};
  vero(q.modo === 'CV' && q.vSet === 4.15 && q.aFine === 0.1 && q.aSet === 1.5, 'carica: impostati ' + q.vSet + ' V · ' + q.aSet + ' A, fine a ' + q.aFine + ' A'); }
const fw = [0x64, ...c(0), ...c(4100), ...c(0), 0, 0, ...c(302), ...c(2988), ...c(2087), 0x09];
const r2 = new LettoreEbc().aggiungi([0xfa, ...fw, EBC.somma(fw), 0xf8])[0] || {};
vero(r2.firmware && r2.versione === '3.0.2' && r2.stato === 'fermo', 'messaggio firmware 3.0.2');
const brutto = [0xfa, ...dati, EBC.somma(dati) ^ 1, 0xf8];
const L3 = new LettoreEbc(), r3 = L3.aggiungi(brutto)[0];
vero(r3 && !r3.sommaOk && L3.sommeSbagliate === 1, 'somma sbagliata: tenuto ma contato (difetto noto del firmware)');

// --- da 10 Ah in su il contatore cambia scala: 2048 + mAh / 10, col bit più alto acceso (ardiehl/EBC-controller e dev-strom/esp-ebc-mqtt)
{ const legge = (h, l) => EBC.leggi([0x0a, ...c(100), ...c(3912), h, l, 0, 0, ...c(100), ...c(300), ...c(0), 0x09]).mah;
  vero(legge(0x29, 0x9f) === 9999 && legge(0x8c, 0xa8) === 10000 && legge(0x8d, 0x80) === 12000 && legge(0x90, 0xd0) === 20000, 'mAh sopra i 10 Ah: 9999, 10000, 12000, 20000'); }

// --- i conti di una prova (EBC.conti)
{ const C = EBC.conti, H = 3600000, T0 = 1e12, uguale = (x, y, d) => Math.abs(x - y) <= d;
  const prova = o => Object.assign({modo: 'CC', tInizio: T0, tUlt: 0, vUlt: 4, aUlt: 1, mah: 0, wh: 0, bucoS: 0, ccMs: 0, cvMs: 0, aSet: 1, vStacco: 3, minuti: 0, campioni: []}, o);
  const msg = o => Object.assign({modo: 'CC', stato: 'attivo', a: 1, v: 4, mah: 0, aSet: 1, vStacco: 3, minuti: 0}, o);
  // dieci minuti a 1 A e 4 V, dieci messaggi al secondo: 166,7 mAh e 0,667 Wh
  const s = prova(); let t = T0;
  for (let k = 0; k <= 6000; k++, t += 100) C.segna(s, msg({mah: Math.floor(k * 0.1 / 3.6)}), t);
  vero(s.mah === 166 && uguale(s.wh, 0.6667, 0.001) && s.bucoS === 0, 'dieci minuti visti: ' + s.mah + ' mAh, ' + s.wh.toFixed(4) + ' Wh');
  // mezz'ora di sonno; il primo messaggio al risveglio è ancora uno vecchio rimasto in coda
  C.segna(s, msg({mah: 166}), t += H / 2); C.segna(s, msg({mah: 667, v: 3.8}), t += 100);
  vero(s.mah === 667 && uguale(s.wh, 0.6667 + 0.501 * 3.9, 0.003) && uguale(s.bucoS, 1800, 1), 'mezz\'ora non vista: ' + s.mah + ' mAh, ' + s.wh.toFixed(3) + ' Wh, buco ' + Math.round(s.bucoS) + ' s');

  const a = prova({mah: 500, tUlt: T0}), dopo = h => T0 + h * H;
  vero(C.continua(a, msg({mah: 1500}), dopo(1)) && C.continua(a, msg({mah: 1470}), dopo(1)), 'un\'ora a 1 A, 1000 mAh in più: è la stessa prova');
  vero(!C.continua(a, msg({mah: 700}), dopo(1)) && !C.continua(a, msg({mah: 20}), dopo(1)) && !C.continua(a, msg({mah: 2500}), dopo(1)), 'contatore più indietro, troppo poco o troppo avanti: è un\'altra');
  vero(!C.continua(a, msg({mah: 1500, a: 0.5}), dopo(1)) && !C.continua(a, msg({mah: 1500, modo: 'CV'}), dopo(1)) && !C.continua(a, msg({mah: 500 + 50000}), dopo(50)), 'altra corrente, altro lavoro, più di due giorni: è un\'altra');
  const cv = prova({modo: 'CV', mah: 500, tUlt: T0, vStacco: null});
  vero(C.continua(cv, msg({modo: 'CV', mah: 900, a: 0.3}), dopo(1)) && !C.continua(cv, msg({modo: 'CV', mah: 1700, a: 0.3}), dopo(1)), 'in carica la corrente cala: vale solo il massimo possibile');

  const fermo = o => msg(Object.assign({stato: 'finito', a: 0, v: 3.3}, o));
  vero(C.altra(a, fermo({mah: 1200}), dopo(3)) === '' && C.altra(a, fermo({mah: 500}), dopo(3)) === '', 'ricollegato a EBC fermo: il contatore è di quella prova');
  vero(/ripartito/.test(C.altra(a, fermo({mah: 0}), dopo(3))) && /impostazioni/.test(C.altra(a, fermo({mah: 1200, vStacco: 2.5}), dopo(3))) && /possibili/.test(C.altra(a, fermo({mah: 9000}), dopo(3))) && /tempo/.test(C.altra(a, fermo({mah: 1200}), dopo(60))), 'contatore azzerato, altro stacco, troppi mAh, troppo tempo: no, e dice perché');

  const finita = (s, r, ora, chi) => { const p = prova(Object.assign({tInizio: T0 - 2 * H, tUlt: T0, mah: 1990, vUlt: 3.02}, s)); p.campioni = [{t: T0 - 2000, v: p.vUlt + 0.01, a: 1, mah: p.mah}, {t: T0 - 1000, v: p.vUlt + 0.005, a: 1, mah: p.mah}]; return Object.assign({p}, C.fine(p, fermo(r), ora, chi || '')); };
  let f = finita({}, {mah: 1991}, T0 + 100);
  vero(f.motivo === 'stacco raggiunto (3.00 V)' && f.p.mah === 1991 && !f.interrotta && f.p.bucoS === 0, 'finita sotto gli occhi: ' + f.motivo + ', ' + f.p.mah + ' mAh');
  f = finita({vUlt: 3.9, mah: 1000}, {mah: 2000}, T0 + 5 * H);
  vero(f.p.mah === 2000 && uguale(f.p.tUlt, T0 + H, 1000) && f.p.campioni[f.p.campioni.length - 1].v === 3 && /stacco raggiunto .*non guardava/.test(f.motivo) && uguale(f.p.wh, 3.45, 0.01), 'finita mentre non guardavo: 1000 mAh dopo, cioè un\'ora dopo, non al ritorno');
  f = finita({vUlt: 3.7, minuti: 120}, {mah: 1999, v: 3.9}, T0 + 100);
  vero(f.motivo === 'tempo massimo raggiunto (120 min)' && !f.interrotta, f.motivo);
  f = finita({vUlt: 3.9}, {mah: 1990, v: 0}, T0 + 100);
  vero(f.interrotta === 'colpo' && /pinza staccata/.test(f.motivo), 'volt a zero di colpo: ' + f.motivo);
  f = finita({vUlt: 0.2, minuti: 0}, {mah: 1990, v: 0.1}, T0 + 100); vero(!f.interrotta, 'se era già tutto a zero da prima, non è un crollo');
  { const p = prova({tInizio: T0 - 2 * H, tUlt: T0, mah: 1990, vUlt: 0.2, campioni: [[4000, 3.92], [3000, 3.91], [2000, 3.9], [1000, 0.3], [0, 0.2]].map(([x, v]) => ({t: T0 - x, v, a: 1, mah: 1990}))}), r = C.fine(p, fermo({mah: 1990, v: 3.95}), T0 + 100, '');
    vero(r.interrotta === 'colpo' && p.campioni.length === 3, 'contatto che balla: volt crollati e poi tornati, è una prova interrotta, e quei volt non finiscono nella curva'); }
  vero(finita({vUlt: 3.6}, {mah: 1990, v: 3.8}, T0 + 100).interrotta === 'prima', 'finita dall\'EBC molto sopra lo stacco: lo dice');
  f = finita({vUlt: 3.9}, {mah: 1500 + 1990, v: 0}, T0 + 5 * H);
  vero(!f.interrotta && /se non le hai staccate tu/.test(f.motivo), 'finita mentre non guardavo e pinze a vuoto: non accuso, ma lo dico');
  vero(finita({vUlt: 3.9}, {stato: 'fermo'}, T0 + 100, 'tasto').motivo === 'fermata col tasto FERMA' && finita({vUlt: 3.9}, {stato: 'fermo'}, T0 + 100).motivo === 'fermata dal frontale dell\'EBC', 'fermata a mano: dal tablet o dal frontale');
  f = finita({mah: 1990}, {mah: 0}, T0 + 100);
  vero(f.p.mah === 1990, 'se a prova finita il contatore si azzera, resta l\'ultimo numero visto'); }
console.log(ok + ' passate, ' + ko + ' fallite');
process.exit(ko ? 1 : 0);
