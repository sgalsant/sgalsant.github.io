/* Aprender: tutorial interactivo (lecciones cortas con desafíos en el tablero), acceso a las partidas históricas y al quiz (js/quiz.js).
 * El contenido está en js/lecciones.js. Todo por escrito, sin voz. */
(function () {
  const { el } = UI;
  const retos = l => l.pasos.filter(p => p.tipo !== "ver").length;
  const hechas = () => Store.ajustes().leccionesHechas || [];
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

  App.pantallas.aprender = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Aprender");
      const n = hechas().length, total = LECCIONES.length;
      cuerpo.append(el("div", { class: "niveles opciones-aprender" },
        el("button", { class: "tarjeta", style: "background:#1f7a6c", onclick: () => App.ir("tutorial") },
          el("span", { class: "ico" }, "🎓"),
          el("div", {}, el("b", {}, "Tutorial"), el("small", {}, "Aprende a jugar desde cero, paso a paso"),
            el("span", { class: "nivel-datos" }, n ? `${n} de ${total} lecciones` : `${total} lecciones`))),
        el("button", { class: "tarjeta historicas", style: "background:#7a3fa0", onclick: () => App.ir("historicas") },
          el("span", { class: "ico" }, "✨"),
          el("div", {}, el("b", {}, "Partidas históricas"), el("small", {}, "Mira cómo se jugaron las más famosas"),
            el("span", { class: "nivel-datos" }, `${HISTORICAS.length} partidas`))),
        el("button", { class: "tarjeta quiz", style: "background:#a8620a", disabled: !App.quizActivo, "aria-disabled": App.quizActivo ? null : "true", onclick: () => App.ir("quiz") },
          el("span", { class: "ico" }, "❓"),
          el("div", {}, el("b", {}, "Quiz"), el("small", {}, App.quizActivo ? "Comprueba lo que has aprendido" : "Próximamente"),
            App.quizActivo ? el("span", { class: "nivel-datos" }, `${PREGUNTAS.length} preguntas`) : null))));
    }
  };

  App.pantallas.tutorial = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Tutorial", { volver: "aprender" });
      const h = hechas(), sig = LECCIONES.findIndex(l => !h.includes(l.id));
      cuerpo.append(
        el("div", { class: "fila cabecera-tutorial" },
          el("p", { class: "nota" }, `${plural(LECCIONES.length, "lección", "lecciones")} cortas y ${LECCIONES.reduce((s, l) => s + retos(l), 0)} desafíos. Puedes ir en orden o empezar por la que quieras.`),
          h.length ? el("button", { class: "btn", onclick: async () => { await Store.guardarAjustes({ leccionesHechas: [] }); App.ir("tutorial"); } }, "↺ Empezar de cero") : null),
        el("div", { class: "lecciones" }, ...LECCIONES.map((l, i) =>
          el("button", { class: "leccion-ficha" + (h.includes(l.id) ? " hecha" : "") + (i === sig ? " siguiente" : ""), onclick: () => App.ir("leccion", { id: l.id }) },
            el("span", { class: "ico" }, l.ico),
            el("span", { class: "datos" }, el("b", {}, `${i + 1}. ${l.titulo}`), el("small", {}, l.sub), el("small", { class: "nota" }, plural(retos(l), "desafío", "desafíos"))),
            el("span", { class: "marca" }, h.includes(l.id) ? "✓" : i === sig ? "▶" : "")))));
    }
  };

  let T = null;
  const esperar = ms => (T ? T.tiempo.esperar(ms) : new Promise(() => {}));

  App.pantallas.leccion = {
    montar(raiz, params) {
      const i = Math.max(0, LECCIONES.findIndex(l => l.id === params.id)), leccion = LECCIONES[i];
      const { pantalla, cuerpo } = App.pantalla(raiz, `${i + 1}. ${leccion.titulo}`, { volver: "tutorial" });
      cuerpo.remove();
      const zona = el("div", { class: "zona-tablero" }), lateral = el("div", { class: "lateral" });
      pantalla.append(el("div", { class: "juego visor leccion" }, zona, lateral));
      const config = Object.assign({}, CONFIG_INICIAL, Store.ajustes().ultimaConfig || {});
      T = { i, leccion, n: 0, ocupado: true, config, tiempo: UI.temporizadores() };
      T.tablero = new Tablero(zona, { config, interactivo: true,
        puedeMover: (sq, cod) => !T.ocupado && !T.hecho && cod[0] === "w" && !["ver", "tocar"].includes(paso().tipo) && (!paso().pieza || paso().pieza === cod[1]),
        destinos: sq => Reglas.destinos(T.juego, sq),
        alTocarCasilla: sq => tocar(sq),
        alMover: (de, a) => mover(de, a) });
      T.puntos = el("div", { class: "progreso-leccion" });
      T.texto = el("p", { class: "texto-leccion", "aria-live": "polite" });
      T.respuesta = el("div", { class: "respuesta-leccion", role: "status" });
      T.bAtras = el("button", { class: "btn", "aria-label": "Paso anterior", onclick: () => cargar(T.n - 1) }, ["◀", el("span", { class: "largo" }, " Atrás")]);
      T.bPista = el("button", { class: "btn b-pista", "aria-label": "Pista", onclick: pista }, ["💡", el("span", { class: "largo" }, " Pista")]);
      T.bRepetir = el("button", { class: "btn", "aria-label": "Repetir", onclick: () => cargar(T.n) }, ["↺", el("span", { class: "largo" }, " Repetir")]);
      T.bSeguir = el("button", { class: "btn prim", onclick: seguir }, "Siguiente ▶");
      lateral.append(T.puntos,
        el("div", { class: "entrenador" }, el("span", { class: "cara", "aria-hidden": "true" }, "♞"), el("div", { class: "globo" }, T.texto, T.respuesta)),
        el("div", { class: "navegacion botones-problema botones-leccion" }, T.bAtras, T.bPista, T.bRepetir, T.bSeguir));
      cargar(0);
    },
    desmontar() { if (T) { T.tiempo.terminar(); T.tablero.destruir(); T = null; } }
  };

  const paso = () => T.leccion.pasos[T.n];
  const poner = fen => { T.fen = fen; T.juego = Reglas.crearJuego(fen, { skipValidation: true }); };
  const jaque = () => (Reglas.casillaRey(T.juego, T.juego.turn()) ? Reglas.reyEnJaque(T.juego) : null);
  const enemigas = () => T.juego.board().flat().filter(c => c && c.color === "b" && c.type !== "k").map(c => c.square);
  const responder = (texto, clase = "") => { T.respuesta.className = "respuesta-leccion " + clase; T.respuesta.textContent = texto; };

  async function cargar(n) {
    T.tiempo.cancelar();
    T.n = Math.max(0, Math.min(n, T.leccion.pasos.length - 1));
    const p = paso(), clave = T.clave = {};
    T.k = 0; T.hecho = p.tipo === "ver"; T.ocupado = true;
    T.metas = [...(p.metas || [])];
    poner(p.fen);
    T.puntos.replaceChildren(...T.leccion.pasos.map((x, k) => el("span", { class: (k < T.n ? "pasado" : k === T.n ? "actual" : "") + (x.tipo === "ver" ? " lectura" : "") })));
    T.puntos.setAttribute("aria-label", `Paso ${T.n + 1} de ${T.leccion.pasos.length}`);
    T.texto.textContent = p.t;
    responder("");
    T.tablero.limpiarEfectos(); T.tablero.deseleccionar();
    T.tablero.setFlechas(p.flechas || [], p.marcas || []);
    T.tablero.setEstrellas(T.metas);
    T.tablero.marcarUltima(null, null); T.tablero.marcarJaque(null);
    botones();
    await T.tablero.ponerPosicion(p.fen, { animar: false, sonido: false });
    if (!T || T.clave !== clave) return;
    T.tablero.marcarJaque(jaque());
    T.ocupado = false; botones();
  }

  function botones() {
    const ver = paso().tipo === "ver", fin = T.n === T.leccion.pasos.length - 1;
    T.bAtras.disabled = T.n === 0;
    T.bPista.disabled = ver || T.hecho || T.ocupado;
    T.bRepetir.disabled = ver;
    T.bSeguir.disabled = !T.hecho;
    T.bSeguir.textContent = fin ? "Terminar ✓" : "Siguiente ▶";
  }

  function conseguido() {
    T.hecho = true; T.ocupado = false; botones();
    const frases = ["¡Muy bien!", "¡Perfecto!", "¡Eso es!", "¡Genial!"];
    responder("✓ " + (paso().ok || frases[T.n % frases.length]), "bien");
  }

  function tocar(sq) {
    if (T.ocupado || T.hecho || paso().tipo !== "tocar") return false;
    if (sq === paso().sol) { T.tablero.setFlechas([], [{ sq, color: "verde" }]); conseguido(); }
    else { T.tablero.setFlechas([], [{ sq, color: "rojo" }]); responder(`Esa es la casilla ${sq}. Prueba otra vez.`, "mal"); }
    return true;
  }

  async function mover(de, a) {
    if (T.ocupado || T.hecho) return;
    const p = paso(), clave = T.clave, antes = T.fen;
    T.ocupado = true;
    const promocion = await Comp.promocionDe(T.juego, de, a, T.config.piezas);
    if (!T || T.clave !== clave) return;
    let m;
    try { if (promocion !== null) m = T.juego.move({ from: de, to: a, promotion: promocion }); } catch (e) { m = null; }
    if (!m) { T.ocupado = false; T.tablero.recolocar(); return; }
    botones();
    const uci = m.from + m.to;
    const bien = p.tipo === "serie" ? uci === p.sol[T.k]
      : p.tipo === "jugada" ? (p.sol ? p.sol.includes(uci) : p.cond === "mate" ? T.juego.isCheckmate() : p.cond === "jaque" ? T.juego.inCheck() : true) : true;
    const ahogado = p.cond === "mate" && T.juego.isStalemate();
    if (T.k === 0) T.tablero.setFlechas([], []);
    if (bien) { T.metas = T.metas.filter(s => s !== m.to); T.tablero.setEstrellas(T.metas); }
    T.tablero.marcarUltima(m.from, m.to);
    T.tablero.marcarJaque(jaque());
    await T.tablero.ponerPosicion(T.juego.fen(), { pista: { de: m.from, a: m.to, promocion: m.promotion || null } });
    if (!T || T.clave !== clave) return;
    if (!bien) {
      responder(ahogado ? "¡Rey ahogado! No está en jaque y no puede mover: serían tablas." : p.mal || (p.cond === "jaque" ? "Eso no es jaque. Prueba otra jugada." : p.cond === "mate" ? "Todavía no es mate. Prueba otra jugada." : "Esa no es. Prueba otra vez."), "mal");
      await esperar(1300);
      if (!T || T.clave !== clave) return;
      poner(antes);
      T.tablero.marcarUltima(null, null);
      await T.tablero.ponerPosicion(antes, { animar: false, sonido: false });
      if (!T || T.clave !== clave) return;
      T.tablero.marcarJaque(jaque());
      T.ocupado = false; botones();
      return;
    }
    responder("");
    T.k++;
    const mate = T.juego.isCheckmate(), quedan = p.tipo === "estrellas" ? T.metas.length : p.tipo === "capturar" ? enemigas().length : p.tipo === "serie" ? p.sol.length - T.k : 0;
    if (!quedan) {
      conseguido();
      if (mate) T.tablero.efectoMate(Reglas.casillaRey(T.juego, "b"), { ocultarTras: 1800 });
      return;
    }
    // El rival no juega: vuelve a tocar a las blancas
    const f = T.juego.fen().split(" "); f[1] = "w"; f[3] = "-";
    poner(f.join(" "));
    T.ocupado = false; botones();
  }

  /* Primera jugada del camino más corto hasta una estrella o una pieza negra */
  function camino(fen, metas, pieza) {
    let nivel = [[fen, null]]; const vistos = new Set([fen.split(" ")[0]]);
    for (let d = 0; d < 6 && nivel.length; d++) {
      const otro = [];
      for (const [f, primera] of nivel) {
        const g = Reglas.crearJuego(f, { skipValidation: true });
        for (const m of g.moves({ verbose: true })) {
          if (pieza && m.piece.toUpperCase() !== pieza) continue;
          const ini = primera || { de: m.from, a: m.to };
          if (metas.includes(m.to)) return ini;
          const q = m.after.split(" "); q[1] = "w"; q[3] = "-";
          if (!vistos.has(q[0])) { vistos.add(q[0]); otro.push([q.join(" "), ini]); }
        }
      }
      nivel = otro;
    }
    return null;
  }

  function pista() {
    if (T.ocupado || T.hecho) return;
    const p = paso();
    if (p.tipo === "tocar") { T.tablero.setFlechas([], [{ sq: p.sol, color: "amarillo" }]); return; }
    let j = null;
    if (p.tipo === "serie") j = { de: p.sol[T.k].slice(0, 2), a: p.sol[T.k].slice(2, 4) };
    else if (p.sol) j = { de: p.sol[0].slice(0, 2), a: p.sol[0].slice(2, 4) };
    else if (p.tipo === "jugada") {
      const m = T.juego.moves({ verbose: true }).find(x => { const g = Reglas.crearJuego(x.after, { skipValidation: true }); return p.cond === "mate" ? g.isCheckmate() : p.cond === "jaque" ? g.inCheck() : true; });
      j = m && { de: m.from, a: m.to };
    } else j = camino(T.fen, p.tipo === "estrellas" ? T.metas : enemigas(), p.pieza);
    if (j) T.tablero.setFlechas([{ de: j.de, a: j.a, color: "amarillo" }], []);
  }

  async function seguir() {
    if (!T || !T.hecho) return;
    if (T.n < T.leccion.pasos.length - 1) { cargar(T.n + 1); return; }
    const l = T.leccion, sig = LECCIONES[T.i + 1];
    await Store.guardarAjustes({ leccionesHechas: [...new Set([...hechas(), l.id])] });
    Sonido.tocar("mate");
    const r = await UI.modal({ titulo: "🎉 ¡Lección terminada!", cerrable: false,
      contenido: `<p>Has completado <b>${UI.esc(l.titulo)}</b>.</p>` + (sig ? `<p class="nota">La siguiente es <b>${UI.esc(sig.titulo)}</b>.</p>` : `<p class="nota">Era la última lección. ¡A jugar!</p>`),
      botones: [{ texto: "Ver las lecciones", valor: "lista" }, ...(App.quizActivo ? [{ texto: "❓ Quiz de esta lección", valor: "quiz" }] : []), sig ? { texto: "Siguiente lección ▶", valor: "sig", clase: "prim" } : { texto: "♞ Jugar una partida", valor: "jugar", clase: "prim" }] });
    if (r === "sig") App.ir("leccion", { id: sig.id }); else if (r === "quiz") App.ir("quizJugar", { tema: l.id }); else App.ir(r === "jugar" ? "nueva" : "tutorial");
  }
})();
