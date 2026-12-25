/* Problemas de ajedrez (selección de la base de datos de Lichess, dominio público CC0).
 * El alumno elige un nivel y resuelve: encontrar la mejor jugada (o la serie de jugadas).
 * Solo se cuenta, para cada problema, cuántas veces se ha intentado y cuántas se ha resuelto.
 *
 * Formato de cada problema en PROBLEMAS (js/problemas-datos.js):
 *   [id de Lichess, FEN, jugadas UCI separadas por espacios, puntuación de dificultad, temas]
 * Comentarios (opcionales, solo de lectura): PROBLEMAS_PGN, en js/problemas-comentarios.js.
 * Como en Lichess, la FEN es la posición ANTES de la jugada del rival: la primera jugada la hace
 * la aplicación y a partir de ahí resuelve el alumno, con el color que queda con el turno.
 */
(function () {
  const { el, esc } = UI;

  const NIVELES = [
    { id: 1, nombre: "Iniciación", sub: "Para empezar", desde: 0, hasta: 900, color: "#2e8b57", ico: "🌱" },
    { id: 2, nombre: "Fácil", sub: "Primeras tácticas", desde: 900, hasta: 1200, color: "#1f7a9c", ico: "🙂" },
    { id: 3, nombre: "Medio", sub: "Hay que pensar un poco", desde: 1200, hasta: 1500, color: "#6a4c9c", ico: "🤔" },
    { id: 4, nombre: "Difícil", sub: "Para quien ya juega bien", desde: 1500, hasta: 1800, color: "#b36a00", ico: "🔥" },
    { id: 5, nombre: "Experto", sub: "Solo para valientes", desde: 1800, hasta: 9999, color: "#b5473a", ico: "🏅" }
  ];
  const nivelDe = r => NIVELES.find(n => r >= n.desde && r < n.hasta) || NIVELES[NIVELES.length - 1];

  // Temas de Lichess, en el orden en que se prefieren para la etiqueta del problema
  const TEMAS = [
    ["mateIn1", "Mate en 1"], ["mateIn2", "Mate en 2"], ["mateIn3", "Mate en 3"], ["mateIn4", "Mate en 4"], ["mateIn5", "Mate en 5 o más"],
    ["smotheredMate", "Mate de la coz"], ["backRankMate", "Mate del pasillo"], ["anastasiaMate", "Mate de Anastasia"], ["arabianMate", "Mate árabe"],
    ["bodenMate", "Mate de Boden"], ["hookMate", "Mate del gancho"], ["dovetailMate", "Mate de la cola de golondrina"],
    ["fork", "Ataque doble"], ["pin", "Clavada"], ["skewer", "Enfilada"], ["discoveredAttack", "Ataque a la descubierta"], ["doubleCheck", "Jaque doble"],
    ["hangingPiece", "Pieza sin defensa"], ["trappedPiece", "Pieza atrapada"], ["capturingDefender", "Eliminar al defensor"],
    ["deflection", "Desviación"], ["attraction", "Atracción"], ["interference", "Interferencia"], ["clearance", "Despeje"],
    ["intermezzo", "Jugada intermedia"], ["xRayAttack", "Rayos X"], ["sacrifice", "Sacrificio"], ["promotion", "Coronación"],
    ["advancedPawn", "Peón avanzado"], ["exposedKing", "Rey expuesto"], ["kingsideAttack", "Ataque al enroque"], ["quietMove", "Jugada tranquila"],
    ["defensiveMove", "Jugada defensiva"], ["zugzwang", "Zugzwang"], ["endgame", "Final"], ["middlegame", "Medio juego"], ["opening", "Apertura"]
  ];
  const NOMBRE_TEMA = Object.fromEntries(TEMAS);
  const etiquetaTemas = temas => {
    const t = (temas || "").split(" ");
    const elegidos = TEMAS.filter(([k]) => t.includes(k)).map(([, n]) => n);
    return elegidos.slice(0, 2).join(" · ") || "Táctica";
  };

  const lista = () => window.PROBLEMAS || [];
  const deNivel = n => lista().filter(p => nivelDe(p[3]).id === n);
  /* Cada pantalla guarda sus propios registros («p_<problema>@<pantalla>»): así, al fusionar los datos de varias
     pantallas, los intentos y resueltos se suman en lugar de sobrescribirse. Los registros antiguos («p_<problema>»)
     se consideran de esta pantalla y se convierten la primera vez que se vuelven a anotar. */
  const CAMPOS = ["intentos", "resueltos", "alaPrimera", "fallos", "soluciones"];
  async function idDispositivo() {
    return Store.dispositivo();
  }
  // Suma de los registros de todas las pantallas para cada problema
  function totales() {
    const m = new Map();
    for (const r of Store.todos("problemas")) {
      const t = m.get(r.problema) || Object.fromEntries(CAMPOS.map(k => [k, 0]));
      CAMPOS.forEach(k => (t[k] += r[k] || 0));
      m.set(r.problema, t);
    }
    return m;
  }
  const registro = lid => totales().get(lid);
  const estadisticas = probs => {
    let intentos = 0, resueltos = 0, tocados = 0, conseguidos = 0;
    const tot = totales();
    for (const p of probs) {
      const r = tot.get(p[0]);
      if (!r) continue;
      intentos += r.intentos || 0; resueltos += r.resueltos || 0;
      if (r.intentos) tocados++;
      if (r.resueltos) conseguidos++;
    }
    return { intentos, resueltos, tocados, conseguidos };
  };

  async function anotar(P, cambios) {
    const id = "p_" + P.p[0] + "@" + (await idDispositivo());
    const antiguo = Store.obtener("problemas", "p_" + P.p[0]);
    const r = Object.assign({ problema: P.p[0], nivel: P.nivel.id, dificultad: P.p[3], intentos: 0, resueltos: 0, fallos: 0, soluciones: 0 },
      Store.obtener("problemas", id) || antiguo || {}, { id });
    for (const [k, v] of Object.entries(cambios)) r[k] = (r[k] || 0) + v;
    r.ultimo = new Date().toISOString();
    r.pantalla = Store.ajustes().nombrePantalla || "";
    await Store.guardar("problemas", r);
    if (antiguo) await Store.borrar("problemas", antiguo.id);
    pintarDatosProblema();
  }

  /* Comentarios del PGN de un problema, uno por jugada (el 0 es el de la posición inicial). Si sus jugadas no son las de la solución, no se usa. */
  function comentariosDe(p) {
    const pgn = (window.PROBLEMAS_PGN || {})[p[0]];
    if (!pgn) return [];
    try {
      const { inicio, jugadas } = Reglas.leerPGN(new Reglas.Chess(), `[SetUp "1"]\n[FEN "${p[1]}"]\n\n${pgn}`);
      if (jugadas.map(j => j.de + j.a + (j.promocion || "")).join(" ") !== p[2]) throw new Error("las jugadas no coinciden con la solución");
      return [inicio.comentario, ...jugadas.map(j => j.comentario && `${Reglas.sanES(j.san)}: ${j.comentario}`)];
    } catch (e) { console.warn("Comentarios del problema", p[0], e.message); return []; }
  }
  /* Solo se ve lo que corresponde a las jugadas ya hechas, para no dar pistas */
  function pintarComentarios() {
    const t = P.comentarios.slice(0, P.k + 1).filter(Boolean);
    P.cajaComentario.hidden = !t.length;
    P.cajaComentario.replaceChildren(...t.map(x => el("p", {}, x)));
    P.cajaComentario.scrollTop = P.cajaComentario.scrollHeight;
  }

  let P = null;

  /* ---------- Elección de nivel ---------- */
  App.pantallas.problemas = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Problemas");
      if (!lista().length) { cuerpo.append(el("div", { class: "vacio" }, "No hay problemas cargados.")); return; }
      const total = estadisticas(lista());
      cuerpo.append(
        Duelo.tarjeta(),
        el("p", { class: "intro-problemas" }, "O resuelve en solitario: elige un nivel y encuentra la mejor jugada."),
        el("div", { class: "niveles" }, ...NIVELES.map(n => {
          const probs = deNivel(n.id);
          const e = estadisticas(probs);
          return el("button", { class: "tarjeta nivel", style: `background:${n.color}`, disabled: !probs.length, onclick: () => App.ir("problema", { nivel: n.id }) },
            el("span", { class: "ico" }, n.ico),
            el("div", {}, el("b", {}, n.nombre), el("small", {}, n.sub),
              el("span", { class: "nivel-datos" }, `${probs.length} problemas · resueltos ${e.conseguidos}`)));
        })),
        el("p", { class: "nota totales-problemas" }, total.intentos
          ? `En esta pantalla: ${total.intentos} ${total.intentos === 1 ? "intento" : "intentos"} y ${total.resueltos} ${total.resueltos === 1 ? "problema resuelto" : "problemas resueltos"}.`
          : "Todavía nadie ha intentado ningún problema en esta pantalla."),
        el("p", { class: "nota" }, "Problemas de la base de datos de Lichess (lichess.org), de dominio público."));
    }
  };

  /* ---------- Resolver un problema ---------- */
  App.pantallas.problema = {
    montar(raiz, params) {
      const nivel = NIVELES.find(n => n.id === params.nivel) || NIVELES[0];
      const config = Object.assign({}, CONFIG_INICIAL, Store.ajustes().ultimaConfig || {});
      const { pantalla, cuerpo } = App.pantalla(raiz, `Problemas · ${nivel.nombre}`, { volver: "problemas" });
      cuerpo.remove();
      const zona = el("div", { class: "zona-tablero" });
      const lateral = el("div", { class: "lateral" });
      pantalla.append(el("div", { class: "juego visor problema" }, zona, lateral));
      P = { nivel, config, zona, ocupado: true, tiempo: UI.temporizadores(), vistos: new Set(), conSolucion: new Set() };
      P.tablero = new Tablero(zona, {
        config, interactivo: true,
        puedeMover: (sq, cod) => !P.ocupado && !P.fin && cod[0] === P.color,
        destinos: sq => Reglas.destinos(P.juego, sq),
        alMover: (de, a) => jugar(de, a)
      });
      P.info = el("div", { class: "info-partida info-problema" });
      P.estado = el("div", { class: "estado-problema" });
      P.bPista = el("button", { class: "btn", onclick: pista }, "💡 Pista");
      P.bSolucion = el("button", { class: "btn", onclick: verSolucion }, "👁 Ver solución");
      P.bRepetir = el("button", { class: "btn", onclick: () => cargar(P.p) }, "↺ Repetir");
      P.bSiguiente = el("button", { class: "btn prim", onclick: () => cargar(elegir()) }, "Siguiente ⏭");
      P.datos = el("div", { class: "nota datos-problema" });
      P.cajaComentario = el("div", { class: "comentario-paso comentario-problema", "aria-live": "polite", hidden: true });
      lateral.append(
        el("div", { class: "navegacion botones-problema" }, P.bPista, P.bSolucion, P.bRepetir, P.bSiguiente),
        P.estado, P.cajaComentario, P.info, P.datos);
      cargar(params.id ? lista().find(p => p[0] === params.id) || elegir() : elegir());
    },
    desmontar() {
      if (!P) return;
      P.tiempo.terminar();
      P.tablero.destruir();
      P = null;
    }
  };

  const esperar = ms => (P ? P.tiempo.esperar(ms) : new Promise(() => {}));

  /* Siguiente problema del nivel: primero los que nunca se han resuelto, y de ellos los menos intentados. */
  function elegir() {
    const probs = deNivel(P.nivel.id).filter(p => !P.p || p[0] !== P.p[0]);
    const tot = totales();
    const sinResolver = probs.filter(p => !(tot.get(p[0]) || {}).resueltos);
    const base = sinResolver.length ? sinResolver : probs;
    const nuevos = base.filter(p => !P.vistos.has(p[0]) && !(tot.get(p[0]) || {}).intentos);
    const pool = nuevos.length ? nuevos : base.filter(p => !P.vistos.has(p[0])).length ? base.filter(p => !P.vistos.has(p[0])) : base;
    return pool[Math.floor(Math.random() * pool.length)] || deNivel(P.nivel.id)[0];
  }

  const uciDe = m => m.from + m.to + (m.promotion || "");
  const moverUci = (juego, uci) => juego.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });

  async function mostrar(m, animar = true) {
    P.tablero.marcarUltima(m.from, m.to);
    P.tablero.marcarJaque(Reglas.reyEnJaque(P.juego));
    await P.tablero.ponerPosicion(P.juego.fen(), animar ? { pista: { de: m.from, a: m.to, promocion: m.promotion || null } } : { animar: false });
  }

  function ponerEstado(texto, tipo = "") {
    P.estado.className = "estado-problema " + tipo;
    P.estado.textContent = texto;
  }

  async function cargar(p) {
    if (!P || !p) return;
    P.tiempo.cancelar();
    P.p = p; P.vistos.add(p[0]); P.comentarios = comentariosDe(p);
    P.sol = p[2].split(" ");
    // Si ya se vio la solución de este problema, repetirlo es solo práctica: no cuenta como intento ni como resuelto
    const visto = P.conSolucion.has(p[0]);
    P.k = 0; P.fin = false; P.intentado = visto; P.errores = 0; P.vioSolucion = visto; P.nPista = 0; P.ocupado = true;
    P.juego = new Reglas.Chess(p[1]);
    P.color = P.juego.turn() === "w" ? "b" : "w";   // resuelve el bando que NO mueve en la FEN
    P.tablero.limpiarEfectos();
    P.tablero.setFlechas([], []);
    P.tablero.setOrientacion(P.color);
    P.tablero.marcarUltima(null, null);
    P.tablero.marcarJaque(null);
    await P.tablero.ponerPosicion(P.juego.fen(), { animar: false, sonido: false });
    const quien = P.color === "w" ? "blancas" : "negras";
    P.info.innerHTML = `<b>${P.color === "w" ? "♔" : "♚"} Juegas con ${quien}</b>
      <div class="nota">${esc(etiquetaTemas(p[4]))} · dificultad ${p[3]}</div>
      <div class="nota">Problema de Lichess ${esc(p[0])}</div>`;
    pintarDatosProblema();
    pintarComentarios();
    botones();
    ponerEstado("Mira la jugada del rival…");
    await esperar(700);
    if (!P || P.p !== p) return;
    const m = moverUci(P.juego, P.sol[0]);
    P.k = 1;
    await mostrar(m);
    if (P && P.p === p) pintarComentarios();
    if (!P || P.p !== p) return;
    P.ocupado = false;
    ponerEstado(P.vioSolucion ? `Juegan las ${quien}. Ya viste la solución: es para practicar, no cuenta como resuelto.` : `Juegan las ${quien}: encuentra la mejor jugada.`, "turno");
    botones();
  }

  function pintarDatosProblema() {
    if (!P || !P.p || !P.datos) return;
    const r = registro(P.p[0]) || {};
    P.datos.textContent = r.intentos
      ? `Este problema se ha intentado ${r.intentos} ${r.intentos === 1 ? "vez" : "veces"} y se ha resuelto ${r.resueltos || 0} ${r.resueltos === 1 ? "vez" : "veces"}.`
      : "Nadie ha intentado todavía este problema en esta pantalla.";
  }

  function botones() {
    P.bPista.disabled = P.fin || P.ocupado;
    P.bSolucion.disabled = P.fin || P.ocupado;
    P.bRepetir.disabled = P.ocupado && !P.fin;
  }

  async function contarIntento() {
    if (P.intentado) return;
    P.intentado = true;
    await anotar(P, { intentos: 1 });
  }

  async function jugar(de, a) {
    if (!P || P.ocupado || P.fin) return;
    P.ocupado = true;
    const promocion = await Comp.promocionDe(P.juego, de, a, P.config.piezas);
    if (!P) return;
    P.ocupado = false;
    if (promocion === null) { P.tablero.recolocar(); return; }
    let m;
    try { m = P.juego.move({ from: de, to: a, promotion: promocion }); } catch (e) { P.tablero.recolocar(); return; }
    P.ocupado = true;
    botones();
    P.tablero.setFlechas([], []);
    contarIntento();
    const p = P.p;
    // Es correcta si coincide con la solución o si da mate (en Lichess cualquier mate vale)
    const exacta = uciDe(m) === P.sol[P.k];
    const buena = exacta || P.juego.isCheckmate();
    await mostrar(m);
    if (!P || P.p !== p) return;
    if (!buena) {
      P.errores++;
      anotar(P, { fallos: 1 });
      ponerEstado("✗ Esa no es la mejor jugada. Inténtalo otra vez.", "mal");
      await esperar(900);
      if (!P || P.p !== p) return;
      P.juego.undo();
      const ultima = P.juego.history({ verbose: true }).slice(-1)[0];
      await mostrar(ultima || {}, false);
      P.ocupado = false;
      botones();
      return;
    }
    P.k++;
    if (exacta) pintarComentarios();
    if (P.k >= P.sol.length || P.juego.isCheckmate()) return resuelto();
    ponerEstado("✓ ¡Bien! Sigue…", "bien");
    await esperar(600);
    if (!P || P.p !== p) return;
    const r = moverUci(P.juego, P.sol[P.k]);
    P.k++;
    await mostrar(r);
    if (!P || P.p !== p) return;
    pintarComentarios();
    P.nPista = 0;
    P.ocupado = false;
    ponerEstado("✓ ¡Bien! Ahora te toca otra vez: ¿cuál es la mejor jugada?", "turno");
    botones();
  }

  async function resuelto() {
    P.fin = true; P.ocupado = false;
    botones();
    if (P.vioSolucion) {
      ponerEstado("✓ ¡Correcto! Como ya habías visto la solución, no cuenta como resuelto. Pulsa «Siguiente» para otro problema.", "bien");
      return;
    }
    await anotar(P, { resueltos: 1, ...(P.errores ? {} : { alaPrimera: 1 }) });
    ponerEstado(P.errores ? "🎉 ¡Resuelto! Pulsa «Siguiente» para otro problema." : "🎉 ¡Resuelto a la primera! Pulsa «Siguiente» para otro problema.", "resuelto");
    P.tablero.banner(P.juego.isCheckmate() ? "¡Jaque mate!" : "¡Resuelto!");
    P.tablero.confeti();
  }

  /* Primera pulsación: marca la pieza que hay que mover; segunda: dibuja la jugada. */
  function pista() {
    if (!P || P.ocupado || P.fin) return;
    const uci = P.sol[P.k];
    P.nPista++;
    if (P.nPista === 1) {
      P.tablero.setFlechas([], [{ sq: uci.slice(0, 2), color: "amarillo" }]);
      ponerEstado("💡 Mueve la pieza marcada.", "turno");
    } else {
      P.tablero.setFlechas([{ de: uci.slice(0, 2), a: uci.slice(2, 4), color: "verde" }], []);
      ponerEstado("💡 Haz la jugada de la flecha.", "turno");
    }
  }

  async function verSolucion() {
    if (!P || P.ocupado || P.fin) return;
    const p = P.p;
    P.vioSolucion = true;
    P.conSolucion.add(p[0]);
    P.ocupado = true;
    botones();
    P.tablero.setFlechas([], []);
    if (!P.intentado) { P.intentado = true; await anotar(P, { intentos: 1, soluciones: 1 }); }
    else await anotar(P, { soluciones: 1 });
    ponerEstado("👁 Esta es la solución…", "turno");
    while (P && P.p === p && P.k < P.sol.length) {
      const m = moverUci(P.juego, P.sol[P.k]);
      P.k++;
      await mostrar(m);
      if (!P || P.p !== p) return;
      pintarComentarios();
      await esperar(P.comentarios[P.k] ? 900 + P.comentarios[P.k].length * 55 : 900);
    }
    if (!P || P.p !== p) return;
    P.fin = true; P.ocupado = false;
    botones();
    ponerEstado("Ya has visto la solución. Pulsa «Repetir» para hacerlo tú o «Siguiente» para otro problema.", "");
  }

  window.Problemas = { comentariosDe, NIVELES, nivelDe, lista, deNivel, estadisticas, etiquetaTemas, NOMBRE_TEMA, moverUci, uciDe };
})();
