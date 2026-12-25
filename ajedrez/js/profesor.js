/* Modo profesor: jugadores, partidas, ranking, ajustes y copias de seguridad. */
(function () {
  const { el, esc } = UI;
  let seccion = "jugadores";

  App.pantallas.profesor = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Modo docente");
      const aj = Store.ajustes();
      if (!aj.pinCambiado) cuerpo.append(el("div", { class: "seccion aviso-fabrica" },
        el("b", {}, "⚠ Hay que cambiar la contraseña por defecto. "),
        "Sigue puesta la contraseña de fábrica, que viene en la documentación: cualquier persona que la conozca puede entrar en el modo docente. ",
        el("button", { class: "btn prim peq", onclick: cambiarPIN }, "Cambiar la contraseña ahora")));
      if (!App.conNombres() && nombresGuardados()) cuerpo.append(el("div", { class: "seccion aviso-fabrica" },
        el("b", {}, "👤 Esta pantalla todavía guarda nombres. "),
        "Los nombres, los grupos y el ranking están ocultos, pero siguen guardados aquí. ",
        el("button", { class: "btn prim peq", onclick: borrarNombres }, "Borrar los nombres…")));
      const tabs = el("div", { class: "chips pestanas-profesor", style: "margin-bottom:16px" });
      const cont = el("div");
      cuerpo.append(tabs, cont);
      const SECCIONES = [["jugadores", "👥 Participantes"], ["partidas", "♟ Partidas"], ["explicaciones", "✎ Explicaciones"], ["ranking", "🏆 Ranking"], ["ajustes", "⚙ Ajustes"], ["valoraciones", "⭐ Valoraciones"], ["problemas", "🧩 Problemas"], ["copias", "💾 Copias de seguridad"], ["servidor", "☁ Servidor"], ["torneos", "🏁 Torneos"]];
      const visibles = SECCIONES.filter(([id]) => App.conNombres() || !["jugadores", "ranking"].includes(id));
      if (!visibles.some(([id]) => id === seccion)) seccion = "partidas";
      const pintar = () => {
        tabs.innerHTML = "";
        visibles.forEach(([id, n]) => tabs.append(el("button", { class: "chip", "aria-pressed": String(seccion === id), onclick: () => { seccion = id; pintar(); } }, n)));
        cont.innerHTML = "";
        ({ jugadores, partidas, explicaciones, ranking, ajustes, valoraciones, problemas, copias, torneos, servidor: Servidor.seccion })[seccion](cont, pintar);
      };
      pintar();
    }
  };

  /* ---------- Tablas con un menú de acciones por fila ----------
     Cada fila muestra sus datos y un único botón «⋯» (o se toca la fila) que abre un menú con las acciones.
     En pantallas estrechas cada fila se presenta como una tarjeta, con el nombre de cada dato delante. */
  function menuAcciones(titulo, acciones) {
    const lista = el("div", { class: "menu-acciones" });
    acciones.filter(Boolean).forEach(a => lista.append(el("button", { class: "btn " + (a.clase || ""), onclick: () => { UI.modal.cerrarActual(); a.accion(); } }, a.texto)));
    return UI.modal({ titulo, contenido: lista, botones: [{ texto: "Cerrar", valor: null }] });
  }
  function tablaConAcciones(cabeceras, filas) {
    const t = el("table", { class: "tabla tabla-acciones" }, el("tr", {}, ...cabeceras.map(h => el("th", { class: h.n ? "n" : null }, h.t || h)), el("th", {}, "")));
    filas.forEach(({ celdas, titulo, acciones, clase }) => {
      const abrir = () => menuAcciones(titulo, acciones);
      const tr = el("tr", { class: "clic " + (clase || ""), onclick: ev => { if (!ev.target.closest("button")) abrir(); } },
        ...celdas.map((c, i) => el("td", { class: cabeceras[i].n ? "n" : null, "data-etiqueta": cabeceras[i].t || cabeceras[i] }, c)),
        el("td", { class: "acciones" }, el("button", { class: "btn peq", title: "Acciones", "aria-label": "Acciones de " + titulo, onclick: abrir }, "⋯")));
      t.append(tr);
    });
    return t;
  }

  /* ---------- Jugadores ---------- */
  function jugadores(cont, repintar) {
    const js = Store.todos("jugadores").sort((a, b) => (a.activo === false) - (b.activo === false) || a.nombre.localeCompare(b.nombre, "es"));
    const partidasDe = id => Store.todos("partidas").filter(p => p.blancas.id === id || p.negras.id === id).length;
    cont.append(el("div", { class: "fila", style: "margin-bottom:12px" },
      el("button", { class: "btn prim", onclick: async () => { await Comp.elegirJugador({ titulo: "Nueva ficha de participante" }); repintar(); } }, "+ Añadir participante"),
      el("span", { class: "nota" }, "Desactivar oculta la ficha de las listas, pero conserva sus partidas y puntos. «Fusionar» junta dos fichas de la misma persona.")));
    if (!js.length) { cont.append(el("div", { class: "vacio" }, "No hay participantes.")); return; }
    cont.append(tablaConAcciones(["Nombre", "Grupo", { t: "Partidas", n: true }], js.map(j => {
      const n = partidasDe(j.id);
      return {
        titulo: j.nombre + (j.grupo ? ` · ${j.grupo}` : ""), clase: j.activo === false ? "inactivo" : "",
        celdas: [el("b", {}, j.nombre, j.activo === false ? el("span", { class: "etiqueta" }, "desactivado") : null), j.grupo || "—", n],
        acciones: [
          { texto: "✎ Editar nombre y grupo", accion: () => editarJugador(j).then(repintar) },
          { texto: "⇄ Fusionar con otra ficha…", accion: () => fusionar(j).then(repintar) },
          { texto: j.activo === false ? "👁 Activar" : "🚫 Desactivar (se oculta de las listas)", accion: async () => { j.activo = j.activo === false; await Store.guardar("jugadores", j); repintar(); } },
          n === 0 ? { texto: "🗑 Borrar", clase: "borde-peligro", accion: async () => {
            if (await UI.confirmar("Borrar participante", `¿Borrar a ${esc(j.nombre)}? No tiene partidas.`)) { await Store.borrar("jugadores", j.id); repintar(); }
          } } : null]
      };
    })));

  }

  async function editarJugador(j) {
    const nombre = el("input", { type: "text", maxlength: 30, value: j.nombre });
    const grupo = el("input", { type: "text", maxlength: 10, value: j.grupo || "" });
    const ok = await UI.modal({ titulo: "Editar participante", contenido: el("div", { class: "rejilla-2" },
      el("label", { class: "campo" }, el("span", {}, "Nombre"), nombre), el("label", { class: "campo" }, el("span", {}, "Grupo"), grupo)),
      botones: [{ texto: "Cancelar", valor: false }, { texto: "Guardar", valor: true, clase: "prim" }] });
    if (!ok || !nombre.value.trim()) return;
    j.nombre = nombre.value.trim();
    j.grupo = grupo.value.trim().toUpperCase();
    await Store.guardar("jugadores", j);
    // Actualiza el nombre guardado en sus partidas
    for (const p of Store.todos("partidas")) {
      let cambia = false;
      for (const lado of ["blancas", "negras"]) if (p[lado].id === j.id) { p[lado].nombre = j.nombre; p[lado].grupo = j.grupo; cambia = true; }
      if (cambia) await Store.guardar("partidas", p);
    }
  }

  async function fusionar(j) {
    const destino = await Comp.elegirJugador({ titulo: `Fusionar «${j.nombre}» con…`, excluir: [j.id] });
    if (!destino) return;
    if (!(await UI.confirmar("Fusionar fichas", `Las partidas de <b>${esc(Comp.nombreCompleto(j))}</b> pasarán a <b>${esc(Comp.nombreCompleto(destino))}</b> y se borrará la primera ficha. ¿Continuar?`))) return;
    for (const p of Store.todos("partidas")) {
      let cambia = false;
      for (const lado of ["blancas", "negras"]) if (p[lado].id === j.id) { p[lado] = { id: destino.id, nombre: destino.nombre, grupo: destino.grupo || "" }; cambia = true; }
      if (cambia) await Store.guardar("partidas", p);
    }
    await Store.borrar("jugadores", j.id);
    UI.aviso("Fichas fusionadas");
  }

  /* ---------- Partidas ---------- */
  function partidas(cont, repintar) {
    const ps = Store.todos("partidas").sort((a, b) => (b.inicio || "").localeCompare(a.inicio || ""));
    if (App.conNombres()) cont.append(el("p", { class: "nota" }, "«No puntúa» saca una partida del ranking sin borrarla (por ejemplo, si se jugó de broma)."));
    if (!ps.length) { cont.append(el("div", { class: "vacio" }, "No hay partidas.")); return; }
    cont.append(tablaConAcciones(["Inicio", "Fin", "Partida", "Resultado", App.conNombres() ? "Ranking" : null].filter(Boolean), ps.map(p => {
      const cuenta = !!Reglas.puntosPartida(p);
      return {
        titulo: `${App.nombre(p, "blancas")} – ${App.nombre(p, "negras")}`,
        celdas: [UI.fecha(p.inicio), UI.finCorto(p.inicio, p.fin),
          [el("b", {}, `${App.nombre(p, "blancas")} – ${App.nombre(p, "negras")}`), p.torneoNombre ? el("span", { class: "etiqueta ok" }, p.torneoNombre) : null,
            p.oficial === false && App.conNombres() ? el("span", { class: "etiqueta" }, "libre") : null, Reglas.es960(p) ? el("span", { class: "etiqueta" }, "960") : null, p.clavePausa ? el("span", { class: "etiqueta aviso" }, "🔒 contraseña") : null],
          Reglas.textoResultado(p),
          !App.conNombres() ? null : p.estado !== "terminada" || p.importada || p.oficial === false ? "—" : cuenta ? el("span", { class: "etiqueta ok" }, "puntúa") : el("span", { class: "etiqueta aviso" }, p.anulada ? "anulada" : "no puntúa")].filter(c => c !== null),
        acciones: [
          { texto: "👁 Ver la partida", accion: () => App.ir("visor", { id: p.id, volver: "profesor" }) },
          p.clavePausa ? { texto: "🔓 Quitar la contraseña", accion: async () => {
            if (!(await UI.confirmar("Quitar contraseña", "La partida se podrá continuar sin contraseña. ¿Quitarla?"))) return;
            p.clavePausa = null; await Store.guardar("partidas", p); UI.aviso("Contraseña quitada"); repintar();
          } } : null,
          App.conNombres() && p.estado === "terminada" && p.puntua && !p.importada ? { texto: p.anulada ? "✔ Volver a puntuar" : "✖ No puntúa (sacarla del ranking)", accion: async () => { p.anulada = !p.anulada; await Store.guardar("partidas", p); repintar(); } } : null,
          { texto: "🗑 Borrar", clase: "borde-peligro", accion: async () => {
            if (await UI.confirmar("Borrar partida", App.conNombres() ? `¿Borrar la partida ${esc(p.blancas.nombre)} – ${esc(p.negras.nombre)}? Sus puntos desaparecerán del ranking.` : `¿Borrar la partida del ${UI.fecha(p.inicio)}?`, "Borrar", "Cancelar")) { await Store.borrar("partidas", p.id); repintar(); }
          } }]
      };
    })));

  }

  /* ---------- Explicaciones ---------- */
  function explicaciones(cont, repintar) {
    const xs = Store.todos("explicaciones").sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
    if (!xs.length) { cont.append(el("div", { class: "vacio" }, "No hay explicaciones.")); return; }
    cont.append(tablaConAcciones(["Título", App.conNombres() ? "Autor" : null, "Fecha"].filter(Boolean), xs.map(x => ({
      titulo: x.titulo,
      celdas: [el("b", {}, x.titulo), App.conNombres() ? x.autor || "—" : null, UI.fecha(x.fecha)].filter(c => c !== null),
      acciones: [
        { texto: "👁 Ver la explicación", accion: () => App.ir("visor", { id: x.id, tipo: "explicacion", volver: "profesor" }) },
        { texto: "🗑 Borrar", clase: "borde-peligro", accion: async () => {
          if (await UI.confirmar("Borrar explicación", `¿Borrar «${esc(x.titulo)}»?`, "Borrar", "Cancelar")) { await Store.borrar("explicaciones", x.id); repintar(); }
        } }]
    }))));

  }

  /* ---------- Valoraciones de la experiencia ---------- */
  function valoraciones(cont, repintar) {
    const vs = Store.todos("valoraciones").sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
    if (!vs.length) { cont.append(el("div", { class: "vacio" }, "Todavía no hay valoraciones. Se piden al terminar cada partida.")); return; }
    const media = vs.reduce((s, v) => s + v.estrellas, 0) / vs.length;
    const cuenta = [1, 2, 3, 4, 5].map(n => vs.filter(v => v.estrellas === n).length);
    const max = Math.max(...cuenta);
    const estrellasTxt = n => "★".repeat(n) + "☆".repeat(5 - n);
    cont.append(
      el("div", { class: "seccion resumen-valoraciones" },
        el("div", { class: "media" }, el("b", {}, media.toFixed(1).replace(".", ",")), el("span", { class: "estrellas-txt" }, estrellasTxt(Math.round(media))),
          el("span", { class: "nota" }, `${vs.length} ${vs.length > 1 ? "valoraciones" : "valoración"}`)),
        el("div", { class: "barras" }, ...[5, 4, 3, 2, 1].map(n => el("div", { class: "barra-v" },
          el("span", {}, n + " ★"), el("div", { class: "pista" }, el("div", { style: `width:${max ? (cuenta[n - 1] / max) * 100 : 0}%` })), el("span", { class: "n" }, cuenta[n - 1]))))),
      el("div", { class: "fila", style: "margin-bottom:12px" },
        el("button", { class: "btn", onclick: () => UI.descargar(`valoraciones_${hoy()}.csv`, csvValoraciones(), "text/csv") }, "⬇ Descargar (CSV)"),
        el("button", { class: "btn borde-peligro", onclick: async () => {
          if (!(await UI.confirmar("Borrar valoraciones", "¿Borrar todas las valoraciones de esta pantalla?", "Borrar", "Cancelar"))) return;
          for (const v of vs) await Store.borrar("valoraciones", v.id);
          repintar();
        } }, "Borrar todas")));
    const t = el("table", { class: "tabla" }, el("tr", {}, ...(App.conNombres() ? ["Fecha", "Participante", "Grupo", "Valoración"] : ["Fecha", "Color", "Valoración"]).map(h => el("th", {}, h))));
    vs.slice(0, 200).forEach(v => t.append(el("tr", {}, el("td", {}, UI.fecha(v.fecha)), el("td", {}, quienValora(v)), App.conNombres() ? el("td", {}, v.grupo || "—") : null,
      el("td", { class: "estrellas-txt" }, estrellasTxt(v.estrellas)))));
    cont.append(t);
  }
  const quienValora = v => (App.conNombres() ? v.nombre : bando(v));
  const bando = v => ({ w: "Blancas", b: "Negras" }[v.color] || "—");
  /* Hoja de partidas con los nombres ocultos: sin las columnas «Tipo», «Grupo…» y «Puntúa». */
  const sinRanking = filas => (App.conNombres() ? filas : filas.map(f => f.filter((_, i) => ![3, 5, 7, 12].includes(i))));
  const csvValoraciones = () => csv([["Fecha", App.conNombres() ? "Participante" : "Color", ...(App.conNombres() ? ["Grupo"] : []), "Estrellas", "Pantalla"]]
    .concat(Store.todos("valoraciones").sort((a, b) => (a.fecha || "").localeCompare(b.fecha || "")).map(v => [UI.fecha(v.fecha), quienValora(v), ...(App.conNombres() ? [v.grupo] : []), v.estrellas, v.pantalla])));

  /* ---------- Problemas: intentos y resueltos (no cuentan para el ranking) ---------- */
  function problemas(cont, repintar) {
    const regs = Store.todos("problemas");
    const t = el("table", { class: "tabla" }, el("tr", {}, ...["Nivel", "Problemas", "Intentados", "Resueltos", "Intentos", "Veces resueltos", "A la primera", "Soluciones vistas"].map(h => el("th", {}, h))));
    const suma = (rs, k) => rs.reduce((s, r) => s + (r[k] || 0), 0);
    Problemas.NIVELES.forEach(n => {
      const rs = regs.filter(r => r.nivel === n.id);
      t.append(el("tr", {}, el("td", {}, el("b", {}, `${n.ico} ${n.nombre}`)), el("td", { class: "n" }, Problemas.deNivel(n.id).length),
        el("td", { class: "n" }, new Set(rs.filter(r => r.intentos).map(r => r.problema)).size), el("td", { class: "n" }, new Set(rs.filter(r => r.resueltos).map(r => r.problema)).size),
        el("td", { class: "n" }, suma(rs, "intentos")), el("td", { class: "n" }, suma(rs, "resueltos")),
        el("td", { class: "n" }, suma(rs, "alaPrimera")), el("td", { class: "n" }, suma(rs, "soluciones"))));
    });
    cont.append(
      el("p", { class: "nota" }, (App.conNombres() ? "Los problemas no cuentan para el ranking. " : "") + "Se registra, para cada problema, cuántas veces se ha intentado y cuántas se ha resuelto en esta pantalla. «A la primera»: resuelto sin ningún fallo. Ver la solución cuenta como intento, pero no como resuelto, tampoco si después se repite y se hace bien."),
      t,
      el("div", { class: "fila", style: "margin-top:12px" },
        el("button", { class: "btn", onclick: () => UI.descargar(`problemas_${hoy()}.csv`, csvProblemas(), "text/csv") }, "⬇ Descargar (CSV)"),
        el("button", { class: "btn borde-peligro", disabled: !regs.length, onclick: async () => {
          if (!(await UI.confirmar("Poner a cero los problemas", "¿Borrar los intentos y resueltos de todos los problemas en esta pantalla?", "Poner a cero", "Cancelar"))) return;
          for (const r of regs) await Store.borrar("problemas", r.id);
          repintar();
        } }, "Poner a cero")));
  }
  const csvProblemas = () => csv([["Problema (Lichess)", "Nivel", "Dificultad", "Intentos", "Resueltos", "A la primera", "Fallos", "Soluciones vistas", "Último intento", "Pantalla"]]
    .concat(Store.todos("problemas").sort((a, b) => (a.nivel - b.nivel) || (a.dificultad - b.dificultad)).map(r => [r.problema,
      (Problemas.NIVELES.find(n => n.id === r.nivel) || {}).nombre || "", r.dificultad, r.intentos || 0, r.resueltos || 0, r.alaPrimera || 0, r.fallos || 0, r.soluciones || 0, UI.fecha(r.ultimo), r.pantalla || ""])));

  /* ---------- Ranking ---------- */
  function ranking(cont, repintar) {
    const aj = Store.ajustes();
    cont.append(el("div", { class: "seccion" }, el("h2", {}, "Reiniciar el ranking"),
      el("p", {}, aj.corteRanking ? `El ranking cuenta desde el ${UI.fecha(aj.corteRanking)}.` : "El ranking cuenta todas las partidas desde el principio."),
      el("p", { class: "nota" }, "Al reiniciar, las partidas anteriores se conservan (se pueden ver), pero dejan de sumar puntos. Antes se descarga una copia del ranking actual."),
      el("div", { class: "fila" },
        el("button", { class: "btn peligro", onclick: async () => {
          if (!(await UI.confirmar("Reiniciar ranking", "Todas las personas del ranking volverán a 0 puntos. ¿Seguro?", "Reiniciar", "Cancelar"))) return;
          descargarRanking();
          await Store.guardarAjustes({ corteRanking: new Date().toISOString() });
          UI.aviso("Ranking reiniciado"); repintar();
        } }, "Reiniciar ranking"),
        aj.corteRanking ? el("button", { class: "btn", onclick: async () => {
          if (await UI.confirmar("Recuperar ranking", "Se volverán a contar todas las partidas desde el principio. ¿Continuar?")) { await Store.guardarAjustes({ corteRanking: null }); repintar(); }
        } }, "Deshacer el reinicio") : null,
        el("button", { class: "btn", onclick: descargarRanking }, "⬇ Descargar ranking (CSV)"))));
  }

  function descargarRanking() {
    UI.descargar(`ranking_${hoy()}.csv`, csvRanking(), "text/csv");
  }

  /* ---------- Ajustes ---------- */
  function ajustes(cont, repintar) {
    const aj = Store.ajustes();
    const chips = (opciones, actual, alElegir) => el("div", { class: "chips" }, ...opciones.map(([v, n]) =>
      el("button", { class: "chip", "aria-pressed": String(v === actual), onclick: async () => { await alElegir(v); repintar(); } }, n)));
    const ubicacion = el("input", { type: "text", maxlength: 40, placeholder: "Por ejemplo: Aula 5, Taller 1, Biblioteca", value: aj.nombrePantalla || "", list: "ubicaciones-tipicas" });
    const guardarUbicacion = async () => { await Store.guardarAjustes({ nombrePantalla: ubicacion.value.trim() }); UI.aviso("✓ Ubicación guardada"); };
    ubicacion.onchange = guardarUbicacion;
    cont.append(
      el("div", { class: "seccion" }, el("h2", {}, "📍 Ubicación de esta pantalla"),
        el("p", { class: "nota" }, "Indica dónde está esta pantalla. Se guarda en cada partida, valoración y problema, y aparece en todos los datos que se descargan, para saber de dónde viene cada uno al reunir los de varias pantallas."),
        el("div", { class: "fila" }, ubicacion, el("button", { class: "btn", onclick: guardarUbicacion }, "Guardar")),
        el("datalist", { id: "ubicaciones-tipicas" }, ...["Aula 1", "Aula 2", "Aula 3", "Aula 4", "Aula 5", "Aula 6", "Taller 1", "Taller 2", "Biblioteca", "Salón de actos", "Sala del profesorado", "Pasillo", "Cafetería"].map(v => el("option", { value: v })))),
      el("div", { class: "seccion" }, el("h2", {}, "👤 Nombres, grupos y ranking"),
        el("p", { class: "nota" }, "Ocultos: todas las partidas son libres, entre «Blancas» y «Negras», y no se registra a nadie. Visibles: el profesorado puede registrar nombre y grupo, validar partidas y mostrar el ranking del instituto."),
        chips([[false, "Ocultos"], [true, "Visibles"]], App.conNombres(), async v => { await Store.guardarAjustes({ nombres: v }); App.ir("profesor"); }),
        nombresGuardados() ? el("div", { class: "fila", style: "margin-top:12px" }, el("button", { class: "btn borde-peligro", onclick: borrarNombres }, "🗑 Borrar los nombres guardados…")) : ""),
      el("div", { class: "seccion" }, el("h2", {}, "Comentarios en las partidas"),
        el("p", { class: "nota" }, "Si se activan, el alumnado puede comentar jugadas durante la partida y el profesorado puede comentar después en el visor. En el modo explicación los comentarios están siempre disponibles."),
        chips([[false, "Desactivados"], [true, "Activados"]], aj.comentarios, v => Store.guardarAjustes({ comentarios: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Diseño de pantalla"),
        el("p", { class: "nota" }, "«Gran pantalla» es el diseño oscuro para pantallas de 65 pulgadas o más: todo se escala con la altura de la pantalla para leerse de lejos. En automático se usa cuando la pantalla mide al menos 1600 × 880 píxeles."),
        chips([["auto", "Automático"], ["gran", "Gran pantalla"], ["estandar", "Estándar"]], aj.diseno || "auto", async v => { await Store.guardarAjustes({ diseno: v }); App.aplicarDiseno(); })),
      el("div", { class: "seccion" }, el("h2", {}, "Dos tableros a la vez"),
        el("p", { class: "nota" }, "En pantallas grandes (a partir de 1600 × 880 píxeles, lo habitual en pantallas de aula de 55 pulgadas o más) el inicio ofrece «Dos tableros»: la pantalla se divide en dos partidas independientes que comparten participantes y ranking. El navegador no puede saber las pulgadas reales, por eso se usa la resolución."),
        chips([["auto", "Ofrecerlo en pantallas grandes"], ["nunca", "No ofrecerlo"]], Store.ajustes().dosTableros || "auto", v => Store.guardarAjustes(v === "nunca" ? { dosTableros: v, modoDos: false } : { dosTableros: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Pantalla completa"),
        el("p", { class: "nota" }, "Al primer toque, la aplicación ocupa toda la pantalla y se oculta la barra del navegador. También se puede activar o quitar con el botón de pantalla completa de la barra. (En iPhone el navegador no lo permite: allí conviene «Añadir a pantalla de inicio».)"),
        chips([[true, "Automática"], [false, "Solo con el botón"]], Store.ajustes().pantallaCompleta !== false, v => Store.guardarAjustes({ pantallaCompleta: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Presentación al abrir"),
        el("p", { class: "nota" }, "Pantalla de bienvenida que invita a jugar y explica brevemente la aplicación. Se quita al tocar la pantalla."),
        chips([[true, "Mostrarla"], [false, "No mostrarla"]], Store.ajustes().presentacion !== false, v => Store.guardarAjustes({ presentacion: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Escaparate"),
        el("p", { class: "nota" }, "Si nadie usa la pantalla, tras el tiempo de inactividad se reproducen partidas históricas con el ranking del instituto, para animar a jugar. Al tocar la pantalla se vuelve al inicio."),
        chips([[true, "Activado"], [false, "Desactivado"]], Store.ajustes().escaparate !== false, v => Store.guardarAjustes({ escaparate: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Motor de la barra de evaluación"),
        el("p", { class: "nota" }, "Sin WebAssembly funciona en cualquier equipo y basta para el aula. Con WebAssembly analiza más posiciones en el mismo tiempo. En los dos casos calcula esta pantalla, sin internet. "
          + (!MotorEvaluacion.posible ? "Aquí no se puede activar: la aplicación está abierta desde un archivo o el navegador no lo admite."
            : MotorEvaluacion.posible > 1 ? `Aquí usaría ${MotorEvaluacion.posible} hilos a la vez.` : "Aquí usaría un solo hilo.")),
        MotorEvaluacion.posible ? chips([[false, "Sin WebAssembly"], [true, "Con WebAssembly"]], !!aj.webassembly, async v => { await Store.guardarAjustes({ webassembly: v }); MotorEvaluacion.reconfigurar(); }) : ""),
      el("div", { class: "seccion" }, el("h2", {}, "Volver al inicio si nadie toca la pantalla"),
        el("p", { class: "nota" }, "Si hay una partida en juego, se pone en pausa y se guarda."),
        chips([[0, "Nunca"], [2, "2 min"], [5, "5 min"], [10, "10 min"], [20, "20 min"]], aj.inactividadMin, v => Store.guardarAjustes({ inactividadMin: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Caducidad de las partidas en pausa"),
        el("p", { class: "nota" }, "Una partida guardada sin terminar que no se continúa en este plazo se da por terminada automáticamente: queda como «sin terminar» y no puntúa. El plazo es el mismo para todas las partidas y cuenta desde la última vez que se jugó."),
        chips([[0, "Nunca"], [3, "3 días"], [7, "7 días"], [10, "10 días"], [15, "15 días"], [30, "30 días"]], aj.caducidadDias, async v => { await Store.guardarAjustes({ caducidadDias: v }); await App.caducarPartidas(); })),
      el("div", { class: "seccion" }, el("h2", {}, "Aspecto por defecto"),
        el("div", { class: "fila", style: "justify-content:space-between" }, Comp.resumenAspecto(aj.ultimaConfig),
          el("button", { class: "btn", onclick: async () => { const c = await Comp.editarAspecto(aj.ultimaConfig); if (c) { await Store.guardarAjustes({ ultimaConfig: c }); repintar(); } } }, "Cambiar"))),
      el("div", { class: "seccion" }, el("h2", {}, "Contraseña docente"),
        el("p", { class: "nota" }, "La sesión docente se cierra sola tras 60 segundos sin tocar la pantalla, o con «Salir» junto al nombre del instituto."),
        el("button", { class: "btn", onclick: cambiarPIN }, "Cambiar contraseña")));
  }

  /* ---------- Borrar los nombres guardados ---------- */
  const partidasConNombre = () => Store.todos("partidas").filter(p => p.blancas.id || p.negras.id);
  const valoracionesConNombre = () => Store.todos("valoraciones").filter(v => v.jugadorId || v.grupo || !["Blancas", "Negras", "—"].includes(v.nombre || "—"));
  const explicacionesConNombre = () => Store.todos("explicaciones").filter(x => x.autor);
  const nombresGuardados = () => Store.todos("jugadores").length + partidasConNombre().length + valoracionesConNombre().length + explicacionesConNombre().length;
  async function borrarNombres() {
    const n = (k, uno, varios) => `<b>${k}</b> ${k === 1 ? uno : varios}`;
    const r = await UI.modal({ titulo: "Borrar los nombres guardados", contenido: el("div", { html: `
      <p>Se borrarán de esta pantalla los nombres y grupos de ${n(Store.todos("jugadores").length, "ficha", "fichas")}, ${n(partidasConNombre().length, "partida", "partidas")} y ${n(valoracionesConNombre().length, "valoración", "valoraciones")}, y la autoría de ${n(explicacionesConNombre().length, "explicación", "explicaciones")}.</p>
      <p>Las partidas se conservan, entre «Blancas» y «Negras», pero <b>el ranking se pierde y no se puede deshacer</b>.</p>
      <p class="nota">La copia incluye los nombres: guárdala en un sitio seguro y no la dejes en esta pantalla. No se revisan los textos libres (comentarios y títulos) ni las partidas importadas de un PGN.</p>` }),
      botones: [{ texto: "Cancelar", valor: null }, { texto: "Borrar sin copia", valor: "sin", clase: "borde-peligro" }, { texto: "⬇ Descargar copia y borrar", valor: "con", clase: "prim" }] });
    if (!r) return;
    if (r === "con") { const { blob, nombre } = paqueteCompleto(); UI.descargarBlob(nombre, blob); }
    else if (!(await UI.confirmar("Borrar sin copia", "Los nombres y el ranking no se podrán recuperar. ¿Seguro?", "Borrar", "Cancelar"))) return;
    for (const p of partidasConNombre()) {
      p.blancas = { id: null, nombre: "Blancas", grupo: "" }; p.negras = { id: null, nombre: "Negras", grupo: "" };
      p.oficial = false; p.puntua = false;
      await Store.guardar("partidas", p);
    }
    for (const v of valoracionesConNombre()) { v.jugadorId = null; v.nombre = bando(v); v.grupo = ""; await Store.guardar("valoraciones", v); }
    for (const x of explicacionesConNombre()) { x.autor = ""; await Store.guardar("explicaciones", x); }
    for (const j of Store.todos("jugadores")) await Store.borrar("jugadores", j.id);
    UI.aviso("✓ Nombres borrados", 3500);
    App.ir("profesor");
  }

  async function cambiarPIN() {
    const actual = el("input", { type: "password", class: "pin", maxlength: 20, autocomplete: "off" });
    const a = el("input", { type: "password", class: "pin", maxlength: 20, autocomplete: "off" });
    const b = el("input", { type: "password", class: "pin", maxlength: 20, autocomplete: "off" });
    const nuevo = await UI.modal({ titulo: "Cambiar la contraseña docente", contenido: el("div", {},
      el("label", { class: "campo" }, el("span", {}, "Contraseña actual"), actual),
      el("label", { class: "campo" }, el("span", {}, "Contraseña nueva (de 5 a 20 cifras o letras)"), a),
      el("label", { class: "campo" }, el("span", {}, "Repite la contraseña nueva"), b)),
      botones: [{ texto: "Cancelar", valor: null }, { texto: "Guardar", clase: "prim", valor: () => a.value, antes: () => {
        if (actual.value !== Store.ajustes().pin) { Sonido.tocar("error"); UI.aviso("La contraseña actual no es correcta"); return false; }
        if (!/^[0-9A-Za-zÑñ]{5,20}$/.test(a.value)) { UI.aviso("Debe tener entre 5 y 20 cifras o letras, sin espacios"); return false; }
        if (a.value !== b.value) { UI.aviso("Las contraseñas nuevas no coinciden"); return false; }
      } }] });
    if (!nuevo) return;
    await Store.guardarAjustes({ pin: nuevo, pinCambiado: true });
    UI.aviso("Contraseña cambiada");
    App.ir("profesor");
  }

  /* ---------- Copias de seguridad y descarga de toda la información ---------- */
  const csv = filas => "\ufeff" + filas.map(f => f.map(c => {
    const t = String(c ?? "");
    return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }).join(";")).join("\r\n");
  const hoy = () => new Date().toISOString().slice(0, 10);
  const csvRanking = (filas = Ranking.calcular()) => csv([["Posición", "Participante", "Grupo", "Puntos", "Partidas", "Ganadas", "Tablas", "Perdidas"]]
    .concat(filas.map((f, i) => [i + 1, f.nombre, f.grupo, f.pts, f.pj, f.g, f.e, f.p])));
  const nombreSeguro = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w-]+/g, "_").replace(/^_|_$/g, "");

  /* Paquete ZIP con todo: copia para importar, PGN, hojas de cálculo (CSV) del ranking, partidas, jugadores y torneos. */
  function paqueteCompleto() {
    App.caducarPartidas();   // los datos descargados ya reflejan las partidas caducadas
    const aj = Store.ajustes();
    const pantalla = aj.nombrePantalla || "";
    const partidas = Store.todos("partidas").sort((a, b) => (a.inicio || "").localeCompare(b.inicio || ""));
    const terminadas = partidas.filter(p => p.estado === "terminada");
    const ranking = Ranking.calcular();
    const torneos = Store.todos("torneos");
    const datos = Store.exportar();
    datos.pantalla = pantalla;
    const archivos = [
      { nombre: "LEEME.txt", texto: [
        `Datos de la aplicación de ajedrez del IES Ana Luisa Benítez`,
        `Pantalla: ${pantalla || "(sin nombre)"}`,
        `Descargado: ${UI.fecha(new Date().toISOString())}`,
        ``,
        `copia_completa.json  Copia de todo. Se puede importar en otra pantalla (Docente > Copias de seguridad > Importar y fusionar).`,
        `partidas.pgn         Todas las partidas terminadas, para abrirlas en cualquier programa de ajedrez.`,
        `partidas.csv         Lista de partidas (se abre con Excel o LibreOffice).`,
        ...(App.conNombres() ? [`ranking.csv          Clasificación actual.`, `jugadores.csv        Participantes registrados.`] : []),
        `torneos.csv          Torneos y sus partidas.`,
        `explicaciones.json   Explicaciones guardadas.`,
        `valoraciones.csv     Valoraciones de la experiencia (1 a 5 estrellas) al terminar cada partida.`,
        `problemas.csv        Problemas intentados: veces intentado y resuelto (no cuentan para el ranking).`,
        ``,
        `Para reunir los datos de varias pantallas, importa en una sola todas las copias con «Importar y fusionar»:`,
        `${App.conNombres() ? "el ranking resultante incluye" : "quedan reunidas"} las partidas de todas ellas.`
      ].join("\r\n") },
      { nombre: "copia_completa.json", texto: JSON.stringify(datos, null, 1) },
      { nombre: "partidas.pgn", texto: terminadas.map(Reglas.pgnDePartida).join("\n") },
      { nombre: "partidas.csv", texto: csv(sinRanking([["Inicio", "Fin", "Duración", "Tipo", "Blancas", "Grupo blancas", "Negras", "Grupo negras", "Resultado", "Motivo", "Movimientos", "Ritmo", "Puntúa", "Torneo", "Ronda", "Pantalla", "Modalidad"]]
        .concat(partidas.map(p => [UI.fecha(p.inicio), UI.fecha(p.fin), UI.duracion(p.inicio, p.fin), p.oficial === false ? "libre" : "ranking", App.nombre(p, "blancas"), App.grupo(p, "blancas"), App.nombre(p, "negras"), App.grupo(p, "negras"),
          p.estado === "terminada" ? Reglas.resultadoCorto(p.resultado) : Reglas.textoResultado(p), Reglas.CAUSAS[p.causa] || "",
          Math.ceil(p.jugadas.length / 2), p.ritmo ? `${p.ritmo.min}+${p.ritmo.inc}` : "sin reloj",
          Reglas.puntosPartida(p) ? "sí" : "no", p.torneoNombre || "", p.ronda || "", p.pantalla || pantalla, Reglas.es960(p) ? "Ajedrez 960" : "Clásico"])))) },
      App.conNombres() && { nombre: "ranking.csv", texto: csvRanking(ranking) },
      App.conNombres() && { nombre: "jugadores.csv", texto: csv([["Nombre", "Grupo", "Activo", "Alta"]]
        .concat(Store.todos("jugadores").map(j => [j.nombre, j.grupo, j.activo === false ? "no" : "sí", UI.fecha(j.creado)]))) },
      { nombre: "torneos.csv", texto: csv([["Torneo", "Sistema", "Fecha", "Participantes", "Rondas", "Partidas"]]
        .concat(torneos.map(t => [t.nombre, t.sistema, UI.fecha(t.creado), (t.jugadores || []).length, (t.emparejamientos || []).length,
          partidas.filter(p => p.torneoId === t.id).length]))) },
      { nombre: "explicaciones.json", texto: JSON.stringify(Store.todos("explicaciones"), null, 1) },
      { nombre: "valoraciones.csv", texto: csvValoraciones() },
      { nombre: "problemas.csv", texto: csvProblemas() }
    ].filter(Boolean);
    return { blob: Zip.crear(archivos), nombre: `ajedrez_${nombreSeguro(pantalla) || "pantalla"}_${hoy()}.zip` };
  }

  function copias(cont, repintar) {
    const n = c => Store.todos(c).length;
    const aj = Store.ajustes();
    const nombre = el("input", { type: "text", maxlength: 40, placeholder: "Por ejemplo: Aula 5, Taller 1, Biblioteca", value: aj.nombrePantalla || "" });
    nombre.onchange = () => Store.guardarAjustes({ nombrePantalla: nombre.value.trim() });
    cont.append(
      el("div", { class: "seccion" }, el("h2", {}, "Descargar toda la información"),
        el("p", {}, `Esta pantalla guarda ${App.conNombres() ? n("jugadores") + " participantes, " : ""}${n("partidas")} partidas, ${n("torneos")} torneos, ${n("explicaciones")} explicaciones y ${n("valoraciones")} valoraciones.`),
        el("label", { class: "campo", style: "max-width:520px" }, el("span", {}, "📍 Ubicación de esta pantalla (aparece en los archivos descargados; también se cambia en Ajustes)"), nombre),
        el("p", { class: "nota" }, "Se descarga un archivo ZIP con: la copia completa (para importarla en otra pantalla), todas las partidas en PGN y hojas de cálculo con las partidas, las valoraciones y los problemas" + (App.conNombres() ? ", el ranking y las fichas de participantes." : ".")),
        el("div", { class: "fila" },
          el("button", { class: "btn prim", onclick: () => {
            Store.guardarAjustes({ nombrePantalla: nombre.value.trim() });
            const { blob, nombre: archivo } = paqueteCompleto();
            UI.descargarBlob(archivo, blob);
          } }, "⬇ Descargar todo (ZIP)"),
          el("button", { class: "btn", onclick: () => App.caducarPartidas() && UI.descargar(`ajedrez_copia_${nombreSeguro(aj.nombrePantalla) || "pantalla"}_${hoy()}.json`, JSON.stringify(Object.assign(Store.exportar(), { pantalla: aj.nombrePantalla || "" }))) }, "⬇ Solo la copia (JSON)"),
          el("button", { class: "btn", onclick: () => {
            App.caducarPartidas();
            const pgn = Store.todos("partidas").filter(p => p.estado === "terminada").sort((a, b) => (a.inicio || "").localeCompare(b.inicio || "")).map(Reglas.pgnDePartida).join("\n");
            UI.descargar(`partidas_${hoy()}.pgn`, pgn, "application/x-chess-pgn");
          } }, "⬇ Solo las partidas (PGN)"))),
      el("div", { class: "seccion" }, el("h2", {}, "Reunir los datos de varias pantallas"),
        el("p", { class: "nota" }, "Descarga el ZIP en cada pantalla y, en una sola (o en tu ordenador, abriendo la web), importa todos con «Importar y fusionar». Se añade lo que falta y se actualiza lo que haya cambiado. «Reemplazar» borra todo lo de esta pantalla y deja solo la copia."),
        el("div", { class: "fila" },
          el("button", { class: "btn", onclick: () => importar("fusionar") }, "⬆ Importar y fusionar (ZIP o JSON)"),
          el("button", { class: "btn borde-peligro", onclick: () => importar("reemplazar") }, "⬆ Importar y reemplazar"))));
  }

  async function importar(modo) {
    const archivo = await UI.leerArchivoBinario(".zip,.json,application/zip,application/json");
    if (!archivo) return;
    try {
      let texto;
      if (archivo.nombre.toLowerCase().endsWith(".zip")) {
        const contenido = Zip.leer(archivo.datos);
        texto = contenido["copia_completa.json"];
        if (!texto) throw new Error("El ZIP no contiene «copia_completa.json». ¿Es un paquete descargado desde esta aplicación?");
      } else texto = new TextDecoder().decode(archivo.datos);
      const datos = JSON.parse(texto);
      if (modo === "reemplazar" && !(await UI.confirmar("Reemplazar datos", "Se borrarán todos los datos de esta pantalla y se sustituirán por los de la copia. ¿Seguro?", "Reemplazar", "Cancelar"))) return;
      const pantallaPropia = Store.ajustes().nombrePantalla;
      const n = await Store.importar(datos, modo);
      Servidor.apuntarTodo();
      if (modo === "fusionar" && pantallaPropia !== undefined) await Store.guardarAjustes({ nombrePantalla: pantallaPropia });
      UI.aviso(`Copia${datos.pantalla ? " de «" + datos.pantalla + "»" : ""} importada (${n} registros)`, 4000);
      App.ir("profesor");
    } catch (e) {
      UI.modal({ titulo: "No se pudo importar", contenido: `<p>${esc(e.message)}</p>` });
    }
  }

  /* ---------- Torneos ---------- */
  function torneos(cont) {
    cont.append(el("div", { class: "vacio" }, "El modo torneo (liguilla y sistema suizo) llegará en la fase 2."));
  }
})();
