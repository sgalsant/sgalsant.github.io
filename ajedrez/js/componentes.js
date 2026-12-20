/* Componentes comunes: elegir jugador, elegir aspecto, elegir promoción y lista de jugadas. */
(function () {
  const { el, esc, modal } = UI;

  const jugadoresActivos = () => Store.todos("jugadores").filter(j => j.activo !== false)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const nombreCompleto = j => j.grupo ? `${j.nombre} – ${j.grupo}` : j.nombre;
  const normalizar = s => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  async function crearJugador(nombre, grupo) {
    nombre = nombre.trim().replace(/\s+/g, " ");
    grupo = (grupo || "").trim().toUpperCase();
    if (!nombre) { UI.aviso("Escribe un nombre"); return null; }
    const repetido = Store.todos("jugadores").find(j => normalizar(j.nombre) === normalizar(nombre) && normalizar(j.grupo || "") === normalizar(grupo));
    if (repetido) {
      if (repetido.activo === false) { repetido.activo = true; await Store.guardar("jugadores", repetido); }
      UI.aviso("Esa ficha ya existía: se ha seleccionado");
      return repetido;
    }
    return Store.guardar("jugadores", { nombre, grupo, creado: new Date().toISOString(), activo: true });
  }

  /* Ventana para elegir un jugador del registro o crear uno nuevo. */
  function elegirJugador({ titulo = "Elige participante", excluir = [] } = {}) {
    const buscar = el("input", { type: "search", placeholder: "Buscar por nombre o grupo…" });
    const lista = el("div", { class: "lista-jugadores" });
    const nuevoNombre = el("input", { type: "text", placeholder: "Nombre (sin apellidos)", maxlength: 30 });
    const nuevoGrupo = el("input", { type: "text", placeholder: "Grupo (p. ej. 2ºB)", maxlength: 10 });
    let resolverExterno;
    const pintar = () => {
      const q = normalizar(buscar.value);
      lista.innerHTML = "";
      const js = jugadoresActivos().filter(j => !q || normalizar(nombreCompleto(j)).includes(q));
      if (!js.length) lista.append(el("p", { class: "nota" }, Store.todos("jugadores").length ? "Nadie coincide con la búsqueda." : "Todavía no hay participantes. Crea la primera ficha abajo."));
      js.forEach(j => lista.append(el("button", {
        disabled: excluir.includes(j.id),
        onclick: () => { UI.modal.cerrarActual(); resolverExterno(j); }
      }, el("b", {}, j.nombre), el("small", {}, j.grupo || "—"))));
    };
    buscar.addEventListener("input", pintar);
    const cont = el("div", {},
      buscar, lista,
      el("div", { class: "seccion", style: "margin:16px 0 0" },
        el("h2", {}, "¿No estás en la lista?"),
        el("div", { class: "rejilla-2" }, nuevoNombre, nuevoGrupo),
        el("p", { class: "nota" }, "Escribe solo el nombre de pila y el grupo. No pongas apellidos.")));
    pintar();
    return new Promise(resolver => {
      resolverExterno = resolver;
      modal({ titulo, contenido: cont, clase: "ancho", botones: [
        { texto: "Cancelar", valor: null },
        { texto: "Crear y elegir", clase: "prim", valor: null, antes: () => {
          crearJugador(nuevoNombre.value, nuevoGrupo.value).then(j => { if (j) { UI.modal.cerrarActual(); resolver(j); } });
          return false;
        } }
      ] }).then(v => resolver(v));
    });
  }

  /* Resumen visual de una configuración (para mostrar en botones). */
  function resumenAspecto(config) {
    const t = infoTablero(config.tablero);
    const anim = ANIMACIONES.find(a => a.id === config.animacion) || ANIMACIONES[0];
    return el("div", { class: "resumen-aspecto" },
      el("img", { src: rutaPieza(config.piezas, "wN"), alt: "", style: `background:${t.claro};border-radius:6px` }),
      el("img", { src: rutaPieza(config.piezas, "bK"), alt: "", style: `background:${t.oscuro};border-radius:6px` }),
      el("div", {}, el("b", {}, infoPiezas(config.piezas).nombre), el("div", { class: "nota" }, `Tablero ${t.nombre.toLowerCase()} · ${anim.nombre.toLowerCase()} · sonido ${config.sonido ? "sí" : "no"}`)));
  }

  /* Ventana para elegir piezas, tablero, animaciones, velocidad y sonido. */
  async function editarAspecto(configInicial, titulo = "Aspecto del tablero") {
    const c = Object.assign({}, CONFIG_INICIAL, configInicial);
    const previa = el("div", { style: "width:280px;flex:none" });
    const tablero = new Tablero(previa, { config: c });
    tablero.ponerPosicion("r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 1", { animar: false, sonido: false });
    const sets = el("div", { class: "sets" });
    const pintarSets = () => {
      sets.innerHTML = "";
      PIEZAS.forEach(p => sets.append(el("button", { class: "set", "aria-pressed": String(p.id === c.piezas), onclick: () => { c.piezas = p.id; pintarSets(); tablero.setConfig(c); } },
        el("div", { class: "muestra" }, ...["wK", "wN", "bQ", "bB"].map(k => el("img", { alt: "", src: rutaPieza(p.id, k) }))),
        el("div", { class: "nom" }, p.nombre))));
    };
    const colores = el("div", { class: "colores" });
    const pintarColores = () => {
      colores.innerHTML = "";
      TABLEROS.forEach(t => colores.append(el("button", { class: "color-tablero", title: t.nombre, "aria-pressed": String(t.id === c.tablero), onclick: () => { c.tablero = t.id; pintarColores(); tablero.setConfig(c); } },
        ...[t.claro, t.oscuro, t.oscuro, t.claro].map(col => el("span", { style: `background:${col}` })))));
    };
    const anim = el("div", { class: "chips" });
    const pintarAnim = () => {
      anim.innerHTML = "";
      ANIMACIONES.forEach(a => anim.append(el("button", { class: "chip", "aria-pressed": String(a.id === c.animacion), onclick: () => { c.animacion = a.id; pintarAnim(); tablero.setConfig(c); demo(); } }, a.nombre)));
    };
    const vel = el("div", { class: "chips" });
    const pintarVel = () => {
      vel.innerHTML = "";
      [[0.6, "Lenta"], [1, "Normal"], [1.6, "Rápida"]].forEach(([v, n]) => vel.append(el("button", { class: "chip", "aria-pressed": String(c.velocidad === v), onclick: () => { c.velocidad = v; pintarVel(); tablero.setConfig(c); demo(); } }, n)));
    };
    const son = el("div", { class: "chips" });
    const pintarSon = () => {
      son.innerHTML = "";
      [[true, "Con sonido"], [false, "Sin sonido"]].forEach(([v, n]) => son.append(el("button", { class: "chip", "aria-pressed": String(c.sonido === v), onclick: () => { c.sonido = v; pintarSon(); tablero.setConfig(c); } }, n)));
    };
    let ida = true;
    const demo = () => {
      const fenA = "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 1";
      const fenB = "r1bqk2r/pppp1ppp/2n2n2/2b1p1N1/2B1P3/3P4/PPP2PPP/RNBQK2R b KQkq - 0 1";
      tablero.ponerPosicion(ida ? fenB : fenA, { pista: ida ? { de: "f3", a: "g5" } : { de: "g5", a: "f3" } });
      ida = !ida;
    };
    pintarSets(); pintarColores(); pintarAnim(); pintarVel(); pintarSon();
    const cont = el("div", {},
      el("div", { class: "fila", style: "align-items:flex-start;gap:20px" },
        el("div", { style: "flex:1;min-width:300px" }, el("h3", {}, "Piezas"), sets),
        el("div", {}, previa, el("button", { class: "btn peq", style: "margin-top:10px;width:280px", onclick: demo }, "Probar movimiento"))),
      el("h3", { style: "margin-top:16px" }, "Tablero"), colores,
      el("div", { class: "rejilla-2", style: "margin-top:16px" },
        el("div", {}, el("h3", {}, "Animaciones"), anim),
        el("div", {}, el("h3", {}, "Velocidad"), vel)),
      el("h3", { style: "margin-top:16px" }, "Sonido"), son);
    const r = await modal({ titulo, contenido: cont, clase: "ancho", botones: [
      { texto: "Cancelar", valor: null },
      { texto: "Usar este aspecto", valor: true, clase: "prim" }
    ] });
    tablero.destruir();
    return r ? c : null;
  }

  /* Ventana de promoción: devuelve "q", "r", "b" o "n" (o null si se cancela). */
  function elegirPromocion(color, set, rotar = 0) {
    const cont = el("div", { class: "promocion" });
    let elegir;
    ["Q", "R", "B", "N"].forEach(p => cont.append(el("button", { onclick: () => { UI.modal.cerrarActual(); elegir(p.toLowerCase()); } },
      el("img", { alt: { Q: "Dama", R: "Torre", B: "Alfil", N: "Caballo" }[p], src: rutaPieza(set, color + p) }))));
    return new Promise(res => {
      elegir = res;
      modal({ titulo: "¿En qué pieza se convierte el peón?", contenido: cont, rotar, botones: [{ texto: "Cancelar", valor: null }] }).then(v => res(v));
    });
  }

  /* Tabla de jugadas en dos columnas. pasos[0] es la posición inicial. */
  function listaJugadas(cont, pasos, actualIdx, alElegir) {
    const tabla = el("table");
    let fila = null;
    for (let i = 1; i < pasos.length; i++) {
      const p = pasos[i];
      const esBlancas = p.color ? p.color === "w" : i % 2 === 1;
      if (esBlancas || !fila) {
        fila = el("tr", {}, el("td", { class: "num" }, (p.num || Math.ceil(i / 2)) + "."));
        if (!esBlancas) fila.append(el("td", {}, "…"));
        tabla.append(fila);
      }
      const celda = el("td", { class: "j" + (i === actualIdx ? " actual" : ""), onclick: alElegir ? () => alElegir(i) : null },
        p.san ? Reglas.sanES(p.san) : p.etiqueta, p.comentario ? el("span", { class: "com" }, "💬") : null);
      fila.append(celda);
    }
    cont.innerHTML = "";
    if (pasos.length <= 1) cont.append(el("p", { class: "nota", style: "padding:8px" }, "Todavía no hay jugadas."));
    else cont.append(tabla);
    const act = cont.querySelector(".actual");
    if (act) UI.verEnLista(cont, act);
    else cont.scrollTop = cont.scrollHeight;
  }

  /* Si la jugada de «de» a «a» corona un peón, pregunta a qué pieza. Devuelve su letra, undefined si la jugada
     no corona o null si se cancela. «rotar» puede ser un número de grados o una función del color que corona. */
  async function promocionDe(juego, de, a, set, rotar = 0) {
    const pieza = juego.get(de);
    if (!pieza || pieza.type !== "p" || (a[1] !== "8" && a[1] !== "1")) return undefined;
    return (await elegirPromocion(pieza.color, set, typeof rotar === "function" ? rotar(pieza.color) : rotar)) || null;
  }

  window.Comp = { jugadoresActivos, nombreCompleto, crearJugador, elegirJugador, resumenAspecto, editarAspecto, elegirPromocion, promocionDe, listaJugadas, normalizar };
})();
