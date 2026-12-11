/* Finto alimentatore: risponde come il Kiprim DC310S, e sa guastarsi a comando.
   Si usa al posto del Trasporto vero. Funziona in Node e nel browser. */
class FintoAlimentatore {
  constructor(opz = {}) {
    this.v = opz.v ?? 5; this.i = opz.i ?? 0.1; this.acceso = opz.acceso ?? false;
    this.ohm = opz.ohm ?? 220;               // il carico attaccato ai morsetti
    this.ritardo = opz.ritardo ?? 5;         // ms per risposta
    this.errFuoriScala = opz.errFuoriScala ?? true;
    this.guasto = {ritardaProssima: 0, perdiProssima: 0, muto: false, scritturaRotta: false};
    this.ricevuti = [];                      // tutto quello che è arrivato all'apparecchio
    this.aperto = true;
    this.libero = 0;
    this.onDati = () => {}; this.onChiuso = () => {};
    this.enc = new TextEncoder(); this.dec = new TextDecoder();
  }
  scrivi(bytes) {
    if (!this.aperto || this.guasto.scritturaRotta) return Promise.reject(new Error('porta chiusa'));
    const cmd = this.dec.decode(bytes).trim();
    this.ricevuti.push({t: Date.now(), cmd});
    const r = this._rispondi(cmd.toLowerCase());
    if (r !== null) this._manda(r);
    return Promise.resolve();
  }
  _manda(r) {
    if (this.guasto.muto) return;
    if (this.guasto.perdiProssima > 0) { this.guasto.perdiProssima--; return; }
    let d = this.ritardo;
    if (this.guasto.ritardaProssima) { d = this.guasto.ritardaProssima; this.guasto.ritardaProssima = 0; }
    const quando = Math.max(Date.now() + d, this.libero + 1);   // un solo canale: risponde in ordine
    this.libero = quando;
    setTimeout(() => { if (this.aperto) this.onDati(this.enc.encode(r + '\r\n')); }, quando - Date.now());
  }
  _rispondi(c) {
    const vOut = this.acceso ? Math.min(this.v, this.i * this.ohm) : 0;
    const iOut = this.acceso ? Math.min(this.i, this.v / this.ohm) : 0;
    if (c === '*idn?') return 'KIPRIM,DC310S,00000000,FV:V5.2.0';
    if (c === 'output?') return this.acceso ? 'ON' : 'OFF';
    if (c === 'measure:voltage?') return vOut.toFixed(3);
    if (c === 'measure:current?') return iOut.toFixed(3);
    if (c === 'voltage?') return this.v.toFixed(3);
    if (c === 'current?') return this.i.toFixed(3);
    if (c === 'voltage:limit?') return '31.000';
    if (c === 'current:limit?') return '10.500';
    let m;
    if ((m = c.match(/^voltage (-?[\d.]+)$/))) { const x = parseFloat(m[1]); if (x < 0 || x > 30) return this.errFuoriScala ? 'ERR' : null; this.v = x; return null; }
    if ((m = c.match(/^current (-?[\d.]+)$/))) { const x = parseFloat(m[1]); if (x < 0 || x > 10) return this.errFuoriScala ? 'ERR' : null; this.i = x; return null; }
    if ((m = c.match(/^output ([01])$/))) { this.acceso = m[1] === '1'; return null; }
    return 'ERR';
  }
  staccaCavo() { this.aperto = false; this.onChiuso('cavo staccato'); }
  chiudi() { this.aperto = false; return Promise.resolve(); }
}
if (typeof module !== 'undefined') module.exports = {FintoAlimentatore};
