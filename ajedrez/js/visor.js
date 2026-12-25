/* Visor de partidas y explicaciones guardadas. */
(function () {
  const { el, esc } = UI;
  let V = null;

  /* Convierte una explicación legal (solo jugadas con reglas) en una partida para exportar en PGN. */
  function explicacionComoPartida(ex) {
    const pasos = ex.pasos;
    if (!pasos.slice(1).every(p => p.tipo === "jugada" && p.legal)) return null;
    return {
      fenInicial: pasos[0].fen, comentarioInicial: pasos[0].comentario || "",
      blancas: { nombre: ex.autor || "?" }, negras: { nombre: ex.autor || "?" },
      torneoNombre: ex.titulo, inicio: ex.fecha, resultado: "*", config: ex.config,
      jugadas: pasos.slice(1).map(p => ({ de: p.pista.de, a: p.pista.a, promocion: p.pista.promocion || null, comentario: p.comentario || "" }))
    };
  }

  const nombreArchivo = s => (s || "partida").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w-]+/g, "_").slice(0, 60);

  App.pantallas.visor = {
    async montar(raiz, params) {
      const col = params.tipo === "explicacion" ? "explicaciones" : "partidas";
      const rec = params.registro || Store.obtener(col, params.id);
      if (!rec) { UI.aviso("No se encuentra"); App.ir("guardadas"); return; }
      const esExp = rec.tipo === "explicacion";
      const pasos = esExp ? rec.pasos : Reglas.pasosDePartida(rec);
      const guardada = Object.assign({}, CONFIG_INICIAL, rec.config || {});
      V = { rec, esExp, col, pasos, i: 0, auto: null, propia: false, guardada, profesor: false };

      const titulo = esExp ? `Explicación: ${rec.titulo}` : `${App.nombre(rec, "blancas")} contra ${App.nombre(rec, "negras")}`;
      const bAspecto = el("button", { class: "btn peq", onclick: alternarAspecto }, "🎨 Ver con mi aspecto");
      V.bAspecto = bAspecto;
      const { pantalla, cuerpo } = App.pantalla(raiz, titulo, { volver: params.volver || "guardadas", acciones: [
        V.bEval = el("button", { class: "btn peq", "aria-pressed": "true", title: "Mostrar u ocultar la barra de evaluación", onclick: alternarEval }, "📊 Evaluación"),
        el("button", { class: "btn peq", onclick: () => V.tablero.girar() }, "🔄 Girar"),
        rec.config ? bAspecto : null
      ] });
      cuerpo.remove();
      const zona = el("div", { class: "zona-tablero" });
      const lateral = el("div", { class: "lateral" });
      pantalla.append(el("div", { class: "juego visor" }, zona, lateral));
      V.tablero = new Tablero(zona, { config: guardada });
      V.zona = zona;
      V.eval = new BarraEvaluacion(zona, V.tablero);   // en el repaso, activada de entrada

      // Información
      const info = el("div", { class: "info-partida" });
      if (rec.historica) {
        const h = rec.historica;
        info.innerHTML = `<b>${esc(h.titulo)}</b>
          <div class="nota">♔ ${esc(h.blancas)}${h.negras ? ` · ♚ ${esc(h.negras)}` : ""}${h.lugar ? ` · ${esc(h.lugar)}, ${h.anio}` : ""}</div>
          <div class="nota">${esc(h.texto)}</div>`;
      } else if (esExp) {
        info.innerHTML = `<b>${esc(rec.titulo)}</b><div class="nota">${App.conNombres() && rec.autor ? esc(rec.autor) + " · " : ""}${UI.fecha(rec.fecha)} · ${pasos.length - 1} pasos</div>`;
      } else {
        const pts = Reglas.puntosPartida(rec);
        info.innerHTML = `<b>♔ ${esc(App.nombre(rec, "blancas"))} &nbsp;${Reglas.resultadoCorto(rec.resultado)}&nbsp; ♚ ${esc(App.nombre(rec, "negras"))}</b>
          <div class="nota">Inicio: ${UI.fecha(rec.inicio)}${rec.fin ? ` · fin: ${UI.fecha(rec.fin)} · duración: ${UI.duracion(rec.inicio, rec.fin)}` : ""}</div>
          <div class="nota">${Reglas.es960(rec) ? "Ajedrez 960 · " : ""}${rec.oficial === false && App.conNombres() ? "Partida libre · " : ""}${rec.ritmo ? rec.ritmo.min + "+" + rec.ritmo.inc : "sin reloj"}${rec.causa ? " · " + esc(Reglas.CAUSAS[rec.causa] || rec.causa) : ""}
          ${rec.torneoNombre ? " · " + esc(rec.torneoNombre) + (rec.ronda ? ", ronda " + rec.ronda : "") : ""}</div>
          ${rec.estado === "terminada" && !pts && !rec.importada && App.conNombres() ? `<span class="etiqueta aviso" style="margin:6px 0 0">${rec.oficial === false ? "Libre: no cuenta para el ranking" : "No puntúa"}</span>` : ""}
          ${(rec.deshechas || []).length ? `<div class="nota">Jugadas deshechas con permiso: ${rec.deshechas.length}</div>` : ""}`;
      }
      // Navegación
      const nav = el("div", { class: "navegacion" },
        el("button", { class: "btn", title: "Principio", onclick: () => ir(0) }, "⏮"),
        el("button", { class: "btn", title: "Atrás", onclick: () => ir(V.i - 1) }, "◀"),
        V.bAuto = el("button", { class: "btn", title: "Reproducir", onclick: alternarAuto }, "⏵ Auto"),
        el("button", { class: "btn", title: "Adelante", onclick: () => ir(V.i + 1) }, "▶"),
        el("button", { class: "btn", title: "Final", onclick: () => ir(V.pasos.length - 1) }, "⏭"));
      V.lista = el("div", { class: "jugadas" });
      V.comentario = el("div", { class: "comentario-paso" });
      const ajustes = Store.ajustes();
      const acciones = el("div", { class: "fila" },
        el("button", { class: "btn peq", onclick: explicarDesdeAqui }, "✎ Explicar desde aquí"),
        el("button", { class: "btn peq", onclick: exportar }, "⬇ Exportar"),
        (ajustes.comentarios || esExp) && !rec.importada ? el("button", { class: "btn peq", onclick: comentarProfesor }, "💬 Comentar (docente)") : null);
      lateral.append(info, nav, V.lista, V.comentario, acciones);

      await V.tablero.ponerPosicion(pasos[0].fen, { animar: false });
      ir(params.paso != null ? params.paso : 0, false);
      V.teclas = e => {
        if (document.querySelector(".modal-fondo")) return;
        if (e.key === "ArrowLeft") ir(V.i - 1);
        if (e.key === "ArrowRight") ir(V.i + 1);
      };
      document.addEventListener("keydown", V.teclas);
    },
    desmontar() {
      if (!V) return;
      clearInterval(V.auto);
      document.removeEventListener("keydown", V.teclas);
      if (V.eval) V.eval.destruir();
      V.tablero.destruir();
      V = null;
    }
  };

  async function ir(j, animar = true) {
    if (!V) return;
    j = Math.max(0, Math.min(V.pasos.length - 1, j));
    const de = V.i;
    const p = V.pasos[j];
    let pista = null;
    if (j === de + 1 && p.pista) pista = p.pista;
    else if (j === de - 1 && V.pasos[de].pista) pista = { de: V.pasos[de].pista.a, a: V.pasos[de].pista.de };
    V.i = j;
    V.tablero.marcarUltima(p.pista ? p.pista.de : null, p.pista ? p.pista.a : null);
    V.tablero.marcarJaque(p.jaque || null);
    V.tablero.setFlechas(p.flechas || [], p.marcas || []);
    pintarLista();
    V.comentario.textContent = p.comentario || "";
    evaluar();
    const prom = V.tablero.ponerPosicion(p.fen, { animar: animar && j !== de, pista });
    if (p.mate && j === de + 1) { await prom; if (V && V.i === j) V.tablero.efectoMate(p.mate, { ocultarTras: 2500 }); }
    if (V && V.i === V.pasos.length - 1 && V.auto) alternarAuto();
  }

  function evaluar() {
    if (V.eval) V.eval.poner(V.pasos[V.i].fen, { de960: Reglas.es960(V.rec), resultado: !V.esExp && V.i && V.i === V.pasos.length - 1 ? V.rec.resultado : null });
  }
  function alternarEval() {
    if (V.eval) { V.eval.destruir(); V.eval = null; } else { V.eval = new BarraEvaluacion(V.zona, V.tablero); evaluar(); }
    V.bEval.setAttribute("aria-pressed", String(!!V.eval));
  }

  function pintarLista() {
    if (!V.esExp) { Comp.listaJugadas(V.lista, V.pasos, V.i, i => ir(i)); return; }
    const tabla = el("table");
    V.pasos.forEach((p, i) => tabla.append(el("tr", {}, el("td", { class: "num" }, p.tipo === "jugada" || i === 0 ? "" : "•"),
      el("td", { class: "j" + (i === V.i ? " actual" : ""), onclick: () => ir(i) }, i === 0 ? "Posición inicial" : p.etiqueta, p.comentario ? el("span", { class: "com" }, "💬") : null))));
    V.lista.innerHTML = "";
    V.lista.append(tabla);
    const act = V.lista.querySelector(".actual");
    if (act) UI.verEnLista(V.lista, act);
  }

  function alternarAuto() {
    if (V.auto) { clearInterval(V.auto); V.auto = null; V.bAuto.textContent = "⏵ Auto"; V.bAuto.classList.remove("activo"); return; }
    if (V.i >= V.pasos.length - 1) ir(0, false);
    V.bAuto.textContent = "⏸ Parar"; V.bAuto.classList.add("activo");
    V.auto = setInterval(() => ir(V.i + 1), 1600 / (V.tablero.config.velocidad || 1));
  }

  function alternarAspecto() {
    V.propia = !V.propia;
    V.tablero.setConfig(V.propia ? Store.ajustes().ultimaConfig : V.guardada);
    V.bAspecto.textContent = V.propia ? "🎨 Ver con el aspecto guardado" : "🎨 Ver con mi aspecto";
  }

  function explicarDesdeAqui() {
    const p = V.pasos[V.i];
    const nombre = V.esExp ? V.rec.titulo : `${App.nombre(V.rec, "blancas")} – ${App.nombre(V.rec, "negras")}`;
    App.ir("explicacion", { fen: p.fen, config: V.tablero.config, titulo: `${nombre} (${V.i === 0 ? "inicio" : p.etiqueta})` });
  }

  async function exportar() {
    const base = nombreArchivo(V.esExp ? V.rec.titulo : `${App.nombre(V.rec, "blancas")}_${App.nombre(V.rec, "negras")}_${(V.rec.inicio || "").slice(0, 10)}`);
    if (!V.esExp) { UI.descargar(base + ".pgn", Reglas.pgnDePartida(V.rec), "application/x-chess-pgn"); return; }
    const comoPartida = explicacionComoPartida(V.rec);
    const r = await UI.modal({ titulo: "Exportar explicación", contenido: comoPartida
      ? "<p>Puedes exportarla en el formato de la aplicación (se puede volver a abrir aquí) o en PGN para programas de ajedrez.</p>"
      : "<p>Esta explicación tiene movimientos libres o piezas añadidas, así que solo se puede exportar en el formato de la aplicación.</p>",
      botones: [{ texto: "Cancelar", valor: null }, comoPartida ? { texto: "PGN", valor: "pgn" } : null, { texto: "Formato de la aplicación", valor: "json", clase: "prim" }].filter(Boolean) });
    if (r === "pgn") UI.descargar(base + ".pgn", Reglas.pgnDePartida(comoPartida), "application/x-chess-pgn");
    if (r === "json") UI.descargar(base + ".ajedrez.json", JSON.stringify({ app: "ajedrez-ies", tipo: "explicacion", explicacion: V.rec }, null, 1));
  }

  async function comentarProfesor() {
    if (!(await UI.pedirPIN("Comentario docente"))) return;
    const p = V.pasos[V.i];
    const t = await UI.pedirTexto(V.i === 0 ? "Comentario de la posición inicial" : `Comentario para ${p.etiqueta}`, { valor: p.comentario || "", multilinea: true });
    if (t === null) return;
    p.comentario = t;
    if (V.esExp) V.rec.pasos[V.i].comentario = t;
    else if (V.i === 0) V.rec.comentarioInicial = t;
    else V.rec.jugadas[V.i - 1].comentario = t;
    await Store.guardar(V.col, V.rec);
    V.comentario.textContent = t;
    pintarLista();
    UI.aviso("Comentario guardado");
  }

  window.Visor = { explicacionComoPartida };
})();
