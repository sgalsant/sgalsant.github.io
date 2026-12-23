/* Duelo de problemas: dos equipos, un tablero cada uno y un reloj común. Gana quien resuelve más.
   Cada equipo recibe problemas distintos, emparejados: mismo número de jugadas y dificultad casi idéntica. */
(function () {
  const { el } = UI;
  const EQUIPOS = [
    { id: "az", nombre: "Equipo azul", el: "el equipo azul" },
    { id: "or", nombre: "Equipo dorado", el: "el equipo dorado" }
  ];
  const DURACIONES = [[60, "1 minuto"], [120, "2 minutos"], [180, "3 minutos"], [300, "5 minutos"]];
  const BLOQUEO = 5;            // segundos sin poder jugar tras un fallo
  const FALLOS_MAXIMOS = 3;     // con tantos fallos en un problema, se cambia por otro
  const DESEMPATE_MAXIMO = 90;  // si en el desempate nadie acierta en este tiempo, es empate
  let elegido = { nivel: 2, segundos: 180 };
  const usados = new Set();     // problemas ya salidos: no se repiten en las revanchas
  let D = null;

  /* Hacen falta dos tableros, uno al lado del otro. Todo se escala con la altura, así que basta con una pantalla apaisada.
     Devuelve por qué no se puede jugar aquí, o null si se puede. */
  function motivo() {
    if (App.mesa) return "Ahora hay dos tableros en la pantalla. Vuelve a un solo tablero para jugar un duelo, porque necesita la pantalla entera.";
    if (Math.max(screen.width, screen.height) < 900 || Math.min(screen.width, screen.height) < 480)
      return "Esta pantalla es demasiado pequeña: el duelo necesita dos tableros, uno al lado del otro. Pruébalo en la pantalla del aula, en un ordenador o en una tableta grande.";
    if (innerHeight > innerWidth) return "La pantalla está en vertical y los dos tableros no caben uno al lado del otro. Ponla en horizontal.";
    if (innerWidth < 900 || innerHeight < 480) return "La ventana es demasiado pequeña para dos tableros. Hazla más grande o ponla a pantalla completa.";
    if (innerWidth / innerHeight < 1.4) return "La pantalla o la ventana es demasiado estrecha para poner dos tableros uno al lado del otro. Hace falta una más ancha.";
    return null;
  }
  /* Tarjeta de la página de Problemas: si no se puede jugar, se ve desactivada y al pulsarla se explica el motivo.
     Se pone al día si cambia el tamaño (al girar o al pasar a pantalla completa). */
  function tarjeta() {
    const t = el("button", { class: "duelo-tarjeta", onclick: () => {
      const m = motivo();
      if (!m) App.ir("duelo");
      else UI.modal({ titulo: "⚡ El duelo no está disponible aquí", contenido: el("p", {}, m), botones: [{ texto: "Entendido", valor: true, clase: "prim" }] });
    } },
      el("div", {}, el("b", {}, "DUELO"), el("small", {}, "Dos equipos, dos tableros y un reloj")), el("span", { class: "rayo" }, "⚡"),
      el("div", { class: "der" }, "¿Quién resuelve", el("br"), "más problemas?"));
    let puesta = false;
    const poner = () => {
      if (puesta && !t.isConnected) { removeEventListener("resize", poner); return; }
      puesta = t.isConnected;
      t.setAttribute("aria-disabled", String(!!motivo()));
    };
    poner();
    addEventListener("resize", poner);
    return t;
  }

  /* ---------- Parejas equilibradas ---------- */
  const TIPOS = ["fork", "pin", "skewer", "hangingPiece", "sacrifice", "promotion", "backRankMate", "discoveredAttack", "deflection", "trappedPiece"];
  function clave(p, conTipo) {
    const t = p[4].split(" ");
    return p[2].split(" ").length + (conTipo ? t.some(x => /^mate/.test(x)) ? "mate" : TIPOS.find(x => t.includes(x)) || "" : "");
  }
  const barajar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function crearParejas(nivel) {
    const todos = Problemas.deNivel(nivel), quedan = todos.filter(p => !usados.has(p[0]));
    if (quedan.length < 80) { todos.forEach(p => usados.delete(p[0])); quedan.splice(0, quedan.length, ...todos); }
    const sueltos = {}, parejas = [];
    for (const p of quedan.sort((a, b) => a[3] - b[3])) {
      const k = clave(p, nivel <= 2), otro = sueltos[k];   // en los niveles bajos, además, del mismo tipo (mate, ataque doble…)
      if (otro && p[3] - otro[3] <= 100) { parejas.push(barajar([otro, p])); sueltos[k] = null; }
      else sueltos[k] = p;
    }
    return barajar(parejas);
  }

  /* ---------- Preparación ---------- */
  App.pantallas.duelo = {
    montar(raiz) {
      const { cuerpo } = App.pantalla(raiz, "⚡ Duelo de problemas", { volver: "problemas" });
      const caja = el("div", { class: "du-prep" });
      cuerpo.append(caja);
      const chips = (lista, campo) => el("div", { class: "chips" }, ...lista.map(([v, n]) =>
        el("button", { class: "chip", "aria-pressed": String(elegido[campo] === v), onclick: () => { elegido[campo] = v; pintar(); } }, n)));
      const pintar = () => caja.replaceChildren(
        el("div", { class: "du-vs" }, el("div", { class: "az" }, EQUIPOS[0].nombre), "⚡", el("div", { class: "or" }, EQUIPOS[1].nombre)),
        el("div", { class: "seccion" }, el("h2", {}, "Nivel"), chips(Problemas.NIVELES.map(n => [n.id, `${n.ico} ${n.nombre}`]), "nivel")),
        el("div", { class: "seccion" }, el("h2", {}, "Duración"), chips(DURACIONES, "segundos")),
        el("p", { class: "nota" }, `Cada equipo recibe problemas distintos, de la misma dificultad. Un acierto suma un punto; un fallo bloquea el tablero ${BLOQUEO} segundos y, al tercero, se cambia de problema.`),
        el("button", { class: "btn prim du-empezar", onclick: () => App.ir("duelo-juego") }, "Empezar"));
      pintar();
    }
  };

  /* ---------- El duelo ---------- */
  App.pantallas["duelo-juego"] = {
    montar(raiz) {
      const nivel = Problemas.NIVELES.find(n => n.id === elegido.nivel);
      D = { nivel, parejas: crearParejas(nivel.id), restante: elegido.segundos * 1000, fase: "espera", tiempo: UI.temporizadores(), pausa: false };
      D.reloj = el("b", {}, texto(D.restante));
      D.sub = el("span", {}, nivel.nombre);
      D.lados = EQUIPOS.map((e, i) => crearLado(e, i));
      D.campo = el("div", { class: "du-campo" }, D.lados[0].raiz, D.lados[1].raiz);
      raiz.append(el("div", { class: "du" },
        el("div", { class: "du-cab" }, D.lados[0].cab,
          el("div", { class: "du-reloj" }, D.reloj, D.sub, el("button", { class: "du-salir", onclick: () => App.ir("duelo") }, "✕ Salir")),
          D.lados[1].cab),
        D.campo));
      D.lados.forEach(pedirPreparado);
    },
    async antesDeSalir() {
      if (!D || !["cuenta", "juego", "desempate"].includes(D.fase)) return true;
      if (document.querySelector(".modal-fondo")) return false;
      D.pausa = true;
      const si = await UI.confirmar("Salir del duelo", "El duelo no ha terminado y se perderá el marcador. ¿Salir?", "Salir", "Seguir jugando");
      if (D && !si) { D.pausa = false; D.marca = performance.now(); }
      return !!si;
    },
    alInactividad() { if (D) D.fase = "fin"; App.ir("inicio"); },
    desmontar() {
      if (!D) return;
      clearInterval(D.intervalo);
      D.tiempo.terminar();
      D.lados.forEach(l => l.tablero && l.tablero.destruir());
      D = null;
    }
  };

  const texto = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const esperar = ms => (D ? D.tiempo.esperar(ms) : new Promise(() => {}));
  const jugando = () => !!D && (D.fase === "juego" || D.fase === "desempate");

  function crearLado(equipo, i) {
    const l = { equipo, i, puntos: 0, fallos: 0, racha: 0, mejor: 0, n: -1, vez: 0, listo: false };
    l.marcador = el("span", { class: "pt" }, "0");
    l.cab = el("div", { class: "du-eq " + equipo.id }, el("span", { class: "du-nombre" }, el("span", {}, "Equipo "), equipo.nombre.slice(7)), l.marcador);
    l.raiz = el("div", { class: "du-lado " + equipo.id });
    return l;
  }

  function pedirPreparado(l) {
    const tocar = el("button", { class: "du-listo" }, el("span", { class: "du-gordo" }, "Tocad aquí", el("br"), "para empezar"),
      el("span", { class: "du-nota" }, "Cada equipo tiene problemas distintos: mirar al otro lado no ayuda."));
    // «pointerdown» y no «click»: los dos equipos pueden tocar a la vez
    tocar.addEventListener("pointerdown", () => {
      if (!D || l.listo || D.fase !== "espera") return;
      l.listo = true;
      Sonido.tocar("poner");
      l.raiz.replaceChildren(el("div", { class: "du-gordo" }, "✓", el("br"), "¡Equipo preparado!"), el("p", { class: "du-nota" }, `Esperando a que toque ${D.lados[1 - l.i].equipo.el}…`));
      if (D.lados.every(x => x.listo)) cuentaAtras();
    });
    l.raiz.replaceChildren(tocar);
  }

  async function cuentaAtras() {
    const yo = D;
    D.fase = "cuenta";
    D.lados.forEach(l => {
      l.orden = el("div", { class: "du-orden" }, " ");
      l.zona = el("div", { class: "du-tablero" });
      l.raiz.replaceChildren(l.orden, l.zona);
      const guardada = Store.ajustes().ultimaConfig || {};
      l.config = Object.assign({}, CONFIG_INICIAL, guardada, { animacion: guardada.animacion === "no" ? "no" : "sutil", velocidad: 1.4 });
      l.tablero = new Tablero(l.zona, {
        config: l.config, interactivo: true,
        puedeMover: (sq, cod) => jugando() && !D.pausa && !l.ocupado && cod[0] === l.color,
        destinos: sq => Reglas.destinos(l.juego, sq),
        alMover: (de, a) => jugar(l, de, a)
      });
    });
    const disco = el("div", { class: "du-disco" });
    D.campo.append(disco);
    for (const n of [3, 2, 1]) {
      while (D === yo && D.pausa) await esperar(200);
      if (D !== yo) return;
      disco.textContent = n;
      Sonido.tocar("reloj");
      await esperar(850);
      if (D !== yo) return;
    }
    while (D === yo && D.pausa) await esperar(200);
    if (D !== yo) return;
    disco.remove();
    D.fase = "juego";
    D.marca = performance.now();
    D.intervalo = setInterval(tictac, 100);
    D.lados.forEach(siguiente);
  }

  function tictac() {
    if (!jugando() || D.pausa) return;
    const ahora = performance.now(), antes = D.restante;
    D.restante -= ahora - D.marca;
    D.marca = ahora;
    if (D.fase === "juego") D.reloj.textContent = texto(Math.max(0, D.restante));
    const s = Math.ceil(D.restante / 1000);
    D.reloj.classList.toggle("du-poco", D.fase === "juego" && s <= 10);
    if (D.fase === "juego" && s <= 10 && s > 0 && s !== Math.ceil(antes / 1000)) Sonido.tocar("reloj");
    if (D.restante > 0) return;
    if (D.fase === "juego" && D.lados[0].puntos === D.lados[1].puntos) desempate(); else acabar();
  }

  /* Con empate, una pareja nueva: gana quien acierte primero */
  function desempate() {
    D.fase = "desempate";
    D.restante = DESEMPATE_MAXIMO * 1000;
    D.reloj.textContent = "⚡";
    D.reloj.classList.remove("du-poco");
    D.sub.textContent = "Desempate";
    Sonido.tocar("aviso");
    const n = Math.max(...D.lados.map(l => l.n));
    D.lados.forEach(l => { l.n = n; siguiente(l); });
    UI.aviso("¡Empate! Gana quien resuelva el siguiente problema", 3500);
  }

  function parejaDe(n) {
    if (n >= D.parejas.length) D.parejas.push(...crearParejas(D.nivel.id));
    return D.parejas[n];
  }

  async function siguiente(l) {
    const p = parejaDe(++l.n)[l.i], vez = ++l.vez, vale = () => jugando() && l.vez === vez;
    usados.add(p[0]);
    quitarCapa(l);
    Object.assign(l, { p, sol: p[2].split(" "), k: 1, errores: 0, ocupado: true, juego: new Reglas.Chess(p[1]) });
    l.color = l.juego.turn() === "w" ? "b" : "w";
    const T = l.tablero;
    T.limpiarEfectos(); T.deseleccionar();
    T.setOrientacion(l.color);
    T.marcarUltima(null, null); T.marcarJaque(null);
    l.orden.replaceChildren(`Juegan las ${l.color === "w" ? "blancas" : "negras"}`, el("i", {}, Problemas.etiquetaTemas(p[4]).split(" · ")[0]),
      l.racha >= 3 ? el("i", { class: "racha", title: "Aciertos seguidos" }, `🔥 ${l.racha}`) : "");
    await T.ponerPosicion(l.juego.fen(), { animar: false, sonido: false });
    await esperar(450);
    if (!vale()) return;
    await mostrar(l, Problemas.moverUci(l.juego, l.sol[0]));
    if (vale()) l.ocupado = false;
  }

  async function mostrar(l, m, animar = true) {
    l.tablero.marcarUltima(m.from, m.to);
    l.tablero.marcarJaque(Reglas.reyEnJaque(l.juego));
    await l.tablero.ponerPosicion(l.juego.fen(), animar ? { pista: { de: m.from, a: m.to, promocion: m.promotion || null } } : { animar: false });
  }

  async function jugar(l, de, a) {
    if (!jugando() || D.pausa || l.ocupado) return;
    l.ocupado = true;
    const vez = l.vez, vale = () => jugando() && l.vez === vez;
    let promocion;
    const pieza = l.juego.get(de);
    if (pieza && pieza.type === "p" && (a[1] === "8" || a[1] === "1")) {
      promocion = await elegirPieza(l);
      if (!vale()) return;
    }
    let m;
    try { m = l.juego.move({ from: de, to: a, promotion: promocion }); } catch (e) { l.tablero.recolocar(); l.ocupado = false; return; }
    const buena = Problemas.uciDe(m) === l.sol[l.k] || l.juego.isCheckmate();   // cualquier mate vale
    await mostrar(l, m);
    if (!vale()) return;
    if (!buena) return fallo(l, vale);
    l.k++;
    if (l.k >= l.sol.length || l.juego.isCheckmate()) return acierto(l, vale);
    await esperar(300);
    if (!vale()) return;
    await mostrar(l, Problemas.moverUci(l.juego, l.sol[l.k++]));
    if (vale()) l.ocupado = false;
  }

  /* Coronación: se elige dentro del propio tablero, para no interrumpir al otro equipo */
  function elegirPieza(l) {
    return new Promise(res => {
      const c = capa(l, "corona", ...["q", "r", "b", "n"].map(t => {
        const b = el("button", { "aria-label": { q: "Dama", r: "Torre", b: "Alfil", n: "Caballo" }[t] }, el("img", { alt: "", src: rutaPieza(l.config.piezas, l.color + t.toUpperCase()) }));
        b.addEventListener("pointerdown", ev => { ev.stopPropagation(); quitarCapa(l); res(t); });
        return b;
      }));
      c.addEventListener("pointerdown", ev => ev.stopPropagation());
    });
  }
  function capa(l, clase, ...hijos) { quitarCapa(l); l.capa = el("div", { class: "du-capa " + clase }, ...hijos); l.zona.append(l.capa); return l.capa; }
  function quitarCapa(l) { if (l.capa) { l.capa.remove(); l.capa = null; } }

  async function acierto(l, vale) {
    l.puntos++;
    l.racha++;
    l.mejor = Math.max(l.mejor, l.racha);
    l.marcador.textContent = l.puntos;
    l.marcador.classList.remove("salta"); void l.marcador.offsetWidth; l.marcador.classList.add("salta");
    Sonido.tocar("promo");
    if (D.fase === "desempate") { acabar(); return; }
    const mas = el("div", { class: "du-mas" }, "✓ +1");
    l.zona.append(mas);
    await esperar(750);
    mas.remove();
    if (vale()) siguiente(l);
  }

  async function fallo(l, vale) {
    l.fallos++; l.errores++; l.racha = 0;
    const cambia = l.errores >= FALLOS_MAXIMOS;
    Sonido.tocar("error");
    const num = el("b", {}, BLOQUEO);
    capa(l, "mal", num, el("span", {}, cambia ? "Tres fallos: cambiamos de problema" : `Esa no era (fallo ${l.errores} de ${FALLOS_MAXIMOS})`));
    for (let s = BLOQUEO; s > 0; s--) {
      num.textContent = s;
      await esperar(1000);
      while (vale() && D.pausa) await esperar(200);
      if (!vale()) return;
    }
    if (cambia) { siguiente(l); return; }
    l.juego.undo();
    await mostrar(l, l.juego.history({ verbose: true }).pop(), false);
    quitarCapa(l);
    if (vale()) l.ocupado = false;
  }

  /* ---------- Final ---------- */
  function acabar() {
    if (!jugando()) return;
    const desempatado = D.fase === "desempate";
    D.fase = "fin";
    D.campo.parentNode.classList.add("acabado");
    clearInterval(D.intervalo);
    D.reloj.textContent = desempatado ? "⚡" : "0:00";
    D.reloj.classList.remove("du-poco");
    D.sub.textContent = desempatado ? "Desempate" : "¡Tiempo!";
    const [a, b] = D.lados, gana = a.puntos === b.puntos ? null : a.puntos > b.puntos ? a : b;
    document.querySelectorAll(".modal-fondo").forEach(m => m.remove());
    Sonido.tocar(gana ? "promo" : "tablas");
    for (const l of D.lados) {
      l.tablero.destruir(); l.tablero = null;
      l.raiz.classList.add(gana === l ? "gana" : gana ? "pierde" : "empata");
      l.raiz.replaceChildren(
        gana === l ? el("div", { class: "du-copa" }, "🏆") : "",
        el("div", { class: "du-gordo" }, gana === l ? "¡Gana" : gana ? "¡Buen duelo!" : "¡Empate!", ...(gana === l ? [el("br"), l.equipo.el + "!"] : [])),
        el("p", { class: "du-nota" }, `${l.puntos} ${l.puntos === 1 ? "acierto" : "aciertos"} · ${l.fallos} ${l.fallos === 1 ? "fallo" : "fallos"}` + (l.mejor > 1 ? ` · mejor racha: ${l.mejor}` : "")));
      if (gana === l) confeti(l.raiz);
    }
    // Los botones tardan un momento: así no se pulsan sin querer con las últimas jugadas
    const botones = el("div", { class: "du-botones" },
      el("button", { class: "du-btn blanco", onclick: () => App.ir("duelo-juego") }, "⚡ Revancha"),
      el("button", { class: "du-btn", onclick: () => App.ir("duelo") }, "Cambiar nivel"),
      el("button", { class: "du-btn", onclick: () => App.ir("inicio") }, "Salir"));
    D.campo.append(botones);
    esperar(1200).then(() => botones.classList.add("visibles"));
  }

  function confeti(raiz) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cols = ["#ffffff", "#f2c14e", "#2f7de1", "#e63946", "#2a9d8f"];
    for (let i = 0; i < 70; i++) raiz.append(el("i", { class: "du-confeti", style: `left:${Math.random() * 100}%;background:${cols[i % cols.length]};animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * 1.5}s` }));
  }

  window.Duelo = { motivo, tarjeta, crearParejas, get estado() { return D; } };
})();
