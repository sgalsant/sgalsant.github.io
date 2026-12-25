/* Presentación: pantalla de bienvenida al abrir la aplicación. Invita a jugar y explica brevemente.
   Al tocar en cualquier sitio se pasa al inicio. */
(function () {
  const { el } = UI;
  let P = null;
  // El tablero animado reproduce, en bucle y en orden aleatorio, las partidas históricas (js/historicas.js)
  const MAX_MOVIMIENTOS = 20;

  App.pantallas.presentacion = {
    montar(raiz) {
      const aj = Store.ajustes();
      const config = Object.assign({}, CONFIG_INICIAL, aj.ultimaConfig, { animacion: "divertido", sonido: false, velocidad: 0.9 });
      const fondo = el("div", { class: "pres-fondo", "aria-hidden": "true" });
      const piezas = ["wK", "bQ", "wN", "bR", "wB", "bP", "wQ", "bN", "wR", "bB", "wP", "bK"];
      piezas.forEach((c, i) => fondo.append(el("img", { alt: "", src: rutaPieza(config.piezas, c),
        style: `left:${(i * 83) % 100}%;top:${(i * 37 + 11) % 90}%;animation-delay:${-i * 1.7}s;animation-duration:${14 + (i % 5) * 3}s;` +
          `width:calc(${70 + (i % 4) * 30} * var(--u))` })));
      const zona = el("div", { class: "pres-tablero" });
      const jugadas = Store.todos("partidas").filter(p => p.estado === "terminada").length;
      const cont = el("div", { class: "presentacion", role: "button", tabindex: "0", "aria-label": "Toca para empezar" },
        fondo,
        el("div", { class: "pres-contenido" },
          el("div", { class: "pres-texto" },
            el("div", { class: "pres-centro" }, "♞ Ajedrez en el aula"),
            el("h1", {}, "¿Echamos una partida?"),
            el("p", { class: "pres-sub" }, App.conNombres() ? "Juega, aprende y sube en el ranking del IES Ana Luisa Benítez." : "Juega y aprende en las pantallas del IES Ana Luisa Benítez."),
            el("ul", { class: "pres-puntos" },
              el("li", {}, el("span", {}, "♞"), el("div", {}, el("b", {}, "Reta a tu rival"), " en esta pantalla: elige el tiempo y… ¡a jugar!")),
              !App.conNombres() ? el("li", {}, el("span", {}, "🧩"), el("div", {}, el("b", {}, "Resuelve problemas"), " en solitario o en un duelo con otra persona."))
                : el("li", {}, el("span", {}, "🏆"), el("div", {}, el("b", {}, "Entra en el ranking"), ": las partidas que valida el profesorado suman puntos.")),
              el("li", {}, el("span", {}, "✎"), el("div", {}, el("b", {}, "Aprende y explica"), " jugadas moviendo las piezas, con flechas y comentarios."))),
            jugadas ? el("p", { class: "pres-dato" }, `Ya se han jugado ${jugadas} ${jugadas === 1 ? "partida" : "partidas"} en esta pantalla.`) : null),
          el("div", { class: "pres-columna-tablero" }, zona, el("div", { class: "pres-nombre", "aria-live": "polite" }))),
        el("div", { class: "pres-llamada" }, el("span", {}, "👆"), " Toca la pantalla para empezar"));
      raiz.append(cont);
      P = { tablero: new Tablero(zona, { config }), vivo: true, tiempo: UI.temporizadores(), nombre: cont.querySelector(".pres-nombre"), ultima: -1 };
      // En pantallas en vertical el tablero va debajo de los textos: se ajusta al hueco que queda hasta el botón
      // «Toca la pantalla para empezar», para que se vea entero aunque haya más o menos texto.
      const llamada = cont.querySelector(".pres-llamada");
      // Si no cabe con un tamaño razonable, se ocultan textos secundarios por orden (el dato, la frase, la lista).
      const secundarios = [".pres-dato", ".pres-sub", ".pres-puntos"].map(q => cont.querySelector(q)).filter(Boolean);
      P.ajustar = () => {
        if (!P) return;
        zona.style.width = "";
        secundarios.forEach(e => (e.style.display = ""));
        if (getComputedStyle(cont.querySelector(".pres-contenido")).gridTemplateColumns.split(" ").length > 1) return;   // en horizontal, como siempre
        // medidas sin la animación de entrada del tablero (la columna no se transforma; offsetWidth no incluye transformaciones)
        const natural = Math.min(zona.offsetWidth, window.innerWidth * 0.86);
        const hueco = () => llamada.getBoundingClientRect().top - zona.parentNode.getBoundingClientRect().top - 18;
        const minimo = Math.min(natural, window.innerWidth * 0.55);
        for (const e of secundarios) { if (hueco() >= minimo) break; e.style.display = "none"; }
        zona.style.width = Math.round(Math.max(140, Math.min(hueco(), natural))) + "px";
      };
      window.addEventListener("resize", P.ajustar);
      requestAnimationFrame(P.ajustar);
      const salir = ev => { ev.preventDefault(); App.ir("inicio"); };
      setTimeout(() => {
        if (!P) return;
        // "click" y no "pointerdown": si se cambia de pantalla al apoyar el dedo, el "click" posterior
        // cae sobre el menú recién montado y abre la casilla que haya debajo (normalmente «Jugar»).
        cont.addEventListener("click", salir);
        cont.addEventListener("keydown", salir);
        cont.focus();
      }, 350);
      animar();
    },
    desmontar() {
      if (!P) return;
      P.vivo = false;
      window.removeEventListener("resize", P.ajustar);
      P.tiempo.terminar();
      P.tablero.destruir();
      P = null;
    },
    alInactividad() {}   // es una pantalla de reposo
  };

  const esperar = ms => (P ? P.tiempo.esperar(ms) : new Promise(() => {}));

  // Siguiente partida al azar, sin repetir la que se acaba de ver
  function elegir() {
    const n = HISTORICAS.length;
    let k = Math.floor(Math.random() * n);
    if (n > 1 && k === P.ultima) k = (k + 1 + Math.floor(Math.random() * (n - 1))) % n;
    P.ultima = k;
    return HISTORICAS[k];
  }

  function mostrarNombre(h) {
    const quien = [h.blancas, h.negras].filter(Boolean).join(" – ");
    const donde = [h.lugar, h.anio].filter(Boolean).join(", ");
    P.nombre.textContent = "";
    P.nombre.classList.remove("error");
    P.nombre.append(el("b", {}, h.titulo));
    if (quien || donde) P.nombre.append(el("span", {}, [quien, donde].filter(Boolean).join(" · ")));
    P.nombre.classList.add("visible");
  }

  async function animar() {
    let fallos = 0;
    while (P && P.vivo) {
      try { await reproducirUna(); fallos = 0; }
      catch (e) {
        // No dejar el tablero vacío sin explicación: se muestra el error y se intenta con otra partida
        window.anotarError && anotarError("Bienvenida: " + (e && (e.stack || e.message) || e));
        if (P) { P.nombre.textContent = "No se ha podido reproducir la partida: " + (e && e.message || e); P.nombre.classList.add("visible", "error"); }
        if (++fallos >= 3 || !P) return;
        await esperar(4000);
      }
    }
  }
  async function reproducirUna() {
    {
      const h = elegir();
      P.nombre.classList.remove("visible");
      const juego = new Reglas.Chess();
      // Se reproducen, como mucho, los 20 últimos movimientos (contando blancas y negras): se empieza en la posición anterior
      const todas = h.jugadas.split(" ");
      const desde = Math.max(0, todas.length - MAX_MOVIMIENTOS);
      todas.slice(0, desde).forEach(san => juego.move(san));
      P.tablero.limpiarEfectos();
      await P.tablero.ponerPosicion(juego.fen(), { animar: false, sonido: false });
      P.tablero.marcarUltima(null, null);
      P.tablero.marcarJaque(null);
      await esperar(1200);
      for (const san of todas.slice(desde)) {
        if (!P || !P.vivo) return;
        const m = juego.move(san);
        P.tablero.marcarUltima(m.from, m.to);
        P.tablero.marcarJaque(Reglas.reyEnJaque(juego));
        await P.tablero.ponerPosicion(juego.fen(), { pista: { de: m.from, a: m.to }, sonido: false });
        if (!P || !P.vivo) return;
        if (juego.isCheckmate()) {
          await P.tablero.efectoMate(Reglas.casillaRey(juego, juego.turn()));
          await esperar(1800);                     // primero se ve el «¡Jaque mate!»…
          if (P) P.tablero.limpiarEfectos();       // …y se quita antes de mostrar el nombre
          break;
        }
        await esperar(m.captured || juego.inCheck() ? 1300 : 900);
      }
      if (!P || !P.vivo) return;
      // Al terminar, su nombre durante tres segundos y, después, otra
      mostrarNombre(h);
      await esperar(3000);
    }
  }
})();
