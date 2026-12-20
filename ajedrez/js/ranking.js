/* Ranking de jugadores (4 puntos victoria, 2 tablas, 1 derrota). */
(function () {
  const { el, esc } = UI;

  /* Se calcula siempre a partir de las partidas, así no puede desincronizarse. */
  function calcular() {
    const corte = Store.ajustes().corteRanking;
    const filas = new Map();
    const fila = info => {
      if (!filas.has(info.id)) {
        const j = Store.obtener("jugadores", info.id);
        filas.set(info.id, { id: info.id, nombre: j ? j.nombre : info.nombre, grupo: j ? j.grupo : info.grupo || "", activo: j ? j.activo !== false : true, pts: 0, pj: 0, g: 0, e: 0, p: 0 });
      }
      return filas.get(info.id);
    };
    for (const p of Store.todos("partidas")) {
      const pts = Reglas.puntosPartida(p);
      if (!pts || !p.blancas.id || !p.negras.id) continue;
      if (corte && (p.fin || p.inicio) < corte) continue;
      const w = fila(p.blancas), b = fila(p.negras);
      w.pts += pts.w; b.pts += pts.b; w.pj++; b.pj++;
      if (p.resultado === "1-0") { w.g++; b.p++; }
      else if (p.resultado === "0-1") { b.g++; w.p++; }
      else { w.e++; b.e++; }
    }
    return [...filas.values()].sort((a, b) => b.pts - a.pts || b.g - a.g || a.pj - b.pj || a.nombre.localeCompare(b.nombre, "es"));
  }

  App.pantallas.ranking = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Ranking");
      const aj = Store.ajustes();
      const todas = calcular();
      const grupos = [...new Set(todas.map(f => f.grupo).filter(Boolean))].sort();
      let grupo = "";
      const selGrupo = el("select", {}, el("option", { value: "" }, "Todos los grupos"), ...grupos.map(g => el("option", { value: g }, g)));
      selGrupo.onchange = () => { grupo = selGrupo.value; pintar(); };
      const tablaCont = el("div");
      cuerpo.append(
        el("div", { class: "filtros" }, selGrupo,
          el("span", { class: "nota", style: "flex:1" },
            `Victoria ${Reglas.PUNTOS.victoria} puntos · tablas ${Reglas.PUNTOS.tablas} · derrota ${Reglas.PUNTOS.derrota} por haber jugado. ` +
            `Cuentan las partidas con al menos ${Reglas.MIN_MOVIMIENTOS} movimientos por participante y las de torneo.` +
            (aj.corteRanking ? ` Ranking desde el ${UI.fecha(aj.corteRanking)}.` : ""))),
        tablaCont);
      const pintar = () => {
        const filas = todas.filter(f => !grupo || f.grupo === grupo);
        tablaCont.innerHTML = "";
        if (!filas.length) { tablaCont.append(el("div", { class: "vacio" }, "Todavía no hay partidas que puntúen. ¡Juega la primera!")); return; }
        const t = el("table", { class: "tabla" },
          el("tr", {}, ...["#", "Participante", "Grupo", "Puntos", "Partidas", "Ganadas", "Tablas", "Perdidas", "% puntos"].map((h, i) => el("th", { class: i >= 3 ? "n" : "" }, h))));
        let pos = 0, ant = null;
        filas.forEach((f, i) => {
          if (!ant || ant.pts !== f.pts || ant.g !== f.g || ant.pj !== f.pj) pos = i + 1;
          ant = f;
          const pct = f.pj ? Math.round(((f.g + f.e / 2) / f.pj) * 100) : 0;
          t.append(el("tr", { class: "clic " + (["", "oro", "plata", "bronce"][pos] || ""), onclick: () => detalleJugador(f) },
            el("td", { class: "pos" }, pos <= 3 ? ["", "🥇", "🥈", "🥉"][pos] : pos),
            el("td", {}, el("b", {}, f.nombre)), el("td", {}, f.grupo || "—"),
            el("td", { class: "n" }, el("b", { style: "font-size:22px" }, f.pts)),
            el("td", { class: "n" }, f.pj), el("td", { class: "n" }, f.g), el("td", { class: "n" }, f.e), el("td", { class: "n" }, f.p),
            el("td", { class: "n" }, pct + "%")));
        });
        tablaCont.append(t);
      };
      pintar();
    }
  };

  async function detalleJugador(f) {
    const partidas = Store.todos("partidas").filter(p => p.estado !== "en_curso" && (p.blancas.id === f.id || p.negras.id === f.id))
      .sort((a, b) => (b.inicio || "").localeCompare(a.inicio || ""));
    const t = el("table", { class: "tabla" }, el("tr", {}, el("th", {}, "Fecha"), el("th", {}, "Rival"), el("th", {}, "Color"), el("th", {}, "Resultado"), el("th", { class: "n" }, "Puntos")));
    let ir;
    partidas.forEach(p => {
      const blancas = p.blancas.id === f.id;
      const rival = blancas ? p.negras : p.blancas;
      const pts = Reglas.puntosPartida(p);
      let res = "Sin terminar";
      if (p.estado === "terminada") res = p.resultado === "1/2-1/2" ? "Tablas" : ((p.resultado === "1-0") === blancas ? "Victoria" : "Derrota");
      t.append(el("tr", { class: "clic", onclick: () => { UI.modal.cerrarActual(); ir(p.id); } },
        el("td", {}, UI.fecha(p.inicio)), el("td", {}, rival.nombre), el("td", {}, blancas ? "Blancas" : "Negras"),
        el("td", {}, res), el("td", { class: "n" }, pts ? "+" + (blancas ? pts.w : pts.b) : el("span", { class: "etiqueta" }, "no puntúa"))));
    });
    const id = await new Promise(res => {
      ir = res;
      UI.modal({ titulo: `${f.nombre}${f.grupo ? " – " + f.grupo : ""}: ${f.pts} puntos`, clase: "ancho",
        contenido: partidas.length ? t : "<p>Sin partidas.</p>", botones: [{ texto: "Cerrar", valor: null, clase: "prim" }] }).then(res);
    });
    if (id) App.ir("visor", { id, volver: "ranking" });
  }

  window.Ranking = { calcular };
})();
