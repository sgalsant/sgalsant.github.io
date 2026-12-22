/* Quiz: refuerza el tutorial. Por lección (5 preguntas) o repaso general (10 preguntas de lecciones distintas).
 * Una sola respuesta por pregunta, siempre con explicación; al final se indica qué lecciones repasar. Las preguntas están en js/preguntas.js. */
(function () {
  const { el } = UI;
  const GENERAL = 10, POR_TEMA = 5;
  const barajar = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const mejores = () => Store.ajustes().quizMejores || {};
  const leccion = id => LECCIONES.find(l => l.id === id);
  const elegir = tema => (tema === "general"
    ? barajar(LECCIONES).slice(0, GENERAL).map(l => barajar(PREGUNTAS.filter(p => p.l === l.id))[0])
    : barajar(PREGUNTAS.filter(p => p.l === tema)).slice(0, POR_TEMA));

  App.pantallas.quiz = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Quiz", { volver: "aprender" });
      const m = mejores(), hechas = Store.ajustes().leccionesHechas || [];
      const mejor = id => (m[id] ? `Mejor resultado: ${m[id].bien} de ${m[id].total}` : `${id === "general" ? GENERAL : POR_TEMA} preguntas`);
      cuerpo.append(
        el("div", { class: "lecciones" },
          el("button", { class: "leccion-ficha quiz-general", onclick: () => App.ir("quizJugar", { tema: "general" }) },
            el("span", { class: "ico" }, "🎯"),
            el("span", { class: "datos" }, el("b", {}, "Repaso general"), el("small", {}, "Preguntas mezcladas de todo el tutorial"), el("small", { class: "nota" }, mejor("general"))),
            el("span", { class: "marca" }, "▶"))),
        el("h2", { class: "titulo-quiz" }, "O elige una lección"),
        el("div", { class: "lecciones" }, ...LECCIONES.map((l, i) => {
          const pleno = m[l.id] && m[l.id].bien === m[l.id].total;
          return el("button", { class: "leccion-ficha" + (pleno ? " hecha" : ""), onclick: () => App.ir("quizJugar", { tema: l.id }) },
            el("span", { class: "ico" }, l.ico),
            el("span", { class: "datos" }, el("b", {}, `${i + 1}. ${l.titulo}`), el("small", { class: "nota" }, mejor(l.id)), hechas.includes(l.id) ? el("small", {}, "Lección hecha") : null),
            el("span", { class: "marca" }, pleno ? "★" : ""));
        })));
    }
  };

  let Q = null;
  const preg = () => Q.lista[Q.n];

  App.pantallas.quizJugar = {
    montar(raiz, params) {
      const tema = leccion(params.tema) ? params.tema : "general";
      const lista = params.preguntas || elegir(tema);
      const { pantalla, cuerpo } = App.pantalla(raiz, "Quiz · " + (tema === "general" ? "Repaso general" : leccion(tema).titulo), { volver: "quiz" });
      cuerpo.remove();
      const zona = el("div", { class: "zona-tablero" }), lateral = el("div", { class: "lateral" });
      pantalla.append(el("div", { class: "juego visor leccion quiz" }, zona, lateral));
      const config = Object.assign({}, CONFIG_INICIAL, Store.ajustes().ultimaConfig || {});
      Q = { tema, lista, repaso: !!params.preguntas, n: 0, notas: [], ocupado: true, config, tiempo: UI.temporizadores(), marcadas: [] };
      Q.tablero = new Tablero(zona, { config, interactivo: true,
        puedeMover: (sq, cod) => !Q.ocupado && !Q.hecho && Q.tipo === "jugada" && cod[0] === "w" && (!preg().pieza || preg().pieza === cod[1]),
        destinos: sq => Reglas.destinos(Q.juego, sq),
        alTocarCasilla: tocar,
        alMover: mover });
      Q.puntos = el("div", { class: "progreso-leccion" });
      Q.cuenta = el("p", { class: "nota cuenta-quiz" });
      Q.texto = el("p", { class: "texto-leccion", "aria-live": "polite" });
      Q.respuesta = el("div", { class: "respuesta-leccion", role: "status" });
      Q.opciones = el("div", { class: "opciones-quiz" });
      Q.bSeguir = el("button", { class: "btn prim", onclick: () => (Q.hecho ? siguiente() : comprobar()) });
      lateral.append(Q.puntos,
        el("div", { class: "entrenador" }, el("span", { class: "cara", "aria-hidden": "true" }, "♞"), el("div", { class: "globo" }, Q.cuenta, Q.texto, Q.respuesta)),
        Q.opciones,
        el("div", { class: "navegacion botones-quiz" }, Q.bSeguir));
      cargar();
    },
    desmontar() { if (Q) { Q.tiempo.terminar(); Q.tablero.destruir(); Q = null; } }
  };

  async function cargar() {
    const p = preg(), clave = Q.clave = {};
    Q.ocupado = true; Q.hecho = false; Q.marcadas = [];
    Q.tipo = p.op || p.vf !== undefined ? "opciones" : p.jugada || p.cond ? "jugada" : "casillas";
    Q.juego = Reglas.crearJuego(p.fen, { skipValidation: true });
    let texto = p.t;
    if (p.azar) { Q.sol = ["abcdefgh"[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8))]; texto = `Toca la casilla ${Q.sol[0]}.`; }
    else if (Q.tipo === "casillas") Q.sol = p.toca || [...new Set(Reglas.destinos(Q.juego, p.mueve).map(d => d.a))];
    else Q.sol = null;
    pintarPuntos();
    Q.cuenta.textContent = `Pregunta ${Q.n + 1} de ${Q.lista.length}` + (p.vf !== undefined ? " · ¿Verdadero o falso?" : "");
    Q.texto.textContent = texto;
    Q.respuesta.className = "respuesta-leccion"; Q.respuesta.textContent = "";
    const ops = p.vf !== undefined ? [["Verdadero", p.vf], ["Falso", !p.vf]] : p.op ? barajar(p.op.map((o, i) => [o, i === 0])) : [];
    Q.opciones.replaceChildren(...ops.map(([t, bien]) => el("button", { class: "btn opcion-quiz", "data-bien": bien ? "1" : null, onclick: e => opcion(e.currentTarget, bien) }, t)));
    Q.opciones.classList.remove("respondida");
    Q.opciones.classList.toggle("cortas", ops.every(([t]) => t.length < 14));
    Q.tablero.limpiarEfectos(); Q.tablero.deseleccionar();
    Q.tablero.setFlechas([], p.marca ? [{ sq: p.marca, color: "verde" }] : []);
    Q.tablero.marcarUltima(null, null); Q.tablero.marcarJaque(null);
    botones();
    await Q.tablero.ponerPosicion(p.fen, { animar: false, sonido: false });
    if (!Q || Q.clave !== clave) return;
    Q.ocupado = false; botones();
  }

  function pintarPuntos() {
    Q.puntos.replaceChildren(...Q.lista.map((_, i) => el("span", { class: Q.notas[i] === true ? "pasado" : Q.notas[i] === false ? "fallado" : i === Q.n ? "actual" : "" })));
    Q.puntos.setAttribute("aria-label", `Pregunta ${Q.n + 1} de ${Q.lista.length}`);
  }
  function botones() {
    const varias = Q.tipo === "casillas" && Q.sol.length > 1;
    Q.bSeguir.textContent = Q.hecho ? (Q.n === Q.lista.length - 1 ? "Ver el resultado ▶" : "Siguiente ▶") : varias ? "✓ Comprobar" : "Siguiente ▶";
    Q.bSeguir.hidden = !Q.hecho && !varias;   // sin responder no hay nada que pulsar
    Q.bSeguir.disabled = Q.ocupado || (!Q.hecho && !(varias && Q.marcadas.length));
  }
  function resolver(bien) {
    Q.notas[Q.n] = bien; Q.hecho = true; Q.ocupado = false;
    Q.respuesta.className = "respuesta-leccion " + (bien ? "bien" : "mal");
    Q.respuesta.replaceChildren(bien ? "✓ ¡Correcto!" : "✗ No es correcto.", el("span", { class: "explica" }, preg().ex));
    pintarPuntos(); botones();
  }

  function opcion(b, bien) {
    if (Q.ocupado || Q.hecho) return;
    Q.opciones.classList.add("respondida");
    Q.opciones.querySelectorAll("button").forEach(x => { x.disabled = true; if (x.dataset.bien) x.classList.add("bien"); });
    if (!bien) b.classList.add("mal");
    resolver(bien);
  }

  function tocar(sq) {
    if (Q.tipo !== "casillas") return false;
    if (Q.ocupado || Q.hecho) return true;
    if (Q.sol.length === 1) { Q.marcadas = [sq]; comprobar(); return true; }
    Q.marcadas = Q.marcadas.includes(sq) ? Q.marcadas.filter(s => s !== sq) : [...Q.marcadas, sq];
    Q.tablero.setFlechas([], Q.marcadas.map(s => ({ sq: s, color: "amarillo" })));
    botones();
    return true;
  }
  /* Verde: las correctas · rojo: las que se han tocado de más */
  function comprobar() {
    if (Q.ocupado || Q.hecho || Q.tipo !== "casillas" || !Q.marcadas.length) return;
    const sobran = Q.marcadas.filter(s => !Q.sol.includes(s));
    Q.tablero.setFlechas([], [...Q.sol.map(sq => ({ sq, color: "verde" })), ...sobran.map(sq => ({ sq, color: "rojo" }))]);
    resolver(!sobran.length && Q.sol.every(s => Q.marcadas.includes(s)));
  }

  const vale = (p, m, g) => (p.jugada ? p.jugada.includes(m.from + m.to) : p.cond === "mate" ? g.isCheckmate() : g.inCheck());
  async function mover(de, a) {
    if (Q.ocupado || Q.hecho) return;
    const p = preg(), clave = Q.clave;
    Q.ocupado = true;
    const promocion = await Comp.promocionDe(Q.juego, de, a, Q.config.piezas);
    if (!Q || Q.clave !== clave) return;
    let m = null;
    try { if (promocion !== null) m = Q.juego.move({ from: de, to: a, promotion: promocion }); } catch (e) { m = null; }
    if (!m) { Q.ocupado = false; Q.tablero.recolocar(); return; }
    const bien = vale(p, m, Q.juego);
    Q.tablero.marcarUltima(m.from, m.to);
    await Q.tablero.ponerPosicion(Q.juego.fen(), { pista: { de: m.from, a: m.to, promocion: m.promotion || null } });
    if (!Q || Q.clave !== clave) return;
    if (!bien) {   // vuelve atrás y enseña la jugada buena
      await Q.tiempo.esperar(700);
      if (!Q || Q.clave !== clave) return;
      Q.tablero.marcarUltima(null, null);
      await Q.tablero.ponerPosicion(p.fen, { animar: false, sonido: false });
      if (!Q || Q.clave !== clave) return;
      const g = Reglas.crearJuego(p.fen, { skipValidation: true });
      const s = g.moves({ verbose: true }).find(x => (!p.pieza || x.piece.toUpperCase() === p.pieza) && vale(p, x, Reglas.crearJuego(x.after, { skipValidation: true })));
      if (s) Q.tablero.setFlechas([{ de: s.from, a: s.to, color: "verde" }], []);
    }
    resolver(bien);
  }

  async function siguiente() {
    if (Q.n < Q.lista.length - 1) { Q.n++; cargar(); return; }
    const { tema, lista, notas, repaso } = Q, bien = notas.filter(Boolean).length, total = lista.length;
    const antes = mejores()[tema];
    if (!repaso && (!antes || bien > antes.bien)) await Store.guardarAjustes({ quizMejores: { ...mejores(), [tema]: { bien, total } } });
    App.ir("quizFin", { tema, bien, total, fallos: lista.filter((_, i) => !notas[i]) });
  }

  App.pantallas.quizFin = {
    montar(raiz, { tema = "general", bien = 0, total = 0, fallos = [] }) {
      const { cuerpo } = App.pantalla(raiz, "Resultado del quiz", { volver: "quiz" });
      const temas = [...new Set(fallos.map(p => p.l))].map(leccion);
      const frase = !fallos.length ? "¡Pleno! Lo dominas." : bien / total >= .7 ? "¡Muy bien! Te falta muy poco." : bien / total >= .4 ? "Vas por buen camino." : "Repasa las lecciones y vuelve a intentarlo.";
      if (!fallos.length) Sonido.tocar("mate");
      cuerpo.append(el("div", { class: "fin-quiz" },
        el("div", { class: "nota-quiz" }, el("b", {}, bien), ` de ${total}`),
        el("h2", {}, frase),
        temas.length ? el("p", { class: "nota" }, temas.length === 1 ? "Te conviene repasar esta lección:" : "Te conviene repasar estas lecciones:") : null,
        temas.length ? el("div", { class: "lecciones" }, ...temas.map(l => el("button", { class: "leccion-ficha", onclick: () => App.ir("leccion", { id: l.id }) },
          el("span", { class: "ico" }, l.ico), el("span", { class: "datos" }, el("b", {}, l.titulo), el("small", {}, l.sub)), el("span", { class: "marca" }, "▶")))) : null,
        el("div", { class: "fila acciones-fin-quiz" },
          fallos.length ? el("button", { class: "btn prim", onclick: () => App.ir("quizJugar", { tema, preguntas: barajar(fallos) }) }, fallos.length === 1 ? "↺ Repetir la pregunta fallada" : `↺ Repetir las ${fallos.length} falladas`) : null,
          el("button", { class: "btn" + (fallos.length ? "" : " prim"), onclick: () => App.ir("quizJugar", { tema }) }, "❓ Otro quiz igual"),
          el("button", { class: "btn", onclick: () => App.ir("quiz") }, "Elegir otro tema"))));
    }
  };
})();
