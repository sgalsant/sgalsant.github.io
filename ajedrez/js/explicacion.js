/* Modo explicación: colocar piezas, mover con reglas o libremente, flechas y marcas,
 * pasos con comentarios, navegación y guardado. */
(function () {
  const { el, esc } = UI;
  const SIMBOLO = { wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙", bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟" };
  const VACIO = "8/8/8/8/8/8/8/8 w - - 0 1";
  let E = null;

  const pasoActual = () => E.rec.pasos[E.i];
  const turnoDe = fen => fen.split(" ")[1] || "w";
  const mapaDe = fen => Tablero.fenAMapa(fen);

  function nuevaExplicacion(fen = Reglas.DEFAULT_POSITION, titulo = "") {
    return { tipo: "explicacion", titulo, autor: "", fecha: null, config: null,
      pasos: [{ fen, etiqueta: "Posición inicial", tipo: "inicio", comentario: "", flechas: [], marcas: [] }] };
  }

  /* Juego para comprobar movimientos en la posición actual. Admite posiciones incompletas
     (por ejemplo, solo una torre para explicar cómo se mueve). */
  function juegoDe(fen) { try { return Reglas.crearJuego(fen, { skipValidation: true }); } catch (e) { return null; } }
  const juegoActual = () => juegoDe(pasoActual().fen);
  const hayDosReyes = mapa => Object.values(mapa).includes("wK") && Object.values(mapa).includes("bK");

  /* Máximo de piezas de cada tipo y color, como en un juego de ajedrez. */
  const MAXIMO = { K: 1, Q: 1, R: 2, B: 2, N: 2, P: 8 };
  const NOMBRE = { K: "rey", Q: "dama", R: "torre", B: "alfil", N: "caballo", P: "peón" };
  const PLURAL = { K: "reyes", Q: "damas", R: "torres", B: "alfiles", N: "caballos", P: "peones" };
  const avisoActivo = () => Store.ajustes().avisoExplicacion !== false;

  /* Si el bando al que le toca no tiene piezas (por ejemplo, para explicar cómo se mueve una sola pieza),
     el turno no cuenta: se comprueba como si le tocara a la pieza que se mueve. */
  function fenParaMover(fen, color) {
    const mapa = mapaDe(fen), turno = turnoDe(fen);
    if (color === turno || Object.values(mapa).some(c => c[0] === turno)) return fen;
    const partes = fen.split(" ");
    partes[1] = color; partes[3] = "-";
    return partes.join(" ");
  }

  /* Explica por qué un movimiento no es válido (o null si es válido). */
  function razonInvalida(fenOriginal, de, a) {
    const fen = fenParaMover(fenOriginal, mapaDe(fenOriginal)[de][0]);
    const mapa = mapaDe(fen), cod = mapa[de], turno = turnoDe(fen);
    const color = cod[0] === "w" ? "blancas" : "negras", tipo = cod[1];
    if (cod[0] !== turno) return `ahora le toca mover a las ${turno === "w" ? "blancas" : "negras"}`;
    const destino = mapa[a];
    const g = juegoDe(fen);
    const legal = !!g && g.moves({ square: de, verbose: true }).some(m => m.to === a);
    if (destino && destino[0] === cod[0]) return legal ? null : "en esa casilla ya hay una pieza de tu color";   // legal: enroque de Ajedrez 960
    if (destino && destino[1] === "K") return "el rey no se puede capturar";
    if (legal) return null;
    // ¿Sería posible si no importara el jaque? Se prueba quitando el rey propio.
    if (tipo !== "K") {
      const sinRey = Object.assign({}, mapa);
      for (const [s, c] of Object.entries(sinRey)) if (c === cod[0] + "K") delete sinRey[s];
      const g2 = juegoDe(Reglas.fenDeMapa(sinRey, turno));
      if (g2 && g2.moves({ square: de, verbose: true }).some(m => m.to === a)) return "tu rey quedaría en jaque";
    }
    const dx = Math.abs(a.charCodeAt(0) - de.charCodeAt(0)), dy = Math.abs(+a[1] - +de[1]);
    const recto = dx === 0 || dy === 0, diagonal = dx === dy;
    const bloqueado = "hay piezas en medio del camino";
    switch (tipo) {
      case "R": return recto ? bloqueado : "la torre solo se mueve en línea recta (horizontal o vertical)";
      case "B": return diagonal ? bloqueado : "el alfil solo se mueve en diagonal";
      case "Q": return recto || diagonal ? bloqueado : "la dama se mueve en línea recta o en diagonal";
      case "N": return "el caballo se mueve en forma de L: dos casillas en una dirección y una hacia un lado";
      case "K": return dx <= 1 && dy <= 1 ? "el rey quedaría en jaque" : "el rey solo se mueve una casilla (salvo al enrocar, si se puede)";
      case "P": return "el peón avanza una casilla hacia delante (dos en su primer movimiento) y solo captura en diagonal";
    }
    return `ese movimiento no está permitido para ${color}`;
  }

  App.pantallas.explicacion = {
    async montar(raiz, params) {
      const aj = Store.ajustes();
      let rec;
      if (params.abrir) rec = JSON.parse(JSON.stringify(Store.obtener("explicaciones", params.abrir)));
      else if (params.registro) rec = params.registro;
      else rec = nuevaExplicacion(params.fen || Reglas.DEFAULT_POSITION, params.titulo || "");
      const config = Object.assign({}, CONFIG_INICIAL, rec.config || params.config || aj.ultimaConfig);
      E = { rec, i: rec.pasos.length - 1, herramienta: "mover", pieza: "wQ", colorFlecha: "verde", config, sucio: false };
      if (rec.pasos.length === 1 && rec.pasos[0].fen !== Reglas.DEFAULT_POSITION) E.i = 0;

      const { pantalla, cuerpo } = App.pantalla(raiz, "Explicación", { acciones: [
        el("button", { class: "btn peq", onclick: nueva }, "📄 Nueva"),
        el("button", { class: "btn peq", onclick: abrir }, "📂 Abrir"),
        E.bEval = el("button", { class: "btn peq", "aria-pressed": "true", title: "Mostrar u ocultar la barra de evaluación", onclick: alternarEval }, "📊 Evaluación"),
        el("button", { class: "btn peq", onclick: cambiarAspecto }, "🎨 Aspecto"),
        el("button", { class: "btn peq prim", onclick: guardar }, "💾 Guardar")
      ] });
      E.tituloEl = pantalla.querySelector(".barra h1");
      cuerpo.remove();
      const zona = el("div", { class: "zona-tablero" });
      E.lateral = el("div", { class: "lateral", style: "overflow:auto" });
      pantalla.append(el("div", { class: "juego" }, zona, E.lateral));

      E.tablero = new Tablero(zona, {
        config, interactivo: true, cualquierDestino: true, arrastrar: false,   // siempre dos toques: pieza marcada y destino   // se muestran las jugadas válidas, pero se puede mover a cualquier casilla
        puedeMover: () => E.herramienta === "mover",
        destinos: sq => {
          const cod = mapaDe(pasoActual().fen)[sq];
          if (!cod) return [];
          const fen = fenParaMover(pasoActual().fen, cod[0]);
          if (cod[0] !== turnoDe(fen)) return [];
          const j = juegoDe(fen);
          return j ? Reglas.destinos(j, sq) : [];
        },
        alMover: (de, a) => mover(de, a),
        alTocarCasilla: sq => tocarCasilla(sq),
        alDibujar: (de, a) => dibujar(de, a)
      });
      E.zona = zona;
      E.eval = new BarraEvaluacion(zona, E.tablero);
      construirLateral();
      await E.tablero.ponerPosicion(pasoActual().fen, { animar: false });
      mostrarPaso(false);
    },
    async antesDeSalir() {
      if (!E || !E.sucio) return true;
      const r = await UI.modal({ titulo: "Explicación sin guardar", contenido: "<p>Hay cambios sin guardar. ¿Qué quieres hacer?</p>", botones: [
        { texto: "Seguir aquí", valor: "seguir" }, { texto: "Salir sin guardar", valor: "salir", clase: "borde-peligro" }, { texto: "Guardar y salir", valor: "guardar", clase: "prim" }] });
      if (r === "guardar") return await guardar();
      return r === "salir";
    },
    desmontar() { if (E) { if (E.eval) E.eval.destruir(); E.tablero.destruir(); } E = null; }
  };

  function alternarEval() {
    if (E.eval) { E.eval.destruir(); E.eval = null; } else { E.eval = new BarraEvaluacion(E.zona, E.tablero); E.eval.poner(pasoActual().fen, { de960: Ajedrez960.esFen960(pasoActual().fen) }); }
    E.bEval.setAttribute("aria-pressed", String(!!E.eval));
  }

  /* ---------- Panel lateral ---------- */
  function construirLateral() {
    const L = E.lateral;
    L.innerHTML = "";
    // Herramientas
    E.paleta = el("div", { class: "paleta" });
    L.append(el("div", { class: "seccion", style: "margin:0;padding:12px" },
      el("div", { class: "fila", style: "justify-content:space-between;margin-bottom:8px" },
        el("b", {}, "Herramientas"),
        E.modoEl = el("div", { class: "chips" })),
      E.paleta,
      E.flechasEl = el("div", { class: "herramientas", style: "margin-top:8px;align-items:center" })));
    // Posición
    L.append(el("div", { class: "fila" },
      el("button", { class: "btn peq", onclick: () => cambiarBase(Reglas.DEFAULT_POSITION, "Posición inicial") }, "♙ Posición inicial"),
      el("button", { class: "btn peq", onclick: () => cambiarBase(VACIO, "Tablero vacío") }, "▢ Vaciar"),
      E.turnoEl = el("button", { class: "btn peq", onclick: cambiarTurno }),
      el("button", { class: "btn peq", onclick: () => E.tablero.girar() }, "🔄 Girar")));
    // Pasos
    E.navEl = el("div", { class: "navegacion" },
      el("button", { class: "btn", onclick: () => irA(0) }, "⏮"),
      el("button", { class: "btn", onclick: () => irA(E.i - 1) }, "◀"),
      el("button", { class: "btn borde-peligro", title: "Borrar los pasos desde aquí", onclick: borrarDesdeAqui }, "✂"),
      el("button", { class: "btn", onclick: () => irA(E.i + 1) }, "▶"),
      el("button", { class: "btn", onclick: () => irA(E.rec.pasos.length - 1) }, "⏭"));
    E.listaEl = el("div", { class: "jugadas", style: "min-height:140px;max-height:28vh" });
    E.comentarioEl = el("div", { class: "comentario-paso" });
    L.append(E.navEl, E.listaEl,
      el("div", { class: "fila", style: "align-items:stretch" },
        el("div", { style: "flex:1" }, E.comentarioEl),
        el("button", { class: "btn", onclick: comentar }, "💬 Comentar")));
    pintarHerramientas();
  }

  function pintarHerramientas() {
    E.modoEl.innerHTML = "";
    E.modoEl.append(el("button", { class: "chip", "aria-pressed": String(avisoActivo()), title: "Avisar antes de hacer un movimiento que no permiten las reglas",
      onclick: async () => { await Store.guardarAjustes({ avisoExplicacion: !avisoActivo() }); pintarHerramientas(); } },
      avisoActivo() ? "⚠ Aviso de movimientos no válidos: sí" : "⚠ Aviso de movimientos no válidos: no"));
    E.paleta.innerHTML = "";
    const boton = (herr, pieza, contenido, titulo) => el("button", {
      title: titulo, "aria-pressed": String(E.herramienta === herr && (herr !== "pieza" || E.pieza === pieza)),
      onclick: () => { E.herramienta = herr; if (pieza) E.pieza = pieza; aplicarHerramienta(); }
    }, contenido);
    E.paleta.append(boton("mover", null, "✋", "Mover piezas"));
    ["K", "Q", "R", "B", "N", "P"].forEach(t => E.paleta.append(boton("pieza", "w" + t, el("img", { alt: "", src: rutaPieza(E.config.piezas, "w" + t) }), "Poner pieza blanca")));
    E.paleta.append(boton("borrar", null, "🧽", "Quitar piezas"));
    ["K", "Q", "R", "B", "N", "P"].forEach(t => E.paleta.append(boton("pieza", "b" + t, el("img", { alt: "", src: rutaPieza(E.config.piezas, "b" + t) }), "Poner pieza negra")));
    E.flechasEl.innerHTML = "";
    E.flechasEl.append(el("button", { class: "btn peq" + (E.herramienta === "flecha" ? " activo" : ""), onclick: () => { E.herramienta = "flecha"; aplicarHerramienta(); } }, "➚ Flechas y marcas"));
    Object.entries(Tablero.COLORES_FLECHA).forEach(([n, c]) => E.flechasEl.append(el("button", {
      class: "color-flecha", style: `background:${c}`, title: n, "aria-pressed": String(E.colorFlecha === n),
      onclick: () => { E.colorFlecha = n; E.herramienta = "flecha"; aplicarHerramienta(); }
    })));
    E.flechasEl.append(el("button", { class: "btn peq", onclick: () => { const p = pasoActual(); p.flechas = []; p.marcas = []; E.sucio = true; mostrarPaso(false); } }, "Borrar flechas"));
  }

  function aplicarHerramienta() {
    E.tablero.op.herramienta = E.herramienta === "flecha" ? "flecha" : "mover";
    E.tablero.op.colorFlecha = E.colorFlecha;   // color de la flecha que se ve mientras se arrastra
    E.tablero.deseleccionar();
    pintarHerramientas();
    if (E.herramienta === "flecha") UI.aviso("Arrastra desde una casilla: la flecha va recta (o en «L» de caballo) y no sale del tablero. Toca una casilla para marcarla.");
  }

  function mostrarPaso(animar = true, pista = null) {
    const p = pasoActual();
    E.tablero.setFlechas(p.flechas || [], p.marcas || []);
    E.tablero.marcarUltima(p.pista ? p.pista.de : null, p.pista ? p.pista.a : null);
    let jaque = null;
    if (hayDosReyes(mapaDe(p.fen))) { const j = juegoActual(); if (j) jaque = Reglas.reyEnJaque(j); }
    E.tablero.marcarJaque(jaque);
    if (E.eval) E.eval.poner(p.fen, { de960: Ajedrez960.esFen960(p.fen) });
    const prom = E.tablero.ponerPosicion(p.fen, { animar, pista });
    E.turnoEl.textContent = turnoDe(p.fen) === "w" ? "Mueven: blancas" : "Mueven: negras";
    E.comentarioEl.textContent = p.comentario || "";
    E.tituloEl.textContent = "Explicación" + (E.rec.titulo ? ": " + E.rec.titulo : "") + (E.sucio ? " •" : "");
    // Lista de pasos
    const tabla = el("table");
    E.rec.pasos.forEach((ps, i) => tabla.append(el("tr", {},
      el("td", { class: "num" }, ps.tipo === "jugada" || i === 0 ? "" : "•"),
      el("td", { class: "j" + (i === E.i ? " actual" : ""), onclick: () => irA(i) }, i === 0 ? "Posición inicial" : ps.etiqueta,
        ps.comentario ? el("span", { class: "com" }, "💬") : null))));
    E.listaEl.innerHTML = "";
    E.listaEl.append(tabla);
    const act = E.listaEl.querySelector(".actual");
    if (act) UI.verEnLista(E.listaEl, act);
    return prom;
  }

  function irA(j) {
    j = Math.max(0, Math.min(E.rec.pasos.length - 1, j));
    if (j === E.i) return;
    const de = E.i;
    let pista = null;
    if (j === de + 1) pista = E.rec.pasos[j].pista || null;
    else if (j === de - 1 && E.rec.pasos[de].pista) pista = { de: E.rec.pasos[de].pista.a, a: E.rec.pasos[de].pista.de };
    E.i = j;
    mostrarPaso(true, pista);
  }

  /* Añade un paso tras el actual. Si había pasos detrás, se sustituyen (previa confirmación). */
  async function anadirPaso(paso) {
    if (E.i < E.rec.pasos.length - 1) {
      const n = E.rec.pasos.length - 1 - E.i;
      const ok = await UI.confirmar("Sustituir pasos", `Estás en un paso intermedio. Se borrarán los ${n} paso(s) siguientes. ¿Continuar?`, "Sí, continuar", "Cancelar");
      if (!ok) { E.tablero.recolocar(); return false; }
      E.rec.pasos.splice(E.i + 1);
    }
    paso.flechas = paso.flechas || [];
    paso.marcas = paso.marcas || [];
    paso.comentario = paso.comentario || "";
    E.rec.pasos.push(paso);
    E.i = E.rec.pasos.length - 1;
    E.sucio = true;
    return true;
  }

  /* ¿Se está preparando la posición de partida? (aún no hay pasos) */
  const preparando = () => E.i === 0 && E.rec.pasos.length === 1;

  /* ---------- Acciones sobre el tablero ---------- */
  async function mover(de, a) {
    const fen = pasoActual().fen;
    const razon = razonInvalida(fen, de, a);
    if (!razon) {
      const j = juegoDe(fenParaMover(fen, mapaDe(fen)[de][0]));
      if (!j) { E.tablero.recolocar(); return; }
      const promocion = await Comp.promocionDe(j, de, a, E.config.piezas);
      if (promocion === null) { E.tablero.recolocar(); return; }
      const num = j.moveNumber();
      let m;
      try { m = j.move({ from: de, to: a, promotion: promocion }); } catch (e) { E.tablero.recolocar(); return; }
      const etiqueta = (m.color === "w" ? `${num}. ` : `${num}… `) + Reglas.sanES(m.san);
      if (!(await anadirPaso({ fen: j.fen(), etiqueta, tipo: "jugada", legal: true, san: m.san, pista: { de: m.from, a: m.to, promocion: m.promotion || null } }))) return;
      await mostrarPaso(true, { de: m.from, a: m.to });
      if (hayDosReyes(mapaDe(j.fen())) && j.isCheckmate()) E.tablero.efectoMate(Reglas.casillaRey(j, j.turn()), { ocultarTras: 2500 });
      else if (hayDosReyes(mapaDe(j.fen())) && j.inCheck()) Sonido.tocar("jaque");
      return;
    }
    // Movimiento no válido: se avisa y se pide confirmación (salvo que se haya desactivado el aviso)
    if (avisoActivo()) {
      const noAvisar = el("input", { type: "checkbox" });
      const ok = await UI.modal({ titulo: "Movimiento no válido", contenido: el("div", {},
        el("p", {}, `Según las reglas del ajedrez este movimiento no es válido: ${razon}.`),
        el("p", {}, "¿Quieres hacerlo igualmente para la explicación?"),
        el("label", { class: "casilla-aviso" }, noAvisar, " No volver a avisar")),
        botones: [{ texto: "Cancelar", valor: false }, { texto: "Mover igualmente", valor: true, clase: "prim" }] });
      if (noAvisar.checked) { await Store.guardarAjustes({ avisoExplicacion: false }); pintarHerramientas(); }
      if (!ok) { E.tablero.recolocar(); return; }
    }
    const mapa = mapaDe(fen);
    const codigo = mapa[de];
    const capturada = mapa[a];
    mapa[a] = codigo;
    delete mapa[de];
    const turno = codigo[0] === "w" ? "b" : "w";
    const etiqueta = `${SIMBOLO[codigo]} ${de}${capturada ? "×" : "→"}${a}`;
    if (!(await anadirPaso({ fen: Reglas.fenDeMapa(mapa, turno), etiqueta, tipo: "libre", legal: false, pista: { de, a } }))) return;
    mostrarPaso(true, { de, a });
  }

  function tocarCasilla(sq) {
    if (E.herramienta !== "pieza" && E.herramienta !== "borrar") return false;
    const fen = pasoActual().fen;
    const mapa = mapaDe(fen);
    let etiqueta;
    if (E.herramienta === "borrar") {
      if (!mapa[sq]) return true;
      etiqueta = `− ${SIMBOLO[mapa[sq]]} ${sq}`;
      delete mapa[sq];
    } else {
      if (mapa[sq] === E.pieza) return true;
      if (E.pieza[1] === "P" && (sq[1] === "1" || sq[1] === "8")) { UI.aviso("Los peones no pueden estar en la primera ni en la última fila"); Sonido.tocar("error"); return true; }
      if (E.pieza[1] === "K") {
        // Solo un rey de cada color: si ya hay uno, se traslada
        for (const [s, c] of Object.entries(mapa)) if (c === E.pieza) delete mapa[s];
      } else {
        // No más piezas de las que tiene un juego de ajedrez (la que se sustituye en esa casilla no cuenta)
        const hay = Object.entries(mapa).filter(([s, c]) => c === E.pieza && s !== sq).length;
        const max = MAXIMO[E.pieza[1]];
        if (hay >= max) {
          Sonido.tocar("error");
          const fem = E.pieza[1] === "Q" || E.pieza[1] === "R";
          const col = (E.pieza[0] === "w" ? "blanc" : "negr") + (max === 1 ? (fem ? "a" : "o") : (fem ? "as" : "os"));
          UI.aviso(max === 1
            ? `Ya está la ${NOMBRE[E.pieza[1]]} ${col}: un juego de ajedrez solo tiene una`
            : `Ya hay ${max} ${PLURAL[E.pieza[1]]} ${col}: es el máximo de un juego de ajedrez`, 3500);
          return true;
        }
      }
      etiqueta = `+ ${SIMBOLO[E.pieza]} ${sq}`;
      mapa[sq] = E.pieza;
    }
    const nuevoFen = Reglas.fenDeMapa(mapa, turnoDe(fen));
    const despues = () => mostrarPaso(true);
    if (preparando()) { E.rec.pasos[0].fen = nuevoFen; E.sucio = true; despues(); return true; }
    anadirPaso({ fen: nuevoFen, etiqueta, tipo: E.herramienta === "borrar" ? "quitar" : "poner", legal: false }).then(ok => ok && despues());
    return true;
  }

  function dibujar(de, a) {
    const p = pasoActual();
    p.flechas = p.flechas || []; p.marcas = p.marcas || [];
    if (de === a) {
      const i = p.marcas.findIndex(m => m.sq === de);
      if (i >= 0) { if (p.marcas[i].color === E.colorFlecha) p.marcas.splice(i, 1); else p.marcas[i].color = E.colorFlecha; }
      else p.marcas.push({ sq: de, color: E.colorFlecha });
    } else {
      const i = p.flechas.findIndex(f => f.de === de && f.a === a);
      if (i >= 0) { if (p.flechas[i].color === E.colorFlecha) p.flechas.splice(i, 1); else p.flechas[i].color = E.colorFlecha; }
      else p.flechas.push({ de, a, color: E.colorFlecha });
    }
    E.sucio = true;
    E.tablero.setFlechas(p.flechas, p.marcas);
  }

  /* ---------- Botones ---------- */
  async function cambiarBase(fen, texto) {
    if (E.rec.pasos.length > 1) {
      const ok = await UI.confirmar(texto, "Se empezará una explicación nueva desde esta posición y se borrarán los pasos actuales. ¿Continuar?", "Sí", "Cancelar");
      if (!ok) return;
    }
    E.rec.pasos = [{ fen, etiqueta: "Posición inicial", tipo: "inicio", comentario: E.rec.pasos[0].comentario || "", flechas: [], marcas: [] }];
    E.i = 0;
    E.sucio = true;
    if (fen === VACIO) { E.herramienta = "pieza"; UI.aviso("Elige una pieza de la paleta y toca una casilla para colocarla"); }
    pintarHerramientas();
    E.tablero.op.herramienta = "mover";
    mostrarPaso(true);
  }

  function cambiarTurno() {
    const p = pasoActual();
    const partes = p.fen.split(" ");
    partes[1] = partes[1] === "w" ? "b" : "w";
    partes[3] = "-";
    p.fen = partes.join(" ");
    E.sucio = true;
    mostrarPaso(false);
  }

  async function borrarDesdeAqui() {
    if (E.i === 0) {
      if (E.rec.pasos.length === 1) return;
      if (!(await UI.confirmar("Borrar pasos", "¿Borrar todos los pasos y quedarse solo con la posición inicial?"))) return;
      E.rec.pasos.splice(1);
    } else {
      const n = E.rec.pasos.length - E.i;
      if (!(await UI.confirmar("Borrar pasos", `¿Borrar este paso y los ${n - 1} siguientes?`))) return;
      E.rec.pasos.splice(E.i);
      E.i--;
    }
    E.sucio = true;
    mostrarPaso(true);
  }

  async function comentar() {
    const p = pasoActual();
    const t = await UI.pedirTexto(E.i === 0 ? "Comentario de la posición inicial" : `Comentario para «${p.etiqueta}»`, { valor: p.comentario || "", multilinea: true, max: 1000 });
    if (t === null) return;
    p.comentario = t;
    E.sucio = true;
    mostrarPaso(false);
  }

  async function cambiarAspecto() {
    const c = await Comp.editarAspecto(E.config);
    if (!c) return;
    E.config = c;
    E.tablero.setConfig(c);
    E.sucio = true;
    Store.guardarAjustes({ ultimaConfig: c });
    pintarHerramientas();
  }

  async function guardar() {
    const titulo = el("input", { type: "text", maxlength: 80, value: E.rec.titulo || "" });
    const autor = el("input", { type: "text", maxlength: 40, value: E.rec.autor || "" });
    const cont = el("div", {},
      el("label", { class: "campo" }, el("span", {}, "Título"), titulo),
      App.conNombres() ? el("label", { class: "campo" }, el("span", {}, "Autoría (nombre o «Docente»)"), autor) : null);
    const ok = await UI.modal({ titulo: "Guardar explicación", contenido: cont, botones: [
      { texto: "Cancelar", valor: false },
      { texto: "Guardar", valor: true, clase: "prim", antes: () => { if (!titulo.value.trim()) { UI.aviso("Pon un título"); return false; } } }
    ] });
    if (!ok) return false;
    E.rec.titulo = titulo.value.trim();
    E.rec.autor = autor.value.trim();
    E.rec.fecha = E.rec.fecha || new Date().toISOString();
    E.rec.config = Object.assign({}, E.config);
    await Store.guardar("explicaciones", E.rec);
    E.sucio = false;
    mostrarPaso(false);
    UI.aviso("Explicación guardada");
    return true;
  }

  async function nueva() {
    if (E.sucio && !(await UI.confirmar("Nueva explicación", "Hay cambios sin guardar que se perderán. ¿Empezar una nueva?", "Sí", "Cancelar"))) return;
    E.sucio = false;
    App.ir("explicacion", {});
  }

  async function abrir() {
    const lista = Store.todos("explicaciones").sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
    if (!lista.length) { UI.aviso("Todavía no hay explicaciones guardadas"); return; }
    const cont = el("div", { class: "lista-jugadores" });
    let elegir;
    lista.forEach(x => cont.append(el("button", { onclick: () => { UI.modal.cerrarActual(); elegir(x.id); } },
      el("b", {}, x.titulo), el("small", {}, `${App.conNombres() ? (x.autor || "—") + " · " : ""}${UI.fecha(x.fecha)} · ${x.pasos.length - 1} pasos`))));
    const id = await new Promise(res => { elegir = res; UI.modal({ titulo: "Abrir explicación", contenido: cont, clase: "ancho", botones: [{ texto: "Cancelar", valor: null }] }).then(res); });
    if (!id) return;
    if (E.sucio && !(await UI.confirmar("Abrir explicación", "Hay cambios sin guardar que se perderán. ¿Continuar?", "Sí", "Cancelar"))) return;
    E.sucio = false;
    App.ir("explicacion", { abrir: id });
  }
})();
