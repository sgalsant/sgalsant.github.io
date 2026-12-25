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
    lado: "Las dos personas, una al lado de la otra, delante de la pantalla.",
    extremos: "Pantalla en la pared y cada participante de pie en un extremo: el tablero gira para que cada persona tenga sus piezas delante, y los relojes y textos se ven derechos.",
    mesa: "Pantalla tumbada sobre una mesa, con una persona frente a la otra: el reloj, los botones y las piezas de cada participante miran hacia su sitio."
  };
  const ESTILOS_RELOJ = [["paneles", "Pulsadores en cada extremo"], ["led", "Reloj LED con dos pulsadores"]];
  const disposicionDe = r => (r.disposicion === "cara" ? "mesa" : r.disposicion || "lado");
  const textoRitmo = r => (r ? `${r.min}+${r.inc}` : "Sin reloj");
  const textoLimite = l => (l === null ? "Sin límite" : l === 0 ? "No se permite" : `${l} por participante`);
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
        disposicion: params.disposicion || (App.mesa ? "extremos" : aj.ultimaDisposicion) || (document.body.classList.contains("gran") ? "extremos" : "lado")
      };
      if (estado.disposicion === "cara") estado.disposicion = "mesa";
      estado.oficial = !!params.oficial && App.conNombres();
      if (!estado.oficial) { estado.blancas = null; estado.negras = null; }
      estado.ladoBlancas = params.ladoBlancas || "a";
      estado.estiloReloj = params.estiloReloj || aj.ultimoEstiloReloj || "paneles";
      estado.pulsar = params.pulsar !== undefined ? params.pulsar : (aj.ultimoPulsar !== undefined ? aj.ultimoPulsar : true);
      estado.avanzado = !!params.avanzado || estado.oficial;
      estado.mensajes = true;         // las explicaciones de jugadas no permitidas, activadas
      estado.evaluacion = false;      // y sin barra de evaluación, salvo que se active en la configuración
      estado.variante = "clasico";   // siempre se empieza en clásico: el 960 se elige en cada partida
      const { cuerpo, barra } = App.pantalla(raiz, "Jugar");
      const tituloEl = barra.querySelector("h1");

      const selector = color => {
        const j = estado[color];
        const b = el("button", { class: "jugador-sel" + (j ? " lleno" : ""), onclick: async () => {
          const otro = estado[color === "blancas" ? "negras" : "blancas"];
          const elegido = await Comp.elegirJugador({ titulo: `Juega con ${color}`, excluir: otro ? [otro.id] : [] });
          if (elegido) { estado[color] = elegido; pintar(); }
        } },
          el("img", { class: "ficha", alt: "", src: rutaPieza(estado.config.piezas, color === "blancas" ? "wK" : "bK") }),
          el("div", {}, el("small", { class: "nota" }, color === "blancas" ? "Blancas" : "Negras"),
            el("b", {}, j ? Comp.nombreCompleto(j) : "Toca para elegir")));
        return b;
      };

      const pintar = () => {
        tituloEl.textContent = estado.avanzado ? "Configurar la partida" : "Jugar";
        if (estado.avanzado) pintarAvanzado(); else pintarSencillo();
      };

      /* Clásico o Ajedrez 960. Al elegir 960 se sortea la posición y se muestra en una sola línea. */
      const sortear960 = () => { estado.posicion960 = Ajedrez960.sortear(estado.posicion960); estado.fila960 = Ajedrez960.fila(estado.posicion960); estado.sel960 = null; };
      const fallos960 = () => (estado.variante === "960" ? Ajedrez960.problemas(estado.fila960) : []);
      /* Tocar dos piezas las intercambia. La posición puede quedar mal mientras se ajusta, pero así no se puede empezar. */
      const tocar960 = i => {
        const s = estado.sel960;
        if (s == null) estado.sel960 = i;
        else {
          if (s !== i) {
            const f = [...estado.fila960]; [f[s], f[i]] = [f[i], f[s]];
            estado.fila960 = f.join("");
            estado.posicion960 = Ajedrez960.numero(estado.fila960);
          }
          estado.sel960 = null;
        }
        pintar();
        const b = cuerpo.querySelectorAll(".fila-960 button")[i]; if (b) b.focus({ preventScroll: true });
      };
      const selectorModalidad = () => {
        const es = estado.variante === "960";
        const elegir = v => { estado.variante = v; if (v === "960") sortear960(); pintar(); };
        const caja = el("div", { class: "modalidad" }, el("div", { class: "chips", role: "group", "aria-label": "Modalidad" },
          el("button", { class: "chip", "aria-pressed": String(!es), onclick: () => elegir("clasico") }, "♞ Clásico"),
          el("button", { class: "chip", "aria-pressed": String(es), onclick: () => { if (!es) elegir("960"); } }, "🎲 Ajedrez 960")));
        if (es) {
          const t = infoTablero(estado.config.tablero), fallos = fallos960();
          const NOMBRE = { K: "Rey", Q: "Dama", R: "Torre", B: "Alfil", N: "Caballo" };
          caja.append(el("div", { class: "linea-960" },
            el("div", { class: "fila-960" + (fallos.length ? " mal" : ""), role: "group", "aria-label": "Primera fila de las blancas; las negras, enfrente, igual" }, ...[...estado.fila960].map((p, i) =>
              el("button", { style: `background:${i % 2 ? t.claro : t.oscuro}`, "aria-pressed": String(estado.sel960 === i), "aria-label": `${NOMBRE[p]} en ${"abcdefgh"[i]}1`, onclick: () => tocar960(i) },
                el("img", { alt: "", src: rutaPieza(estado.config.piezas, "w" + p) })))),
            el("button", { class: "btn peq", onclick: () => { sortear960(); pintar(); } }, "🎲 Otra posición"),
            el("button", { class: "btn peq", "aria-label": "Qué es el Ajedrez 960", onclick: explicar960 }, "ⓘ Reglas")),
            fallos.length
              ? el("p", { class: "aviso-960 mal", role: "alert" }, `⚠ Así no se puede empezar: ${fallos.join(" y ")}.`)
              : el("p", { class: "aviso-960" }, estado.sel960 == null ? "Toca dos piezas para intercambiarlas." : `${NOMBRE[estado.fila960[estado.sel960]]} en ${"abcdefgh"[estado.sel960]}1: toca otra pieza para cambiarla de sitio.`));
        }
        return caja;
      };

      /* Vista sencilla: se elige el tiempo y se juega enseguida con la configuración de siempre. */
      const pintarSencillo = () => {
        cuerpo.innerHTML = "";
        const etiqueta = r => categoriaFIDE(r);
        const resumen = [
          `Deshacer: ${textoLimite(estado.limite).toLowerCase()}`,
          `disposición: ${({ lado: "lado a lado", extremos: "uno en cada extremo", mesa: "cara a cara en mesa" })[disposicionDe(estado)]}`,
          `reloj: ${estado.estiloReloj === "led" ? "LED" : "pulsadores"}${estado.pulsar ? ", hay que pulsar tras mover" : ", cambia solo"}`,
          `piezas: ${infoPiezas(estado.config.piezas).nombre}`,
          ...(estado.evaluacion ? ["con barra de evaluación"] : []),
          ...(estado.mensajes ? [] : ["sin mensajes de ayuda"])
        ].join(" · ");
        const rejilla = el("div", { class: "tiempos" });
        RITMOS.forEach(r => rejilla.append(el("button", { class: "tiempo" + (mismoRitmo(r, estado.ritmo) ? " ultimo" : ""), disabled: fallos960().length > 0, onclick: () => { estado.ritmo = r; empezar(); } },
          el("b", {}, r ? `${r.min}${r.inc ? "+" + r.inc : ""}` : "∞"),
          el("span", {}, r ? `${r.min} min${r.inc ? ` + ${r.inc} s por jugada` : ""}` : "Sin reloj"),
          el("small", {}, etiqueta(r)))));
        rejilla.append(el("button", { class: "tiempo otro", disabled: fallos960().length > 0, onclick: async () => { const r = await pedirRitmo(estado.ritmo); if (r) { estado.ritmo = r; empezar(); } } },
          el("b", {}, "…"), el("span", {}, "Otro tiempo"), el("small", {}, "Personalizado")));
        cuerpo.append(
          el("div", { class: "jugar-sencillo" },
            el("h2", {}, "Elige el tiempo y empieza a jugar"),
            el("p", { class: "nota" }, (App.conNombres() ? "Partida libre: no cuenta para el ranking. Se" : "La partida se") + " guarda si llega a 5 movimientos por participante o si se termina."),
            selectorModalidad(),
            rejilla,
            el("p", { class: "nota resumen-config" }, resumen),
            el("div", { class: "fila acciones-jugar" },
              el("button", { class: "btn", onclick: () => { estado.avanzado = true; pintar(); } }, "⚙ Configurar la partida"),
              el("button", { class: "btn", onclick: () => sortearLibre(estado) }, "🎲 Sortear quién lleva blancas"),
              !App.conNombres() ? null : el("button", { class: "btn prim", onclick: async () => {
                if (await UI.pedirPIN("Partida para el ranking")) { estado.oficial = true; estado.avanzado = true; pintar(); }
              } }, "🔒 Partida para el ranking (docente)"))));
      };

      const pintarAvanzado = () => {
        cuerpo.innerHTML = "";
        const listo = (!estado.oficial || (estado.blancas && estado.negras)) && !fallos960().length;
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
          estado.oficial
            ? el("div", { class: "seccion sello-oficial" }, el("h2", {}, "Participantes · ✔ partida para el ranking"),
                el("p", { class: "nota" }, "Validada por el profesorado: el resultado contará para el ranking."),
                el("div", { class: "rejilla-2" }, selector("blancas"), selector("negras")),
                el("div", { class: "fila", style: "margin-top:12px" },
                  el("button", { class: "btn", onclick: () => { [estado.blancas, estado.negras] = [estado.negras, estado.blancas]; pintar(); } }, "⇄ Intercambiar colores"),
                  el("button", { class: "btn", onclick: () => {
                    if (Math.random() < 0.5) [estado.blancas, estado.negras] = [estado.negras, estado.blancas];
                    pintar(); UI.aviso(`Blancas: ${estado.blancas ? estado.blancas.nombre : "?"}`);
                  } }, "🎲 Sortear colores"),
                  el("button", { class: "btn", onclick: () => { estado.oficial = false; estado.blancas = estado.negras = null; pintar(); } }, "Pasar a partida libre")))
            : el("div", { class: "seccion" }, el("h2", {}, App.conNombres() ? "Participantes · partida libre" : "Participantes"),
                el("div", { class: "rejilla-2" },
                  el("div", { class: "jugador-sel lleno anonimo" }, el("img", { class: "ficha", alt: "", src: rutaPieza(estado.config.piezas, "wK") }), el("div", {}, el("b", {}, "Blancas"))),
                  el("div", { class: "jugador-sel lleno anonimo" }, el("img", { class: "ficha", alt: "", src: rutaPieza(estado.config.piezas, "bK") }), el("div", {}, el("b", {}, "Negras")))),
                el("p", { class: "nota" }, (App.conNombres() ? "Sin el profesorado no se escriben nombres: decidid quién lleva cada color o sorteadlo. La partida no cuenta para el ranking." : "Decidid quién lleva cada color o sorteadlo.") + " Se guarda si llega a 5 movimientos por participante o si se termina."),
                el("div", { class: "fila", style: "margin-top:12px" },
                  el("button", { class: "btn", onclick: () => sortearLibre(estado) }, "🎲 Sortear quién lleva blancas"),
                  !App.conNombres() ? null : el("button", { class: "btn prim", onclick: async () => {
                    if (await UI.pedirPIN("Partida para el ranking")) { estado.oficial = true; pintar(); }
                  } }, "🔒 Partida para el ranking (docente)"))),
          el("div", { class: "seccion" }, el("h2", {}, "Modalidad"), selectorModalidad()),
          el("div", { class: "seccion" }, el("h2", {}, "Ritmo de juego (minutos + segundos por jugada)"), ritmos),
          el("div", { class: "seccion" }, el("h2", {}, "Jugadas que se pueden deshacer (con permiso del rival)"), limites),
          estado.ritmo ? el("div", { class: "seccion" }, el("h2", {}, "Reloj"),
            el("div", { class: "chips" }, ...ESTILOS_RELOJ.map(([id, n]) => el("button", { class: "chip", "aria-pressed": String(estado.estiloReloj === id), onclick: () => { estado.estiloReloj = id; pintar(); } }, n))),
            el("div", { class: "chips", style: "margin-top:10px" },
              el("button", { class: "chip", "aria-pressed": String(estado.pulsar), onclick: () => { estado.pulsar = true; pintar(); } }, "Hay que pulsar el reloj tras mover"),
              el("button", { class: "chip", "aria-pressed": String(!estado.pulsar), onclick: () => { estado.pulsar = false; pintar(); } }, "El reloj cambia solo")),
            el("p", { class: "nota" }, estado.pulsar
              ? "Como en los torneos: después de mover, pulsa tu reloj. Mientras no lo pulses, tu tiempo sigue corriendo y tu rival no puede mover."
              : "Al hacer la jugada, el reloj pasa solo al rival.")) : null,
          el("div", { class: "seccion" }, el("h2", {}, "Dónde se coloca cada participante"),
            el("div", { class: "chips" }, ...DISPOSICIONES.map(([id, n]) => el("button", { class: "chip", "aria-pressed": String(estado.disposicion === id), onclick: () => { estado.disposicion = id; pintar(); } }, n))),
            el("p", { class: "nota" }, TEXTO_DISPOSICION[disposicionDe(estado)])),
          el("div", { class: "seccion" }, el("h2", {}, "Mensajes de ayuda"),
            el("div", { class: "chips" },
              el("button", { class: "chip", "aria-pressed": String(estado.mensajes), onclick: () => { estado.mensajes = true; pintar(); } }, "💡 Con mensajes"),
              el("button", { class: "chip", "aria-pressed": String(!estado.mensajes), onclick: () => { estado.mensajes = false; pintar(); } }, "Sin mensajes")),
            el("p", { class: "nota" }, estado.mensajes
              ? "Al intentar una jugada no permitida, se explica el motivo unos segundos sobre el nombre de quien juega."
              : "Las jugadas no permitidas no se hacen, pero no se explica el motivo.")),
          estado.oficial ? null : el("div", { class: "seccion" }, el("h2", {}, "Barra de evaluación"),
            el("div", { class: "chips" },
              el("button", { class: "chip", "aria-pressed": String(!estado.evaluacion), onclick: () => { estado.evaluacion = false; pintar(); } }, "Sin barra"),
              el("button", { class: "chip", "aria-pressed": String(estado.evaluacion), onclick: () => { estado.evaluacion = true; pintar(); } }, "📊 Mostrar quién va mejor")),
            el("p", { class: "nota" }, estado.evaluacion
              ? "Se ve durante la partida y da pistas a los dos bandos: si cambia de golpe, alguien ha fallado. Se puede ocultar con «📊 Evaluación»."
              : "La partida empieza sin la barra. Se puede mostrar cuando queráis con «📊 Evaluación».")),
          el("div", { class: "seccion" }, el("h2", {}, "Aspecto"),
            el("div", { class: "fila", style: "justify-content:space-between" }, Comp.resumenAspecto(estado.config),
              el("button", { class: "btn", onclick: async () => { const c = await Comp.editarAspecto(estado.config); if (c) { estado.config = c; pintar(); } } }, "Cambiar aspecto"))),
          el("div", { class: "fila", style: "justify-content:flex-end" },
            el("p", { class: "nota", style: "flex:1" }, App.conNombres() ? `La partida puntúa en el ranking si cada participante hace al menos ${Reglas.MIN_MOVIMIENTOS} movimientos.` : ""),
            el("button", { class: "btn", onclick: () => { estado.avanzado = false; if (!estado.oficial) pintar(); else { estado.oficial = false; estado.blancas = estado.negras = null; pintar(); } } }, "← Vista sencilla"),
            el("button", { class: "btn prim", style: "min-width:260px;min-height:70px;font-size:22px", disabled: !listo, onclick: empezar }, "▶ Empezar partida")));
      };

      const empezar = async () => {
        if (fallos960().length) return;
        await Store.guardarAjustes({ ultimoRitmo: estado.ritmo, ultimoLimite: estado.limite, ultimaConfig: estado.config, ultimaDisposicion: estado.disposicion, ultimoEstiloReloj: estado.estiloReloj, ultimoPulsar: estado.pulsar });
        App.ir("partida", { nueva: estado });
      };
      pintar();
    }
  };

  function explicar960() {
    return UI.modal({ titulo: "🎲 Ajedrez 960", contenido: `<ul class="reglas-960">
      <li><b>Las piezas de la primera fila se sortean</b>, iguales para los dos bandos: un alfil en cada color y el rey entre las dos torres. Hay 960 posiciones posibles. También podéis colocarlas a mano: tocad dos piezas para intercambiarlas.</li>
      <li><b>Se juega como siempre.</b> Los peones no cambian y se gana igual.</li>
      <li><b>Para enrocar, toca el rey y después la torre.</b> El rey y la torre acaban donde en el ajedrez clásico: rey en g y torre en f (corto), o rey en c y torre en d (largo).</li></ul>
      <p class="nota">También se llama «Fischer Random», porque lo propuso Bobby Fischer.</p>`, botones: [{ texto: "Entendido", valor: true, clase: "prim" }] });
  }

  /* Categoría según las Leyes del Ajedrez de la FIDE: se suma el tiempo inicial y 60 veces el incremento
     (es decir, el incremento en segundos cuenta como minutos). Hasta 10 min: relámpago; más de 10 y menos de 60: rápida;
     60 o más: estándar (clásica). */
  function categoriaFIDE(r) {
    if (!r) return "Sin reloj";
    const total = r.min + r.inc;
    return total <= 10 ? "Relámpago" : total < 60 ? "Rápida" : "Clásica";
  }

  /* Sorteo en partida libre: decide en qué lado de la pantalla juegan las blancas. */
  async function sortearLibre(estado) {
    estado.ladoBlancas = Math.random() < 0.5 ? "a" : "b";
    const disp = disposicionDe(estado);
    const lado = disp === "mesa"
      ? (estado.ladoBlancas === "a" ? "quien se sienta abajo (o a la izquierda)" : "quien se sienta arriba (o a la derecha)")
      : (estado.ladoBlancas === "a" ? "quien está a la IZQUIERDA" : "quien está a la DERECHA");
    Sonido.tocar("aviso");
    await UI.modal({ titulo: "🎲 Sorteo", contenido: `<p style="font-size:1.4em">Juega con <b>blancas</b> ${lado}.</p>` });
  }

  async function pedirRitmo(actual) {
    const min = el("input", { type: "number", min: 1, max: 180, value: actual ? actual.min : 10 });
    const inc = el("input", { type: "number", min: 0, max: 60, value: actual ? actual.inc : 0 });
    const cont = el("div", { class: "rejilla-2" },
      el("label", { class: "campo" }, el("span", {}, "Minutos por participante"), min),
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
  const nombreDe = c => App.nombre(S.reg, c === "w" ? "blancas" : "negras");

  /* Partida libre breve: con menos de 5 movimientos por participante no se guarda ni se puede continuar, salvo que haya finalizado */
  const MOVIMIENTOS_MINIMOS = 5;
  const esBreve = p => p.oficial === false && !p.torneoId && p.estado !== "terminada" && p.jugadas.length < MOVIMIENTOS_MINIMOS * 2;

  function crearRegistro(n) {
    const ms = n.ritmo ? n.ritmo.min * 60000 : null;
    const de960 = n.variante === "960" ? { variante: "960", posicion960: n.posicion960, fenInicial: Ajedrez960.fen(n.posicion960) } : {};
    return {
      ...de960,
      tipo: "partida", estado: "en_curso", dispositivo: Store.dispositivo(),   // pantalla en la que se inició
      oficial: !!n.oficial,
      blancas: n.oficial && n.blancas ? { id: n.blancas.id, nombre: n.blancas.nombre, grupo: n.blancas.grupo || "" } : { id: null, nombre: "Blancas", grupo: "" },
      negras: n.oficial && n.negras ? { id: n.negras.id, nombre: n.negras.nombre, grupo: n.negras.grupo || "" } : { id: null, nombre: "Negras", grupo: "" },
      inicio: new Date().toISOString(), fin: null,
      ritmo: n.ritmo, limiteDeshacer: n.limite, deshacerUsados: { w: 0, b: 0 },
      jugadas: [], deshechas: [], relojes: { w: ms, b: ms },
      resultado: null, causa: null, puntua: false,
      pantalla: Store.ajustes().nombrePantalla || "",
      mesa: App.mesa,
      torneoId: n.torneoId || null, ronda: n.ronda || null, torneoNombre: n.torneoNombre || null,
      config: Object.assign({}, n.config),
      evaluacion: !n.oficial && !n.torneoId && !!n.evaluacion,   // barra de evaluación: solo en partidas libres y si se activa
      mensajes: n.mensajes !== false,   // explicar por qué no se permite una jugada
      disposicion: n.disposicion || "lado", ladoBlancas: n.ladoBlancas || "a", clavePausa: null,
      estiloReloj: n.estiloReloj || "paneles", pulsar: !!n.pulsar && !!n.ritmo, pendiente: null
    };
  }

  App.pantallas.partida = {
    async montar(raiz, params) {
      let reg;
      if (params.registro) reg = params.registro;   // partida breve que pasa de dos tableros a uno
      else if (params.reanudar) reg = Store.obtener("partidas", params.reanudar);
      else reg = crearRegistro(params.nueva);
      if (!reg) { App.ir("inicio"); return; }
      if (params.reanudar && reg.estado !== "en_curso") {
        UI.aviso(reg.causa === "caducada" ? `Esta partida ya no se puede continuar: no se jugó en ${Store.ajustes().caducidadDias} días.` : "Esta partida ya ha terminado.", 4000);
        App.ir("continuar"); return;
      }
      const juego = Reglas.juegoDePartida(reg);
      reg.jugadas.forEach(j => juego.move({ from: j.de, to: j.a, promotion: j.promocion || undefined }));

      App.partidaAbierta = reg.id;   // no caduca mientras se juega
      S = { reg, juego, corriendo: false, pausada: !!params.reanudar && !params.seguir, ultimoTick: 0, intervalo: null, terminada: false, ocupado: false,
        pendiente: reg.pendiente || null };
      S.lado = S.pendiente || juego.turn();   // color cuyo reloj corre
      if (!reg.id) reg.id = Store.uuid();
      if (!params.reanudar && !esBreve(reg)) await Store.guardar("partidas", reg);
      App.partidaAbierta = reg.id;   // (una partida nueva recibe su identificador al guardarse)

      const comentarios = Store.ajustes().comentarios;
      const acciones = [
        reg.oficial === false && !reg.torneoId ? S.bEval = el("button", { class: "btn peq", "aria-pressed": String(!!reg.evaluacion), title: "Mostrar u ocultar la barra de evaluación", onclick: alternarEval }, "📊 Evaluación") : null,
        comentarios ? el("button", { class: "btn peq", onclick: comentar }, "💬 Comentar") : null,
        el("button", { class: "btn peq", onclick: cambiarAspecto }, "🎨 Aspecto"),
        el("button", { class: "btn peq", onclick: cambiarDisposicion }, "⇆ Disposición"),
        S.bLados = el("button", { class: "btn peq", onclick: cambiarLados }, "🔄 Cambiar lados"),
        el("button", { class: "btn peq", onclick: cambiarEstiloReloj }, "⏱ Reloj"),
        el("button", { class: "btn peq", onclick: pedirParada }, "⏸ Parar relojes")
      ];
      const { pantalla, cuerpo } = App.pantalla(raiz, (Reglas.es960(reg) ? "960 · " : "") + (!App.conNombres() ? "Partida" : reg.oficial === false ? "Partida libre (no cuenta para el ranking)" : `${reg.blancas.nombre} contra ${reg.negras.nombre}${reg.torneoNombre ? " · " + reg.torneoNombre : ""}`), { acciones });
      cuerpo.remove();
      const zona = el("div", { class: "zona-tablero", style: "position:relative" });
      S.juegoEl = el("div", { class: "juego" });
      pantalla.append(S.juegoEl);

      S.tablero = new Tablero(zona, {
        config: reg.config, interactivo: true,
        puedeMover: (sq, cod) => !S.terminada && !S.pausada && !S.ocupado && !S.pendiente && cod[0] === S.juego.turn(),
        destinos: sq => Reglas.destinos(S.juego, sq),
        alMover: (de, a) => jugar(de, a),
        alNoPermitido: explicarNoPermitida
      });
      if (!reg.jugadas.length) S.tablero.mostrarMarca(true);   // logo del tablero (si lo tiene) hasta tocar la primera pieza
      S.zona = zona;
      if (reg.evaluacion && reg.oficial === false) S.eval = new BarraEvaluacion(zona, S.tablero);
      S.tarjetas = { b: tarjetaJugador("b"), w: tarjetaJugador("w") };
      S.barra = barraAcciones();
      crearRelojLed();
      S.listaEl = el("div", { class: "jugadas" });
      colocarDisposicion();
      S.alRedimensionar = () => {
        if (!S || disposicionDe(S.reg) === "lado") return;
        const horiz = window.innerWidth >= window.innerHeight;
        if (horiz !== S.horizontal) colocarDisposicion(); else ajustarGiros();
      };
      window.addEventListener("resize", S.alRedimensionar);

      evaluar();
      await S.tablero.ponerPosicion(juego.fen(), { animar: false });
      const ult = reg.jugadas[reg.jugadas.length - 1];
      if (ult) S.tablero.marcarUltima(ult.de, ult.a);
      S.tablero.marcarJaque(Reglas.reyEnJaque(juego));
      S.intervalo = setInterval(tick, 100);
      if (S.pausada) mostrarPausa("Partida reanudada", "▶ Continuar");
      // Viene de la pantalla de dos tableros: la partida sigue tal cual, ahora a pantalla completa (sin pausa ni contraseña)
      if (params.seguir) { reg.mesa = null; guardar(); arrancarReloj(); UI.aviso("La partida continúa en un solo tablero"); }
      actualizar();
    },
    async antesDeSalir() {
      if (!S || S.terminada) return true;
      // Una partida breve no se podrá retomar: si está parada con contraseña, hace falta para descartarla
      if (esBreve(S.reg) && S.pausada && S.reg.clavePausa) { await intentarContinuar(); if (!S || S.pausada) return !S; }
      const estabaCorriendo = S.corriendo;
      pararReloj();
      if (esBreve(S.reg)) {
        const salir = await UI.modal({ titulo: "Salir de la partida", contenido: el("div", {},
          el("p", {}, `Esta partida lleva menos de ${MOVIMIENTOS_MINIMOS} movimientos por participante: si salís ahora, no se guarda y no se podrá continuar en otro momento.`)), botones: [
          { texto: "Seguir jugando", valor: false, clase: "prim" },
          { texto: "Salir sin guardarla", valor: true, clase: "borde-peligro" }] });
        if (!salir) { if (S && estabaCorriendo && !S.pausada) arrancarReloj(); return false; }
        await guardar();
        App.contarBreve();
        Servidor.alAbandonarBreve(S.reg);
        return true;
      }
      // Al salir se puede proteger la partida con una contraseña de 5 cifras (si no la tiene ya)
      const tieneClave = !!S.reg.clavePausa;
      const campo = el("input", { type: "password", inputmode: "numeric", autocomplete: "off", maxlength: 5, class: "pin", placeholder: "•••••" });
      const contenido = el("div", {},
        el("p", {}, "La partida queda guardada en pausa y se puede continuar más tarde desde «Continuar partida», en el menú de inicio."),
        el("p", { class: "nota" }, "Si no la vais a continuar, pulsad «✕ No continuarla»: se guarda como «sin terminar»" + (App.conNombres() ? " y no puntúa." : ".")),
        tieneClave
          ? el("p", { class: "nota" }, "🔒 Está protegida con contraseña: hará falta para continuarla. Solo el profesorado puede quitarla.")
          : el("div", {},
              el("p", { class: "nota" }, "Si queréis que nadie más la continúe, poned una contraseña de 5 cifras (opcional). Si se olvida, el profesorado puede quitarla."),
              el("label", { class: "campo" }, el("span", {}, "Contraseña (opcional, 5 cifras)"), campo)));
      const ok = await UI.modal({ titulo: "Salir de la partida", contenido, botones: [
        { texto: "Seguir jugando", valor: false },
        { texto: "✕ No continuarla", valor: "terminar", clase: "borde-peligro" },
        { texto: "Salir y guardarla", valor: true, clase: "prim", antes: () => {
          const v = campo.value.trim();
          if (!tieneClave && v && !/^\d{5}$/.test(v)) { UI.aviso("La contraseña debe tener exactamente 5 cifras"); return false; }
        } }] });
      if (!ok) { if (estabaCorriendo && !S.pausada) arrancarReloj(); return false; }
      // No continuarla: se da por terminada como «sin terminar» (no puntúa). Si está protegida, hace falta su contraseña o el profesor.
      if (ok === "terminar") {
        await guardar();
        if (S && (await App.dejarSinTerminar(S.reg))) { S.terminada = true; return true; }
        if (S && estabaCorriendo && !S.pausada) arrancarReloj();
        return false;
      }
      const v = campo.value.trim();
      if (!tieneClave && v) S.reg.clavePausa = UI.huella(S.reg.id + ":" + v);
      await guardar();
      if (!tieneClave && v) UI.aviso("Partida guardada con contraseña");
      return true;
    },
    // Para pasar de dos tableros a uno: descuenta el tiempo que ha corrido y guarda la partida tal como está
    async guardarAhora() { if (!S || S.terminada) return null; pararReloj(); await guardar(); return { id: S.reg.id, breve: esBreve(S.reg) ? S.reg : null }; },
    enMarcha: () => !!S && !S.terminada,
    desmontar() {
      if (S) { clearInterval(S.intervalo); clearTimeout(S.relojMensaje); window.removeEventListener("resize", S.alRedimensionar); if (S.eval) S.eval.destruir(); S.tablero.destruir(); }
      S = null;
      App.partidaAbierta = null;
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
    // El reloj LED es un único aparato: no tiene sentido con la pantalla tumbada (cada jugador lo vería de lado)
    S.conLed = conReloj() && S.reg.estiloReloj === "led" && !S.mesa;
    J.classList.toggle("reloj-led", S.conLed);
    if (disp === "lado") {
      S.R = 0; S.horizontal = null;
      S.tablero.setRotacion(0, false);
      [S.tarjetas.w.raiz, S.tarjetas.b.raiz].forEach(r => (r.style.transform = ""));
      if (S.conLed) ordenarLed("w");
      J.classList.add("lado");
      J.append(S.zona, el("div", { class: "lateral" }, S.conLed ? S.led.raiz : null, S.tarjetas.b.raiz, S.listaEl, S.tarjetas.w.raiz, S.barra.raiz));
      pintarRelojes();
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
    let centro = S.zona;
    if (S.conLed) {
      ordenarLed(horiz ? (a ? "w" : "b") : "w");
      centro = el("div", { class: "columna-central" }, S.zona, S.led.raiz);
    }
    J.append(primero, centro, primero === eW ? eB : eW);
    pintarRelojes();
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
    const nueva = await new Promise(res => { elegir = res; UI.modal({ titulo: "Dónde se coloca cada participante", contenido: cont, botones: [{ texto: "Cancelar", valor: null }] }).then(res); });
    if (!nueva || nueva === actual) return;
    S.reg.disposicion = nueva;
    Store.guardarAjustes({ ultimaDisposicion: S.reg.disposicion });
    colocarDisposicion();
    guardar();
  }
  async function cambiarEstiloReloj() {
    if (!conReloj()) { UI.aviso("Esta partida no tiene reloj"); return; }
    const cont = el("div", {});
    let elegir;
    const fila = (opciones, actual, clave) => el("div", { class: "chips", style: "margin-bottom:12px" }, ...opciones.map(([v, n]) =>
      el("button", { class: "chip", "aria-pressed": String(v === actual), onclick: () => { UI.modal.cerrarActual(); elegir([clave, v]); } }, n)));
    cont.append(fila(ESTILOS_RELOJ, S.reg.estiloReloj || "paneles", "estiloReloj"),
      fila([[true, "Hay que pulsar tras mover"], [false, "Cambia solo"]], !!S.reg.pulsar, "pulsar"));
    if (S.mesa) cont.append(el("p", { class: "nota" }, "Con la pantalla tumbada se usan siempre los pulsadores de cada extremo."));
    const r = await new Promise(res => { elegir = res; UI.modal({ titulo: "Reloj", contenido: cont, botones: [{ texto: "Cerrar", valor: null }] }).then(res); });
    if (!r) return;
    const [clave, valor] = r;
    if (clave === "pulsar" && !valor && S.pendiente) pulsarReloj(S.pendiente);   // si había una pulsación pendiente, se hace
    S.reg[clave] = valor;
    Store.guardarAjustes(clave === "pulsar" ? { ultimoPulsar: valor } : { ultimoEstiloReloj: valor });
    colocarDisposicion();
    actualizar();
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
    const bTablas = el("button", { class: "btn peq", onclick: () => ofrecerTablas(color) }, el("span", {}, "½ ", el("span", { class: "largo" }, "Ofrecer "), "tablas"));
    const bRendir = el("button", { class: "btn peq borde-peligro", onclick: () => rendirse(color) }, "🏳 Rendirse");
    const imgRey = el("img", { alt: "", src: rutaPieza(S.reg.config.piezas, color + "K") });
    const pulsa = el("div", { class: "pulsa" }, "👆 Toca aquí para pulsar tu reloj");
    // En el móvil (lado a lado) la tarjeta de quien espera se reduce a una línea; «⋯» muestra sus botones
    const mensaje = el("div", { class: "mensaje-jugada", role: "status" });
    const bMas = el("button", { class: "btn peq mas", title: "Deshacer, tablas o rendirse", onclick: () => r.classList.toggle("abierta") }, "⋯");
    const r = el("div", { class: "jugador" },
      el("div", { class: "nombre" }, imgRey, el("span", {}, App.nombre(S.reg, color === "w" ? "blancas" : "negras") + (App.grupo(S.reg, color === "w" ? "blancas" : "negras") ? ` · ${info.grupo}` : "")), bMas, mensaje),
      reloj, pulsa, capturas, el("div", { class: "botones" }, bDeshacer, bTablas, bRendir));
    // Con los pulsadores en cada extremo, la tarjeta entera es el pulsador del reloj
    r.addEventListener("click", ev => { if (!ev.target.closest("button") && !S.conLed) pulsarReloj(color); });
    return { raiz: r, reloj, capturas, mensaje, bDeshacer, bTablas, bRendir, imgRey };
  }

  /* Explicación breve de una jugada no permitida: tapa unos segundos el nombre de quien tocó la pieza
     (no el tablero, el reloj ni los botones) y se lee desde su lado. Desaparece al mover. */
  function explicarNoPermitida(de, a) {
    if (S.reg.mensajes === false || S.terminada || S.pausada || S.ocupado) return;
    const p = S.juego.get(de);
    if (!p || S.pendiente === p.color) return;   // a quien le falta pulsar el reloj ya se lo indica su panel
    const texto = S.pendiente ? "Espera: falta pulsar el reloj" : Reglas.motivoNoPermitida(S.juego, de, a);
    if (!texto) return;
    quitarMensaje();
    const m = S.tarjetas[p.color].mensaje;
    m.textContent = texto;
    m.classList.add("visible");
    S.relojMensaje = setTimeout(quitarMensaje, 3500);
  }
  function quitarMensaje() {
    if (!S) return;
    clearTimeout(S.relojMensaje);
    for (const c of ["w", "b"]) S.tarjetas[c].mensaje.classList.remove("visible");
  }

  /* Barra de acciones (solo en el móvil, lado a lado): deshacer, tablas y rendirse van al pie de la pantalla,
     lejos del pulsador del reloj, para no tocarlos sin querer. Se pregunta quién lo pide. */
  function barraAcciones() {
    const accion = (texto, clave, fn, pregunta) => el("button", { class: "btn" + (clave === "bRendir" ? " borde-peligro" : ""), onclick: async () => {
      const colores = ["w", "b"].filter(c => !S.tarjetas[c][clave].disabled);
      if (!colores.length) return;
      const nombre = c => (c === "w" ? "♔ " : "♚ ") + nombreDe(c);
      const color = colores.length === 1 && clave === "bDeshacer" ? colores[0] : await UI.modal({ titulo: "¿Quién lo pide?", contenido: `<p>${pregunta}</p>`,
        botones: [{ texto: "Cancelar", valor: null }, ...colores.map(c => ({ texto: nombre(c), valor: c, clase: "prim" }))] });
      if (color && S) fn(color);
    } }, texto);
    const b = {
      bDeshacer: accion("↶ Deshacer", "bDeshacer", pedirDeshacer, "¿Quién quiere deshacer su última jugada?"),
      bTablas: accion("½ Tablas", "bTablas", ofrecerTablas, "¿Quién ofrece tablas?"),
      bRendir: accion("🏳 Rendirse", "bRendir", rendirse, "¿Quién se rinde?")
    };
    return { raiz: el("div", { class: "barra-acciones" }, b.bDeshacer, b.bTablas, b.bRendir), ...b };
  }

  /* ---------- Reloj ---------- */
  const conReloj = () => !!S.reg.ritmo;
  function arrancarReloj() {
    if (!conReloj() || S.terminada || S.pausada || S.reg.jugadas.length === 0) return;   // el reloj empieza tras la primera jugada de blancas
    if (S.pendiente && S.reg.jugadas.length === 1) return;                            // … y, si hay que pulsar, cuando se pulsa
    S.corriendo = true; S.ultimoTick = performance.now();
  }
  function pararReloj() {
    if (S.corriendo) descontar();
    S.corriendo = false;
  }
  function descontar() {
    const ahora = performance.now();
    const c = S.lado;
    S.reg.relojes[c] -= ahora - S.ultimoTick;
    S.ultimoTick = ahora;
  }
  function tick() {
    if (!S) return;
    if (S.corriendo) {
      descontar();
      const c = S.lado;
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
    const corre = c => !S.terminada && S.lado === c && (S.corriendo || S.reg.jugadas.length === 0 || S.pendiente === c);
    for (const c of ["w", "b"]) {
      const t = S.tarjetas[c];
      const ms = S.reg.relojes[c];
      const texto = conReloj() ? UI.reloj(ms) : "—";
      const poco = conReloj() && ms < 20000 && S.lado === c && !S.terminada;
      t.reloj.textContent = texto;
      t.reloj.classList.toggle("poco", poco);
      if (S.led) {
        const v = S.led.v[c];
        v.t.textContent = texto;
        v.w.classList.toggle("activa", corre(c));
        v.w.classList.toggle("poco", poco);
        const n = S.reg.jugadas.filter((j, i) => colorDeJugada(i) === c).length;
        v.sub.textContent = `${c === "w" ? "Blancas" : "Negras"} · ${nombreDe(c)} · ${n} mov.`;
        S.led.p[c].classList.toggle("encendido", S.reg.pulsar ? S.pendiente === c : false);
        S.led.p[c].classList.toggle("espera", !S.reg.pulsar || S.pendiente !== c);
      }
    }
    if (S.led) S.led.pausa.textContent = S.pausada ? "▶" : "⏸";
  }

  /* Reloj LED (boceto C): un único aparato con dos ventanas, dos pulsadores y el botón de parar. */
  function crearRelojLed() {
    const ventana = () => { const t = el("div", { class: "t" }), sub = el("div", { class: "sub" }); return { w: el("div", { class: "ventana" }, t, sub), t, sub }; };
    const pulsador = c => el("button", { class: "pulsador", "aria-label": "Pulsador de " + (c === "w" ? "blancas" : "negras"), onclick: () => pulsarReloj(c) }, "PULSA");
    S.led = { raiz: el("div", { class: "reloj-led" }), v: { w: ventana(), b: ventana() }, p: { w: pulsador("w"), b: pulsador("b") },
      pausa: el("button", { class: "pausa-reloj", title: "Parar o continuar los dos relojes", onclick: pedirParada }, "⏸") };
  }
  /* Coloca la ventana y el pulsador de cada jugador en su lado (izq = color del jugador de la izquierda). */
  function ordenarLed(izq) {
    const der = izq === "w" ? "b" : "w";
    const L = S.led;
    L.raiz.innerHTML = "";
    L.raiz.append(L.p[izq], el("div", { class: "cuerpo" }, L.v[izq].w, L.pausa, L.v[der].w), L.p[der]);
  }

  /* Pulsar el reloj: termina el turno de quien acaba de mover. */
  function pulsarReloj(color) {
    if (!S || S.terminada || S.ocupado || !conReloj()) return;
    const nombre = nombreDe(color);
    if (S.pausada) { UI.aviso("Los relojes están parados: pulsa «Continuar»"); return; }
    if (S.pendiente !== color) {
      if (S.reg.pulsar && S.juego.turn() === color) { Sonido.tocar("error"); UI.aviso(`${nombre}: primero haz tu jugada y después pulsa`); }
      return;
    }
    if (S.corriendo) descontar();
    const j = S.reg.jugadas[S.reg.jugadas.length - 1];
    if (S.reg.jugadas.length > 1) S.reg.relojes[color] += S.reg.ritmo.inc * 1000;
    j.tiempo = S.reg.relojes[color];
    S.pendiente = null;
    S.lado = S.juego.turn();
    S.ultimoTick = performance.now();
    Sonido.tocar("reloj");
    if (!S.corriendo) arrancarReloj();
    actualizar();
    guardar();
  }

  /* ---------- Jugadas ---------- */
  async function jugar(de, a) {
    if (S.ocupado || S.terminada) return;
    S.ocupado = true;
    quitarMensaje();
    const promocion = await Comp.promocionDe(S.juego, de, a, S.reg.config.piezas, giroPara);
    if (!S) return;
    S.ocupado = false;
    if (promocion === null) { S.tablero.recolocar(); return; }
    if (S.corriendo) descontar();   // descuenta el tiempo de quien mueve antes de cambiar el turno
    let m;
    try { m = S.juego.move({ from: de, to: a, promotion: promocion }); }
    catch (e) { S.tablero.recolocar(); Sonido.tocar("error"); return; }
    const color = m.color;
    const primera = S.reg.jugadas.length === 0;
    const hayQuePulsar = S.reg.pulsar && conReloj();
    if (conReloj() && !primera && !hayQuePulsar) S.reg.relojes[color] += S.reg.ritmo.inc * 1000;
    S.reg.jugadas.push({ san: m.san, de: m.from, a: m.to, promocion: m.promotion || null, tiempo: hayQuePulsar ? null : S.reg.relojes[color], momento: new Date().toISOString() });
    if (hayQuePulsar) S.pendiente = color;        // su reloj sigue corriendo hasta que pulse
    else { S.lado = S.juego.turn(); if (primera) arrancarReloj(); }
    S.ultimoTick = performance.now();

    const final = Reglas.finalAutomatico(S.juego);
    const jaque = Reglas.reyEnJaque(S.juego);
    S.tablero.marcarUltima(m.from, m.to);
    S.tablero.marcarJaque(jaque);
    evaluar();
    const anim = S.tablero.ponerPosicion(S.juego.fen(), { pista: { de: m.from, a: m.to } });
    if (jaque && !final) Sonido.tocar("jaque");
    actualizar();
    guardar();
    if (final) { await anim; terminar(final.resultado, final.causa); }
  }

  function actualizar() {
    // «En foco»: quien tiene que actuar (pulsar su reloj tras mover, o mover). En el móvil va primero y en grande.
    const foco = S.terminada ? null : S.pendiente || S.juego.turn();
    for (const c of ["w", "b"]) {
      const t = S.tarjetas[c];
      t.raiz.classList.toggle("en-foco", foco === c);
      t.raiz.classList.toggle("en-espera", !!foco && foco !== c);
      if (foco === c) t.raiz.classList.remove("abierta");
      t.raiz.classList.toggle("turno", S.lado === c && !S.terminada);
      t.raiz.classList.toggle("debe-pulsar", S.pendiente === c && !S.terminada);
      t.raiz.classList.toggle("pulsable", !!S.reg.pulsar && conReloj() && !S.conLed && !S.terminada);
      const usados = S.reg.deshacerUsados[c];
      const lim = S.reg.limiteDeshacer;
      const quedan = lim === null ? "∞" : Math.max(0, lim - usados);
      const hizoJugada = S.reg.jugadas.some((j, i) => colorDeJugada(i) === c);
      t.bDeshacer.replaceChildren(el("span", {}, "↶ ", el("span", { class: "largo" }, "Deshacer "), `(${quedan})`));
      t.bDeshacer.disabled = S.terminada || lim === 0 || (lim !== null && usados >= lim) || !hizoJugada || (S.pendiente && S.pendiente !== c);
      t.bTablas.disabled = S.terminada || S.reg.jugadas.length < 2;
      t.bRendir.disabled = S.terminada;
      t.imgRey.src = rutaPieza(S.reg.config.piezas, c + "K");
    }
    for (const k of ["bDeshacer", "bTablas", "bRendir"]) S.barra[k].disabled = S.tarjetas.w[k].disabled && S.tarjetas.b[k].disabled;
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
    const r = await UI.modal({ titulo, rotar: giroPara(color === "w" ? "b" : "w"), contenido: `<p>${texto}</p><p><b>${esc(nombreDe(color === "w" ? "b" : "w"))}</b>, ¿aceptas?</p>`, cerrable: false, botones: [
      { texto: "No acepto", valor: false, clase: "borde-peligro" },
      { texto: "Acepto", valor: true, clase: "prim" }
    ] });
    S.ocupado = false;
    if (estabaCorriendo && !S.terminada) arrancarReloj();
    return r;
  }

  async function pedirDeshacer(color) {
    if (S.pausada) { UI.aviso("La partida está parada: primero hay que continuarla"); return; }
    if (S.terminada || S.ocupado) return;
    if (S.pendiente && S.pendiente !== color) { UI.aviso("Espera a que tu rival pulse su reloj"); return; }
    const medias = S.juego.turn() === color ? 2 : 1;   // si ya movió el rival, se deshacen las dos últimas
    if (S.reg.jugadas.length < medias) return;
    const texto = medias === 1
      ? `<b>${esc(nombreDe(color))}</b> pide deshacer su última jugada.`
      : `<b>${esc(nombreDe(color))}</b> pide deshacer su última jugada. También se deshará tu respuesta.`;
    const ok = await preguntarRival(color, "Petición para deshacer", texto);
    if (!ok) { UI.aviso("Petición rechazada"); return; }
    pararReloj();
    const quitadas = [];
    for (let i = 0; i < medias; i++) { S.juego.undo(); quitadas.push(S.reg.jugadas.pop()); }
    S.reg.deshechas.push({ por: color, jugadas: quitadas.reverse().map(j => j.san), momento: new Date().toISOString(), enJugada: S.reg.jugadas.length });
    S.reg.deshacerUsados[color]++;
    S.pendiente = null;
    S.lado = S.juego.turn();
    const ult = S.reg.jugadas[S.reg.jugadas.length - 1];
    S.tablero.marcarUltima(ult ? ult.de : null, ult ? ult.a : null);
    S.tablero.marcarJaque(Reglas.reyEnJaque(S.juego));
    evaluar();
    const primeraQuitada = quitadas[quitadas.length - 1];
    S.tablero.ponerPosicion(S.juego.fen(), { pista: { de: primeraQuitada.a, a: primeraQuitada.de } });
    if (S.reg.jugadas.length > 0) arrancarReloj();
    actualizar();
    guardar();
    UI.aviso("Jugada deshecha");
  }

  async function ofrecerTablas(color) {
    if (S.pausada) { UI.aviso("La partida está parada: primero hay que continuarla"); return; }
    if (S.terminada || S.ocupado) return;
    const ok = await preguntarRival(color, "Oferta de tablas", `<b>${esc(nombreDe(color))}</b> ofrece tablas.`);
    if (ok) terminar("1/2-1/2", "acuerdo");
    else UI.aviso("Tablas rechazadas: la partida sigue");
  }

  async function rendirse(color) {
    if (S.pausada) { UI.aviso("La partida está parada: primero hay que continuarla"); return; }
    if (S.terminada || S.ocupado) return;
    const estabaCorriendo = S.corriendo;
    pararReloj();
    S.ocupado = true;
    const ok = await UI.confirmar("Rendirse", `<b>${esc(nombreDe(color))}</b>, ¿seguro que quieres rendirte?`, "Me rindo", "Seguir jugando", giroPara(color));
    S.ocupado = false;
    if (ok) terminar(color === "w" ? "0-1" : "1-0", "rendicion");
    else if (estabaCorriendo) arrancarReloj();
  }

  /* ---------- Pausa, aspecto, comentarios ---------- */
  function mostrarPausa(texto, boton) {
    quitarPausa();
    S.capaPausa = el("div", { class: "pausa-capa" }, el("div", { class: "caja-pausa" }, el("div", {}, "⏸ " + texto),
      el("button", { class: "btn prim", onclick: intentarContinuar }, S.reg.clavePausa ? "🔒 " + boton.replace("▶ ", "") : boton)));
    S.zona.append(S.capaPausa);
  }
  /* Parar los dos relojes, opcionalmente con una contraseña de 5 cifras que hará falta para continuar. */
  async function pedirParada() {
    if (!S || S.terminada) return;
    if (S.pausada) return intentarContinuar();
    if (S.reg.clavePausa) { pausar(true, "Partida parada (protegida con contraseña)"); return; }
    const estaba = S.corriendo;
    pararReloj();
    const campo = el("input", { type: "password", inputmode: "numeric", autocomplete: "off", maxlength: 5, class: "pin", placeholder: "•••••" });
    const r = await UI.modal({ titulo: "Parar los relojes", contenido: el("div", {},
      el("p", {}, "Los dos relojes se paran y nadie puede mover hasta continuar."),
      el("p", { class: "nota" }, (esBreve(S.reg) ? "Podéis proteger la partida mientras está parada" : "Si la partida se deja para otro momento, podéis protegerla") + " con una contraseña de 5 cifras: hará falta para continuarla. Si se olvida, el profesorado puede quitarla."),
      el("label", { class: "campo" }, el("span", {}, "Contraseña (opcional, 5 cifras)"), campo)),
      botones: [{ texto: "Cancelar", valor: null }, { texto: "Parar", clase: "prim", valor: () => campo.value.trim(), antes: () => {
        const v = campo.value.trim();
        if (v && !/^\d{5}$/.test(v)) { UI.aviso("La contraseña debe tener exactamente 5 cifras"); return false; }
      } }] });
    if (r === null || !S) { if (S && estaba) arrancarReloj(); return; }
    S.reg.clavePausa = r ? UI.huella(S.reg.id + ":" + r) : null;
    pausar(true, r ? "Partida parada con contraseña" : "Relojes parados");
  }
  async function intentarContinuar() {
    if (!S) return;
    if (!S.reg.clavePausa) return pausar(false);
    const campo = el("input", { type: "password", inputmode: "numeric", autocomplete: "off", maxlength: 5, class: "pin", placeholder: "•••••" });
    const r = await UI.modal({ titulo: "Continuar la partida", contenido: el("div", {}, el("p", {}, "Esta partida está protegida. Introduce la contraseña de 5 cifras."), campo),
      botones: [{ texto: "Cancelar", valor: null }, { texto: "La ha olvidado (docente)", valor: "profesor" },
        { texto: "Continuar", clase: "prim", valor: () => campo.value.trim(), antes: () => {
          if (UI.huella(S.reg.id + ":" + campo.value.trim()) === S.reg.clavePausa) return true;
          Sonido.tocar("error"); UI.aviso("Contraseña incorrecta"); campo.value = ""; campo.focus(); return false;
        } }] });
    if (r === null || !S) return;
    if (r === "profesor") {
      if (await UI.pedirPIN("Quitar la contraseña de la partida")) { S.reg.clavePausa = null; UI.aviso("Contraseña quitada"); pausar(false); }
      return;
    }
    if (UI.huella(S.reg.id + ":" + r) === S.reg.clavePausa) pausar(false);   // la contraseña se mantiene durante toda la partida
    else { Sonido.tocar("error"); UI.aviso("Contraseña incorrecta"); }
  }
  function quitarPausa() { if (S.capaPausa) { S.capaPausa.remove(); S.capaPausa = null; } }
  function pausar(si, texto = "Partida en pausa") {
    if (S.terminada) return;
    if (si) { pararReloj(); S.pausada = true; mostrarPausa(texto === "Partida en pausa" ? "Relojes parados" : texto, "▶ Continuar"); guardar(); }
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
    S.reg.pendiente = S.pendiente;
    // Si se deshacen jugadas y vuelve a ser breve, deja de estar guardada
    if (esBreve(S.reg)) return Store.obtener("partidas", S.reg.id) ? Store.borrar("partidas", S.reg.id) : Promise.resolve();
    return Store.guardar("partidas", S.reg);
  }

  /* Mostrar u ocultar la barra durante una partida libre (se recuerda al continuarla y en la revancha) */
  function alternarEval() {
    S.reg.evaluacion = !S.reg.evaluacion;
    if (S.eval) { S.eval.destruir(); S.eval = null; }
    else { S.eval = new BarraEvaluacion(S.zona, S.tablero); evaluar(); }
    S.bEval.setAttribute("aria-pressed", String(S.reg.evaluacion));
    if (S.terminada) Store.guardar("partidas", S.reg); else guardar();
  }
  function evaluar() { if (S && S.eval) S.eval.poner(S.juego.fen(), { de960: Reglas.es960(S.reg), resultado: S.terminada ? S.reg.resultado : null }); }

  /* ---------- Final ---------- */
  async function terminar(resultado, causa) {
    if (S.terminada) return;
    pararReloj();
    S.terminada = true;
    S.pendiente = null;
    quitarPausa();
    const reg = S.reg;
    reg.estado = "terminada";
    reg.resultado = resultado;
    reg.causa = causa;
    evaluar();
    reg.fin = new Date().toISOString();
    // Solo puntúan las partidas validadas por el profesorado (y las de torneo)
    reg.puntua = reg.oficial !== false && (!!reg.torneoId || Reglas.cumpleMinimo(reg.jugadas.length));
    reg.clavePausa = null;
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

  /* Valoración de la experiencia (1 a 5 estrellas), una por jugador. Se guarda al tocar las estrellas. */
  function valoracion(reg) {
    const caja = el("div", { class: "valoracion" }, el("h3", {}, "¿Qué os ha parecido jugar aquí?"),
      el("p", { class: "nota" }, "Cada participante puede valorar la experiencia de 1 a 5 estrellas (es opcional)."));
    for (const [color, info] of [["w", reg.blancas], ["b", reg.negras]]) {
      const id = `${reg.id}-${color}`;
      const previa = Store.obtener("valoraciones", id);
      let valor = previa ? previa.estrellas : 0;
      const gracias = el("span", { class: "gracias" }, valor ? "¡Gracias!" : "");
      const estrellas = el("div", { class: "estrellas", role: "radiogroup", "aria-label": `Valoración de ${App.nombre(reg, color === "w" ? "blancas" : "negras")}` });
      const pintar = () => [...estrellas.children].forEach((b, i) => { b.classList.toggle("llena", i < valor); b.setAttribute("aria-checked", String(i + 1 === valor)); });
      for (let n = 1; n <= 5; n++) estrellas.append(el("button", { class: "estrella", role: "radio", "aria-label": `${n} estrella${n > 1 ? "s" : ""}`, onclick: async () => {
        valor = n; pintar();
        await Store.guardar("valoraciones", { id, partidaId: reg.id, color, jugadorId: App.conNombres() && info.id || null, nombre: App.nombre(reg, color === "w" ? "blancas" : "negras"), grupo: App.conNombres() && info.grupo || "",
          estrellas: n, fecha: new Date().toISOString(), pantalla: Store.ajustes().nombrePantalla || "" });
        Sonido.tocar("poner");
        gracias.textContent = "¡Gracias!";
      } }, "★"));
      pintar();
      caja.append(el("div", { class: "fila-valoracion" }, el("b", {}, App.nombre(reg, color === "w" ? "blancas" : "negras")), estrellas, gracias));
    }
    return caja;
  }

  async function mostrarResultado(reg) {
    const pts = App.conNombres() && Reglas.puntosPartida(reg);
    const ganador = reg.resultado === "1-0" ? App.nombre(reg, "blancas") : reg.resultado === "0-1" ? App.nombre(reg, "negras") : null;
    let html = `<p style="font-size:26px;font-weight:800">${ganador ? `🏆 Gana${App.conNombres() ? "" : "n"} ${esc(App.conNombres() ? ganador : ganador.toLowerCase())}` : "🤝 Tablas"}</p>
      <p>Motivo: ${esc(Reglas.CAUSAS[reg.causa] || reg.causa)}.</p>`;
    if (pts) html += `<p>Puntos para el ranking: <b>${esc(reg.blancas.nombre)} +${pts.w}</b> · <b>${esc(reg.negras.nombre)} +${pts.b}</b>.</p>`;
    else if (!App.conNombres()) ;
    else if (reg.oficial === false) html += `<p class="etiqueta" style="font-size:16px">Partida libre: queda guardada, pero no cuenta para el ranking.</p>`;
    else html += `<p class="etiqueta aviso" style="font-size:16px">No puntúa: hacen falta al menos ${Reglas.MIN_MOVIMIENTOS} movimientos de cada participante.</p>`;
    html += `<p class="nota">Empezó: ${UI.fecha(reg.inicio)} · terminó: ${UI.fecha(reg.fin)} · duración: ${UI.duracion(reg.inicio, reg.fin)}</p>`;
    const cont = el("div", { html });
    cont.append(valoracion(reg));
    const r = await UI.modal({ titulo: "Fin de la partida", contenido: cont, clase: "fin-partida", cerrable: false, botones: [
      { texto: "Ver la partida", valor: "ver" },
      reg.torneoId ? null : { texto: "Revancha", valor: "revancha" },
      { texto: reg.torneoId ? "Volver al torneo" : "Inicio", valor: "inicio", clase: "prim" }
    ].filter(Boolean) });
    if (r === "ver") App.ir("visor", { id: reg.id, volver: "inicio" });
    else if (r === "revancha") {
      const jug = id => Store.obtener("jugadores", id);
      let oficial = false;
      if (reg.oficial && App.conNombres()) oficial = await UI.pedirPIN("Revancha para el ranking (si se cancela, será una partida libre)");
      App.ir("partida", { nueva: { oficial, blancas: oficial ? jug(reg.negras.id) || reg.negras : null, negras: oficial ? jug(reg.blancas.id) || reg.blancas : null,
        ladoBlancas: reg.ladoBlancas === "b" ? "a" : "b",
        variante: reg.variante, posicion960: Reglas.es960(reg) ? Ajedrez960.sortear(reg.posicion960) : undefined,   // misma modalidad, otra posición
        evaluacion: reg.evaluacion, mensajes: reg.mensajes, ritmo: reg.ritmo, limite: reg.limiteDeshacer, config: reg.config, disposicion: reg.disposicion, estiloReloj: reg.estiloReloj, pulsar: reg.pulsar } });
    } else if (reg.torneoId) App.ir("torneo", { id: reg.torneoId });
    else App.ir("inicio");
  }
})();
