/* Finto EBC-A20 dietro un finto chip CH340, più un finto navigator.usb con DUE apparecchi
   (Kiprim ed EBC, tutti e due "USB Serial" 1a86:7523, come sul banco vero).
   Come quello vero lavora da solo, con o senza tablet: i mAh li conta sull'orologio (se l'orologio salta avanti, recupera)
   e il contatore riparte da zero a ogni avvio. Da 10 Ah in su scrive i mAh nell'altro modo, a passi di 10.
   L'EBC parla solo se il chip è preparato a 9600 baud con parità dispari (registri 0x1312=0xb282, 0x2518=0xcb):
   altrimenti manda spazzatura, come farebbe davvero. */
class FintoEbc {
  constructor(opz = {}) {
    this.capMah = opz.capMah ?? 3; this.rInt = opz.rInt ?? 0.05; this.vPieno = opz.vPieno ?? 4.18; this.vVuoto = opz.vVuoto ?? 2.9;
    this.mah = 0; this.stato = 'fermo'; this.aSet = 1; this.vStacco = 3; this.minuti = 0; this.tPartenza = 0;      // mah = quanto manca alla batteria
    this.mahPartenza = 0; this.wh = 0; this.modo = 'CC'; this.vSet = 4.2; this.aFine = 0.1; this.tPasso = Date.now();
    this.pinze = opz.pinze ?? 'giuste';         // 'giuste' | 'staccate'
    this.muto = false; this.ricevuti = []; this.firmwareFino = Date.now() + 1500;
    this.onDati = () => {};
    this.giro = setInterval(() => this._passo(), 100);
  }
  vVuota() { return this.pinze === 'staccate' ? 0 : this.vVuoto + (this.vPieno - this.vVuoto) * Math.max(0, 1 - this.mah / this.capMah); }
  contatore() { return Math.abs(this.mah - this.mahPartenza); }
  // gli ampere che passano: in scarica quelli impostati, in carica (coi tasti dell'EBC) calano man mano che la batteria si riempie
  ampere() { return this.modo === 'CV' ? Math.min(this.aSet, Math.max(0, (this.vSet - this.vVuota()) / this.rInt)) : this.aSet; }
  _lavora(ora) {
    let s = Math.max(0, ora - this.tPasso) / 1000;
    this.tPasso = ora;
    while (this.stato === 'attivo' && s > 1e-6) {
      const d = Math.min(1, s), a = this.ampere(), carica = this.modo === 'CV';
      s -= d;
      this.mah += (carica ? -1 : 1) * a * 1000 * d / 3600;
      const v = this.vVuota() + (carica ? 1 : -1) * a * this.rInt;
      this.wh += v * a * d / 3600;
      if (carica ? a <= this.aFine : !this.sordo && v <= this.vStacco || (this.minuti && ora - s * 1000 - this.tPartenza >= this.minuti * 60000)) { this.stato = 'finito'; this.tFine = ora - s * 1000; }
    }
  }
  _parti(ora) { this.stato = 'attivo'; this.tPartenza = this.tPasso = ora; this.mahPartenza = this.mah; this.wh = 0; }
  // partita coi tasti, senza il tablet
  dalFrontale(o) { Object.assign(this, {modo: 'CC', minuti: 0}, o); this._parti(Date.now()); }
  _passo() {
    this._lavora(Date.now());
    if (this.muto) return;
    const attivo = this.stato === 'attivo', carica = this.modo === 'CV';
    const eco = this.prima && Date.now() < this.tEco ? this.prima : this;      // le impostazioni le ripete in centesimi di volt e di ampere, come quello vero
    const a = attivo ? this.ampere() : 0, v = this.vVuota() + (carica ? 1 : -1) * a * this.rInt;
    const c = n => EBCP.cod240(Math.max(0, Math.round(n)));
    const conta = n => { n = Math.floor(n + 1e-6); if (n < 10000) return [Math.floor(n / 240), n % 240]; const k = Math.floor(n / 10) + 2048; return [128 | Math.floor(k / 240), k % 240]; };
    const cmd = (Date.now() < this.firmwareFino ? (attivo ? 0x6e : 0x64) : {fermo: 0x00, attivo: 0x0a, finito: 0x14}[this.stato]) + (carica ? 2 : 0);
    const dati = cmd >= 0x64
      ? [cmd, ...c(a * 100), ...c(v * 1000), ...conta(this.contatore()), 0, 0, ...c(302), ...c(2988), ...c(2087), 0x09]
      : [cmd, ...c(a * 100), ...c(v * 1000), ...conta(this.contatore()), 0, 0, ...c(eco.aSet * 100), ...(carica ? [...c(eco.vSet * 100), ...c(eco.aFine * 100)] : [...c(eco.vStacco * 100), ...c(eco.minuti)]), 0x09];
    this.onDati(new Uint8Array([0xfa, ...dati, EBCP.somma(dati), 0xf8]));
  }
  scrivi(b) {
    const x = Array.from(b);
    this.ricevuti.push(x.map(y => y.toString(16).padStart(2, '0')).join(' '));
    if (x.length !== 10 || x[0] !== 0xfa || x[9] !== 0xf8 || EBCP.somma(x.slice(1, 8)) !== x[8]) return Promise.resolve();
    const n = i => EBCP.dec240(x[i], x[i + 1]);
    if (x[1] === 0x01) { this.prima = {aSet: this.aSet, vStacco: this.vStacco, minuti: this.minuti}; this.tEco = Date.now() + (this.ecoVecchio || 0); this.aSet = n(2) / 100; this.vStacco = n(4) / 100; this.minuti = n(6); this.modo = 'CC'; this._parti(Date.now()); }
    if (x[1] === 0x02) { if (this.stato === 'attivo') this.stato = 'fermo'; }
    return Promise.resolve();
  }
}

