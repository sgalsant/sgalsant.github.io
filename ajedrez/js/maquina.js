/* Jugar contra la máquina (Stockfish, en esta pantalla y sin internet). La partida no se guarda.
   Con index.html?maquina=1 se abre directamente y se puede elegir el motor y ver sus datos (para pruebas). */
(function () {
  /* La máquina no comete errores graves a propósito. En cada turno valora varias jugadas («lineas») mirando unas cuantas por delante
     («profundidad»), descarta las que pierden más de un «margen» respecto a la mejor (en centésimas de peón) y elige al azar entre
     las que quedan. Antes de mover, compara más a fondo la elegida con la mejor y, si resulta que perdía más de lo permitido, juega la
     mejor. Si ve un mate seguro, lo juega.
     «omision» (niveles bajos): en ese tanto por uno de los turnos puede no darse cuenta de un regalo de quien juega, hasta el valor de
     un caballo o un alfil (OMISION_MAXIMA). Nunca empeora por ello la posición que ya tenía: no pierde nada suyo. */
  const NIVELES = [
    { id: 1, nombre: "Iniciación", ico: "🌱", color: "#2e8b57", sub: "Para dar los primeros pasos", lineas: 24, profundidad: 6, margen: 200, omision: 0.8 },
    { id: 2, nombre: "Fácil", ico: "🙂", color: "#1f7a9c", sub: "No siempre aprovecha tus fallos", lineas: 18, profundidad: 7, margen: 130, omision: 0.3 },
    { id: 3, nombre: "Medio", ico: "🤔", color: "#6a4c9c", sub: "Aprovecha casi todos tus fallos", lineas: 10, profundidad: 8, margen: 70 },
    { id: 4, nombre: "Difícil", ico: "🔥", color: "#b36b00", sub: "Casi siempre la mejor jugada", lineas: 6, profundidad: 10, margen: 20 },
    { id: 5, nombre: "Experto", ico: "🏅", color: "#b5473a", sub: "Siempre la mejor jugada", lineas: 1, profundidad: 18, margen: 0 }
  ];
  // Tiempo máximo por jugada (ms), para que en una pantalla lenta no haya que esperar
  const TIEMPO = 1500, TIEMPO_COMPROBAR = 1000, TIEMPO_UNICA = 2500, PROFUNDIDAD_COMPROBAR = 12;

  /* Valoración de una línea «info» del motor, para quien mueve */
  function leerLinea(texto) {
    const m = texto.match(/^info .*\bdepth (\d+) .*?\bmultipv (\d+) .*?\bscore (cp|mate) (-?\d+)\b.*? pv (\S+)/);
    return m && { n: +m[2], valor: m[3] === "cp" ? +m[4] : Math.sign(+m[4] || -1) * (100000 - Math.abs(+m[4]) * 100), jugada: m[5] };
  }
  const OMISION_MAXIMA = 350;
  /* memoria.valor: cómo creía estar la máquina tras su jugada anterior */
  async function decidir(buscar, nivel, memoria = {}, azar = Math.random) {
    const r = await buscar(nivel.lineas, `go depth ${nivel.profundidad} movetime ${nivel.lineas > 1 ? TIEMPO : TIEMPO_UNICA}`);
    const mejor = r.lineas.find(l => l.jugada === r.mejor);
    if (nivel.lineas === 1 || !mejor) return r.mejor;
    const despistada = memoria.valor !== undefined && azar() < (nivel.omision || 0);
    const minimo = v => Math.max(v - Math.max(OMISION_MAXIMA, nivel.margen), (despistada ? Math.min(v, memoria.valor) : v) - nivel.margen);
    const fin = l => { memoria.valor = l.valor; return l.jugada; };
    if (mejor.valor > 90000) return fin(mejor);
    const buenas = r.lineas.filter(l => l.valor >= minimo(mejor.valor)), elegida = buenas[Math.floor(azar() * buenas.length)];
    if (!elegida || elegida === mejor) return fin(mejor);
    const c = await buscar(2, `go depth ${PROFUNDIDAD_COMPROBAR} movetime ${TIEMPO_COMPROBAR} searchmoves ${r.mejor} ${elegida.jugada}`);
    const [a, b] = [mejor, elegida].map(x => c.lineas.find(l => l.jugada === x.jugada));
    return a && b && b.valor >= minimo(a.valor) ? fin(b) : fin(a || mejor);
  }
  if (typeof module !== "undefined") { module.exports = { NIVELES, leerLinea, decidir }; return; }

  const { el } = UI;
  let elegido = { nivel: 2, color: "w" };

  /* Motor, solo con ?maquina=1. null = lo que diga el ajuste del profesorado; 0 = sin WebAssembly; 1, 2, 3… = WebAssembly con esos hilos */
  const CLAVE_MOTOR = "ajedrez-maquina-motor";
  let hilosElegidos = (() => { if (!App.pruebaMaquina) return null; try { const v = localStorage.getItem(CLAVE_MOTOR); return v === null ? null : +v || 0; } catch (e) { return null; } })();
  function motorActual() {
    const max = MotorEvaluacion.maximoHilos, auto = MotorEvaluacion.versionesPosibles()[0];
    return Math.min(max, hilosElegidos === null ? (auto.tipo === "js" ? 0 : auto.hilos) : hilosElegidos);
  }
  const versionesElegidas = () => { const n = motorActual(); return MotorEvaluacion.versionesPosibles(n > 0, n); };
  const nombreMotor = v => v.tipo === "js" ? "sin WebAssembly" : `WebAssembly, ${v.hilos} ${v.hilos === 1 ? "hilo" : "hilos"}`;
  const decimal = n => n.toFixed(1).replace(".", ",");
  let M = null;

  /* ---------- Motor propio, aparte del de la barra de evaluación ---------- */
  class Rival {
    constructor() { this.memoria = {}; this.versiones = versionesElegidas(); this.listo = this.arrancar(); this.listo.catch(() => {}); }
    /* Prueba las versiones de la más potente a la más segura */
    async arrancar() {
      while (this.versiones.length && !this.cerrado) {
        const version = this.versiones.shift();
        try {
          this.w = await MotorEvaluacion.crear(version);
          this.w.onmessage = e => { if (this.oir) this.oir(String(e.data)); };
          await this.pedir("uci", "uciok", 20000);
          if (version.hilos > 1) this.w.postMessage("setoption name Threads value " + version.hilos);
          await this.pedir("isready", "readyok", 20000);
          this.version = version;
          return;
        } catch (e) { if (this.w) this.w.terminate(); this.w = null; }
      }
      throw new Error("sin motor");
    }
    pedir(orden, fin, plazo, alLeer) {
      return new Promise((ok, no) => {
        const t = setTimeout(() => no(new Error("sin respuesta")), plazo);
        this.w.onerror = e => { if (e.preventDefault) e.preventDefault(); clearTimeout(t); no(new Error("motor caído")); };
        this.oir = l => { if (alLeer) alLeer(l); if (l.startsWith(fin)) { clearTimeout(t); this.oir = null; ok(l); } };
        this.w.postMessage(orden);
      });
    }
    /* Si el motor falla a mitad de partida, se intenta una vez con uno nuevo */
    async pensar(jugadas, nivel, reintento = true) {
      try {
        await this.listo;
        const t0 = performance.now(), medida = { segundos: 0, profundidad: 0, posiciones: 0 };
        const buscar = async (cuantas, orden) => {
          const lineas = {};
          let ultima = "";
          this.w.postMessage("setoption name MultiPV value " + cuantas);
          this.w.postMessage("position startpos moves " + jugadas.join(" "));
          const fin = await this.pedir(orden, "bestmove", 20000, l => { const x = leerLinea(l); if (x) { lineas[x.n] = x; ultima = l; } });
          const dato = n => +(ultima.match(new RegExp("\\b" + n + " (\\d+)")) || [])[1] || 0;
          medida.profundidad = Math.max(medida.profundidad, dato("depth"));
          medida.posiciones += dato("nodes");
          return { lineas: Object.values(lineas), mejor: fin.split(" ")[1] };
        };
        const jugada = await decidir(buscar, nivel, this.memoria);
        medida.segundos = (performance.now() - t0) / 1000;
        this.medida = medida;
        return jugada;
      } catch (e) {
        if (!reintento || this.cerrado) throw e;
        if (this.w) this.w.terminate();
        this.versiones = MotorEvaluacion.versionesPosibles().slice(-1);
        this.listo = this.arrancar();
        return this.pensar(jugadas, nivel, false);
      }
    }
    cerrar() { this.cerrado = true; this.oir = null; if (this.w) this.w.terminate(); }
  }

  /* ---------- Elegir color y nivel ---------- */
  App.pantallas.maquina = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Jugar contra la máquina");
      const pintar = () => cuerpo.replaceChildren(
        el("div", { class: "maquina-color" }, el("b", {}, "¿Con qué color juegas?"),
          el("div", { class: "chips" }, ...[["w", "♔ Blancas"], ["b", "♚ Negras"], ["azar", "🎲 Al azar"]].map(([v, n]) =>
            el("button", { class: "chip", "aria-pressed": String(elegido.color === v), onclick: () => { elegido.color = v; pintar(); } }, n)))),
        App.pruebaMaquina ? selectorMotor(pintar) : "",
        el("p", { class: "intro-problemas" }, "Toca un nivel para empezar. Sin reloj."),
        el("div", { class: "niveles" }, ...NIVELES.map(n => el("button", { class: "tarjeta", style: `background:${n.color}`, onclick: () => { elegido.nivel = n.id; App.ir("maquinaPartida"); } },
          el("span", { class: "ico" }, n.ico), el("div", {}, el("b", {}, n.nombre), el("small", {}, n.sub))))),
        el("p", { class: "nota totales-problemas" }, "La partida no se guarda. La máquina es el programa Stockfish, en esta misma pantalla y sin internet."));
      pintar();
    }
  };

  function selectorMotor(pintar) {
    const max = MotorEvaluacion.maximoHilos, actual = motorActual();
    const opcion = (n, texto) => el("button", { class: "chip", disabled: n > max, "aria-pressed": String(n === actual), onclick: () => {
      hilosElegidos = n;
      try { localStorage.setItem(CLAVE_MOTOR, n); } catch (e) {}
      pintar();
    } }, texto);
    const cuantos = Math.max(4, max);
    return el("div", { class: "maquina-color maquina-motor" }, el("b", {}, "Motor (prueba)"),
      el("div", { class: "chips" }, opcion(0, "Sin WebAssembly"),
        ...Array.from({ length: cuantos }, (_, i) => opcion(i + 1, i ? `${i + 1} hilos` : "WebAssembly, 1 hilo"))),
      el("p", { class: "nota" }, max === 0 ? "Aquí no se puede usar WebAssembly: la aplicación está abierta desde un archivo o el navegador no lo admite."
        : max === 1 ? (window.crossOriginIsolated ? "Este equipo solo tiene un núcleo disponible para el navegador." : "Aquí solo se puede usar un hilo. Para usar más, abre la aplicación desde la dirección de Cloudflare.")
          : `Este equipo admite hasta ${max} hilos. El motor cambia la rapidez; la fuerza solo cambia en «Experto».`));
  }

  /* ---------- Partida ---------- */
  App.pantallas.maquinaPartida = {
    async montar(raiz) {
      const nivel = NIVELES.find(n => n.id === elegido.nivel);
      const config = Object.assign({}, CONFIG_INICIAL, Store.ajustes().ultimaConfig || {});
      const color = elegido.color === "azar" ? (Math.random() < .5 ? "w" : "b") : elegido.color;
      const bEval = el("button", { class: "btn peq", "aria-pressed": "false", title: "Mostrar u ocultar la barra de evaluación", onclick: alternarEval }, "📊 Evaluación");
      const { pantalla, cuerpo } = App.pantalla(raiz, `Contra la máquina · ${nivel.nombre}`, { volver: "maquina", acciones: [bEval] });
      cuerpo.remove();
      const zona = el("div", { class: "zona-tablero" }), lateral = el("div", { class: "lateral" });
      pantalla.append(el("div", { class: "juego visor problema maquina" }, zona, lateral));
      M = { nivel, config, color, zona, bEval, juego: new Reglas.Chess(), ocupado: true, fin: false, inicio: new Date().toISOString(), tiempo: UI.temporizadores(), rival: new Rival() };
      M.tablero = new Tablero(zona, {
        config, interactivo: true, orientacion: color,
        puedeMover: (sq, cod) => !M.ocupado && !M.fin && cod[0] === color,
        destinos: sq => Reglas.destinos(M.juego, sq),
        alMover: jugar,
        alNoPermitido: (de, a) => {
          const p = M.juego.get(de);
          if (M.fin || M.ocupado || !p) return;
          const t = p.color !== color ? "Esa pieza es de la máquina" : Reglas.motivoNoPermitida(M.juego, de, a);
          if (!t) return;
          ponerEstado("💡 " + t, "mal");
          M.aviso = setTimeout(() => { if (M && !M.fin && !M.ocupado) avisarTurno(); }, 3500);
        }
      });
      M.estado = el("div", { class: "estado-problema", role: "status" });
      M.lista = el("div", { class: "jugadas" });
      M.datos = el("div", { class: "nota datos-maquina" }, App.pruebaMaquina ? "Motor: preparándose…" : "");
      M.datos.hidden = !App.pruebaMaquina;
      M.bDeshacer = el("button", { class: "btn", onclick: deshacer }, "↶ Deshacer");
      M.bRendirse = el("button", { class: "btn", onclick: rendirse }, "🏳 Rendirse");
      lateral.append(
        el("div", { class: "info-partida info-problema" }, el("b", {}, `${color === "w" ? "♔" : "♚"} Juegas con ${color === "w" ? "blancas" : "negras"}`),
          el("div", { class: "nota" }, `Máquina: nivel ${nivel.nombre} ${nivel.ico}`)),
        M.estado, M.lista, M.datos,
        el("div", { class: "navegacion botones-maquina" }, M.bDeshacer, M.bRendirse));
      const yo = M;
      pintar();
      ponerEstado("Preparando la máquina…");
      await M.tablero.ponerPosicion(M.juego.fen(), { animar: false, sonido: false });
      if (M === yo) turno();
    },
    async antesDeSalir() {
      if (!M || M.fin || !M.juego.history().length) return true;
      if (document.querySelector(".modal-fondo")) return false;
      return !!(await UI.confirmar("Salir de la partida", "La partida contra la máquina no se guarda y se perderá. ¿Salir?", "Salir", "Seguir jugando"));
    },
    alInactividad() { if (M) M.fin = true; document.querySelectorAll(".modal-fondo").forEach(m => m.remove()); App.ir("inicio"); },
    desmontar() {
      if (!M) return;
      clearTimeout(M.aviso);
      M.tiempo.terminar();
      M.rival.cerrar();
      MotorEvaluacion.ceder(false);
      if (M.eval) M.eval.destruir();
      M.tablero.destruir();
      M = null;
    }
  };

  function ponerEstado(texto, tipo = "") { clearTimeout(M.aviso); M.estado.className = "estado-problema " + tipo; M.estado.textContent = texto; }
  const jugadas = () => M.juego.history({ verbose: true });

  function pintar() {
    const pasos = [{}, ...jugadas().map(m => ({ san: m.san, color: m.color }))];
    Comp.listaJugadas(M.lista, pasos, pasos.length - 1, null);
    // Se deshace hasta la última jugada propia: con negras, la primera de la máquina no cuenta
    M.bDeshacer.disabled = M.ocupado || M.fin || !jugadas().some(m => m.color === M.color);
    M.bRendirse.disabled = M.fin;
    if (M.eval) M.eval.poner(M.juego.fen(), { resultado: M.fin ? M.resultado : null });
  }
  function alternarEval() {
    if (M.eval) { M.eval.destruir(); M.eval = null; } else { M.eval = new BarraEvaluacion(M.zona, M.tablero); pintar(); }
    M.bEval.setAttribute("aria-pressed", String(!!M.eval));
  }

  async function mostrar(m, animar = true) {
    M.tablero.marcarUltima(m ? m.from : null, m ? m.to : null);
    M.tablero.marcarJaque(Reglas.reyEnJaque(M.juego));
    await M.tablero.ponerPosicion(M.juego.fen(), animar && m ? { pista: { de: m.from, a: m.to, promocion: m.promotion || null } } : { animar: false });
  }

  function turno() {
    if (M.juego.turn() !== M.color) { piensa(); return; }
    M.ocupado = false;
    pintar();
    avisarTurno();
  }
  const avisarTurno = () => ponerEstado(M.juego.inCheck() ? "¡Jaque! Te toca: protege a tu rey." : "Te toca mover.", "turno");

  async function jugar(de, a) {
    if (!M || M.ocupado || M.fin) return;
    const yo = M;
    M.ocupado = true;
    const promocion = await Comp.promocionDe(M.juego, de, a, M.config.piezas);
    if (M !== yo || M.fin) return;
    let m = null;
    if (promocion !== null) try { m = M.juego.move({ from: de, to: a, promotion: promocion }); } catch (e) {}
    if (!m) { M.ocupado = false; M.tablero.recolocar(); return; }
    pintar();
    await mostrar(m);
    if (M === yo && !M.fin && !acabada()) piensa();
  }

  async function piensa() {
    const yo = M;
    M.ocupado = true;
    MotorEvaluacion.ceder(true);
    pintar();
    ponerEstado(M.juego.history().length ? "La máquina está pensando…" : "Empieza la máquina…");
    let uci;
    try {
      // Al menos un momento, para que se vea bien la jugada anterior
      [uci] = await Promise.all([M.rival.pensar(jugadas().map(m => m.from + m.to + (m.promotion || "")), M.nivel), M.tiempo.esperar(700)]);
    } catch (e) {
      if (M === yo && !M.fin) ponerEstado("La máquina no funciona en este navegador. Prueba en otra pantalla.", "mal");
      return;
    } finally { if (M === yo) MotorEvaluacion.ceder(false); }
    if (M !== yo || M.fin) return;
    const r = M.rival, d = r.medida;
    M.datos.textContent = `Motor: ${nombreMotor(r.version)} · última jugada: ${decimal(d.segundos)} s, profundidad ${d.profundidad}, ${d.posiciones.toLocaleString("es-ES")} posiciones`;
    const m = M.juego.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
    await mostrar(m);
    if (M === yo && !M.fin && !acabada()) turno();
  }

  async function deshacer() {
    if (M.ocupado || M.fin) return;
    let m;
    M.rival.memoria = {};
    do m = M.juego.undo(); while (m && m.color !== M.color);
    await mostrar(jugadas().pop(), false);
    if (M) turno();
  }

  function acabada() {
    const j = M.juego;
    if (!j.isGameOver()) return false;
    if (j.isCheckmate()) terminar(j.turn() === "w" ? "0-1" : "1-0", "mate");
    else terminar("1/2-1/2", j.isStalemate() ? "ahogado" : j.isInsufficientMaterial() ? "material" : j.isThreefoldRepetition() ? "repeticion" : "cincuenta");
    return true;
  }
  async function rendirse() {
    const yo = M;
    if (await UI.confirmar("Rendirse", "¿Quieres rendirte? Ganará la máquina.", "Rendirme", "Seguir jugando") && M === yo && !M.fin) terminar(M.color === "w" ? "0-1" : "1-0", "rendicion");
  }

  async function terminar(resultado, causa) {
    const yo = M;
    M.fin = true; M.ocupado = true; M.resultado = resultado;
    pintar();
    const gano = resultado === (M.color === "w" ? "1-0" : "0-1"), tablas = resultado === "1/2-1/2";
    ponerEstado(tablas ? "Tablas." : gano ? "🏆 ¡Has ganado!" : "Ha ganado la máquina.", gano ? "bien" : "");
    if (causa === "mate") await M.tablero.efectoMate(Reglas.casillaRey(M.juego, M.juego.turn())); else Sonido.tocar(tablas ? "tablas" : "aviso");
    await yo.tiempo.esperar(1200);
    if (M !== yo) return;
    const maquina = `Máquina (${M.nivel.nombre})`, w = M.color === "w";
    const registro = {
      tipo: "partida", estado: "terminada", oficial: false, blancas: { id: null, nombre: w ? "Tú" : maquina, grupo: "" }, negras: { id: null, nombre: w ? maquina : "Tú", grupo: "" },
      inicio: M.inicio, fin: new Date().toISOString(), ritmo: null, resultado, causa, puntua: false, config: M.config,
      jugadas: jugadas().map(m => ({ de: m.from, a: m.to, promocion: m.promotion || null, san: m.san }))
    };
    const r = await UI.modal({ titulo: "Fin de la partida", clase: "fin-partida", cerrable: false,
      contenido: el("div", {}, el("p", { style: "font-size:26px;font-weight:800" }, tablas ? "🤝 Tablas" : gano ? "🏆 ¡Has ganado a la máquina!" : "Esta vez ha ganado la máquina"),
        el("p", {}, `Motivo: ${Reglas.CAUSAS[causa]}. Nivel: ${M.nivel.nombre}.`)),
      botones: [registro.jugadas.length ? { texto: "🔍 Repasarla", valor: "ver" } : null, { texto: "Cambiar nivel", valor: "nivel" }, { texto: "↺ Otra partida", valor: "otra", clase: "prim" }].filter(Boolean) });
    if (M !== yo) return;
    if (r === "ver") App.ir("visor", { registro, volver: "maquina" }); else App.ir(r === "otra" ? "maquinaPartida" : "maquina");
  }

  window.Maquina = { NIVELES, get estado() { return M; } };
})();
