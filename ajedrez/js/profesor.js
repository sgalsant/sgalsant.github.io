/* Modo docente: partidas, explicaciones, ajustes y copias de seguridad. */
(function () {
  const { el, esc } = UI;
  let seccion = "partidas";

  App.pantallas.profesor = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Modo docente");
      const aj = Store.ajustes();
      if (!aj.pinCambiado) cuerpo.append(el("div", { class: "seccion aviso-fabrica" },
        el("b", {}, "⚠ Hay que cambiar la contraseña por defecto. "),
        "Sigue puesta la contraseña de fábrica, que viene en la documentación: cualquier persona que la conozca puede entrar en el modo docente. ",
        el("button", { class: "btn prim peq", onclick: cambiarPIN }, "Cambiar la contraseña ahora")));
      if (nombresGuardados()) cuerpo.append(el("div", { class: "seccion aviso-fabrica" },
        el("b", {}, "👤 Esta pantalla todavía guarda nombres. "),
        "Son de una versión anterior: ya no se ven ni se usan, pero siguen guardados aquí. ",
        el("button", { class: "btn prim peq", onclick: borrarNombres }, "Borrar los nombres…")));
      const tabs = el("div", { class: "chips pestanas-profesor", style: "margin-bottom:16px" });
      const cont = el("div");
      cuerpo.append(tabs, cont);
      const SECCIONES = [["partidas", "♟ Partidas"], ["explicaciones", "✎ Explicaciones"], ["ajustes", "⚙ Ajustes"], ["valoraciones", "⭐ Valoraciones"], ["problemas", "🧩 Problemas"], ["copias", "💾 Copias de seguridad"], ["servidor", "☁ Servidor"], ["torneos", "🏁 Torneos"]];
      const pintar = () => {
        tabs.innerHTML = "";
        SECCIONES.forEach(([id, n]) => tabs.append(el("button", { class: "chip", "aria-pressed": String(seccion === id), onclick: () => { seccion = id; pintar(); } }, n)));
        cont.innerHTML = "";
        ({ partidas, explicaciones, ajustes, valoraciones, problemas, copias, torneos, servidor: Servidor.seccion })[seccion](cont, pintar);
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

  /* ---------- Partidas ---------- */
  function partidas(cont, repintar) {
    const ps = Store.todos("partidas").sort((a, b) => (b.inicio || "").localeCompare(a.inicio || ""));
    if (!ps.length) { cont.append(el("div", { class: "vacio" }, "No hay partidas.")); return; }
    cont.append(tablaConAcciones(["Inicio", "Fin", "Partida", "Resultado"], ps.map(p => {
      return {
        titulo: `${App.nombre(p, "blancas")} – ${App.nombre(p, "negras")}`,
        celdas: [UI.fecha(p.inicio), UI.finCorto(p.inicio, p.fin),
          [el("b", {}, `${App.nombre(p, "blancas")} – ${App.nombre(p, "negras")}`), p.torneoNombre ? el("span", { class: "etiqueta ok" }, p.torneoNombre) : null,
            Reglas.es960(p) ? el("span", { class: "etiqueta" }, "960") : null, p.clavePausa ? el("span", { class: "etiqueta aviso" }, "🔒 contraseña") : null],
          Reglas.textoResultado(p)],
        acciones: [
          { texto: "👁 Ver la partida", accion: () => App.ir("visor", { id: p.id, volver: "profesor" }) },
          p.clavePausa ? { texto: "🔓 Quitar la contraseña", accion: async () => {
            if (!(await UI.confirmar("Quitar contraseña", "La partida se podrá continuar sin contraseña. ¿Quitarla?"))) return;
            p.clavePausa = null; await Store.guardar("partidas", p); UI.aviso("Contraseña quitada"); repintar();
          } } : null,
          { texto: "🗑 Borrar", clase: "borde-peligro", accion: async () => {
            if (await UI.confirmar("Borrar partida", `¿Borrar la partida del ${UI.fecha(p.inicio)}?`, "Borrar", "Cancelar")) { await Store.borrar("partidas", p.id); repintar(); }
          } }]
      };
    })));

  }

  /* ---------- Explicaciones ---------- */
  function explicaciones(cont, repintar) {
    const xs = Store.todos("explicaciones").sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
    if (!xs.length) { cont.append(el("div", { class: "vacio" }, "No hay explicaciones.")); return; }
    cont.append(tablaConAcciones(["Título", "Fecha"], xs.map(x => ({
      titulo: x.titulo,
      celdas: [el("b", {}, x.titulo), UI.fecha(x.fecha)],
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
    const t = el("table", { class: "tabla" }, el("tr", {}, ...["Fecha", "Color", "Valoración"].map(h => el("th", {}, h))));
    vs.slice(0, 200).forEach(v => t.append(el("tr", {}, el("td", {}, UI.fecha(v.fecha)), el("td", {}, bando(v)),
      el("td", { class: "estrellas-txt" }, estrellasTxt(v.estrellas)))));
    cont.append(t);
  }
  const bando = v => ({ w: "Blancas", b: "Negras" }[v.color] || "—");
  const csvValoraciones = () => csv([["Fecha", "Color", "Estrellas", "Pantalla"]]
    .concat(Store.todos("valoraciones").sort((a, b) => (a.fecha || "").localeCompare(b.fecha || "")).map(v => [UI.fecha(v.fecha), bando(v), v.estrellas, v.pantalla])));

  /* ---------- Problemas: intentos y resueltos ---------- */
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
      el("p", { class: "nota" }, "Se registra, para cada problema, cuántas veces se ha intentado y cuántas se ha resuelto en esta pantalla. «A la primera»: resuelto sin ningún fallo. Ver la solución cuenta como intento, pero no como resuelto, tampoco si después se repite y se hace bien."),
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
      el("div", { class: "seccion" }, el("h2", {}, "Diseño de pantalla"),
        el("p", { class: "nota" }, "«Gran pantalla» es el diseño oscuro para pantallas de 65 pulgadas o más: todo se escala con la altura de la pantalla para leerse de lejos. En automático se usa cuando la pantalla mide al menos 1600 × 880 píxeles."),
        chips([["auto", "Automático"], ["gran", "Gran pantalla"], ["estandar", "Estándar"]], aj.diseno || "auto", async v => { await Store.guardarAjustes({ diseno: v }); App.aplicarDiseno(); })),
      el("div", { class: "seccion" }, el("h2", {}, "Dos tableros a la vez"),
        el("p", { class: "nota" }, "En pantallas grandes (a partir de 1600 × 880 píxeles, lo habitual en pantallas de aula de 55 pulgadas o más) el inicio ofrece «Dos tableros»: la pantalla se divide en dos partidas independientes con el mismo registro de partidas. El navegador no puede saber las pulgadas reales, por eso se usa la resolución."),
        chips([["auto", "Ofrecerlo en pantallas grandes"], ["nunca", "No ofrecerlo"]], Store.ajustes().dosTableros || "auto", v => Store.guardarAjustes(v === "nunca" ? { dosTableros: v, modoDos: false } : { dosTableros: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Pantalla completa"),
        el("p", { class: "nota" }, "Al primer toque, la aplicación ocupa toda la pantalla y se oculta la barra del navegador. También se puede activar o quitar con el botón de pantalla completa de la barra. (En iPhone el navegador no lo permite: allí conviene «Añadir a pantalla de inicio».)"),
        chips([[true, "Automática"], [false, "Solo con el botón"]], Store.ajustes().pantallaCompleta !== false, v => Store.guardarAjustes({ pantallaCompleta: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Presentación al abrir"),
        el("p", { class: "nota" }, "Pantalla de bienvenida que invita a jugar y explica brevemente la aplicación. Se quita al tocar la pantalla."),
        chips([[true, "Mostrarla"], [false, "No mostrarla"]], Store.ajustes().presentacion !== false, v => Store.guardarAjustes({ presentacion: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Escaparate"),
        el("p", { class: "nota" }, "Si nadie usa la pantalla, tras el tiempo de inactividad se reproducen partidas históricas, para animar a jugar. Al tocar la pantalla se vuelve al inicio."),
        chips([[true, "Activado"], [false, "Desactivado"]], Store.ajustes().escaparate !== false, v => Store.guardarAjustes({ escaparate: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Motor de análisis: barra de evaluación y máquina"),
        el("p", { class: "nota" }, "Sin WebAssembly funciona en cualquier equipo y basta para el aula. Con WebAssembly analiza más posiciones en el mismo tiempo. En los dos casos calcula esta pantalla, sin internet. "
          + (!MotorEvaluacion.posible ? "Aquí no se puede activar: la aplicación está abierta desde un archivo o el navegador no lo admite."
            : MotorEvaluacion.posible > 1 ? `Aquí usaría ${MotorEvaluacion.posible} hilos a la vez.` : "Aquí usaría un solo hilo.")),
        MotorEvaluacion.posible ? chips([[false, "Sin WebAssembly"], [true, "Con WebAssembly"]], !!aj.webassembly, async v => { await Store.guardarAjustes({ webassembly: v }); MotorEvaluacion.reconfigurar(); }) : ""),
      el("div", { class: "seccion" }, el("h2", {}, "Volver al inicio si nadie toca la pantalla"),
        el("p", { class: "nota" }, "Si hay una partida en juego, se pone en pausa y se guarda."),
        chips([[0, "Nunca"], [2, "2 min"], [5, "5 min"], [10, "10 min"], [20, "20 min"]], aj.inactividadMin, v => Store.guardarAjustes({ inactividadMin: v }))),
      el("div", { class: "seccion" }, el("h2", {}, "Caducidad de las partidas en pausa"),
        el("p", { class: "nota" }, "Una partida guardada sin terminar que no se continúa en este plazo se da por terminada automáticamente: queda como «sin terminar». El plazo es el mismo para todas las partidas y cuenta desde la última vez que se jugó."),
        chips([[0, "Nunca"], [3, "3 días"], [7, "7 días"], [10, "10 días"], [15, "15 días"], [30, "30 días"]], aj.caducidadDias, async v => { await Store.guardarAjustes({ caducidadDias: v }); await App.caducarPartidas(); })),
      el("div", { class: "seccion" }, el("h2", {}, "Aspecto por defecto"),
        el("div", { class: "fila", style: "justify-content:space-between" }, Comp.resumenAspecto(aj.ultimaConfig),
          el("button", { class: "btn", onclick: async () => { const c = await Comp.editarAspecto(aj.ultimaConfig); if (c) { await Store.guardarAjustes({ ultimaConfig: c }); repintar(); } } }, "Cambiar"))),
      el("div", { class: "seccion" }, el("h2", {}, "Contraseña docente"),
        el("p", { class: "nota" }, "La sesión docente se cierra sola tras 60 segundos sin tocar la pantalla, o con «Salir» junto al nombre del instituto."),
        el("button", { class: "btn", onclick: cambiarPIN }, "Cambiar contraseña")));
  }

  /* ---------- Borrar los nombres guardados ---------- */
  const conNombre = col => Store.todos(col).filter(o => Store.quitarNombres(col, Object.assign({}, o)));
  const nombresGuardados = () => Store.todos("jugadores").length + ["partidas", "valoraciones", "explicaciones"].reduce((s, c) => s + conNombre(c).length, 0);
  async function borrarNombres() {
    const n = (k, uno, varios) => `<b>${k}</b> ${k === 1 ? uno : varios}`;
    const r = await UI.modal({ titulo: "Borrar los nombres guardados", contenido: el("div", { html: `
      <p>Se borrarán de esta pantalla los nombres y grupos de ${n(Store.todos("jugadores").length, "ficha", "fichas")}, ${n(conNombre("partidas").length, "partida", "partidas")} y ${n(conNombre("valoraciones").length, "valoración", "valoraciones")}, y la autoría de ${n(conNombre("explicaciones").length, "explicación", "explicaciones")}.</p>
      <p>Las partidas y las estrellas se conservan, entre «Blancas» y «Negras». <b>No se puede deshacer.</b></p>
      <p class="nota">La copia incluye los nombres: guárdala en un sitio seguro y no la dejes en esta pantalla. No se revisan los textos libres (comentarios y títulos) ni las partidas importadas de un PGN.</p>` }),
      botones: [{ texto: "Cancelar", valor: null }, { texto: "Borrar sin copia", valor: "sin", clase: "borde-peligro" }, { texto: "⬇ Descargar copia y borrar", valor: "con", clase: "prim" }] });
    if (!r) return;
    if (r === "con") { const { blob, nombre } = paqueteCompleto(); UI.descargarBlob(nombre, blob); }
    else if (!(await UI.confirmar("Borrar sin copia", "Los nombres no se podrán recuperar. ¿Seguro?", "Borrar", "Cancelar"))) return;
    for (const col of ["partidas", "valoraciones", "explicaciones"])
      for (const o of conNombre(col)) { Store.quitarNombres(col, o); await Store.guardar(col, o); }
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
  const nombreSeguro = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w-]+/g, "_").replace(/^_|_$/g, "");

  /* Paquete ZIP con todo: copia para importar, PGN, hojas de cálculo (CSV) de partidas, valoraciones y problemas. */
  function paqueteCompleto() {
    App.caducarPartidas();   // los datos descargados ya reflejan las partidas caducadas
    const aj = Store.ajustes();
    const pantalla = aj.nombrePantalla || "";
    const partidas = Store.todos("partidas").sort((a, b) => (a.inicio || "").localeCompare(b.inicio || ""));
    const terminadas = partidas.filter(p => p.estado === "terminada");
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
        `explicaciones.json   Explicaciones guardadas.`,
        `valoraciones.csv     Valoraciones de la experiencia (1 a 5 estrellas) al terminar cada partida.`,
        `problemas.csv        Problemas intentados: veces intentado y resuelto.`,
        ``,
        `Para reunir los datos de varias pantallas, importa en una sola todas las copias con «Importar y fusionar»:`,
        `quedan reunidas las partidas de todas ellas.`
      ].join("\r\n") },
      { nombre: "copia_completa.json", texto: JSON.stringify(datos, null, 1) },
      { nombre: "partidas.pgn", texto: terminadas.map(Reglas.pgnDePartida).join("\n") },
      { nombre: "partidas.csv", texto: csv([["Inicio", "Fin", "Duración", "Blancas", "Negras", "Resultado", "Motivo", "Movimientos", "Ritmo", "Pantalla", "Modalidad"]]
        .concat(partidas.map(p => [UI.fecha(p.inicio), UI.fecha(p.fin), UI.duracion(p.inicio, p.fin), App.nombre(p, "blancas"), App.nombre(p, "negras"),
          p.estado === "terminada" ? Reglas.resultadoCorto(p.resultado) : Reglas.textoResultado(p), Reglas.CAUSAS[p.causa] || "",
          Math.ceil(p.jugadas.length / 2), p.ritmo ? `${p.ritmo.min}+${p.ritmo.inc}` : "sin reloj",
          p.pantalla || pantalla, Reglas.es960(p) ? "Ajedrez 960" : "Clásico"]))) },
      { nombre: "explicaciones.json", texto: JSON.stringify(Store.todos("explicaciones"), null, 1) },
      { nombre: "valoraciones.csv", texto: csvValoraciones() },
      { nombre: "problemas.csv", texto: csvProblemas() }
    ];
    return { blob: Zip.crear(archivos), nombre: `ajedrez_${nombreSeguro(pantalla) || "pantalla"}_${hoy()}.zip` };
  }

  function copias(cont, repintar) {
    const n = c => Store.todos(c).length;
    const aj = Store.ajustes();
    const nombre = el("input", { type: "text", maxlength: 40, placeholder: "Por ejemplo: Aula 5, Taller 1, Biblioteca", value: aj.nombrePantalla || "" });
    nombre.onchange = () => Store.guardarAjustes({ nombrePantalla: nombre.value.trim() });
    cont.append(
      el("div", { class: "seccion" }, el("h2", {}, "Descargar toda la información"),
        el("p", {}, `Esta pantalla guarda ${n("partidas")} partidas, ${n("explicaciones")} explicaciones y ${n("valoraciones")} valoraciones.`),
        el("label", { class: "campo", style: "max-width:520px" }, el("span", {}, "📍 Ubicación de esta pantalla (aparece en los archivos descargados; también se cambia en Ajustes)"), nombre),
        el("p", { class: "nota" }, "Se descarga un archivo ZIP con: la copia completa (para importarla en otra pantalla), todas las partidas en PGN y hojas de cálculo con las partidas, las valoraciones y los problemas."),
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
