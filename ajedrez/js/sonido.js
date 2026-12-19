/* Sonidos sintetizados con Web Audio: no hacen falta archivos ni licencias. */
(function () {
  let ac = null;
  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function tono(f, dur, vol, retraso = 0, tipo = "triangle") {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + retraso;
    const o = a.createOscillator(), g = a.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.5, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  window.Sonido = {
    activo: true,
    tocar(tipo) {
      if (!this.activo) return;
      switch (tipo) {
        case "mover": tono(420, 0.09, 0.35); break;
        case "captura": tono(220, 0.16, 0.5); tono(520, 0.06, 0.25, 0.02); break;
        case "jaque": tono(660, 0.12, 0.3); tono(880, 0.15, 0.3, 0.12); break;
        case "promo": [523, 659, 784, 1046].forEach((f, i) => tono(f, 0.18, 0.25, i * 0.08)); break;
        case "mate": [392, 330, 262, 196].forEach((f, i) => tono(f, 0.35, 0.3, i * 0.18)); break;
        case "tablas": [440, 440].forEach((f, i) => tono(f, 0.25, 0.25, i * 0.25)); break;
        case "poner": tono(700, 0.06, 0.25); break;
        case "quitar": tono(300, 0.08, 0.25); break;
        case "aviso": tono(880, 0.1, 0.25); tono(880, 0.1, 0.25, 0.15); break;
        case "tiempo": [880, 660, 440].forEach((f, i) => tono(f, 0.2, 0.3, i * 0.15, "square")); break;
        case "reloj": tono(1400, 0.04, 0.3, 0, "square"); tono(700, 0.05, 0.2, 0.03); break;
        case "error": tono(160, 0.15, 0.3, 0, "sawtooth"); break;
      }
    }
  };
})();
