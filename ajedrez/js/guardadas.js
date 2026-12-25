/* Lista de partidas y explicaciones guardadas, con filtros e importación. */
(function () {
  const { el, esc } = UI;
  let pestaña = "partidas";

  App.pantallas.guardadas = {
    montar(raiz, params) {
      if (params.pestaña) pestaña = params.pestaña;
      const { cuerpo } = App.pantalla(raiz, "Partidas guardadas", { acciones: [
        el("button", { class: "btn peq", onclick: importar }, "⬆ Importar archivo")
      ] });
      const tabs = el("div", { class: "chips", style: "margin-bottom:14px" });
      const filtros = el("div", { class: "filtros" });
      const lista = el("div");
      cuerpo.append(tabs, filtros, lista);
      const estado = { jugador: "", texto: "", estado: params.estado || "" };

      const pintarTabs = () => {
        tabs.innerHTML = "";
        [["partidas", "Partidas"], ["explicaciones", "Explicaciones"]].forEach(([id, n]) => tabs.append(
          el("button", { class: "chip", "aria-pressed": String(pestaña === id), onclick: () => { pestaña = id; pintarTabs(); pintarFiltros(); pintar(); } }, n)));
      };
      const pintarFiltros = () => {
        filtros.innerHTML = "";
        const buscar = el("input", { type: "search", placeholder: pestaña === "partidas" ? App.conNombres() ? "Buscar participante…" : "Buscar en las importadas…" : App.conNombres() ? "Buscar título o autor…" : "Buscar título…", value: estado.texto });
        buscar.oninput = () => { estado.texto = buscar.value; pintar(); };
        // Sin nombres, en las partidas solo hay algo que buscar si se ha importado alguna de un PGN
        if (pestaña !== "partidas" || App.conNombres() || Store.todos("partidas").some(p => p.importada)) filtros.append(buscar);
        if (pestaña === "partidas") {
          const sel = el("select", {}, el("option", { value: "" }, "Cualquier participante"),
            ...Comp.jugadoresActivos().map(j => el("option", { value: j.id, selected: estado.jugador === j.id }, Comp.nombreCompleto(j))));
          sel.onchange = () => { estado.jugador = sel.value; pintar(); };
          const selEstado = el("select", {}, ...[["", "Todas"], ["en_curso", "En pausa"], ["terminada", "Terminadas"], ["abandonada", "Sin terminar"]]
            .map(([v, n]) => el("option", { value: v, selected: estado.estado === v }, n)));
          selEstado.onchange = () => { estado.estado = selEstado.value; pintar(); };
          if (App.conNombres()) filtros.append(sel);
          filtros.append(selEstado);
        }
      };
      const pintar = () => {
        lista.innerHTML = "";
        const q = Comp.normalizar(estado.texto);
        if (pestaña === "partidas") {
          const ps = Store.todos("partidas")
            .filter(p => !estado.jugador || p.blancas.id === estado.jugador || p.negras.id === estado.jugador)
            .filter(p => !estado.estado || p.estado === estado.estado)
            .filter(p => !q || Comp.normalizar(App.nombre(p, "blancas") + " " + App.nombre(p, "negras") + " " + (p.torneoNombre || "")).includes(q))
            .sort((a, b) => (b.inicio || "").localeCompare(a.inicio || ""));
          if (!ps.length) { lista.append(el("div", { class: "vacio" }, "No hay partidas guardadas.")); return; }
          const t = el("table", { class: "tabla" }, el("tr", {}, ...["Inicio", "Fin", "Blancas", "", "Negras", "Final", "Jugadas", ""].map(h => el("th", {}, h))));
          ps.forEach(p => {
            const etiquetas = [];
            if (p.estado === "en_curso") etiquetas.push(el("span", { class: "etiqueta aviso" }, "en pausa"));
            else if (p.estado === "abandonada") etiquetas.push(el("span", { class: "etiqueta" }, "sin terminar"));
            else if (p.importada) etiquetas.push(el("span", { class: "etiqueta" }, "importada"));
            else if (!App.conNombres()) ;
            else if (p.oficial === false) etiquetas.push(el("span", { class: "etiqueta" }, "libre"));
            else if (!Reglas.puntosPartida(p)) etiquetas.push(el("span", { class: "etiqueta aviso" }, "no puntúa"));
            if (Reglas.es960(p)) etiquetas.push(el("span", { class: "etiqueta" }, "960"));
            if (p.clavePausa) etiquetas.push(el("span", { class: "etiqueta aviso" }, "🔒 con contraseña"));
            if (p.torneoNombre) etiquetas.push(el("span", { class: "etiqueta ok" }, p.torneoNombre));
            t.append(el("tr", { class: "clic", onclick: () => abrirPartida(p) },
              el("td", {}, UI.fecha(p.inicio)), el("td", {}, UI.finCorto(p.inicio, p.fin)), el("td", {}, el("b", {}, App.nombre(p, "blancas"))),
              el("td", { style: "font-weight:800" }, Reglas.resultadoCorto(p.resultado)),
              el("td", {}, el("b", {}, App.nombre(p, "negras"))),
              el("td", {}, p.causa ? Reglas.CAUSAS[p.causa] || p.causa : "—"),
              el("td", { class: "n" }, Math.ceil(p.jugadas.length / 2)),
              el("td", {}, etiquetas)));
          });
          lista.append(t);
        } else {
          const xs = Store.todos("explicaciones")
            .filter(x => !q || Comp.normalizar(x.titulo + " " + (App.conNombres() && x.autor || "")).includes(q))
            .sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
          if (!xs.length) { lista.append(el("div", { class: "vacio" }, "No hay explicaciones guardadas. Crea una desde «Explicación» en el inicio.")); return; }
          const t = el("table", { class: "tabla" }, el("tr", {}, ...["Título", App.conNombres() ? "Autor" : null, "Fecha", "Pasos", ""].filter(h => h !== null).map(h => el("th", {}, h))));
          xs.forEach(x => t.append(el("tr", { class: "clic", onclick: () => App.ir("visor", { id: x.id, tipo: "explicacion", volver: "guardadas" }) },
            el("td", {}, el("b", {}, x.titulo)), App.conNombres() ? el("td", {}, x.autor || "—") : null, el("td", {}, UI.fecha(x.fecha)),
            el("td", { class: "n" }, x.pasos.length - 1),
            el("td", {}, el("button", { class: "btn peq", onclick: ev => { ev.stopPropagation(); App.ir("explicacion", { abrir: x.id }); } }, "✎ Editar")))));
          lista.append(t);
        }
      };
      pintarTabs(); pintarFiltros(); pintar();
    }
  };

  async function abrirPartida(p) {
    if (p.estado === "en_curso") {
      const r = await UI.modal({ titulo: "Partida en pausa", contenido: "<p>Esta partida no ha terminado. Puedes retomarla donde se quedó.</p>", botones: [
        { texto: "Cancelar", valor: null }, { texto: "Ver jugadas", valor: "ver" }, { texto: "Retomar", valor: "reanudar", clase: "prim" }] });
      if (r === "reanudar") App.ir("partida", { reanudar: p.id });
      if (r === "ver") App.ir("visor", { id: p.id });
      return;
    }
    App.ir("visor", { id: p.id });
  }

  /* Importa partidas en PGN (pueden ser varias) o explicaciones exportadas por la aplicación. */
  async function importar() {
    const texto = await UI.leerArchivo(".pgn,.json,.txt,application/json,application/x-chess-pgn");
    if (!texto) return;
    try {
      if (texto.trim().startsWith("{")) {
        const datos = JSON.parse(texto);
        if (datos.app !== "ajedrez-ies") throw new Error("El archivo no es de esta aplicación.");
        if (datos.tipo === "explicacion") {
          await Store.guardar("explicaciones", datos.explicacion);
          UI.aviso("Explicación importada");
          pestaña = "explicaciones";
          App.ir("guardadas");
          return;
        }
        UI.modal({ titulo: "Copia de seguridad", contenido: "<p>Este archivo es una copia de seguridad completa. Se importa desde el modo docente, en «Copias de seguridad».</p>" });
        return;
      }
      const trozos = texto.replace(/\r/g, "").split(/\n\s*\n(?=\[)/).filter(t => t.trim());
      // Une cabeceras y jugadas de cada partida
      const partidas = [];
      let actual = "";
      for (const t of trozos) {
        if (t.trim().startsWith("[Event") && actual) { partidas.push(actual); actual = ""; }
        actual += t + "\n\n";
      }
      if (actual) partidas.push(actual);
      let n = 0, fallos = 0;
      for (const pgn of partidas) {
        try { await Store.guardar("partidas", Reglas.partidaDePGN(pgn)); n++; } catch (e) { fallos++; }
      }
      UI.aviso(`${n} partida(s) importada(s)` + (fallos ? `, ${fallos} con errores` : ""), 4000);
      pestaña = "partidas";
      App.ir("guardadas");
    } catch (e) {
      UI.modal({ titulo: "No se pudo importar", contenido: `<p>${esc(e.message)}</p>` });
    }
  }
})();
