/* Presentación: pantalla de bienvenida al abrir la aplicación. Invita a jugar y explica brevemente.
   Al tocar en cualquier sitio se pasa al inicio. */
(function () {
  const { el } = UI;
  let P = null;
  // Partida corta para el tablero animado (mate del pastor)
  const JUGADAS = "e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#".split(" ");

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
            el("p", { class: "pres-sub" }, "Juega, aprende y sube en el ranking del IES Ana Luisa Benítez."),
            el("ul", { class: "pres-puntos" },
              el("li", {}, el("span", {}, "♞"), el("div", {}, el("b", {}, "Juega con un compañero"), " en esta pantalla: elige el tiempo y a jugar.")),
              el("li", {}, el("span", {}, "🏆"), el("div", {}, el("b", {}, "Entra en el ranking"), ": las partidas que valida tu profe suman puntos.")),
              el("li", {}, el("span", {}, "✎"), el("div", {}, el("b", {}, "Aprende y explica"), " jugadas moviendo las piezas, con flechas y comentarios."))),
            jugadas ? el("p", { class: "pres-dato" }, `Ya se han jugado ${jugadas} ${jugadas === 1 ? "partida" : "partidas"} en esta pantalla.`) : null),
          zona),
        el("div", { class: "pres-llamada" }, el("span", {}, "👆"), " Toca la pantalla para empezar"));
      raiz.append(cont);
      P = { tablero: new Tablero(zona, { config }), vivo: true, temporizadores: [] };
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
      P.temporizadores.forEach(clearTimeout);
      P.tablero.destruir();
      P = null;
    },
    alInactividad() {}   // es una pantalla de reposo
  };

  const esperar = ms => new Promise(r => P && P.temporizadores.push(setTimeout(r, ms)));

  async function animar() {
    while (P && P.vivo) {
      const juego = new Reglas.Chess();
      await P.tablero.ponerPosicion(juego.fen(), { animar: false, sonido: false });
      P.tablero.marcarUltima(null, null);
      P.tablero.marcarJaque(null);
      await esperar(1200);
      for (const san of JUGADAS) {
        if (!P || !P.vivo) return;
        const m = juego.move(san);
        P.tablero.marcarUltima(m.from, m.to);
        P.tablero.marcarJaque(Reglas.reyEnJaque(juego));
        await P.tablero.ponerPosicion(juego.fen(), { pista: { de: m.from, a: m.to }, sonido: false });
        if (juego.isCheckmate()) { await P.tablero.efectoMate(Reglas.casillaRey(juego, juego.turn()), { ocultarTras: 2600 }); break; }
        await esperar(1100);
      }
      await esperar(4000);
    }
  }
})();
