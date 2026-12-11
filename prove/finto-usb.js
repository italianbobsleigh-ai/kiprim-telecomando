/* Finto chip CH340 visto da WebUSB, con dietro il finto alimentatore.
   Controlla che la pagina prepari il chip come fa il driver di Linux:
   se la velocità o il formato sono sbagliati, l'alimentatore "non capisce" e tace. */
class FintoCH340 {
  constructor(alim) {
    this.alim = alim; this.vendorId = 0x1a86; this.productId = 0x7523; this.productName = 'USB Serial';
    this.opened = false; this.configuration = null; this.claimed = false;
    this.ctrl = [];                 // richieste di controllo ricevute, in ordine
    this.reg = {};                  // registri scritti
    this.coda = []; this.attesa = null; this.staccato = false;
    alim.onDati = bytes => { this.coda.push(...bytes); this._sveglia(); };
  }
  async open() { if (this.staccato) throw new DOMException('device gone', 'NotFoundError'); this.opened = true; }
  async close() { this.opened = false; this._sveglia(); }
  async selectConfiguration(n) {
    this.configuration = {configurationValue: n, interfaces: [{interfaceNumber: 0, alternates: [{interfaceClass: 0xff, endpoints: [
      {endpointNumber: 2, direction: 'in', type: 'bulk', packetSize: 32},
      {endpointNumber: 2, direction: 'out', type: 'bulk', packetSize: 32},
      {endpointNumber: 1, direction: 'in', type: 'interrupt', packetSize: 8}]}]}]};
  }
  async claimInterface(n) { if (!this.configuration) throw new Error('no config'); this.claimed = true; }
  async controlTransferIn(s, len) { this.ctrl.push(['in', s.request, s.value, s.index]); return {status: 'ok', data: new DataView(new Uint8Array([0x30, 0x00]).buffer)}; }
  async controlTransferOut(s) {
    this.ctrl.push(['out', s.request, s.value, s.index]);
    if (s.request === 0x9a) this.reg[s.value] = s.index;
    return {status: 'ok'};
  }
  pronto() { return this.claimed && this.reg[0x1312] === 0xcc83 && this.reg[0x2518] === 0xc3; }
  async transferOut(ep, data) {
    if (this.staccato || !this.opened) throw new DOMException('device gone', 'NetworkError');
    if (!this.pronto()) return {status: 'ok', bytesWritten: data.byteLength};   // velocità sbagliata: arriva spazzatura, nessuna risposta
    await this.alim.scrivi(new Uint8Array(data.buffer || data, data.byteOffset || 0, data.byteLength));
    return {status: 'ok', bytesWritten: data.byteLength};
  }
  _sveglia() { if (this.attesa) { const a = this.attesa; this.attesa = null; a(); } }
  async transferIn(ep, len) {
    while (true) {
      if (this.staccato || !this.opened) throw new DOMException('The transfer was cancelled.', 'AbortError');
      if (this.coda.length) {
        const n = Math.min(len, 32, this.coda.length, 1 + Math.floor(Math.random() * 12));   // pezzi spezzati come in USB
        const pezzo = new Uint8Array(this.coda.splice(0, n));
        return {status: 'ok', data: new DataView(pezzo.buffer)};
      }
      await new Promise(r => { this.attesa = r; });
    }
  }
  stacca() { this.staccato = true; this.opened = false; this._sveglia(); }
}

(() => {
  const usb = new EventTarget();
  usb.requestDevice = async opz => {
    const ok = opz.filters.some(f => f.vendorId === 0x1a86 && f.productId === 0x7523);
    if (!ok) throw new DOMException('No device selected.', 'NotFoundError');
    const alim = new FintoAlimentatore({ohm: 20, v: 5, i: 0.5, acceso: false});
    window.__finto = alim;
    window.__chip = new FintoCH340(alim);
    return window.__chip;
  };
  usb.staccaTutto = () => { const d = window.__chip; d.stacca(); const e = new Event('disconnect'); e.device = d; usb.dispatchEvent(e); };
  Object.defineProperty(navigator, 'usb', {value: usb, configurable: true});
})();