class FintoCH340Ebc extends FintoCH340 {
  constructor(e) {
    super({set onDati(f) {}, scrivi: () => Promise.resolve()});
    this.ebc = e;
    e.onDati = bytes => {
      if (!this.opened) return;
      this.coda.push(...(this.pronto() ? bytes : bytes.map(b => (b * 7 + 3) & 0xff)));   // formato sbagliato: spazzatura
      this._sveglia();
    };
  }
  pronto() { return this.claimed && this.reg[0x1312] === 0xb282 && this.reg[0x2518] === 0xcb; }
  // come Android: la prima apertura aspetta che la persona risponda al permesso
  async open() { if (this.permesso) { const ms = this.permesso; this.permesso = 0; await new Promise(r => setTimeout(r, ms)); } return super.open(); }
  async transferOut(ep, data) {
    if (this.staccato || !this.opened) throw new DOMException('device gone', 'NetworkError');
    if (this.pronto()) await this.ebc.scrivi(new Uint8Array(data.buffer || data, data.byteOffset || 0, data.byteLength));
    return {status: 'ok', bytesWritten: data.byteLength};
  }
}

(() => {
  const usb = new EventTarget();
  const alim = new FintoAlimentatore({ohm: 20, v: 5, i: 0.5, acceso: false});
  window.__finto = alim;
  window.__chip = new FintoCH340(alim);
  window.__ebcFinto = new FintoEbc();
  window.__chipEbc = new FintoCH340Ebc(window.__ebcFinto);
  window.__scelte = [];                 // cosa "sceglie" la persona nella finestra del browser, in ordine
  const permessi = new Set();
  usb.requestDevice = async opz => {
    const s = window.__scelte.shift();
    if (!s) throw new DOMException('No device selected.', 'NotFoundError');
    const d = s === 'ebc' ? window.__chipEbc : window.__chip;
    permessi.add(d);
    return d;
  };
  usb.getDevices = async () => [...permessi].filter(d => !d.staccato);
  usb.riattacca = d => { Object.assign(d, {staccato: false, opened: false, configuration: null, claimed: false, reg: {}, coda: []}); };
  usb.stacca = d => { d.stacca(); const e = new Event('disconnect'); e.device = d; usb.dispatchEvent(e); };
  Object.defineProperty(navigator, 'usb', {value: usb, configurable: true});
})();
