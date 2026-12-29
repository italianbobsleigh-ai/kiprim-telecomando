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
console.log(ok + ' passate, ' + ko + ' fallite');
process.exit(ko ? 1 : 0);
