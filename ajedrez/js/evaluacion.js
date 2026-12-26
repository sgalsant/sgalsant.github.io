/* Barra de evaluación con Stockfish (js/motor), en segundo plano y sin conexión.
 *   const b = new BarraEvaluacion(zona, tablero);  b.poner(fen, { de960, resultado });  b.destruir();
 * El valor va siempre desde el punto de vista de las blancas: + blancas, − negras. */
(function () {
  const { el } = UI;
  /* Tres versiones del mismo motor. Por defecto se usa la de JavaScript, que funciona en cualquier sitio, también al abrir el archivo
     directamente. El profesorado puede activar WebAssembly (más potente): con varios hilos si el servidor envía las cabeceras de
     «_headers» (Cloudflare sí, GitHub Pages no) y, si no, con uno. Se dejan al menos dos hilos libres para que la pantalla vaya
     fluida (RESERVA) y, con dos tableros, los demás se reparten entre los dos. */
  const RUTA_JS = "js/motor/stockfish-19-js.js", RUTA = "js/motor/stockfish-19-lite-single.js", RUTA_HILOS = "js/motor/stockfish-19-lite.js";
  const HAY_WASM = typeof WebAssembly === "object" && location.protocol !== "file:";
  const RESERVA = 2;
  const HILOS = !window.crossOriginIsolated || typeof SharedArrayBuffer === "undefined" ? 1
    : Math.max(1, Math.min(4, Math.floor(((navigator.hardwareConcurrency || 1) - RESERVA) / (/[?&]mesa=/.test(location.search) ? 2 : 1))));
  /* De la preferida a la más segura: si una falla, se pasa a la siguiente */
  function versiones(wasm = !!Store.ajustes().webassembly, hilos = HILOS) {
    const v = [{ tipo: "js", hilos: 1 }];
    if (HAY_WASM && wasm) {
      v.unshift({ tipo: "wasm", ruta: RUTA, hilos: 1 });
      if (hilos > 1) v.unshift({ tipo: "wasm", ruta: RUTA_HILOS, hilos });
    }
    return v;
  }
  let codigoJs = null;
  function cargarJs() {
    return codigoJs = codigoJs || new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = RUTA_JS;
      s.onload = () => { ok(new Blob(["(" + window.MOTOR_JS + ")()"], { type: "text/javascript" })); s.remove(); };
      s.onerror = () => { codigoJs = null; s.remove(); no(new Error("sin motor")); };
      document.head.append(s);
    });
  }
  async function crearTrabajador(version) {
    if (version.tipo === "wasm") return new Worker(version.ruta);
    const url = URL.createObjectURL(await cargarJs()), w = new Worker(url);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return w;
  }
  const TIEMPO = 1200, PROFUNDIDAD = 22, CARGA_MAX = 20000, REPOSO = 30000;

  /* ---------- Motor: uno solo por página; siempre atiende a la última posición pedida ---------- */
  const Motor = {
    w: null, estado: "apagado",   // apagado | cargando | listo | error
    error: "", actual: null, siguiente: null, usuarios: 0, reinicios: 0, cedido: false, versiones: null, intento: 0, vistas: new Map(),

    get version() { return this.versiones ? this.versiones[0] : versiones()[0]; },

    async encender() {
      clearTimeout(this.reposo);
      if (this.estado !== "apagado") return;
      this.versiones = this.versiones || versiones();
      this.estado = "cargando";
      const intento = ++this.intento;
      this.espera = setTimeout(() => { if (!this.otraVersion()) this.fallar("El motor de análisis no ha respondido."); }, CARGA_MAX);
      let w;
      try { w = await crearTrabajador(this.version); }
      catch (e) { if (intento === this.intento && !this.otraVersion()) this.fallar("Este navegador no puede usar el motor de análisis."); return; }
      if (intento !== this.intento) { w.terminate(); return; }
      this.w = w;
      w.onmessage = e => { if (this.w === w) this.recibir(String(e.data)); };
      w.onerror = e => { if (e.preventDefault) e.preventDefault(); if (this.w === w) this.caido(); };
      w.postMessage("uci");
    },
    apagar() {
      this.intento++;
      clearTimeout(this.espera); clearTimeout(this.reposo);
      if (this.w) this.w.terminate();
      this.w = null; this.actual = null; this.estado = "apagado";
    },
    fallar(texto) {
      const p = this.siguiente || this.actual;
      this.apagar(); this.estado = "error"; this.error = texto; this.siguiente = null;
      if (p) p.avisar({ error: texto });
    },
    /* Si una versión falla, se sigue con la siguiente */
    otraVersion() {
      if (this.versiones.length < 2) return false;
      const p = this.siguiente || this.actual;
      this.versiones.shift();
      this.apagar(); this.siguiente = p; this.encender();
      return true;
    },
    /* Al cambiar el ajuste del profesorado */
    reconfigurar() { this.apagar(); this.versiones = null; this.siguiente = null; this.reinicios = 0; this.vistas.clear(); },
    /* Si el motor se cae, se reinicia una vez; si vuelve a fallar, se avisa. */
    caido() {
      if (this.otraVersion()) return;
      const p = this.siguiente || this.actual;
      if (this.reinicios++ >= 1) { this.fallar("El motor de análisis ha dejado de funcionar."); return; }
      this.apagar(); this.siguiente = p; this.encender();
    },

    /* p.orden y p.alAcabar(jugada) son opcionales: para pedir la mejor jugada (null si no se ha llegado a calcular) */
    pedir(p) {
      if (this.siguiente && this.siguiente.alAcabar) this.siguiente.alAcabar(null);
      this.siguiente = p;
      this.encender();
      if (this.estado === "error") { this.siguiente = null; p.avisar({ error: this.error }); return; }
      if (this.actual) { if (!this.actual.parada) { this.actual.parada = true; this.w.postMessage("stop"); } }
      else this.empezar();
    },
    /* Mientras piensa la máquina, la barra espera: así nunca calculan los dos motores a la vez y no se gastan los hilos reservados */
    ceder(si) {
      this.cedido = si;
      if (!si) this.empezar();
      else if (this.actual && !this.actual.parada) { this.actual.parada = true; if (this.w) this.w.postMessage("stop"); }
    },
    /* Quien usa el motor lo dice; si nadie lo usa durante un rato, se apaga */
    usar() { this.usuarios++; },
    dejar() {
      if (--this.usuarios > 0) return;
      clearTimeout(this.reposo);
      this.reposo = setTimeout(() => { if (this.usuarios <= 0 && this.estado !== "error") this.apagar(); }, REPOSO);
    },
    soltar(barra) {
      if (this.siguiente && this.siguiente.barra === barra) this.siguiente = null;
      if (this.actual && this.actual.barra === barra && !this.actual.parada) { this.actual.parada = true; if (this.w) this.w.postMessage("stop"); }
    },
    empezar() {
      if (this.estado !== "listo" || this.cedido || this.actual || !this.siguiente) return;
      const p = this.actual = this.siguiente;
      this.siguiente = null;
      this.w.postMessage("setoption name UCI_Chess960 value " + (p.de960 ? "true" : "false"));
      this.w.postMessage("position fen " + p.fen);
      this.w.postMessage(p.orden || `go depth ${PROFUNDIDAD} movetime ${TIEMPO}`);
    },
    recibir(linea) {
      if (linea.startsWith("uciok")) { if (this.version.hilos > 1) this.w.postMessage("setoption name Threads value " + this.version.hilos); this.w.postMessage("isready"); return; }
      if (linea.startsWith("readyok")) { clearTimeout(this.espera); this.estado = "listo"; this.empezar(); return; }
      const p = this.actual;
      if (!p) return;
      if (linea.startsWith("bestmove")) {
        this.actual = null;
        if (!p.parada && p.valor) { this.vistas.set(p.clave, p.valor); if (this.vistas.size > 400) this.vistas.delete(this.vistas.keys().next().value); }
        this.reinicios = 0;
        if (p.alAcabar) p.alAcabar(p.parada ? null : linea.split(" ")[1]);
        this.empezar();
        return;
      }
      const m = !p.parada && linea.match(/^info .*\bdepth (\d+) .*\bscore (cp|mate) (-?\d+)(?! (?:lower|upper)bound)/);
      if (!m || +m[1] < 6 && m[2] === "cp") return;   // las primeras vueltas dan saltos
      const n = +m[3] * (p.fen.split(" ")[1] === "w" ? 1 : -1);
      p.valor = m[2] === "mate" ? { mate: n } : { cp: n };
      p.avisar(p.valor);
    }
  };

  /* ¿Se puede analizar? El motor necesita una posición posible: un rey por bando y que no esté en jaque quien acaba de mover. */
  const claveDe = (fen, de960) => (de960 ? "960 " : "") + fen.split(" ").slice(0, 4).join(" ");
  function analizable(fen) {
    const [piezas, turno] = fen.split(" ");
    if ((piezas.match(/K/g) || []).length !== 1 || (piezas.match(/k/g) || []).length !== 1) return false;
    const filas = piezas.split("/");
    if (/p/i.test(filas[0] + filas[7])) return false;
    if ((piezas.match(/[A-Z]/g) || []).length > 16 || (piezas.match(/[a-z]/g) || []).length > 16) return false;
    try {
      const f = fen.split(" "); f[1] = turno === "w" ? "b" : "w"; f[3] = "-";
      return !Reglas.crearJuego(f.join(" "), { skipValidation: true }).inCheck();
    } catch (e) { return false; }
  }

  /* Parte de la barra para las blancas (0-100): se va llenando cada vez más despacio al crecer la ventaja */
  const parte = cp => Math.max(4, Math.min(96, 100 / (1 + Math.exp(-0.00368208 * cp))));
  function numero(cp) {
    const v = Math.abs(cp) / 100, t = v >= 9.95 ? String(Math.round(v)) : v.toFixed(1).replace(".", ",");
    return t === "0,0" ? t : (cp > 0 ? "+" : "−") + t;
  }

  class BarraEvaluacion {
    constructor(zona, tablero) {
      this.zona = zona; this.tablero = tablero;
      this.blancas = el("div", { class: "ev-blancas" });
      this.texto = el("span", { class: "ev-texto" }, "…");
      this.raiz = el("button", { class: "barra-eval", type: "button", onclick: () => this.explicar() }, this.blancas, el("i", { class: "ev-centro" }), this.texto);
      zona.classList.add("con-eval");
      zona.prepend(this.raiz);
      tablero.alGirar = () => this.orientar();
      Motor.usar();
      this.orientar();
      this.pintar(50, "…", "Preparando la evaluación", "espera");
    }
    destruir() {
      if (!this.raiz) return;
      this.raiz.remove(); this.raiz = null;
      this.zona.classList.remove("con-eval", "eval-tumbada");
      this.tablero.alGirar = null;
      Motor.soltar(this);
      Motor.dejar();
    }

    /* Las blancas de la barra, del mismo lado que en el tablero */
    orientar() {
      const g = (this.tablero.rotacion + (this.tablero.op.orientacion === "b" ? 180 : 0)) % 360;
      this.raiz.dataset.blancas = { 0: "abajo", 90: "izquierda", 180: "arriba", 270: "derecha" }[g] || "abajo";
      this.zona.classList.toggle("eval-tumbada", g === 90 || g === 270);
    }

    /* resultado: solo si la partida ha acabado en esta posición ("1/2-1/2" se muestra como tablas) */
    poner(fen, { de960 = false, resultado = null } = {}) {
      if (!this.raiz) return;
      const clave = claveDe(fen, de960);
      this.clave = clave;
      Motor.soltar(this);
      const fijo = this.sinMotor(fen, resultado);
      if (fijo) { this.pintar(...fijo); return; }
      const vista = Motor.vistas.get(clave);
      if (vista) { this.mostrar(vista); return; }
      if (Motor.estado !== "listo" && Motor.estado !== "error") this.pintar(50, "…", "Cargando el motor de análisis", "espera");
      else this.raiz.classList.add("pensando");
      Motor.pedir({ barra: this, fen, clave, de960, avisar: v => { if (this.raiz && this.clave === clave) this.mostrar(v); } });
    }
    sinMotor(fen, resultado) {
      if (!analizable(fen)) return [50, "–", "Esta posición no se puede evaluar: hacen falta los dos reyes y que sea una posición posible en una partida.", "espera"];
      let g; try { g = Reglas.crearJuego(fen, { skipValidation: true }); } catch (e) { return [50, "–", "Esta posición no se puede evaluar.", "espera"]; }
      if (g.isCheckmate()) return g.turn() === "b" ? [100, "1-0", "Jaque mate: ganan las blancas."] : [0, "0-1", "Jaque mate: ganan las negras."];
      if (resultado === "1/2-1/2" || g.isStalemate() || g.isInsufficientMaterial()) return [50, "½", "Tablas."];
      return null;
    }
    mostrar(v) {
      if (v.error) { this.pintar(50, "✕", v.error, "error"); return; }
      if (v.mate != null) {
        const b = v.mate > 0, n = Math.abs(v.mate);
        this.pintar(b ? 100 : 0, "M" + n, `Las ${b ? "blancas" : "negras"} pueden dar jaque mate en ${n} ${n === 1 ? "jugada" : "jugadas"}.`);
        return;
      }
      const p = Math.abs(v.cp) / 100, quien = v.cp > 0 ? "blancas" : "negras", n = numero(v.cp).replace(/^[+−]/, "");
      this.pintar(parte(v.cp), numero(v.cp), p < .5 ? "La posición está igualada."
        : `${p < 1.5 ? "Ligera ventaja" : p < 3 ? "Ventaja clara" : "Ventaja decisiva"} de las ${quien}: como tener ${n === "1,0" ? "un peón" : n + " peones"} de más.`);
    }
    pintar(blancas, texto, explicacion, clase = "") {
      this.raiz.style.setProperty("--b", blancas + "%");
      this.raiz.className = "barra-eval " + clase + (blancas >= 50 ? " mandan-blancas" : " mandan-negras");
      this.texto.textContent = texto;
      this.explicacion = explicacion;
      this.raiz.title = explicacion;
      this.raiz.setAttribute("aria-label", "Evaluación " + texto + ". " + explicacion);
    }
    explicar() {
      UI.modal({ titulo: "📊 Evaluación: " + this.texto.textContent, contenido: el("div", {}, el("p", {}, el("b", {}, this.explicacion)),
        el("p", {}, "La barra muestra quién está mejor si, a partir de ahora, se jugara de forma perfecta. Se mide en peones: + si van mejor las blancas y − si van mejor las negras. «M3» significa que hay jaque mate en 3 jugadas."),
        el("p", { class: "nota" }, "No dice quién va a ganar: todavía se puede acertar o fallar en cada jugada. La calcula el programa Stockfish en esta misma pantalla, sin internet" + (Motor.version.tipo === "js" ? "." : ", con WebAssembly" + (Motor.version.hilos > 1 ? ` y ${Motor.version.hilos} hilos a la vez.` : ".")))),
        botones: [{ texto: "Entendido", valor: true, clase: "prim" }] });
    }
  }
  window.BarraEvaluacion = BarraEvaluacion;
  window.MotorEvaluacion = Motor;
  Motor.analizable = analizable; Motor.claveDe = claveDe;
  Motor.versionesPosibles = versiones; Motor.crear = crearTrabajador;   // los usa también la partida contra la máquina
  Motor.posible = HAY_WASM ? HILOS : 0;   // hilos que habría con WebAssembly; 0 si aquí no se puede usar
})();
