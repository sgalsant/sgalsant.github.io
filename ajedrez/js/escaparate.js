/* Escaparate: cuando nadie usa la pantalla, reproduce partidas históricas y muestra el ranking.
   Al tocar la pantalla se vuelve al inicio. */
(function () {
  const { el, esc } = UI;
  let X = null;

  App.pantallas.escaparate = {
    montar(raiz, params = {}) {
      const aj = Store.ajustes();
      const config = Object.assign({}, CONFIG_INICIAL, aj.ultimaConfig, { animacion: "divertido", sonido: false, velocidad: 0.8 });
      const zonaTablero = el("div", { class: "esc-tablero" });
      const info = el("div", { class: "esc-info" });
      const cont = el("div", { class: "escaparate", role: "button", "aria-label": "Toca para empezar" },
        zonaTablero, info,
        el("div", { class: "esc-llamada" }, "👆 Toca la pantalla para jugar"));
      raiz.append(cont);
      X = { tablero: new Tablero(zonaTablero, { config }), info, tiempo: UI.temporizadores(), vivo: true, orden: barajar(HISTORICAS.map((_, i) => i)), n: 0 };
      // Si se ha elegido una en la lista, va primero; después siguen las demás al azar
      if (params.primera != null) X.orden = [params.primera, ...X.orden.filter(i => i !== params.primera)];
      const volver = params.volver || "inicio";
      // Se sale con un toque (no al desplazarse para leer, que en el móvil no dispara «click») o con el botón
      X.salir = ev => { if (ev.target.closest(".barra-eval")) return; ev.preventDefault(); ev.stopPropagation(); App.ir(volver); };
      // Al verlas desde la lista (repaso), con barra de evaluación; en reposo, sin ella
      const repaso = volver === "historicas";
      if (repaso) X.eval = new BarraEvaluacion(zonaTablero, X.tablero);
      const bEval = repaso ? el("button", { class: "esc-cerrar", "aria-pressed": "true", title: "Mostrar u ocultar la barra de evaluación", onclick: ev => {
        ev.stopPropagation();
        if (X.eval) { X.eval.destruir(); X.eval = null; } else { X.eval = new BarraEvaluacion(zonaTablero, X.tablero); if (X.fen) X.eval.poner(X.fen); }
        bEval.setAttribute("aria-pressed", String(!!X.eval));
      } }, "📊 Evaluación") : null;
      cont.append(el("div", { class: "esc-botones" }, bEval, el("button", { class: "esc-cerrar", onclick: X.salir }, repaso ? "✕ Volver a la lista" : "✕ Volver al menú")));
      setTimeout(() => X && cont.addEventListener("click", X.salir), 400);
      siguientePartida();
    },
    desmontar() {
      if (!X) return;
      X.vivo = false;
      X.tiempo.terminar();
      if (X.eval) X.eval.destruir();
      X.tablero.destruir();
      X = null;
    },
    alInactividad() {}   // ya es la pantalla de reposo
  };

  /* ---------- Lista de partidas históricas: elegir una o verlas al azar ---------- */
  // Registro de partida para el visor (no se guarda): el ganador de una partida sin mate es quien hizo la última jugada
  function registroHistorico(h) {
    const g = new Reglas.Chess();
    const jugadas = h.jugadas.split(" ").map(san => { const m = g.move(san); return { san: m.san, de: m.from, a: m.to, promocion: m.promotion || null }; });
    const ultimo = jugadas.length % 2 ? "w" : "b";
    return { id: "historica-" + h.titulo, tipo: "partida", estado: "terminada", historica: h, importada: true, oficial: false,
      blancas: { id: null, nombre: h.blancas }, negras: { id: null, nombre: h.negras || "" }, jugadas,
      resultado: ultimo === "w" ? "1-0" : "0-1", causa: g.isCheckmate() ? "mate" : "rendicion", config: CONFIG_INICIAL };
  }

  const FILTROS = [["todas", "Todas", () => true], ["antiguas", "Hasta 1949", h => h.anio && h.anio < 1950], ["s20", "1950-1999", h => h.anio >= 1950 && h.anio < 2000],
    ["s21", "2000-2015", h => h.anio >= 2000 && h.anio < 2016], ["recientes", "Desde 2016", h => h.anio >= 2016], ["mundial", "🏆 Campeonatos del mundo", h => /^Mundial/.test(h.titulo) || /Campeonato del Mundo/.test(h.texto)]];
  let filtro = "todas", busqueda = "";
  const sinAcentos = t => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  App.pantallas.historicas = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Partidas históricas", { volver: "aprender" });
      const lista = el("div", { class: "lista-historicas" });
      const contador = el("span", { class: "nota contador-historicas" });
      const chips = el("div", { class: "chips filtros-historicas" });
      const buscador = el("input", { type: "search", class: "buscar-historicas", placeholder: "Buscar por jugador, lugar o año…", value: busqueda, "aria-label": "Buscar partidas" });
      buscador.addEventListener("input", () => { busqueda = buscador.value; pintar(); });
      function pintar() {
        chips.replaceChildren(...FILTROS.map(([id, n]) => el("button", { class: "chip", "aria-pressed": String(filtro === id), onclick: () => { filtro = id; pintar(); } }, n)));
        const f = FILTROS.find(x => x[0] === filtro)[2], q = sinAcentos(busqueda).trim();
        // por orden cronológico (la partida de ejemplo, sin año, al final)
        const elegidas = HISTORICAS.map((h, i) => [h, i]).filter(([h]) => f(h) && (!q || sinAcentos([h.titulo, h.blancas, h.negras, h.lugar, h.anio].join(" ")).includes(q)))
          .sort((a, b) => (a[0].anio || 9999) - (b[0].anio || 9999));
        contador.textContent = `${elegidas.length} ${elegidas.length === 1 ? "partida" : "partidas"}`;
        lista.replaceChildren(...elegidas.map(([h, i]) => {
          const mov = h.jugadas.split(" ").length;
          return el("div", { class: "historica" },
            el("div", { class: "datos" },
              el("b", {}, h.titulo),
              el("span", { class: "quien" }, [h.blancas, h.negras].filter(Boolean).join(" – ") + ([h.lugar, h.anio].filter(Boolean).length ? " · " + [h.lugar, h.anio].filter(Boolean).join(", ") : "")),
              el("span", { class: "nota" }, `${Math.ceil(mov / 2)} jugadas · ${h.texto}`)),
            el("div", { class: "botones" },
              el("button", { class: "btn prim", onclick: () => App.ir("escaparate", { primera: i, volver: "historicas" }) }, "▶ Reproducir"),
              el("button", { class: "btn", onclick: () => App.ir("visor", { registro: registroHistorico(h), volver: "historicas" }) }, "⏯ Jugada a jugada")));
        }));
        if (!elegidas.length) lista.append(el("div", { class: "vacio" }, "No hay partidas con ese filtro."));
      }
      cuerpo.append(
        el("div", { class: "fila cabecera-historicas" },
          el("p", { class: "nota" }, `${HISTORICAS.length} partidas famosas de la historia del ajedrez. Elige una para verla o déjate sorprender.`),
          el("button", { class: "btn prim", onclick: () => App.ir("escaparate", { volver: "historicas" }) }, "🎲 Al azar")),
        el("div", { class: "fila barra-filtros-historicas" }, chips, buscador, contador),
        lista);
      pintar();
    }
  };

  const barajar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esperar = ms => (X ? X.tiempo.esperar(ms) : new Promise(() => {}));

  function pintarInfo(h) {
    const top = Ranking.calcular().slice(0, 6);
    X.info.innerHTML = `
      <span class="esc-etiqueta">${h.anio ? "Partida histórica" : "Aprende"}</span>
      <h1 class="esc-titulo">${esc(h.titulo)}</h1>
      <div class="esc-jugadores">${h.negras ? `♔ ${esc(h.blancas)} &nbsp;·&nbsp; ♚ ${esc(h.negras)}` : ""}${h.lugar ? ` &nbsp;—&nbsp; ${esc(h.lugar)}, ${h.anio}` : ""}</div>
      <p class="esc-texto">${esc(h.texto)}</p>
      <div class="esc-jugada"><span class="num"></span><span class="san">&nbsp;</span></div>
      <div class="esc-progreso"><div></div></div>
      <div class="esc-ranking"><h3>🏆 Ranking del instituto</h3>${top.length
        ? `<ol>${top.map((f, i) => `<li><span>${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${esc(f.nombre)}</span><b>${f.pts}</b></li>`).join("")}</ol>`
        : "<p>¡Todavía no hay nadie! Juega una partida y aparece aquí.</p>"}</div>`;
  }

  async function siguientePartida() {
    try { await reproducirPartida(); }
    catch (e) {
      window.anotarError && anotarError("Escaparate: " + (e && (e.stack || e.message) || e));
      if (!X) return;
      X.fallos = (X.fallos || 0) + 1;
      X.info.innerHTML = `<div class="esc-error">No se ha podido reproducir la partida.<br><small>${esc(e && e.message || String(e))}</small></div>`;
      if (X.fallos >= 3) return;
      await esperar(4000);
      siguientePartida();
    }
  }
  function evaluar(fen) { X.fen = fen; if (X.eval) X.eval.poner(fen); }
  async function reproducirPartida() {
    if (!X || !X.vivo) return;
    const h = HISTORICAS[X.orden[X.n++ % X.orden.length]];
    pintarInfo(h);
    const juego = new Reglas.Chess();
    evaluar(juego.fen());
    await X.tablero.ponerPosicion(juego.fen(), { animar: false, sonido: false });
    X.tablero.marcarUltima(null, null);
    X.tablero.marcarJaque(null);
    await esperar(2200);
    const jugadas = h.jugadas.split(" ");
    for (let i = 0; i < jugadas.length; i++) {
      if (!X || !X.vivo) return;
      const num = juego.moveNumber(), color = juego.turn();
      const m = juego.move(jugadas[i]);
      X.info.querySelector(".num").textContent = color === "w" ? `${num}.` : `${num}…`;
      X.info.querySelector(".san").textContent = Reglas.sanES(m.san);
      X.info.querySelector(".esc-progreso div").style.width = ((i + 1) / jugadas.length) * 100 + "%";
      X.tablero.marcarUltima(m.from, m.to);
      X.tablero.marcarJaque(Reglas.reyEnJaque(juego));
      evaluar(juego.fen());
      await X.tablero.ponerPosicion(juego.fen(), { pista: { de: m.from, a: m.to }, sonido: false });
      if (juego.isCheckmate()) { await X.tablero.efectoMate(Reglas.casillaRey(juego, juego.turn())); break; }
      await esperar(m.captured || juego.inCheck() ? 2100 : 1500);
    }
    await esperar(7000);
    siguientePartida();
  }
})();
