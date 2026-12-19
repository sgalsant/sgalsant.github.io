/* Arranque, navegación entre pantallas, pantalla de inicio, inactividad y créditos. */
(function () {
  const { el, esc } = UI;
  const pantallas = {};
  let actual = null;

  const App = {
    pantallas,
    actual: () => actual,

    async arrancar() {
      await Store.iniciar();
      Sonido.activo = Store.ajustes().ultimaConfig.sonido !== false;
      this.vigilarInactividad();
      if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      }
      this.ir("inicio");
    },

    /* Cambia de pantalla. Cada pantalla es {montar(contenedor, params), desmontar?(), alInactividad?()} */
    async ir(nombre, params = {}) {
      if (actual && actual.def.antesDeSalir) {
        const seguir = await actual.def.antesDeSalir();
        if (seguir === false) return;
      }
      if (actual && actual.def.desmontar) actual.def.desmontar();
      const raiz = document.getElementById("app");
      raiz.innerHTML = "";
      const def = pantallas[nombre];
      actual = { nombre, def };
      def.montar(raiz, params);
      window.scrollTo(0, 0);
    },

    /* Crea la estructura común de una pantalla: barra con título, botón de volver y acciones. */
    pantalla(raiz, titulo, { volver = "inicio", acciones = [] } = {}) {
      const barra = el("div", { class: "barra" },
        volver ? el("button", { class: "btn peq", onclick: () => App.ir(volver) }, "← Volver") : null,
        el("h1", {}, titulo),
        el("div", { class: "acciones" }, acciones));
      const cuerpo = el("div", { class: "contenido" });
      const p = el("div", { class: "pantalla" }, barra, cuerpo);
      raiz.append(p);
      return { pantalla: p, barra, cuerpo };
    },

    vigilarInactividad() {
      let t;
      const reiniciar = () => {
        clearTimeout(t);
        const min = Store.ajustes().inactividadMin;
        if (!min) return;
        t = setTimeout(() => {
          if (!actual) return;
          if (actual.def.alInactividad) { actual.def.alInactividad(); return; }
          if (actual.nombre !== "inicio") {
            document.querySelectorAll(".modal-fondo").forEach(m => m.remove());
            App.ir("inicio");
          }
        }, min * 60000);
      };
      ["pointerdown", "keydown"].forEach(ev => window.addEventListener(ev, reiniciar, true));
      reiniciar();
    }
  };

  /* ---------- Inicio ---------- */
  pantallas.inicio = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Ajedrez en el aula", { volver: null });
      const enCurso = Store.todos("partidas").filter(p => p.estado === "en_curso").sort((a, b) => (b.modificado || "").localeCompare(a.modificado || ""));
      const rejilla = el("div", { class: "inicio" });
      if (enCurso.length) {
        const p = enCurso[0];
        rejilla.append(el("button", { class: "tarjeta reanudar", onclick: () => App.ir("partida", { reanudar: p.id }) },
          el("span", { class: "ico" }, "⏯"),
          el("div", { style: "margin-left:18px;flex:1" },
            el("b", {}, "Reanudar partida"),
            el("small", {}, `${p.blancas.nombre} (blancas) contra ${p.negras.nombre} (negras) · ${p.jugadas.length} medias jugadas`)),
          el("span", { class: "btn borde-peligro peq", onclick: async ev => {
            ev.stopPropagation();
            if (await UI.confirmar("Dejar sin terminar", "La partida se guardará como «sin terminar» y no puntuará. ¿Continuar?")) {
              p.estado = "abandonada"; p.fin = new Date().toISOString(); p.causa = "abandonada";
              await Store.guardar("partidas", p); App.ir("inicio");
            }
          } }, "Dejar sin terminar")));
      }
      const tarjeta = (ico, titulo, sub, color, accion, clase = "") =>
        el("button", { class: "tarjeta " + clase, style: `background:${color}`, onclick: accion },
          el("span", { class: "ico" }, ico), el("div", {}, el("b", {}, titulo), el("small", {}, sub)));
      rejilla.append(
        tarjeta("♞", "Jugar", "Partida entre dos jugadores", "#1f7a3d", () => App.ir("nueva")),
        tarjeta("✎", "Explicación", "Coloca piezas y explica jugadas", "#6a4c9c", () => App.ir("explicacion")),
        tarjeta("📂", "Partidas guardadas", "Ver partidas y explicaciones", "#1d4f8c", () => App.ir("guardadas")),
        tarjeta("🏆", "Ranking", "Clasificación de jugadores", "#b07a00", () => App.ir("ranking")),
        tarjeta("🎓", "Tutorial", "Próximamente", "#2a8c8c", null, "deshabilitada"),
        tarjeta("🔒", "Profesor", "Gestión y ajustes (PIN)", "#555b63", async () => { if (await UI.pedirPIN()) App.ir("profesor"); })
      );
      cuerpo.append(rejilla, el("div", { class: "pie" }, el("button", { onclick: () => App.ir("creditos") }, "Créditos y licencias")));
    }
  };

  /* ---------- Créditos ---------- */
  pantallas.creditos = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Créditos y licencias");
      cuerpo.innerHTML = `
        <div class="seccion"><h2>Aplicación</h2>
          <p>Aplicación de ajedrez para las pantallas táctiles del IES Ana Luisa Benítez.</p>
          <p>Reglas del ajedrez: <b>chess.js</b> de Jeff Hlywa, licencia BSD-2.</p></div>
        <div class="seccion"><h2>Juegos de piezas</h2>
          <p class="nota">Recopilados por el proyecto Lichess. Los de licencia «no comercial» se usan solo con fines educativos.</p>
          <ul class="creditos">${PIEZAS.map(p => `<li><b>${esc(p.nombre)}</b> — ${esc(p.autor)} — ${esc(p.licencia)}</li>`).join("")}</ul></div>`;
    }
  };

  window.App = App;
})();
