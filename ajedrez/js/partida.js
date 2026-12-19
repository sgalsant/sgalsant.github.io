/* Nueva partida (jugadores, ritmo, deshacer, aspecto) y partida en juego. */
(function () {
  const { el, esc } = UI;
  const RITMOS = [
    { min: 3, inc: 2 }, { min: 5, inc: 0 }, { min: 5, inc: 3 }, { min: 10, inc: 0 },
    { min: 10, inc: 5 }, { min: 15, inc: 10 }, { min: 30, inc: 0 }, null
  ];
  const LIMITES = [0, 1, 3, 5, null];
  const DISPOSICIONES = [["lado", "Lado a lado"], ["extremos", "Uno en cada extremo (pantalla de pared)"], ["mesa", "Cara a cara (pantalla tumbada en una mesa)"]];
  const TEXTO_DISPOSICION = {
    lado: "Los dos jugadores, uno al lado del otro, delante de la pantalla.",
    extremos: "Pantalla en la pared y cada jugador de pie en un extremo: el tablero gira para que cada uno tenga sus piezas delante, y los relojes y textos se ven derechos.",
    mesa: "Pantalla tumbada sobre una mesa y los jugadores sentados uno frente al otro: el reloj, los botones y las piezas de cada uno miran hacia él."
  };
  const disposicionDe = r => (r.disposicion === "cara" ? "mesa" : r.disposicion || "lado");
  const textoRitmo = r => (r ? `${r.min}+${r.inc}` : "Sin reloj");
  const textoLimite = l => (l === null ? "Sin límite" : l === 0 ? "No se permite" : `${l} por jugador`);
  const mismoRitmo = (a, b) => (a === null && b === null) || (a && b && a.min === b.min && a.inc === b.inc);

  /* ======================= Nueva partida ======================= */
  App.pantallas.nueva = {
    montar(raiz, params) {
      const aj = Store.ajustes();
      const estado = {
        blancas: params.blancas || null,
        negras: params.negras || null,
        ritmo: params.ritmo !== undefined ? params.ritmo : (aj.ultimoRitmo !== undefined ? aj.ultimoRitmo : { min: 10, inc: 0 }),
        limite: params.limite !== undefined ? params.limite : (aj.ultimoLimite !== undefined ? aj.ultimoLimite : 1),
        config: Object.assign({}, CONFIG_INICIAL, params.config || aj.ultimaConfig),
        disposicion: params.disposicion || aj.ultimaDisposicion || (document.body.classList.contains("gran") ? "extremos" : "lado")
      };
      if (estado.disposicion === "cara") estado.disposicion = "mesa";
      const { cuerpo } = App.pantalla(raiz, "Nueva partida");

      const selector = color => {
        const j = estado[color];
        const b = el("button", { class: "jugador-sel" + (j ? " lleno" : ""), onclick: async () => {
          const otro = estado[color === "blancas" ? "negras" : "blancas"];
          const elegido = await Comp.elegirJugador({ titulo: `Jugador con ${color}`, excluir: otro ? [otro.id] : [] });
          if (elegido) { estado[color] = elegido; pintar(); }
        } },
          el("img", { class: "ficha", alt: "", src: rutaPieza(estado.config.piezas, color === "blancas" ? "wK" : "bK") }),
          el("div", {}, el("small", { class: "nota" }, color === "blancas" ? "Blancas" : "Negras"),
            el("b", {}, j ? Comp.nombreCompleto(j) : "Toca para elegir")));
        return b;
      };

      const pintar = () => {
        cuerpo.innerHTML = "";
        const listo = estado.blancas && estado.negras;
        const ritmos = el("div", { class: "chips" });
        RITMOS.forEach(r => ritmos.append(el("button", { class: "chip", "aria-pressed": String(mismoRitmo(r, estado.ritmo)), onclick: () => { estado.ritmo = r; pintar(); } }, textoRitmo(r))));
        const personal = estado.ritmo && !RITMOS.some(r => mismoRitmo(r, estado.ritmo));
        ritmos.append(el("button", { class: "chip", "aria-pressed": String(!!personal), onclick: async () => {
          const r = await pedirRitmo(estado.ritmo);
          if (r) { estado.ritmo = r; pintar(); }
        } }, personal ? `Personalizado (${textoRitmo(estado.ritmo)})` : "Personalizado…"));
        const limites = el("div", { class: "chips" });
        LIMITES.forEach(l => limites.append(el("button", { class: "chip", "aria-pressed": String(l === estado.limite), onclick: () => { estado.limite = l; pintar(); } }, textoLimite(l))));

        cuerpo.append(
          el("div", { class: "seccion" }, el("h2", {}, "Jugadores"),
            el("div", { class: "rejilla-2" }, selector("blancas"), selector("negras")),
            el("div", { class: "fila", style: "margin-top:12px" },
              el("button", { class: "btn", onclick: () => { [estado.blancas, estado.negras] = [estado.negras, estado.blancas]; pintar(); } }, "⇄ Intercambiar colores"),
              el("button", { class: "btn", onclick: () => {
                if (Math.random() < 0.5) [estado.blancas, estado.negras] = [estado.negras, estado.blancas];
                pintar(); UI.aviso(`Blancas: ${estado.blancas ? estado.blancas.nombre : "?"}`);
              } }, "🎲 Sortear colores"))),
          el("div", { class: "seccion" }, el("h2", {}, "Ritmo de juego (minutos + segundos por jugada)"), ritmos),
          el("div", { class: "seccion" }, el("h2", {}, "Jugadas que se pueden deshacer (con permiso del rival)"), limites),
          el("div", { class: "seccion" }, el("h2", {}, "Disposición de los jugadores"),
            el("div", { class: "chips" }, ...DISPOSICIONES.map(([id, n]) => el("button", { class: "chip", "aria-pressed": String(estado.disposicion === id), onclick: () => { estado.disposicion = id; pintar(); } }, n))),
            el("p", { class: "nota" }, TEXTO_DISPOSICION[disposicionDe(estado)])),
          el("div", { class: "seccion" }, el("h2", {}, "Aspecto"),
            el("div", { class: "fila", style: "justify-content:space-between" }, Comp.resumenAspecto(estado.config),
              el("button", { class: "btn", onclick: async () => { const c = await Comp.editarAspecto(estado.config); if (c) { estado.config = c; pintar(); } } }, "Cambiar aspecto"))),
          el("div", { class: "fila", style: "justify-content:flex-end" },
            el("p", { class: "nota", style: "flex:1" }, `La partida puntúa en el ranking si cada jugador hace al menos ${Reglas.MIN_MOVIMIENTOS} movimientos.`),
            el("button", { class: "btn prim", style: "min-width:260px;min-height:70px;font-size:22px", disabled: !listo, onclick: empezar }, "▶ Empezar partida")));
      };

      const empezar = async () => {
        await Store.guardarAjustes({ ultimoRitmo: estado.ritmo, ultimoLimite: estado.limite, ultimaConfig: estado.config, ultimaDisposicion: estado.disposicion });
        App.ir("partida", { nueva: estado });
      };
      pintar();
    }
  };

  async function pedirRitmo(actual) {
    const min = el("input", { type: "number", min: 1, max: 180, value: actual ? actual.min : 10 });
    const inc = el("input", { type: "number", min: 0, max: 60, value: actual ? actual.inc : 0 });
    const cont = el("div", { class: "rejilla-2" },
      el("label", { class: "campo" }, el("span", {}, "Minutos por jugador"), min),
      el("label", { class: "campo" }, el("span", {}, "Segundos que se suman por jugada"), inc));
    return UI.modal({ titulo: "Ritmo personalizado", contenido: cont, botones: [
      { texto: "Cancelar", valor: null },
      { texto: "Aceptar", clase: "prim", valor: () => ({ min: Math.min(180, Math.max(1, parseInt(min.value) || 10)), inc: Math.min(60, Math.max(0, parseInt(inc.value) || 0)) }) }
    ] });
  }

  /* ======================= Partida ======================= */
  const VALOR = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
  const INICIALES = { P: 8, N: 2, B: 2, R: 2, Q: 1 };
  let S = null;   // estado de la partida en curso

  function crearRegistro(n) {
    const ms = n.ritmo ? n.ritmo.min * 60000 : null;
    return {
      tipo: "partida", estado: "en_curso",
      blancas: { id: n.blancas.id, nombre: n.blancas.nombre, grupo: n.blancas.grupo || "" },
      negras: { id: n.negras.id, nombre: n.negras.nombre, grupo: n.negras.grupo || "" },
      inicio: new Date().toISOString(), fin: null,
      ritmo: n.ritmo, limiteDeshacer: n.limite, deshacerUsados: { w: 0, b: 0 },
      jugadas: [], deshechas: [], relojes: { w: ms, b: ms },
      resultado: null, causa: null, puntua: false,
      pantalla: Store.ajustes().nombrePantalla || "",
      torneoId: n.torneoId || null, ronda: n.ronda || null, torneoNombre: n.torneoNombre || null,
      config: Object.assign({}, n.config),
      disposicion: n.disposicion || "lado", ladoBlancas: "a"
    };
  }

  App.pantallas.partida = {
    async montar(raiz, params) {
      let reg;
      if (params.reanudar) reg = Store.obtener("partidas", params.reanudar);
      else reg = crearRegistro(params.nueva);
      if (!reg) { App.ir("inicio"); return; }
      const juego = new Reglas.Chess(reg.fenInicial || Reglas.DEFAULT_POSITION);
      reg.jugadas.forEach(j => juego.move({ from: j.de, to: j.a, promotion: j.promocion || undefined }));

      S = { reg, juego, corriendo: false, pausada: !!params.reanudar, ultimoTick: 0, intervalo: null, terminada: false, ocupado: false };
      if (!params.reanudar) await Store.guardar("partidas", reg);

      const comentarios = Store.ajustes().comentarios;
      const acciones = [
        comentarios ? el("button", { class: "btn peq", onclick: comentar }, "💬 Comentar") : null,
        el("button", { class: "btn peq", onclick: cambiarAspecto }, "🎨 Aspecto"),
        el("button", { class: "btn peq", onclick: cambiarDisposicion }, "⇆ Disposición"),
        S.bLados = el("button", { class: "btn peq", onclick: cambiarLados }, "🔄 Cambiar lados"),
        el("button", { class: "btn peq", onclick: () => pausar(true) }, "⏸ Pausa")
      ];
      const { pantalla, cuerpo } = App.pantalla(raiz, `${reg.blancas.nombre} contra ${reg.negras.nombre}${reg.torneoNombre ? " · " + reg.torneoNombre : ""}`, { acciones });
      cuerpo.remove();
      const zona = el("div", { class: "zona-tablero", style: "position:relative" });
      S.juegoEl = el("div", { class: "juego" });
      pantalla.append(S.juegoEl);

      S.tablero = new Tablero(zona, {
        config: reg.config, interactivo: true,
        puedeMover: (sq, cod) => !S.terminada && !S.pausada && !S.ocupado && cod[0] === S.juego.turn(),
        destinos: sq => Reglas.destinos(S.juego, sq),
        alMover: (de, a) => jugar(de, a)
      });
      S.zona = zona;
      S.tarjetas = { b: tarjetaJugador("b"), w: tarjetaJugador("w") };
      S.listaEl = el("div", { class: "jugadas" });
      colocarDisposicion();
      S.alRedimensionar = () => {
        if (!S || disposicionDe(S.reg) === "lado") return;
        const horiz = window.innerWidth >= window.innerHeight;
        if (horiz !== S.horizontal) colocarDisposicion(); else ajustarGiros();
      };
      window.addEventListener("resize", S.alRedimensionar);

      await S.tablero.ponerPosicion(juego.fen(), { animar: false });
      const ult = reg.jugadas[reg.jugadas.length - 1];
      if (ult) S.tablero.marcarUltima(ult.de, ult.a);
      S.tablero.marcarJaque(Reglas.reyEnJaque(juego));
      S.intervalo = setInterval(tick, 100);
      if (S.pausada) mostrarPausa("Partida reanudada", "Continuar");
      actualizar();
    },
    async antesDeSalir() {
      if (!S || S.terminada) return true;
      const estabaCorriendo = S.corriendo;
      pararReloj();
      const ok = await UI.confirmar("Salir de la partida", "La partida queda guardada en pausa y se puede reanudar desde la pantalla de inicio. ¿Salir?", "Salir", "Seguir jugando");
      if (!ok && estabaCorriendo && !S.pausada) arrancarReloj();
      if (ok) await guardar();
      return ok;
    },
    desmontar() {
      if (S) { clearInterval(S.intervalo); window.removeEventListener("resize", S.alRedimensionar); S.tablero.destruir(); }
      S = null;
    },
    alInactividad() { if (S && !S.terminada && !S.pausada) pausar(true, "Pausa por inactividad"); }
  };

  /* ---------- Disposición: lado a lado o cara a cara ---------- */
  /* En «cara a cara» las blancas se sientan en el extremo «a» (abajo o a la izquierda) o en el «b» (arriba o a la derecha).
     S.R es el giro del tablero: 0 blancas abajo, 90 a la izquierda, 180 arriba, 270 a la derecha. */
  function colocarDisposicion() {
    const J = S.juegoEl;
    J.innerHTML = "";
    J.className = "juego";
    const disp = disposicionDe(S.reg);
    S.bLados.style.display = disp !== "lado" ? "" : "none";
    S.mesa = disp === "mesa";
    if (disp === "lado") {
      S.R = 0; S.horizontal = null;
      S.tablero.setRotacion(0, false);
      [S.tarjetas.w.raiz, S.tarjetas.b.raiz].forEach(r => (r.style.transform = ""));
      J.append(S.zona, el("div", { class: "lateral" }, S.tarjetas.b.raiz, S.listaEl, S.tarjetas.w.raiz));
      return;
    }
    const horiz = window.innerWidth >= window.innerHeight;
    const a = S.reg.ladoBlancas !== "b";
    S.horizontal = horiz;
    S.R = horiz ? (a ? 90 : 270) : (a ? 0 : 180);
    S.tablero.setRotacion(S.R, S.mesa ? "mesa" : "pared");
    J.classList.add(S.mesa ? "enfrentado" : "extremos", horiz ? "horizontal" : "vertical");
    const extremo = (tarjeta, giro) => {
      const g = el("div", { class: "giro", style: `--giro:${S.mesa ? giro % 360 : 0}deg` }, tarjeta.raiz);
      return el("div", { class: "extremo" }, g);
    };
    const eW = extremo(S.tarjetas.w, S.R), eB = extremo(S.tarjetas.b, S.R + 180);
    // Primero en la rejilla = izquierda (horizontal) o arriba (vertical)
    const primero = horiz ? (a ? eW : eB) : (a ? eB : eW);
    J.append(primero, S.zona, primero === eW ? eB : eW);
    requestAnimationFrame(ajustarGiros);
  }
  /* En horizontal, las tarjetas giradas 90° necesitan el ancho y el alto intercambiados. */
  function ajustarGiros() {
    if (!S) return;
    S.juegoEl.querySelectorAll(".extremo").forEach(e => {
      const g = e.firstChild;
      if (S.horizontal && S.mesa) { g.style.width = e.clientHeight + "px"; g.style.height = e.clientWidth + "px"; }
      else { g.style.width = ""; g.style.height = ""; }
    });
  }
  /* Giro de una ventana para que la lea el jugador de ese color. */
  const giroPara = color => (S && S.mesa ? (color === "w" ? S.R : S.R + 180) : 0);
  async function cambiarDisposicion() {
    const actual = disposicionDe(S.reg);
    const cont = el("div", { class: "chips", style: "flex-direction:column;align-items:stretch" });
    let elegir;
    DISPOSICIONES.forEach(([id, n]) => cont.append(el("button", { class: "chip", "aria-pressed": String(id === actual), onclick: () => { UI.modal.cerrarActual(); elegir(id); } }, n)));
    const nueva = await new Promise(res => { elegir = res; UI.modal({ titulo: "Disposición de los jugadores", contenido: cont, botones: [{ texto: "Cancelar", valor: null }] }).then(res); });
    if (!nueva || nueva === actual) return;
    S.reg.disposicion = nueva;
    Store.guardarAjustes({ ultimaDisposicion: S.reg.disposicion });
    colocarDisposicion();
    guardar();
  }
  function cambiarLados() {
    S.reg.ladoBlancas = S.reg.ladoBlancas === "b" ? "a" : "b";
    colocarDisposicion();
    guardar();
  }

  /* ---------- Tarjeta de jugador ---------- */
  function tarjetaJugador(color) {
    const info = color === "w" ? S.reg.blancas : S.reg.negras;
    const reloj = el("div", { class: "reloj" });
    const capturas = el("div", { class: "capturas" });
    const bDeshacer = el("button", { class: "btn peq", onclick: () => pedirDeshacer(color) }, "↶ Deshacer");
    const bTablas = el("button", { class: "btn peq", onclick: () => ofrecerTablas(color) }, "½ Ofrecer tablas");
    const bRendir = el("button", { class: "btn peq borde-peligro", onclick: () => rendirse(color) }, "🏳 Rendirse");
    const imgRey = el("img", { alt: "", src: rutaPieza(S.reg.config.piezas, color + "K") });
    const r = el("div", { class: "jugador" },
      el("div", { class: "nombre" }, imgRey, el("span", {}, info.nombre + (info.grupo ? ` · ${info.grupo}` : ""))),
      reloj, capturas, el("div", { class: "botones" }, bDeshacer, bTablas, bRendir));
    return { raiz: r, reloj, capturas, bDeshacer, bTablas, bRendir, imgRey };
  }

  /* ---------- Reloj ---------- */
  const conReloj = () => !!S.reg.ritmo;
  function arrancarReloj() {
    if (!conReloj() || S.terminada || S.reg.jugadas.length === 0) return;   // el reloj empieza tras la primera jugada de blancas
    S.corriendo = true; S.ultimoTick = performance.now();
  }
  function pararReloj() {
    if (S.corriendo) descontar();
    S.corriendo = false;
  }
  function descontar() {
    const ahora = performance.now();
    const c = S.juego.turn();
    S.reg.relojes[c] -= ahora - S.ultimoTick;
    S.ultimoTick = ahora;
  }
  function tick() {
    if (!S) return;
    if (S.corriendo) {
      descontar();
      const c = S.juego.turn();
      if (S.reg.relojes[c] <= 0) {
        S.reg.relojes[c] = 0;
        S.corriendo = false;
        const rival = c === "w" ? "b" : "w";
        Sonido.tocar("tiempo");
        if (Reglas.puedeGanar(S.juego, rival)) terminar(rival === "w" ? "1-0" : "0-1", "tiempo");
        else terminar("1/2-1/2", "tiempo_material");
      }
      if (!S.ultimoGuardado || performance.now() - S.ultimoGuardado > 5000) { S.ultimoGuardado = performance.now(); guardar(); }
    }
    pintarRelojes();
  }
  function pintarRelojes() {
    for (const c of ["w", "b"]) {
      const t = S.tarjetas[c];
      const ms = S.reg.relojes[c];
      t.reloj.textContent = conReloj() ? UI.reloj(ms) : "—";
      t.reloj.classList.toggle("poco", conReloj() && ms < 20000 && S.juego.turn() === c && !S.terminada);
    }
  }

  /* ---------- Jugadas ---------- */
  async function jugar(de, a) {
    if (S.ocupado || S.terminada) return;
    const pieza = S.juego.get(de);
    let promocion;
    if (pieza && pieza.type === "p" && (a[1] === "8" || a[1] === "1")) {
      S.ocupado = true;
      promocion = await Comp.elegirPromocion(pieza.color, S.reg.config.piezas, giroPara(pieza.color));
      S.ocupado = false;
      if (!promocion) { S.tablero.recolocar(); return; }
    }
    if (S.corriendo) descontar();   // descuenta el tiempo de quien mueve antes de cambiar el turno
    let m;
    try { m = S.juego.move({ from: de, to: a, promotion: promocion }); }
    catch (e) { S.tablero.recolocar(); Sonido.tocar("error"); return; }
    const color = m.color;
    const primera = S.reg.jugadas.length === 0;
    if (conReloj() && !primera) S.reg.relojes[color] += S.reg.ritmo.inc * 1000;
    S.reg.jugadas.push({ san: m.san, de: m.from, a: m.to, promocion: m.promotion || null, tiempo: S.reg.relojes[color], momento: new Date().toISOString() });
    if (primera) arrancarReloj();
    S.ultimoTick = performance.now();

    const final = Reglas.finalAutomatico(S.juego);
    const jaque = Reglas.reyEnJaque(S.juego);
    S.tablero.marcarUltima(m.from, m.to);
    S.tablero.marcarJaque(jaque);
    const anim = S.tablero.ponerPosicion(S.juego.fen(), { pista: { de: m.from, a: m.to } });
    if (jaque && !final) Sonido.tocar("jaque");
    actualizar();
    guardar();
    if (final) { await anim; terminar(final.resultado, final.causa); }
  }

  function actualizar() {
    const turno = S.juego.turn();
    for (const c of ["w", "b"]) {
      const t = S.tarjetas[c];
      t.raiz.classList.toggle("turno", turno === c && !S.terminada);
      const usados = S.reg.deshacerUsados[c];
      const lim = S.reg.limiteDeshacer;
      const quedan = lim === null ? "∞" : Math.max(0, lim - usados);
      const hizoJugada = S.reg.jugadas.some((j, i) => colorDeJugada(i) === c);
      t.bDeshacer.textContent = `↶ Deshacer (${quedan})`;
      t.bDeshacer.disabled = S.terminada || lim === 0 || (lim !== null && usados >= lim) || !hizoJugada;
      t.bTablas.disabled = S.terminada || S.reg.jugadas.length < 2;
      t.bRendir.disabled = S.terminada;
      t.imgRey.src = rutaPieza(S.reg.config.piezas, c + "K");
    }
    pintarCapturas();
    const pasos = Reglas.pasosDePartida(S.reg);
    Comp.listaJugadas(S.listaEl, pasos, pasos.length - 1, null);
    pintarRelojes();
  }
  const colorInicial = () => (S.reg.fenInicial ? S.reg.fenInicial.split(" ")[1] : "w");
  const colorDeJugada = i => ((i % 2 === 0) === (colorInicial() === "w") ? "w" : "b");

  function pintarCapturas() {
    const cuenta = { w: {}, b: {} };
    for (const fila of S.juego.board()) for (const c of fila) if (c) cuenta[c.color][c.type.toUpperCase()] = (cuenta[c.color][c.type.toUpperCase()] || 0) + 1;
    const material = { w: 0, b: 0 };
    for (const c of ["w", "b"]) for (const t in VALOR) material[c] += (cuenta[c][t] || 0) * VALOR[t];
    for (const c of ["w", "b"]) {
      const rival = c === "w" ? "b" : "w";
      const cont = S.tarjetas[c].capturas;
      cont.innerHTML = "";
      for (const t of ["Q", "R", "B", "N", "P"]) {
        const faltan = Math.max(0, INICIALES[t] - (cuenta[rival][t] || 0));
        for (let i = 0; i < faltan; i++) cont.append(el("img", { alt: "", src: rutaPieza(S.reg.config.piezas, rival + t) }));
      }
      const dif = material[c] - material[rival];
      if (dif > 0) cont.append(el("span", { class: "ventaja" }, "+" + dif));
    }
  }

  /* ---------- Deshacer, tablas, rendición ---------- */
  async function preguntarRival(color, titulo, texto) {
    const estabaCorriendo = S.corriendo;
    pararReloj();
    S.ocupado = true;
    Sonido.tocar("aviso");
    const rival = color === "w" ? S.reg.negras : S.reg.blancas;
    const r = await UI.modal({ titulo, rotar: giroPara(color === "w" ? "b" : "w"), contenido: `<p>${texto}</p><p><b>${esc(rival.nombre)}</b>, ¿aceptas?</p>`, cerrable: false, botones: [
      { texto: "No acepto", valor: false, clase: "borde-peligro" },
      { texto: "Acepto", valor: true, clase: "prim" }
    ] });
    S.ocupado = false;
    if (estabaCorriendo && !S.terminada) arrancarReloj();
    return r;
  }

  async function pedirDeshacer(color) {
    if (S.terminada || S.ocupado) return;
    const yo = color === "w" ? S.reg.blancas : S.reg.negras;
    const medias = S.juego.turn() === color ? 2 : 1;   // si ya movió el rival, se deshacen las dos últimas
    if (S.reg.jugadas.length < medias) return;
    const texto = medias === 1
      ? `<b>${esc(yo.nombre)}</b> pide deshacer su última jugada.`
      : `<b>${esc(yo.nombre)}</b> pide deshacer su última jugada. También se deshará tu respuesta.`;
    const ok = await preguntarRival(color, "Petición para deshacer", texto);
    if (!ok) { UI.aviso("Petición rechazada"); return; }
    pararReloj();
    const quitadas = [];
    for (let i = 0; i < medias; i++) { S.juego.undo(); quitadas.push(S.reg.jugadas.pop()); }
    S.reg.deshechas.push({ por: color, jugadas: quitadas.reverse().map(j => j.san), momento: new Date().toISOString(), enJugada: S.reg.jugadas.length });
    S.reg.deshacerUsados[color]++;
    const ult = S.reg.jugadas[S.reg.jugadas.length - 1];
    S.tablero.marcarUltima(ult ? ult.de : null, ult ? ult.a : null);
    S.tablero.marcarJaque(Reglas.reyEnJaque(S.juego));
    const primeraQuitada = quitadas[quitadas.length - 1];
    S.tablero.ponerPosicion(S.juego.fen(), { pista: { de: primeraQuitada.a, a: primeraQuitada.de } });
    if (S.reg.jugadas.length > 0) arrancarReloj();
    actualizar();
    guardar();
    UI.aviso("Jugada deshecha");
  }

  async function ofrecerTablas(color) {
    if (S.terminada || S.ocupado) return;
    const yo = color === "w" ? S.reg.blancas : S.reg.negras;
    const ok = await preguntarRival(color, "Oferta de tablas", `<b>${esc(yo.nombre)}</b> ofrece tablas.`);
    if (ok) terminar("1/2-1/2", "acuerdo");
    else UI.aviso("Tablas rechazadas: la partida sigue");
  }

  async function rendirse(color) {
    if (S.terminada || S.ocupado) return;
    const yo = color === "w" ? S.reg.blancas : S.reg.negras;
    const estabaCorriendo = S.corriendo;
    pararReloj();
    S.ocupado = true;
    const ok = await UI.confirmar("Rendirse", `<b>${esc(yo.nombre)}</b>, ¿seguro que quieres rendirte?`, "Me rindo", "Seguir jugando", giroPara(color));
    S.ocupado = false;
    if (ok) terminar(color === "w" ? "0-1" : "1-0", "rendicion");
    else if (estabaCorriendo) arrancarReloj();
  }

  /* ---------- Pausa, aspecto, comentarios ---------- */
  function mostrarPausa(texto, boton) {
    quitarPausa();
    S.capaPausa = el("div", { class: "pausa-capa" }, el("div", {}, texto),
      el("button", { class: "btn prim", style: "min-width:240px;min-height:72px;font-size:24px", onclick: () => pausar(false) }, boton));
    S.zona.append(S.capaPausa);
  }
  function quitarPausa() { if (S.capaPausa) { S.capaPausa.remove(); S.capaPausa = null; } }
  function pausar(si, texto = "Partida en pausa") {
    if (S.terminada) return;
    if (si) { pararReloj(); S.pausada = true; mostrarPausa(texto, "▶ Continuar"); guardar(); }
    else { S.pausada = false; quitarPausa(); arrancarReloj(); }
    actualizar();
  }
  async function cambiarAspecto() {
    const estabaCorriendo = S.corriendo;
    pararReloj();
    const c = await Comp.editarAspecto(S.reg.config);
    if (c) { S.reg.config = c; S.tablero.setConfig(c); Store.guardarAjustes({ ultimaConfig: c }); actualizar(); guardar(); }
    if (estabaCorriendo && !S.pausada) arrancarReloj();
  }
  async function comentar() {
    const j = S.reg.jugadas[S.reg.jugadas.length - 1];
    if (!j) { UI.aviso("Todavía no hay jugadas que comentar"); return; }
    const estabaCorriendo = S.corriendo;
    pararReloj();
    const t = await UI.pedirTexto(`Comentario para ${Reglas.sanES(j.san)}`, { valor: j.comentario || "", multilinea: true });
    if (t !== null) { j.comentario = t; actualizar(); guardar(); }
    if (estabaCorriendo && !S.pausada) arrancarReloj();
  }

  function guardar() {
    if (!S) return;
    if (S.corriendo) descontar();
    return Store.guardar("partidas", S.reg);
  }

  /* ---------- Final ---------- */
  async function terminar(resultado, causa) {
    if (S.terminada) return;
    pararReloj();
    S.terminada = true;
    quitarPausa();
    const reg = S.reg;
    reg.estado = "terminada";
    reg.resultado = resultado;
    reg.causa = causa;
    reg.fin = new Date().toISOString();
    reg.puntua = !!reg.torneoId || Reglas.cumpleMinimo(reg.jugadas.length);
    await Store.guardar("partidas", reg);
    if (reg.torneoId && window.Torneo && Torneo.alTerminarPartida) await Torneo.alTerminarPartida(reg);
    actualizar();

    if (causa === "mate") await S.tablero.efectoMate(Reglas.casillaRey(S.juego, S.juego.turn()));
    else {
      Sonido.tocar(resultado === "1/2-1/2" ? "tablas" : "aviso");
      S.tablero.banner(resultado === "1/2-1/2" ? "Tablas" : causa === "tiempo" ? "¡Se acabó el tiempo!" : "Fin de la partida");
    }
    await new Promise(r => setTimeout(r, 1400));
    if (!S || S.reg !== reg) return;
    mostrarResultado(reg);
  }

  async function mostrarResultado(reg) {
    const pts = Reglas.puntosPartida(reg);
    const ganador = reg.resultado === "1-0" ? reg.blancas : reg.resultado === "0-1" ? reg.negras : null;
    let html = `<p style="font-size:26px;font-weight:800">${ganador ? `🏆 Gana ${esc(ganador.nombre)}` : "🤝 Tablas"}</p>
      <p>Motivo: ${esc(Reglas.CAUSAS[reg.causa] || reg.causa)}.</p>`;
    if (pts) html += `<p>Puntos para el ranking: <b>${esc(reg.blancas.nombre)} +${pts.w}</b> · <b>${esc(reg.negras.nombre)} +${pts.b}</b>.</p>`;
    else html += `<p class="etiqueta aviso" style="font-size:16px">No puntúa: hacen falta al menos ${Reglas.MIN_MOVIMIENTOS} movimientos de cada jugador.</p>`;
    const r = await UI.modal({ titulo: "Fin de la partida", contenido: html, cerrable: false, botones: [
      { texto: "Ver la partida", valor: "ver" },
      reg.torneoId ? null : { texto: "Revancha", valor: "revancha" },
      { texto: reg.torneoId ? "Volver al torneo" : "Inicio", valor: "inicio", clase: "prim" }
    ].filter(Boolean) });
    if (r === "ver") App.ir("visor", { id: reg.id, volver: "inicio" });
    else if (r === "revancha") {
      const jug = id => Store.obtener("jugadores", id);
      App.ir("partida", { nueva: { blancas: jug(reg.negras.id) || reg.negras, negras: jug(reg.blancas.id) || reg.blancas, ritmo: reg.ritmo, limite: reg.limiteDeshacer, config: reg.config, disposicion: reg.disposicion } });
    } else if (reg.torneoId) App.ir("torneo", { id: reg.torneoId });
    else App.ir("inicio");
  }
})();
