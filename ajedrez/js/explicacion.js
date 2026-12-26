/* Modo explicación: colocar piezas, mover con reglas o libremente, flechas y marcas,
 * mejor jugada, pasos con bifurcaciones (js/arbol.js), navegación y guardado. No hay comentarios: los de versiones anteriores se borran al abrir (js/store.js). */
(function () {
  const { el, esc } = UI;
  const SIMBOLO = { wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙", bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟" };
  const VACIO = "8/8/8/8/8/8/8/8 w - - 0 1";
  let E = null;

  /* E.linea: nodos de la línea en la que se está, desde el inicio; E.i: el actual */
  const nodoActual = () => E.linea[E.i];
  const pasoActual = () => nodoActual().paso;
  function situar(n) { E.linea = Arbol.linea(n); E.i = E.linea.indexOf(n); }
  const turnoDe = fen => fen.split(" ")[1] || "w";
  const mapaDe = fen => Tablero.fenAMapa(fen);

  function nuevaExplicacion(fen = Reglas.DEFAULT_POSITION, titulo = "") {
    return { tipo: "explicacion", titulo, fecha: null, config: null,
      pasos: [{ fen, etiqueta: "Posición inicial", tipo: "inicio", flechas: [], marcas: [] }] };
  }

  /* Juego para comprobar movimientos en la posición actual. Admite posiciones incompletas
     (por ejemplo, solo una torre para explicar cómo se mueve). */
  function juegoDe(fen) { try { return Reglas.crearJuego(fen, { skipValidation: true }); } catch (e) { return null; } }
  const juegoActual = () => juegoDe(pasoActual().fen);
  const hayDosReyes = mapa => Object.values(mapa).includes("wK") && Object.values(mapa).includes("bK");

  /* Máximo de piezas de cada tipo y color, como en un juego de ajedrez. */
  const DOBLE_TOQUE = 400;   // ms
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
      else rec = Object.assign(nuevaExplicacion(params.fen || Reglas.DEFAULT_POSITION, params.titulo || ""), { orientacion: params.orientacion || "w" });
      const config = Object.assign({}, CONFIG_INICIAL, rec.config || params.config || aj.ultimaConfig);
      const linea = Arbol.linea(Arbol.desde(rec.pasos));
      E = { rec, linea, i: linea.length - 1, conMejor: false, mejor: null, vistas: new Map(), toque: null, herramienta: "mover", pieza: "wQ", colorFlecha: "verde", config, sucio: false };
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
        config, orientacion: rec.orientacion === "b" ? "b" : "w", rotulos: true, interactivo: true, cualquierDestino: true, arrastrar: false,   // siempre dos toques: pieza marcada y destino   // se muestran las jugadas válidas, pero se puede mover a cualquier casilla
        puedeMover: () => E.herramienta !== "borrar",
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
      MotorEvaluacion.usar();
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
    desmontar() { if (E) { quitarMejor(); if (E.eval) E.eval.destruir(); MotorEvaluacion.dejar(); E.tablero.destruir(); } E = null; }
  };

  function alternarEval() {
    if (E.eval) { E.eval.destruir(); E.eval = null; } else { E.eval = new BarraEvaluacion(E.zona, E.tablero); evaluar(); }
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
      el("button", { class: "btn peq", onclick: () => { E.tablero.girar(); E.rec.orientacion = E.tablero.op.orientacion; } }, "🔄 Girar")));
    // Pasos
    E.navEl = el("div", { class: "navegacion" },
      el("button", { class: "btn", onclick: () => irA(0) }, "⏮"),
      el("button", { class: "btn", onclick: () => irA(E.i - 1) }, "◀"),
      el("button", { class: "btn borde-peligro", title: "Borrar los pasos desde aquí", onclick: borrarDesdeAqui }, "✂"),
      el("button", { class: "btn", onclick: () => irA(E.i + 1) }, "▶"),
      el("button", { class: "btn", onclick: () => irA(E.linea.length - 1) }, "⏭"));
    E.bMejor = el("button", { class: "btn peq mejor-jugada", onclick: alternarMejor });
    E.opcionesEl = el("div", { class: "chips continuaciones", hidden: true });
    E.listaEl = el("div", { class: "jugadas", style: "min-height:140px;max-height:28vh" });
    L.append(E.navEl, el("div", { class: "fila" }, E.bMejor, E.opcionesEl), E.listaEl);
    pintarMejor();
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
    E.paleta.append(boton("mover", null, "✋", "Mover piezas: toca la pieza y después la casilla. Con dos toques seguidos, se quita"));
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
    if (E.mejor && E.mejor.fen !== p.fen) quitarMejor();
    if (E.conMejor && !E.mejor) buscarMejor();
    pintarFlechas();
    E.tablero.marcarUltima(p.pista ? p.pista.de : null, p.pista ? p.pista.a : null);
    let jaque = null;
    if (hayDosReyes(mapaDe(p.fen))) { const j = juegoActual(); if (j) jaque = Reglas.reyEnJaque(j); }
    E.tablero.marcarJaque(jaque);
    evaluar();
    const prom = E.tablero.ponerPosicion(p.fen, { animar, pista });
    E.turnoEl.textContent = turnoDe(p.fen) === "w" ? "Mueven: blancas" : "Mueven: negras";
    E.tituloEl.textContent = "Explicación" + (E.rec.titulo ? ": " + E.rec.titulo : "") + (E.sucio ? " •" : "");
    Arbol.pintar(E.listaEl, E.linea[0], nodoActual(), irNodo);
    Arbol.pintarOpciones(E.opcionesEl, nodoActual(), irNodo);
    return prom;
  }

  function pintarFlechas() {
    const p = pasoActual(), f = E.mejor && E.mejor.flecha;
    E.tablero.setFlechas(f ? [...(p.flechas || []), f] : p.flechas || [], p.marcas || []);
  }
  /* Mientras se busca la mejor jugada, la barra se mueve con ese mismo análisis */
  function evaluar() {
    const fen = pasoActual().fen;
    if (E.eval && !(E.mejor && E.mejor.pensando)) E.eval.poner(fen, { de960: Ajedrez960.esFen960(fen) });
  }

  /* ---------- Mejor jugada (como el nivel «Experto» de la máquina) ----------
     Se activa y se desactiva con su botón. Mientras está activada, señala con una flecha la de cada posición. La flecha no forma
     parte de la explicación: no se guarda y se quita en cuanto cambia el tablero. E.mejor: { fen, pensando, flecha, texto } o null. */
  function alternarMejor() {
    E.conMejor = !E.conMejor;
    if (E.conMejor) {
      buscarMejor();
      if (E.mejor.motivo) { UI.aviso(E.mejor.motivo, 4500); Sonido.tocar("error"); }
    } else {
      const pensando = E.mejor && E.mejor.pensando;
      quitarMejor();
      if (pensando) evaluar();   // la barra esperaba ese análisis
    }
    pintarFlechas();
  }
  function buscarMejor() {
    const fen = pasoActual().fen, de960 = Ajedrez960.esFen960(fen);
    const pedido = E.mejor = E.vistas.get(fen) || { fen, pensando: false, flecha: null, texto: "—", motivo: "" };
    pintarMejor();
    if (pedido.flecha) return;
    const j = MotorEvaluacion.analizable(fen) ? juegoDe(fen) : null;
    pedido.motivo = !j ? "Para recomendar una jugada hacen falta los dos reyes y una posición posible: no puede estar en jaque quien no mueve."
      : !j.moves().length ? (j.inCheck() ? "Es jaque mate: no quedan jugadas." : "No quedan jugadas para el bando al que le toca.") : "";
    if (pedido.motivo) return;
    const sigue = () => E && E.mejor === pedido;
    pedido.pensando = true;
    pintarMejor();
    MotorEvaluacion.pedir({ barra: pedido, fen, de960, clave: MotorEvaluacion.claveDe(fen, de960), orden: Maquina.ORDEN_EXPERTO,
      avisar: v => {
        if (!sigue()) return;
        if (E.eval) E.eval.mostrar(v);
        if (v.error) { E.conMejor = false; quitarMejor(); UI.aviso("No se puede calcular la mejor jugada en esta pantalla.", 4500); Sonido.tocar("error"); }
      },
      alAcabar: uci => {
        if (!sigue()) return;
        pedido.pensando = false;
        if (/^[a-h][1-8][a-h][1-8]/.test(uci || "")) {
          const de = uci.slice(0, 2), a = uci.slice(2, 4);
          try { pedido.texto = Reglas.sanES(j.move({ from: de, to: a, promotion: uci[4] || undefined }).san); } catch (e) { pedido.texto = `${de} → ${a}`; }
          pedido.flecha = { de, a, color: "mejor" };
          E.vistas.set(fen, pedido);   // al volver a esta posición, se señala sin esperar
        }
        pintarMejor();
        pintarFlechas();
      } });
  }
  function quitarMejor() {
    const m = E.mejor;
    E.mejor = null;
    if (m && m.pensando) { m.pensando = false; MotorEvaluacion.soltar(m); }
    pintarMejor();
  }
  function pintarMejor() {
    const m = E.mejor;
    E.bMejor.textContent = !E.conMejor || !m ? "💡 Mejor jugada" : m.pensando ? "💡 Pensando…" : `💡 Mejor: ${m.texto}`;
    E.bMejor.setAttribute("aria-pressed", String(E.conMejor));
    E.bMejor.title = E.conMejor ? "Dejar de señalar la mejor jugada" : "Señalar con una flecha, en cada posición, la jugada que haría la máquina en el nivel Experto";
  }

  /* Va a un paso, que puede estar en otra alternativa */
  function irNodo(n) {
    if (n === nodoActual()) return;
    const antes = nodoActual();
    situar(n);
    mostrarPaso(true, n.padre === antes ? n.paso.pista || null : null);
  }

  function irA(j) {
    j = Math.max(0, Math.min(E.linea.length - 1, j));
    if (j === E.i) return;
    const de = E.i;
    let pista = null;
    if (j === de + 1) pista = E.linea[j].paso.pista || null;
    else if (j === de - 1 && E.linea[de].paso.pista) pista = { de: E.linea[de].paso.pista.a, a: E.linea[de].paso.pista.de };
    E.i = j;
    mostrarPaso(true, pista);
  }

  /* Añade un paso tras el actual. Si ya había otros detrás, se crea una alternativa y no se pierde nada; si es uno de ellos, se va a él. */
  function anadirPaso(paso) {
    const n = nodoActual(), ya = n.hijos.find(h => h.paso.fen === paso.fen && h.paso.etiqueta === paso.etiqueta);
    if (ya) { situar(ya); return; }
    paso.flechas = paso.flechas || [];
    paso.marcas = paso.marcas || [];
    const nuevo = Arbol.nodo(paso, n);
    n.hijos.push(nuevo);
    if (n.hijos.length > 1) UI.aviso("Alternativa añadida: los pasos que había se conservan");
    situar(nuevo);
    E.sucio = true;
  }

  /* ¿Se está preparando la posición de partida? (aún no hay pasos) */
  const preparando = () => E.i === 0 && !nodoActual().hijos.length;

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
      anadirPaso({ fen: j.fen(), etiqueta, tipo: "jugada", legal: true, san: m.san, pista: { de: m.from, a: m.to, promocion: m.promotion || null } });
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
    anadirPaso({ fen: Reglas.fenDeMapa(mapa, turno), etiqueta, tipo: "libre", legal: false, pista: { de, a } });
    mostrarPaso(true, { de, a });
  }

  function tocarCasilla(sq) {
    if (E.herramienta === "flecha") return false;
    const fen = pasoActual().fen;
    const mapa = mapaDe(fen);
    // Dos toques seguidos en la misma casilla: si el primero no cambió nada, quitan la pieza; si acaba de moverse o ponerse, el segundo no cuenta
    const antes = E.toque, ahora = performance.now();
    E.toque = { sq, fen, momento: ahora };
    const doble = antes && antes.sq === sq && ahora - antes.momento < DOBLE_TOQUE;
    if (doble) { E.toque = null; if (antes.fen !== fen) return true; }
    const quitar = E.herramienta === "borrar" || doble && !!mapa[sq];
    // Con una pieza de la paleta: en una casilla vacía se coloca; sobre otra pieza (o si hay una marcada), se marca o se mueve
    if (!quitar && (E.herramienta === "mover" || E.tablero.seleccion || mapa[sq])) return false;
    let etiqueta;
    if (quitar) {
      E.tablero.deseleccionar();
      if (!mapa[sq]) return true;
      etiqueta = `− ${SIMBOLO[mapa[sq]]} ${sq}`;
      delete mapa[sq];
    } else {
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
    if (preparando()) { pasoActual().fen = nuevoFen; E.sucio = true; }
    else anadirPaso({ fen: nuevoFen, etiqueta, tipo: quitar ? "quitar" : "poner", legal: false });
    mostrarPaso(true);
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
    pintarFlechas();
  }

  /* ---------- Botones ---------- */
  async function cambiarBase(fen, texto) {
    if (E.linea[0].hijos.length) {
      const ok = await UI.confirmar(texto, "Se empezará una explicación nueva desde esta posición y se borrarán los pasos actuales. ¿Continuar?", "Sí", "Cancelar");
      if (!ok) return;
    }
    situar(Arbol.desde([{ fen, etiqueta: "Posición inicial", tipo: "inicio", flechas: [], marcas: [] }]));
    E.sucio = true;
    if (fen === VACIO) { E.herramienta = "pieza"; UI.aviso("Elige una pieza de la paleta y toca una casilla para colocarla. Con dos toques seguidos sobre una pieza, se quita", 4500); }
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
    const n = nodoActual(), padre = n.padre, siguen = Arbol.cuenta(n);
    if (!padre) {
      if (!siguen) return;
      if (!(await UI.confirmar("Borrar pasos", "¿Borrar todos los pasos y quedarse solo con la posición inicial?"))) return;
      n.hijos = []; n.activo = null;
      situar(n);
    } else {
      const que = !siguen ? "este paso" : `este paso y ${siguen === 1 ? "el que sigue" : `los ${siguen} que siguen`}${Arbol.bifurcaciones(n) ? ", con sus alternativas" : ""}`;
      if (!(await UI.confirmar("Borrar pasos", `¿Borrar ${que}?${padre.hijos.length > 1 ? " Las otras alternativas se conservan." : ""}`))) return;
      padre.hijos.splice(padre.hijos.indexOf(n), 1);
      padre.activo = null;
      situar(padre);
    }
    E.sucio = true;
    mostrarPaso(true);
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
    const cont = el("div", {},
      el("label", { class: "campo" }, el("span", {}, "Título"), titulo));
    const ok = await UI.modal({ titulo: "Guardar explicación", contenido: cont, botones: [
      { texto: "Cancelar", valor: false },
      { texto: "Guardar", valor: true, clase: "prim", antes: () => { if (!titulo.value.trim()) { UI.aviso("Pon un título"); return false; } } }
    ] });
    if (!ok) return false;
    E.rec.titulo = titulo.value.trim();
    E.rec.fecha = E.rec.fecha || new Date().toISOString();
    E.rec.config = Object.assign({}, E.config);
    E.rec.pasos = Arbol.aPasos(E.linea[0]);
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
      el("b", {}, x.titulo), el("small", {}, `${UI.fecha(x.fecha)} · ${Arbol.resumen(x.pasos)}`))));
    const id = await new Promise(res => { elegir = res; UI.modal({ titulo: "Abrir explicación", contenido: cont, clase: "ancho", botones: [{ texto: "Cancelar", valor: null }] }).then(res); });
    if (!id) return;
    if (E.sucio && !(await UI.confirmar("Abrir explicación", "Hay cambios sin guardar que se perderán. ¿Continuar?", "Sí", "Cancelar"))) return;
    E.sucio = false;
    App.ir("explicacion", { abrir: id });
  }
})();
