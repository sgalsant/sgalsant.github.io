/* Arranque, navegación entre pantallas, pantalla de inicio, inactividad y créditos. */
(function () {
  const { el, esc } = UI;
  const pantallas = {};
  const SESION_MS = 60000;
  const PARAMS = new URLSearchParams(location.search);
  const MESA = /^[12]$/.test(PARAMS.get("mesa") || "") ? PARAMS.get("mesa") : null;   // mitad de la pantalla de dos tableros
  const QUIZ_ACTIVO = false;   // pendiente de que se revisen las preguntas; mientras tanto se puede probar abriendo index.html?quiz=1
  const PRUEBA_MAQUINA = PARAMS.get("maquina") === "1";   // jugar contra la máquina, en pruebas: sin acceso desde los menús, solo con index.html?maquina=1
  let actual = null;

  const breves = () => { try { return parseInt(localStorage.getItem("ajedrez-breves")) || 0; } catch (e) { return 0; } };
  const App = {
    pantallas,
    actual: () => actual,

    mesa: MESA,
    quizActivo: QUIZ_ACTIVO || PARAMS.get("quiz") === "1",
    /* ¿Pantalla suficientemente grande para dos tableros? (el navegador no conoce las pulgadas:
       se usa la resolución, como en el diseño de gran pantalla) */
    caben2: () => window.innerWidth >= 1600 && window.innerHeight >= 880 && window.innerWidth > window.innerHeight,
    async arrancar() {
      if (MESA) {
        document.body.classList.add("mitad");
        const nombre = document.querySelector(".marca-nombre");
        if (nombre) nombre.textContent = "Tablero " + MESA;
      }
      const medirMarca = () => document.documentElement.style.setProperty("--ancho-marca", document.getElementById("marca").offsetWidth + "px");
      medirMarca();
      const boton = document.getElementById("marca-boton");
      if (MESA) boton.title = "Ir al inicio";
      boton.addEventListener("click", () => App.irPortada());
      window.addEventListener("resize", medirMarca);
      const logo = document.getElementById("marca-logo");
      if (logo) logo.addEventListener("load", medirMarca);
      await Store.iniciar();
      // Si se dejó activado el modo de dos tableros y la pantalla es grande, se vuelve a él
      if (!MESA && !PRUEBA_MAQUINA && Store.ajustes().modoDos && Store.ajustes().dosTableros !== "nunca" && App.caben2()) { location.replace("dos.html"); return; }
      Sonido.activo = Store.ajustes().ultimaConfig.sonido !== false;
      this.aplicarDiseno();
      document.body.classList.toggle("barra-oculta", !!Store.ajustes().barraOculta);
      document.body.append(el("button", { id: "mostrar-barra", title: "Mostrar la barra", onclick: () => App.mostrarBarra(true) }, "▾ Menú"));
      // Indicador de modo profesor, junto al nombre del instituto
      document.getElementById("marca").append(el("span", { id: "marca-profesor", hidden: true },
        el("span", {}, "🔓 Modo docente"), el("span", { class: "sesion-tiempo" }),
        el("button", { onclick: ev => { ev.stopPropagation(); App.cerrarSesion(); UI.aviso("Has salido del modo docente"); } }, "Salir")));
      window.addEventListener("resize", () => this.aplicarDiseno());
      this.vigilarInactividad();
      Servidor.iniciar();
      // Pantalla completa automática: al primer toque (los navegadores exigen un gesto de la persona)
      window.addEventListener("pointerdown", () => {
        if (MESA) { try { parent.postMessage({ ajedrez: "gesto" }, location.origin === "null" ? "*" : location.origin); } catch (e) {} return; }
        if (App.puedeCompleta() && !App.enCompleta() && !App.completaApagada && Store.ajustes().pantallaCompleta !== false) App.entrarCompleta();
      }, true);
      const alCambiar = () => document.querySelectorAll(".boton-completa").forEach(b => (b.innerHTML = App.iconoCompleta()));
      document.addEventListener("fullscreenchange", alCambiar);
      document.addEventListener("webkitfullscreenchange", alCambiar);
      if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
        const habiaVersion = !!navigator.serviceWorker.controller;
        navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(() => {});
        // Si llega una versión nueva, se recarga (en el inicio enseguida; en otra pantalla, al volver al inicio)
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (!habiaVersion) return;
          if (actual && actual.nombre === "inicio") location.reload(); else App.recargarAlVolver = true;
        });
      }
      // Instalar como aplicación (icono en el escritorio o en la pantalla de inicio)
      window.addEventListener("beforeinstallprompt", ev => { ev.preventDefault(); window.avisoInstalar = ev; });
      window.addEventListener("appinstalled", () => {
        window.avisoInstalar = null;
        UI.aviso("✓ Aplicación instalada. Ya puedes abrirla desde su icono.");
        if (actual && actual.nombre === "inicio") App.ir("inicio");
      });
      // Al abrir, la presentación (salvo en cada mitad de los dos tableros o si se ha desactivado)
      // Al volver de dos tableros a uno con una partida en marcha, esa partida sigue en el tablero único
      const seguir = !MESA && sessionStorage.getItem("ajedrez-seguir");
      if (seguir) { sessionStorage.removeItem("ajedrez-seguir");
        const breve = sessionStorage.getItem("ajedrez-seguir-breve"); sessionStorage.removeItem("ajedrez-seguir-breve");
        const p = breve ? JSON.parse(breve) : Store.obtener("partidas", seguir);
        if (p && p.estado === "en_curso") { this.ir("partida", { reanudar: seguir, seguir: true, registro: breve ? p : null }); return; } }
      if (PRUEBA_MAQUINA) { this.ir("maquina"); return; }
      this.ir(!MESA && Store.ajustes().presentacion !== false ? "presentacion" : "inicio");
    },

    /* Nombres, grupos y ranking: ocultos de fábrica (se activan en Modo docente › Ajustes). Ocultos, todas las partidas son libres
       y las guardadas de antes se muestran como «Blancas» y «Negras». Sin ficha (id) no hay nombre que ocultar: libres, contra la máquina o de un PGN. */
    conNombres: () => Store.ajustes().nombres === true,
    esLibre: p => p.oficial === false || !App.conNombres(),
    nombre: (p, lado) => (App.conNombres() || !p[lado].id ? p[lado].nombre : lado === "blancas" ? "Blancas" : "Negras"),
    grupo: (p, lado) => (App.conNombres() && p[lado].grupo) || "",

    /* Partidas iniciadas en esta pantalla, terminen como terminen (acabadas, sin terminar, caducadas o en pausa).
       No cuenta las importadas de otras pantallas. Las anteriores a esta función, sin marca de pantalla, cuentan si llevan el nombre de esta pantalla. */
    partidasIniciadas() {
      return Store.todos("partidas").filter(App.esPropia).length + breves();
    },
    esPropia: p => p.tipo === "partida" && !p.importada && (p.dispositivo ? p.dispositivo === Store.dispositivo() : (p.pantalla || "") === (Store.ajustes().nombrePantalla || "")),
    // Las partidas libres breves no se guardan: solo se cuenta que se iniciaron
    contarBreve() { try { localStorage.setItem("ajedrez-breves", breves() + 1); } catch (e) {} },

    /* ---------- Caducidad: las partidas en pausa que no se continúan en el plazo se dan por terminadas ---------- */
    caduca: p => {
      const dias = Store.ajustes().caducidadDias;
      return dias ? new Date(new Date(p.modificado || p.inicio).getTime() + dias * 864e5) : null;
    },
    /* No se comprueba periódicamente: solo cuando hace falta, es decir, al mostrar una lista de partidas
       (inicio, «Continuar partida», «Partidas guardadas», modo docente), al abrir una para continuarla y al descargar datos.
       Marca las caducadas en el momento (la lista que se pinta justo después ya sale bien) y las guarda. */
    caducarPartidas() {
      const ahora = new Date(), guardados = [];
      for (const p of Store.todos("partidas")) {
        if (p.estado !== "en_curso") continue;
        if (actual && actual.nombre === "partida" && App.partidaAbierta === p.id) continue;   // la que se está jugando ahora
        const fin = App.caduca(p);
        if (fin && fin <= ahora) {
          // el final es la última vez que se jugó (si no, la duración contaría los días en pausa)
          p.estado = "abandonada"; p.causa = "caducada"; p.fin = p.modificado || p.inicio; p.caducadaEl = ahora.toISOString();
          guardados.push(Store.guardar("partidas", p));
        }
      }
      return Promise.all(guardados);
    },

    /* ---------- Instalación como aplicación ---------- */
    // Ojo: en el navegador, la pantalla completa (la que se activa al primer toque) también da «display-mode: fullscreen».
    // Solo se considera instalada si está a pantalla completa sin haberla pedido la página.
    instalada: () => matchMedia("(display-mode: standalone), (display-mode: minimal-ui)").matches || navigator.standalone === true ||
      (matchMedia("(display-mode: fullscreen)").matches && !App.enCompleta()),
    // Se ofrece siempre que no esté ya instalada: si el navegador permite instalar directamente (Chrome, Edge…)
    // se abre su ventana; si no, se explican los pasos para ese navegador.
    instalable: () => !MESA && location.protocol.startsWith("http") && !App.instalada(),
    async instalar() {
      const ev = window.avisoInstalar;
      if (ev) {
        window.avisoInstalar = null;
        try { ev.prompt(); await ev.userChoice; return; } catch (e) {}
      }
      const ua = navigator.userAgent;
      const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const android = /Android/.test(ua);
      const edge = /Edg\//.test(ua), firefox = /Firefox\//.test(ua), samsung = /SamsungBrowser/.test(ua);
      const safari = /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
      let titulo = "Instalar en este equipo", pasos;
      if (ios) {
        titulo = "Instalar en este iPhone o iPad";
        pasos = `<p>Hay que usar <b>Safari</b>:</p><ol><li>Toca el botón <b>Compartir</b> (el cuadrado con una flecha hacia arriba).</li>
          <li>Elige <b>«Añadir a pantalla de inicio»</b> (puede que tengas que deslizar hacia abajo).</li><li>Toca <b>«Añadir»</b>.</li></ol>`;
      } else if (android) {
        pasos = `<ol><li>Abre el menú del navegador (<b>⋮</b> arriba a la derecha${samsung ? ", o <b>☰</b> abajo en Samsung Internet" : ""}).</li>
          <li>Elige <b>«Instalar aplicación»</b> o <b>«Añadir a pantalla de inicio»</b>.</li><li>Confirma con <b>«Instalar»</b>.</li></ol>`;
      } else if (firefox) {
        pasos = `<p>Firefox no permite instalar aplicaciones web en el ordenador. Abre esta misma dirección con <b>Microsoft Edge</b> o <b>Google Chrome</b> y pulsa de nuevo «Instalar en este equipo».</p>`;
      } else if (safari) {
        pasos = `<ol><li>En la barra de menús de Safari, abre <b>Archivo</b>.</li><li>Elige <b>«Añadir al Dock»</b>.</li></ol><p>Necesita macOS Sonoma (14) o posterior.</p>`;
      } else if (edge) {
        pasos = `<ol><li>Pulsa el icono <b>⊕ «Aplicación disponible»</b> a la derecha de la barra de direcciones,</li>
          <li>o abre el menú <b>···</b> › <b>Aplicaciones</b> › <b>«Instalar este sitio como aplicación»</b>.</li><li>Confirma con <b>«Instalar»</b>.</li></ol>`;
      } else {
        pasos = `<ol><li>Pulsa el icono de instalar <b>(⊕ o una pantalla con una flecha)</b> a la derecha de la barra de direcciones,</li>
          <li>o abre el menú <b>⋮</b> › <b>«Transmitir, guardar y compartir»</b> › <b>«Instalar página como aplicación»</b> (en versiones anteriores: <b>«Instalar Ajedrez…»</b>).</li><li>Confirma con <b>«Instalar»</b>.</li></ol>`;
      }
      UI.modal({ titulo, contenido: pasos + `<p class="nota">Quedará un icono de Ajedrez en el escritorio o en la pantalla de inicio. La aplicación se abrirá a pantalla completa y funcionará también sin internet.</p>`,
        botones: [{ texto: "Entendido", valor: true, clase: "prim" }] });
    },

    /* Al tocar el nombre del instituto: a la portada (en cada mitad de los dos tableros, a su inicio).
       Con una partida en marcha se pregunta antes, igual que con «← Volver». */
    irPortada() {
      if (!actual || document.querySelector(".modal-fondo")) return;
      App.ir(MESA || actual.nombre === "presentacion" ? "inicio" : "presentacion");
    },

    /* Cambia de pantalla. Cada pantalla es {montar(contenedor, params), desmontar?(), alInactividad?()} */
    async ir(nombre, params = {}) {
      if (actual && actual.def.antesDeSalir) {
        const seguir = await actual.def.antesDeSalir();
        if (seguir === false) return;
      }
      if (actual && actual.def.desmontar) actual.def.desmontar();
      if (nombre === "inicio" && App.recargarAlVolver) { location.reload(); return; }
      const raiz = document.getElementById("app");
      raiz.innerHTML = "";
      const def = pantallas[nombre];
      if (["inicio", "continuar", "guardadas", "profesor"].includes(nombre) || (nombre === "partida" && params.reanudar)) App.caducarPartidas();
      actual = { nombre, def };
      def.montar(raiz, params);
      window.scrollTo(0, 0);
    },

    /* Crea la estructura común de una pantalla: barra con título, botón de volver y acciones. */
    pantalla(raiz, titulo, { volver = "inicio", acciones = [] } = {}) {
      const barra = el("div", { class: "barra" },
        volver ? el("button", { class: "btn peq", onclick: () => App.ir(volver) }, "← Volver") : null,
        el("h1", {}, titulo),
        el("div", { class: "acciones" }, acciones),
        App.puedeCompleta() && !MESA ? el("button", { class: "btn peq boton-completa", title: "Pantalla completa (sin la barra del navegador)", onclick: () => App.alternarCompleta(), html: App.iconoCompleta() }) : null,
        el("button", { class: "btn peq ocultar-barra", title: "Ocultar la barra (el nombre del instituto sigue visible)", onclick: () => App.mostrarBarra(false) }, "▴"));
      const cuerpo = el("div", { class: "contenido" });
      const p = el("div", { class: "pantalla" }, barra, cuerpo);
      raiz.append(p);
      return { pantalla: p, barra, cuerpo };
    },

    /* ---------- Pantalla completa (solo se ve la aplicación, sin la barra del navegador) ---------- */
    // Icono dibujado (SVG): esquinas hacia fuera para entrar, hacia dentro para salir
    iconoCompleta: (dentro = App.enCompleta()) => `<svg viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dentro
      ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'}</svg>`,
    puedeCompleta: () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
    enCompleta: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
    entrarCompleta() {
      const d = document.documentElement;
      try {
        const r = d.requestFullscreen ? d.requestFullscreen({ navigationUI: "hide" }) : d.webkitRequestFullscreen && d.webkitRequestFullscreen();
        if (r && r.catch) r.catch(() => {});
      } catch (e) {}
    },
    alternarCompleta() {
      if (App.enCompleta()) {
        App.completaApagada = true;   // no se vuelve a activar sola hasta recargar
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else { App.completaApagada = false; App.entrarCompleta(); }
    },

    /* Oculta o muestra la barra superior. La marca del instituto siempre queda a la vista. */
    mostrarBarra(si) {
      document.body.classList.toggle("barra-oculta", !si);
      Store.guardarAjustes({ barraOculta: !si });
      window.dispatchEvent(new Event("resize"));
    },

    /* Diseño de gran pantalla: automático (pantallas de 1600×880 px o más), forzado o desactivado en Ajustes. */
    aplicarDiseno() {
      const d = Store.ajustes().diseno || "auto";
      const gran = !!MESA || d === "gran" || (d === "auto" && window.innerWidth >= 1600 && window.innerHeight >= 880);
      if (document.body.classList.contains("gran") !== gran) {
        document.body.classList.toggle("gran", gran);
        window.dispatchEvent(new Event("resize"));
      }
      const m = document.getElementById("marca");
      if (m) document.documentElement.style.setProperty("--ancho-marca", m.offsetWidth + "px");
    },

    /* ---------- Sesión de profesor: caduca tras 60 s sin tocar la aplicación ---------- */
    sesionFin: 0,
    profesorActivo() { return Date.now() < App.sesionFin; },
    iniciarSesion() {
      App.sesionFin = Date.now() + SESION_MS;
      clearInterval(App.sesionReloj);
      App.sesionReloj = setInterval(App.pintarSesion, 500);
      App.pintarSesion();
    },
    renovarSesion() { if (App.profesorActivo()) App.sesionFin = Date.now() + SESION_MS; },
    cerrarSesion(porTiempo = false) {
      const estaba = App.sesionFin > 0;
      App.sesionFin = 0;
      clearInterval(App.sesionReloj);
      App.pintarSesion();
      if (!estaba) return;
      if (porTiempo) UI.aviso("Sesión docente cerrada por inactividad", 3500);
      if (actual && actual.nombre === "profesor") {
        document.querySelectorAll(".modal-fondo").forEach(m => m.remove());
        App.ir("inicio");
      }
    },
    pintarSesion() {
      const ind = document.getElementById("marca-profesor");
      if (!ind) return;
      const resto = App.sesionFin - Date.now();
      if (App.sesionFin && resto <= 0) { App.cerrarSesion(true); return; }
      const activo = resto > 0;
      if (ind.hidden === activo) {
        ind.hidden = !activo;
        document.body.classList.toggle("sesion-profesor", activo);
        document.documentElement.style.setProperty("--ancho-marca", document.getElementById("marca").offsetWidth + "px");
      }
      if (activo) ind.querySelector(".sesion-tiempo").textContent = Math.ceil(resto / 1000) + " s";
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
          document.querySelectorAll(".modal-fondo").forEach(m => m.remove());
          if (actual.nombre !== "inicio") { App.ir("inicio"); reiniciar(); }
          else if (Store.ajustes().escaparate !== false) App.ir("escaparate");
        }, min * 60000);
      };
      ["pointerdown", "keydown"].forEach(ev => window.addEventListener(ev, () => { reiniciar(); App.renovarSesion(); }, true));
      reiniciar();
    }
  };

  /* ---------- Inicio ---------- */
  pantallas.inicio = {
    montar(raiz) {
      const { cuerpo, pantalla } = App.pantalla(raiz, "Ajedrez en el aula", { volver: null });
      pantalla.classList.add("pantalla-inicio");
      const enCurso = Store.todos("partidas").filter(p => p.estado === "en_curso" && (!MESA || (p.mesa || null) === MESA)).sort((a, b) => (b.modificado || "").localeCompare(a.modificado || ""));
      const rejilla = el("div", { class: "inicio" });
      const ofrecer2 = !MESA && App.caben2() && Store.ajustes().dosTableros !== "nunca";
      if (!App.conNombres()) { rejilla.classList.add("sin-ranking"); rejilla.style.setProperty("--ultima", ofrecer2 || MESA ? 2 : 3); }   // «Profesorado» ocupa el hueco
      const conContador = (t, n) => { if (!n) return t; t.querySelector("div").append(el("span", { class: "contador-tarjeta" }, `${n} ${n === 1 ? "partida iniciada" : "partidas iniciadas"}`)); return t; };
      const tarjeta = (ico, titulo, sub, color, accion, clase = "") =>
        el("button", { class: "tarjeta " + clase, style: `background:${color}`, onclick: accion, disabled: clase.includes("deshabilitada"), "aria-disabled": clase.includes("deshabilitada") ? "true" : null },
          el("span", { class: "ico" }, ico), el("div", {}, el("b", {}, titulo), el("small", {}, sub)));
      rejilla.append(...[
        conContador(tarjeta("♞", "Jugar", "Partida entre dos personas", "#1f7a3d", () => App.ir("nueva"), "principal"), App.partidasIniciadas()),
        tarjeta("✎", "Explicación", "Explica jugadas en el tablero", "#6a4c9c", () => App.ir("explicacion")),
        tarjeta("📂", "Partidas guardadas", "Repasa las partidas", "#1d4f8c", () => App.ir("guardadas")),
        App.conNombres() ? tarjeta("🏆", "Ranking", "Clasificación del instituto", "#b07a00", () => App.ir("ranking")) : null,
        enCurso.length
          ? tarjeta("⏯", "Continuar partida", `${enCurso.length} en pausa`, "#b36a00", () => App.ir("continuar"), "continuar")
          : tarjeta("⏯", "Continuar partida", "Ninguna en pausa", "#b36a00", null, "deshabilitada"),
        tarjeta("🧩", "Problemas", "Resuelve en solitario o en duelo", "#2e8b57", () => App.ir("problemas"), "problemas"),
        tarjeta("🏁", "Torneo", "Próximamente", "#b5473a", null, "deshabilitada"),
        tarjeta("🎓", "Aprender", App.quizActivo ? "Tutorial, quiz y partidas históricas" : "Tutorial y partidas históricas", "#2a8c8c", () => App.ir("aprender"), "aprender"),
        ofrecer2 ? tarjeta("◫", "Dos tableros", "Dos partidas a la vez", "#0f6e74", async () => {
          await Store.guardarAjustes({ modoDos: true }); location.href = "dos.html"; }, "dos") : null,
        MESA ? tarjeta("▣", "Un solo tablero", "Volver a toda la pantalla", "#0f6e74", () => parent.postMessage({ ajedrez: "uno" }, "*"), "dos") : null,
        tarjeta("🔒", "Profesorado", "Gestión y ajustes", "#555b63", async () => { if (await UI.pedirPIN()) App.ir("profesor"); })
      ].filter(Boolean));
      // Portada y panel lateral (solo visibles en gran pantalla)
      const portada = el("div", { class: "portada" }, el("h2", {}, "♞ Ajedrez en el aula"), el("p", {}, App.conNombres() ? "Juega, aprende y sube en el ranking del instituto" : "Juega, aprende y comparte una partida"));
      const top = Ranking.calcular().slice(0, 5);
      const terminadas = Store.todos("partidas").filter(p => p.estado === "terminada");
      const semana = terminadas.filter(p => (Date.now() - new Date(p.fin || p.inicio)) < 7 * 864e5).length;
      const panel = el("aside", { class: "panel-inicio" },
        !App.conNombres() ? null : el("div", { class: "caja" }, el("h3", {}, "🏆 Clasificación"),
          top.length
            ? el("ol", {}, ...top.map((f, i) => el("li", {}, el("span", { class: "p" }, ["🥇", "🥈", "🥉"][i] || i + 1),
                el("span", {}, f.nombre, el("span", { class: "g" }, f.grupo || "")), el("span", { class: "pts" }, f.pts + " pts"))))
            : el("p", { class: "vacio-r" }, "Todavía no hay nadie en el ranking. ¡Juega la primera partida!")),
        el("div", { class: "caja cifras" },
          el("div", {}, el("b", {}, terminadas.length), el("span", {}, "partidas jugadas")),
          el("div", {}, el("b", {}, semana), el("span", {}, "esta semana")),
          App.conNombres() ? el("div", {}, el("b", {}, Store.todos("jugadores").filter(j => j.activo !== false).length), el("span", {}, "participantes"))
            : el("div", {}, el("b", {}, new Set(Store.todos("problemas").filter(r => r.resueltos).map(r => r.problema)).size), el("span", {}, "problemas resueltos"))),
        App.instalable() ? el("button", { class: "caja instalar-panel", onclick: () => App.instalar() },
          el("b", {}, "⬇ Instalar la aplicación"), el("span", {}, "Icono en el escritorio, a pantalla completa y sin internet")) : null);
      cuerpo.append(el("div", { class: "inicio-envoltura" }, portada, rejilla, panel),
        el("div", { class: "pie" }, Store.ajustes().nombrePantalla ? [el("span", { class: "ubicacion" }, "📍 " + Store.ajustes().nombrePantalla), " · "] : null,
          el("button", { onclick: () => App.ir("creditos") }, "Créditos y licencias"), " · ",
          el("button", { onclick: () => { location.href = "presentacion.html"; } }, "Presentación de la aplicación"),
          App.instalable() ? el("div", {}, el("button", { class: "boton-instalar", onclick: () => App.instalar() }, "⬇ Instalar la aplicación en este equipo")) : null));
    }
  };

  /* ---------- Continuar partida: todas las partidas en pausa ---------- */
  /* Dar por terminada una partida en pausa. Si está protegida, hace falta su contraseña o la contraseña docente. */
  async function dejarSinTerminar(p) {
    if (p.clavePausa && !App.profesorActivo()) {
      const campo = el("input", { type: "password", inputmode: "numeric", autocomplete: "off", maxlength: 5, class: "pin", placeholder: "•••••" });
      const r = await UI.modal({ titulo: "🔒 Partida protegida", contenido: el("div", {},
        el("p", {}, "Para dar por terminada esta partida hace falta su contraseña o la contraseña docente."), campo),
        botones: [{ texto: "Cancelar", valor: null }, { texto: "Soy docente", valor: "profesor" },
          { texto: "Aceptar", clase: "prim", valor: "clave", antes: () => {
            if (UI.huella(p.id + ":" + campo.value.trim()) === p.clavePausa) return true;
            Sonido.tocar("error"); UI.aviso("Contraseña incorrecta"); campo.value = ""; campo.focus(); return false;
          } }] });
      if (r === null) return false;
      if (r === "profesor" && !(await UI.pedirPIN("Dar por terminada una partida protegida"))) return false;
    }
    if (!(await UI.confirmar("Dejar sin terminar", "La partida se guardará como «sin terminar»" + (App.conNombres() ? " y no puntuará" : "") + ". ¿Continuar?"))) return false;
    p.estado = "abandonada"; p.fin = new Date().toISOString(); p.causa = "abandonada";
    await Store.guardar("partidas", p);
    UI.aviso("Partida guardada como «sin terminar»");
    return true;
  }
  App.dejarSinTerminar = dejarSinTerminar;

  const paradaEl = iso => {
    const d = new Date(iso), hora = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    return d.toDateString() === new Date().toDateString() ? `a las ${hora}` : `el ${d.toLocaleDateString("es-ES", { day: "numeric", month: "numeric" })} a las ${hora}`;
  };
  pantallas.continuar = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Continuar partida");
      const pintar = () => {
        cuerpo.innerHTML = "";
        const enCurso = Store.todos("partidas").filter(p => p.estado === "en_curso" && (!MESA || (p.mesa || null) === MESA))
          .sort((a, b) => (b.modificado || "").localeCompare(a.modificado || ""));
        if (!enCurso.length) {
          cuerpo.append(el("div", { class: "vacio" }, "No hay partidas en pausa."),
            el("div", { style: "text-align:center" }, el("button", { class: "btn prim", onclick: () => App.ir("nueva") }, "♞ Jugar una partida")));
          return;
        }
        const lista = el("div", { class: "lista-pausadas" });
        enCurso.forEach(p => lista.append(el("div", { class: "fila-pausada" },
          el("button", { class: "retomar", onclick: () => App.ir("partida", { reanudar: p.id }) },
            el("span", { class: "nombres" }, (p.clavePausa ? "🔒 " : "") + (!App.conNombres() ? "Partida" : p.oficial === false ? "Partida libre" : `${p.blancas.nombre} – ${p.negras.nombre}`), Reglas.es960(p) ? el("span", { class: "etiqueta" }, "960") : null),
            el("span", { class: "detalle" }, `empezada ${UI.fecha(p.inicio)} · parada ${paradaEl(p.modificado || p.inicio)}` +
              ` · ${Math.ceil(p.jugadas.length / 2)} ${Math.ceil(p.jugadas.length / 2) === 1 ? "jugada" : "jugadas"}` + (p.jugadas.length ? ` · última: ${Reglas.sanES(p.jugadas[p.jugadas.length - 1].san)}` : "") +
              (p.ritmo ? ` · relojes ${UI.reloj(p.relojes.w)} / ${UI.reloj(p.relojes.b)}` : "") +
              (App.caduca(p) ? ` · se da por terminada el ${App.caduca(p).toLocaleDateString("es-ES", { day: "numeric", month: "numeric" })} si no se continúa` : "")),
            el("span", { class: "btn prim peq" }, "▶ Continuar")),
          el("button", { class: "btn borde-peligro peq", title: "Dejar sin terminar", onclick: async () => { if (await dejarSinTerminar(p)) pintar(); } }, "✕ Dejar sin terminar"))));
        const dias = Store.ajustes().caducidadDias;
        cuerpo.append(el("p", { class: "nota" }, "Toca una partida para continuarla donde se quedó. Las que tienen 🔒 piden su contraseña." +
          (dias ? ` Si una partida no se continúa en ${dias} ${dias === 1 ? "día" : "días"}, se da por terminada automáticamente.` : "")), lista);
      };
      pintar();
    }
  };

  /* ---------- Créditos ---------- */
  pantallas.creditos = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "Créditos y licencias");
      cuerpo.innerHTML = `
        <div class="seccion"><h2>Aplicación</h2>
          <p>Aplicación de ajedrez para las pantallas táctiles del IES Ana Luisa Benítez.</p>
          <p>Evaluación: <b>Stockfish 19</b> (versión ligera de <b>Stockfish.js</b>, de Nathan Rugg y Chess.com), licencia <a href="js/motor/LICENCIA-GPL-3.0.txt">GPL-3.0</a>. Código fuente: github.com/nmrugg/stockfish.js y github.com/official-stockfish/Stockfish.</p>
          <p>Reglas del ajedrez: <b>chess.js</b> de Jeff Hlywa, licencia BSD-2.</p>
          <p>Partidas históricas: jugadas tomadas de las colecciones de partidas de <b>pgnmentor.com</b>; títulos y explicaciones propios.</p>
          <p>Problemas: selección de la <b>base de datos de problemas de Lichess</b> (database.lichess.org), de dominio público (CC0).</p>
          <p><a href="presentacion.html">Ver la presentación de la aplicación</a></p></div>
        <div class="seccion"><h2>Juegos de piezas</h2>
          <p class="nota">Recopilados por el proyecto Lichess. Los de licencia «no comercial» se usan solo con fines educativos.</p>
          <ul class="creditos">${PIEZAS.map(p => `<li><b>${esc(p.nombre)}</b> — ${esc(p.autor)} — ${esc(p.licencia)}</li>`).join("")}</ul></div>`;
      cuerpo.append(diagnostico());
    }
  };

  /* Diagnóstico: datos del navegador y últimos errores, para poder averiguar qué falla en una pantalla concreta */
  function diagnostico() {
    let errores = [];
    try { errores = JSON.parse(localStorage.getItem("ajedrez-errores") || "[]"); } catch (e) {}
    let prueba = "correcta";
    try {   // reproduce en memoria una partida histórica corta, como hace la bienvenida
      const g = new Reglas.Chess();
      (window.HISTORICAS || []).slice(0, 3).forEach(h => h.jugadas.split(" ").forEach(san => g.move(san)));
      if (!window.HISTORICAS) prueba = "no se han cargado las partidas históricas";
      else prueba += ` (${HISTORICAS.length} partidas cargadas)`;
    } catch (e) { prueba = "falla: " + (e && e.message || e); }
    const sop = (n, v) => `${n}: ${v ? "sí" : "NO"}`;
    const datos = [
      `Navegador: ${navigator.userAgent}`,
      `Pantalla: ${innerWidth} × ${innerHeight} px (densidad ${devicePixelRatio})`,
      `Prueba de reproducción: ${prueba}`,
      [sop("aspect-ratio", CSS.supports && CSS.supports("aspect-ratio: 1")), sop("animaciones", !!Element.prototype.animate),
       sop("replaceChildren", !!Element.prototype.replaceChildren), sop("contenedores CSS", CSS.supports && CSS.supports("container-type: inline-size"))].join(" · ")
    ];
    const caja = el("div", { class: "seccion diagnostico" }, el("h2", {}, "Diagnóstico"),
      el("p", { class: "nota" }, "Si algo no funciona en esta pantalla, haz una foto de este apartado y envíasela a quien mantiene la aplicación."),
      el("pre", {}, datos.join("\n") + "\n\nÚltimos errores:\n" + (errores.length ? errores.map(x => `${UI.fecha(x.t)}  ${x.e}`).join("\n") : "(ninguno)")),
      el("button", { class: "btn peq", onclick: () => { localStorage.removeItem("ajedrez-errores"); App.ir("creditos"); } }, "Borrar el registro de errores"));
    return caja;
  }

  window.App = App;
})();
