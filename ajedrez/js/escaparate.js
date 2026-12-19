/* Escaparate: cuando nadie usa la pantalla, reproduce partidas históricas y muestra el ranking.
   Al tocar la pantalla se vuelve al inicio. */
(function () {
  const { el, esc } = UI;
  let X = null;

  App.pantallas.escaparate = {
    montar(raiz) {
      const aj = Store.ajustes();
      const config = Object.assign({}, CONFIG_INICIAL, aj.ultimaConfig, { animacion: "divertido", sonido: false, velocidad: 0.8 });
      const zonaTablero = el("div", { class: "esc-tablero" });
      const info = el("div", { class: "esc-info" });
      const cont = el("div", { class: "escaparate", role: "button", "aria-label": "Toca para empezar" },
        zonaTablero, info,
        el("div", { class: "esc-llamada" }, "👆 Toca la pantalla para jugar"));
      raiz.append(cont);
      X = { tablero: new Tablero(zonaTablero, { config }), info, temporizadores: [], vivo: true, orden: barajar(HISTORICAS.map((_, i) => i)), n: 0 };
      // Se sale con un toque (no al desplazarse para leer, que en el móvil no dispara «click») o con el botón
      X.salir = ev => { ev.preventDefault(); ev.stopPropagation(); App.ir("inicio"); };
      cont.append(el("button", { class: "esc-cerrar", onclick: X.salir }, "✕ Volver al menú"));
      setTimeout(() => X && cont.addEventListener("click", X.salir), 400);
      siguientePartida();
    },
    desmontar() {
      if (!X) return;
      X.vivo = false;
      X.temporizadores.forEach(clearTimeout);
      X.tablero.destruir();
      X = null;
    },
    alInactividad() {}   // ya es la pantalla de reposo
  };

  const barajar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esperar = ms => new Promise(r => X && X.temporizadores.push(setTimeout(r, ms)));

  function pintarInfo(h) {
    const top = Ranking.calcular().slice(0, 6);
    X.info.innerHTML = `
      <span class="esc-etiqueta">${h.anio ? "Partida histórica" : "Aprende"}</span>
      <h1 class="esc-titulo">${esc(h.titulo)}</h1>
      <div class="esc-jugadores">${h.negras ? `♔ ${esc(h.blancas)} &nbsp;·&nbsp; ♚ ${esc(h.negras)}` : ""}${h.lugar ? ` &nbsp;—&nbsp; ${esc(h.lugar)}, ${h.anio}` : ""}</div>
      <p class="esc-texto">${esc(h.texto)}</p>
      <div class="esc-jugada"><span class="num"></span><span class="san">&nbsp;</span></div>
      <div class="esc-progreso"><div></div></div>
      <div class="esc-ranking"><h3>🏆 Ranking del instituto</h3>${top.length
        ? `<ol>${top.map((f, i) => `<li><span>${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${esc(f.nombre)}</span><b>${f.pts}</b></li>`).join("")}</ol>`
        : "<p>¡Todavía no hay nadie! Juega una partida y aparece aquí.</p>"}</div>`;
  }

  async function siguientePartida() {
    if (!X || !X.vivo) return;
    const h = HISTORICAS[X.orden[X.n++ % X.orden.length]];
    pintarInfo(h);
    const juego = new Reglas.Chess();
    await X.tablero.ponerPosicion(juego.fen(), { animar: false, sonido: false });
    X.tablero.marcarUltima(null, null);
    X.tablero.marcarJaque(null);
    await esperar(2200);
    const jugadas = h.jugadas.split(" ");
    for (let i = 0; i < jugadas.length; i++) {
      if (!X || !X.vivo) return;
      const num = juego.moveNumber(), color = juego.turn();
      const m = juego.move(jugadas[i]);
      X.info.querySelector(".num").textContent = color === "w" ? `${num}.` : `${num}…`;
      X.info.querySelector(".san").textContent = Reglas.sanES(m.san);
      X.info.querySelector(".esc-progreso div").style.width = ((i + 1) / jugadas.length) * 100 + "%";
      X.tablero.marcarUltima(m.from, m.to);
      X.tablero.marcarJaque(Reglas.reyEnJaque(juego));
      await X.tablero.ponerPosicion(juego.fen(), { pista: { de: m.from, a: m.to }, sonido: false });
      if (juego.isCheckmate()) { await X.tablero.efectoMate(Reglas.casillaRey(juego, juego.turn())); break; }
      await esperar(m.captured || juego.inCheck() ? 2100 : 1500);
    }
    await esperar(7000);
    siguientePartida();
  }
})();
