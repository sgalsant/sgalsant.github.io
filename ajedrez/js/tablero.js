/* Componente de tablero: dibuja la posición, anima los cambios, gestiona toques y arrastres,
 * resalta jugadas, dibuja flechas y marcas, y muestra los efectos de jaque y mate.
 * No conoce las reglas: quien lo usa le dice qué piezas se pueden mover y a dónde.
 */
(function () {
  const COLUMNAS = "abcdefgh";
  const COLORES_FLECHA = { verde: "#15781B", rojo: "#c62828", azul: "#1565c0", amarillo: "#e0a800" };
  const COLORES = { ...COLORES_FLECHA, mejor: "#8e24aa" };   // «mejor»: jugada recomendada; no se ofrece para dibujar
  const reducido = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function fenAMapa(fen) {
    const mapa = {};
    const filas = fen.split(" ")[0].split("/");
    filas.forEach((fila, i) => {
      let c = 0;
      for (const ch of fila) {
        if (/\d/.test(ch)) { c += +ch; continue; }
        const color = ch === ch.toUpperCase() ? "w" : "b";
        mapa[COLUMNAS[c] + (8 - i)] = color + ch.toUpperCase();
        c++;
      }
    });
    return mapa;
  }

  class Tablero {
    constructor(contenedor, opciones = {}) {
      this.op = Object.assign({
        orientacion: "w",
        rotulos: false,              // «▲ Blancas» y «▼ Negras» en el marco: de qué lado es cada bando y hacia dónde avanza
        interactivo: false,
        herramienta: "mover",        // "mover" | "flecha"
        colorFlecha: "verde",
        puedeMover: () => false,     // (casilla, codigo) => bool
        destinos: () => [],          // (casilla) => [{a, captura}]  · null = cualquier casilla
        alMover: () => {},           // (de, a)
        alTocarCasilla: null,        // (casilla) => true si consume el toque
        alDibujar: null,             // (de, a)
        arrastrar: true,             // false: solo se mueve con dos toques (pieza y destino)
        sonido: true
      }, opciones);
      this.config = Object.assign({}, window.CONFIG_INICIAL, opciones.config || {});
      this.mapa = {};
      this.elementos = {};           // casilla -> elemento de la pieza
      this.seleccion = null;
      this.flechas = [];
      this.marcas = [];
      this.animaciones = new Set();
      this.construir(contenedor);
      this.aplicarConfig();
    }

    /* ---------- Construcción ---------- */
    construir(contenedor) {
      const e = UI.el;
      this.raiz = e("div", { class: "tablero" });
      this.casillasEl = e("div", { class: "t-casillas" });
      this.resaltes = e("div", { class: "t-capa t-resaltes" });
      this.piezasEl = e("div", { class: "t-capa t-piezas" });
      this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      this.svg.setAttribute("viewBox", "0 0 8 8");
      this.svg.setAttribute("class", "t-capa t-flechas");
      this.fx = e("div", { class: "t-capa t-fx" });
      this.marcaAgua = e("div", { class: "t-marca-agua", "aria-hidden": "true" });   // debajo de piezas, resaltes y flechas
      this.bannerEl = e("div", { class: "t-banner" }, e("span"));
      this.raiz.append(this.casillasEl, this.marcaAgua, this.resaltes, this.piezasEl, this.svg, this.fx, this.bannerEl);
      // Marco con las coordenadas por fuera del tablero, en los cuatro lados
      this.bordes = { arriba: e("div", { class: "t-borde arriba" }), abajo: e("div", { class: "t-borde abajo" }),
        izq: e("div", { class: "t-borde izq" }), der: e("div", { class: "t-borde der" }) };
      this.marco = e("div", { class: "tablero-marco" + (this.op.rotulos ? " con-rotulos" : "") }, this.raiz, ...Object.values(this.bordes));
      this.rotacion = 0;
      contenedor.append(this.marco);
      this.dibujarCasillas();
      this.raiz.addEventListener("pointerdown", ev => this.alPulsar(ev));
      this.raiz.addEventListener("contextmenu", ev => ev.preventDefault());
    }

    dibujarCasillas() {
      this.casillasEl.innerHTML = "";
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const sq = this.casillaDeXY(x, y);
        const claro = (COLUMNAS.indexOf(sq[0]) + +sq[1]) % 2 === 0;   // a1 oscura y h1 clara (la casilla de abajo a la derecha de cada jugador es clara)
        const d = UI.el("div", { class: "t-casilla " + (claro ? "claro" : "oscuro"), "data-sq": sq });
        this.casillasEl.append(d);
      }
      if (this.bordes) {
        const cols = this.op.orientacion === "w" ? "abcdefgh" : "hgfedcba";
        const filas = this.op.orientacion === "w" ? "87654321" : "12345678";
        for (const [k, txt] of [["arriba", cols], ["abajo", cols], ["izq", filas], ["der", filas]]) {
          this.bordes[k].innerHTML = "";
          for (const ch of txt) this.bordes[k].append(UI.el("span", {}, ch));
        }
        if (this.op.rotulos) for (const k of ["arriba", "abajo"]) {
          const blancas = (k === "abajo") === (this.op.orientacion === "w");
          this.bordes[k].append(UI.el("b", { class: "t-rotulo " + (blancas ? "blancas" : "negras") }, (k === "abajo" ? "▲ " : "▼ ") + (blancas ? "Blancas" : "Negras")));
        }
      }
    }

    xyDeCasilla(sq) {
      const f = COLUMNAS.indexOf(sq[0]), r = +sq[1];
      return this.op.orientacion === "w" ? [f, 8 - r] : [7 - f, r - 1];
    }
    casillaDeXY(x, y) {
      return this.op.orientacion === "w" ? COLUMNAS[x] + (8 - y) : COLUMNAS[7 - x] + (y + 1);
    }
    /* Punto de la pantalla -> coordenadas dentro del tablero sin girar (en píxeles). */
    aLocal(cx, cy) {
      const r = this.raiz.getBoundingClientRect();
      const lado = r.width;
      let vx = cx - (r.left + r.width / 2), vy = cy - (r.top + r.height / 2);
      const a = (-this.rotacion * Math.PI) / 180;
      const c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
      [vx, vy] = [vx * c - vy * s, vx * s + vy * c];
      return [vx + lado / 2, vy + lado / 2, lado];
    }
    casillaDePunto(cx, cy) {
      const [lx, ly, lado] = this.aLocal(cx, cy);
      const x = Math.floor((lx / lado) * 8), y = Math.floor((ly / lado) * 8);
      if (x < 0 || x > 7 || y < 0 || y > 7) return null;
      return this.casillaDeXY(x, y);
    }
    colocar(el, sq) {
      const [x, y] = this.xyDeCasilla(sq);
      el.style.left = x * 12.5 + "%";
      el.style.top = y * 12.5 + "%";
    }

    /* ---------- Configuración ---------- */
    setConfig(config) {
      this.config = Object.assign({}, this.config, config);
      this.aplicarConfig();
    }
    aplicarConfig() {
      const t = infoTablero(this.config.tablero);
      this.raiz.style.setProperty("--claro", t.claro);
      this.raiz.style.setProperty("--oscuro", t.oscuro);
      // Tableros con marco propio y marca de agua (diseño del 60 aniversario)
      this.marco.classList.toggle("marco-propio", !!t.marco);
      if (t.marco) this.marco.style.setProperty("--marco", t.marco); else this.marco.style.removeProperty("--marco");
      this.marcaAgua.style.backgroundImage = t.marcaAgua ? `url("${t.marcaAgua}")` : "";
      this.marcaAgua.hidden = !t.marcaAgua;
      this.marcaAgua.classList.toggle("visible", !!t.marcaAgua && !!this.conMarca);
      Sonido.activo = !!this.config.sonido;
      for (const [sq, el] of Object.entries(this.elementos)) el.firstChild.src = rutaPieza(this.config.piezas, this.mapa[sq]);
    }
    setOrientacion(c) {
      if (c === this.op.orientacion) return;
      this.op.orientacion = c;
      this.dibujarCasillas();
      for (const [sq, el] of Object.entries(this.elementos)) this.colocar(el, sq);
      this.redibujarResaltes();
      this.dibujarFlechas();
      if (this.alGirar) this.alGirar();
    }
    girar() { this.setOrientacion(this.op.orientacion === "w" ? "b" : "w"); }

    /* ---------- Animación ---------- */
    get modo() { return reducido() ? "no" : this.config.animacion; }
    ms(t) { return t / (this.config.velocidad || 1); }
    animar(el, frames, opciones) {
      if (this.modo === "no") return Promise.resolve();
      const a = el.animate(frames, Object.assign({}, opciones, { duration: this.ms(opciones.duration) }));
      this.animaciones.add(a);
      return a.finished.catch(() => {}).finally(() => this.animaciones.delete(a));
    }
    terminarAnimaciones() { [...this.animaciones].forEach(a => { try { a.finish(); } catch (e) { a.cancel(); } }); }

    crearPieza(codigo, sq) {
      const el = UI.el("div", { class: "t-pieza " + (codigo[0] === "b" ? "negra" : "blanca") }, UI.el("img", { alt: "", draggable: "false", src: rutaPieza(this.config.piezas, codigo) }));
      this.colocar(el, sq);
      this.piezasEl.append(el);
      return el;
    }

    /* Pasa a una nueva posición. pista = {de, a, promocion} de la jugada, si se conoce. */
    async ponerPosicion(fenOMapa, { animar = true, pista = null, sonido = true } = {}) {
      this.terminarAnimaciones();
      this.limpiarEfectos();
      this.deseleccionar();
      const nuevo = typeof fenOMapa === "string" ? fenAMapa(fenOMapa) : Object.assign({}, fenOMapa);
      const viejo = this.mapa;
      const quitadas = Object.keys(viejo).filter(sq => viejo[sq] !== nuevo[sq]);
      const puestas = Object.keys(nuevo).filter(sq => viejo[sq] !== nuevo[sq]);
      const pares = [];
      const sacar = (lista, sq) => lista.splice(lista.indexOf(sq), 1);

      if (pista && quitadas.includes(pista.de) && puestas.includes(pista.a)) {
        pares.push([pista.de, pista.a]); sacar(quitadas, pista.de); sacar(puestas, pista.a);
      }
      // El resto de piezas que cambian de casilla (por ejemplo, la torre en el enroque o al retroceder)
      for (const a of [...puestas]) {
        const candidatas = quitadas.filter(q => viejo[q] === nuevo[a] && nuevo[q] !== viejo[q]);
        if (!candidatas.length) continue;
        const [ax, ay] = this.xyDeCasilla(a);
        candidatas.sort((p, q) => {
          const [px, py] = this.xyDeCasilla(p), [qx, qy] = this.xyDeCasilla(q);
          return Math.hypot(px - ax, py - ay) - Math.hypot(qx - ax, qy - ay);
        });
        pares.push([candidatas[0], a]); sacar(quitadas, candidatas[0]); sacar(puestas, a);
      }

      const elViejos = this.elementos;
      const elNuevos = {};
      for (const sq of Object.keys(nuevo)) if (viejo[sq] === nuevo[sq]) elNuevos[sq] = elViejos[sq];
      const sinAnim = !animar || this.modo === "no";
      const arrastre = this.ultimoArrastre; this.ultimoArrastre = null;
      const promesas = [];
      const capturadas = [];

      for (const [de, a] of pares) {
        const el = elViejos[de];
        elNuevos[a] = el;
        const cambiaTipo = viejo[de] !== nuevo[a];
        const yaArrastrada = arrastre && arrastre.de === de && arrastre.a === a;
        if (sinAnim || yaArrastrada) {
          this.colocar(el, a);
          if (cambiaTipo) el.firstChild.src = rutaPieza(this.config.piezas, nuevo[a]);
        } else {
          promesas.push(this.deslizar(el, de, a, { salto: viejo[de][1] === "N" || (pares.length > 1 && viejo[de][1] === "R") })
            .then(() => cambiaTipo && this.transformar(el, a, nuevo[a])));
        }
      }
      for (const sq of quitadas) {
        const el = elViejos[sq];
        if (!el) continue;
        capturadas.push(sq);
        if (sinAnim) el.remove();
        else promesas.push(this.desvanecer(el, sq, viejo[sq], pares.some(p => p[1] === sq) && this.modo === "divertido"));
      }
      for (const sq of puestas) {
        const el = this.crearPieza(nuevo[sq], sq);
        elNuevos[sq] = el;
        if (!sinAnim) promesas.push(this.aparecer(el));
      }
      this.mapa = nuevo;
      this.elementos = elNuevos;
      this.redibujarResaltes();

      if (sonido && animar && (pares.length || quitadas.length || puestas.length)) {
        const promo = pares.some(([de, a]) => viejo[de] !== nuevo[a]);
        if (promo) Sonido.tocar("promo");
        else if (capturadas.length && pares.length) Sonido.tocar("captura");
        else if (pares.length) Sonido.tocar("mover");
        else if (puestas.length) Sonido.tocar("poner");
        else Sonido.tocar("quitar");
      }
      await Promise.all(promesas);
    }

    deslizar(el, de, a, { salto }) {
      const [x1, y1] = this.xyDeCasilla(de), [x2, y2] = this.xyDeCasilla(a);
      this.colocar(el, a);
      const dx = (x1 - x2) * 100, dy = (y1 - y2) * 100;
      const dist = Math.hypot(x1 - x2, y1 - y2);
      const div = this.modo === "divertido";
      const alto = salto && div ? -45 : div ? -12 : 0;
      el.classList.add("moviendo");
      return this.animar(el, [
        { transform: `translate(${dx}%,${dy}%) scale(1)` },
        { transform: `translate(${dx / 2}%,${dy / 2 + alto}%) scale(${div ? 1.15 : 1.03})`, offset: 0.5 },
        { transform: "translate(0,0) scale(1)" }
      ], { duration: (div ? 200 : 140) + dist * (div ? 45 : 30), easing: "cubic-bezier(.25,.8,.3,1)" })
        .then(() => div && this.animar(el, [{ transform: "scale(1,1)" }, { transform: "scale(1.08,.9)" }, { transform: "scale(1,1)" }], { duration: 140, easing: "ease-out" }))
        .then(() => el.classList.remove("moviendo"));
    }

    async desvanecer(el, sq, codigo, tras) {
      el.classList.add("cayendo");
      if (tras) await new Promise(r => setTimeout(r, this.ms(180)));
      if (this.modo === "divertido") {
        this.particulas(sq, codigo[0] === "w" ? "#ffffff" : "#222222", 14);
        this.temblor();
      }
      await this.animar(el, [
        { transform: "scale(1) rotate(0)", opacity: 1 },
        { transform: "scale(1.2) rotate(-12deg)", opacity: 0.9, offset: 0.25 },
        { transform: "scale(0) rotate(45deg)", opacity: 0 }
      ], { duration: this.modo === "divertido" ? 380 : 200, easing: "ease-in" });
      el.remove();
    }

    aparecer(el) {
      return this.animar(el, [{ transform: "scale(0)" }, { transform: "scale(1.15)", offset: 0.7 }, { transform: "scale(1)" }],
        { duration: 260, easing: "ease-out" });
    }

    async transformar(el, sq, codigo) {
      this.destello(sq);
      if (this.modo === "divertido") this.particulas(sq, "#ffd166", 20);
      await this.animar(el, [{ transform: "scale(1)" }, { transform: "scale(0) rotate(180deg)" }], { duration: 200 });
      el.firstChild.src = rutaPieza(this.config.piezas, codigo);
      await this.animar(el, [{ transform: "scale(0) rotate(-180deg)" }, { transform: "scale(1.3)", offset: 0.7 }, { transform: "scale(1)" }], { duration: 360, easing: "ease-out" });
    }

    particulas(sq, color, n) {
      if (this.modo !== "divertido") return;
      const [x, y] = this.xyDeCasilla(sq);
      const ancho = this.raiz.clientWidth / 8;
      for (let i = 0; i < n; i++) {
        const t = 4 + Math.random() * 7;
        const p = UI.el("div", { class: "t-particula" });
        Object.assign(p.style, { width: t + "px", height: t + "px", background: color,
          left: `calc(${x * 12.5 + 6.25}% - ${t / 2}px)`, top: `calc(${y * 12.5 + 6.25}% - ${t / 2}px)` });
        this.fx.append(p);
        const ang = Math.random() * Math.PI * 2, r = ancho * (0.5 + Math.random() * 0.8);
        this.animar(p, [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${Math.cos(ang) * r}px,${Math.sin(ang) * r}px) scale(.3)`, opacity: 0 }],
          { duration: 500 + Math.random() * 300, easing: "cubic-bezier(.1,.8,.3,1)" }).then(() => p.remove());
      }
    }
    temblor() {
      this.animar(this.raiz, [{ transform: "translate(0,0)" }, { transform: "translate(-3px,2px)" }, { transform: "translate(3px,-2px)" }, { transform: "translate(-2px,1px)" }, { transform: "translate(0,0)" }], { duration: 220 });
    }
    destello(sq) {
      if (this.modo === "no") return;
      const d = UI.el("div", { class: "t-destello" });
      this.colocar(d, sq);
      this.fx.append(d);
      this.animar(d, [{ transform: "scale(.2)", opacity: 1 }, { transform: "scale(2.4)", opacity: 0 }], { duration: 600, easing: "ease-out" }).then(() => d.remove());
    }

    /* ---------- Efectos de final ---------- */
    async efectoMate(sqRey, { ocultarTras = 0 } = {}) {
      const rey = this.elementos[sqRey];
      Sonido.tocar("mate");
      if (rey && this.modo !== "no") {
        await new Promise(r => setTimeout(r, this.ms(250)));
        const a = rey.animate([{ transform: "rotate(0)" }, { transform: "rotate(-10deg)", offset: 0.3 }, { transform: "rotate(90deg) translate(10%,0)" }],
          { duration: this.ms(700), easing: "cubic-bezier(.5,0,.8,.5)", fill: "forwards" });
        this.animacionMate = a;
        await a.finished.catch(() => {});
      } else if (rey) {
        rey.style.transform = "rotate(90deg)";
      }
      this.banner("¡Jaque mate!");
      this.confeti();
      if (ocultarTras) setTimeout(() => this.bannerEl.classList.remove("visible"), this.ms(ocultarTras));
    }
    banner(texto) {
      this.bannerEl.firstChild.textContent = texto;
      this.bannerEl.classList.add("visible");
      const c = this.raiz.classList.contains("derechas") ? -this.rotacion : 0;   // se mantiene derecho en la pantalla de pared
      if (this.modo !== "no") this.bannerEl.firstChild.animate(
        [{ transform: `rotate(${c}deg) scale(.4) rotate(-6deg)` }, { transform: `rotate(${c}deg) scale(1.1) rotate(2deg)`, offset: 0.7 }, { transform: `rotate(${c}deg) scale(1)` }],
        { duration: this.ms(600), easing: "ease-out" });
    }
    confeti() {
      if (this.modo !== "divertido") return;
      const cols = ["#e63946", "#f4a261", "#2a9d8f", "#457b9d", "#ffd166", "#8338ec"];
      const alto = this.raiz.clientHeight;
      for (let i = 0; i < 70; i++) {
        const p = UI.el("div", { class: "t-particula confeti" });
        Object.assign(p.style, { background: cols[i % cols.length], left: Math.random() * 100 + "%", top: "-20px" });
        this.fx.append(p);
        p.animate([{ transform: "translateY(0) rotate(0)", opacity: 1 }, { transform: `translateY(${alto * (0.8 + Math.random() * 0.4)}px) rotate(${Math.random() * 720}deg)`, opacity: 0.2 }],
          { duration: this.ms(1400 + Math.random() * 1200), delay: Math.random() * 400, easing: "ease-in" }).finished.then(() => p.remove());
      }
    }
    limpiarEfectos() {
      this.bannerEl.classList.remove("visible");
      if (this.animacionMate) { this.animacionMate.cancel(); this.animacionMate = null; }
      Object.values(this.elementos).forEach(el => (el.style.transform = ""));
      this.fx.innerHTML = "";
    }

    /* ---------- Resaltes ---------- */
    marcarUltima(de, a) { this.ultima = de && a ? [de, a] : null; this.redibujarResaltes(); }
    setEstrellas(lista) { this.estrellas = lista; this.redibujarResaltes(); }   // metas de los desafíos del tutorial
    marcarJaque(sq) { this.jaque = sq || null; this.redibujarResaltes(); }
    redibujarResaltes() {
      this.resaltes.innerHTML = "";
      const poner = (sq, clase) => { const d = UI.el("div", { class: "t-resalte " + clase }); this.colocar(d, sq); this.resaltes.append(d); return d; };
      if (this.ultima) this.ultima.forEach(sq => poner(sq, "ultima"));
      if (this.jaque) poner(this.jaque, "jaque");
      (this.estrellas || []).forEach(sq => (poner(sq, "estrella").textContent = "★"));
      if (this.seleccion) {
        poner(this.seleccion.sq, "seleccion");
        (this.seleccion.destinos || []).forEach(d => poner(d.a, d.enroque960 ? "anillo enroque" : d.captura ? "anillo" : "punto"));
      }
    }

    /* ---------- Flechas y marcas ---------- */
    setFlechas(flechas = [], marcas = []) { this.flechas = flechas; this.marcas = marcas; this.dibujarFlechas(); }
    dibujarFlechas() {
      const ns = "http://www.w3.org/2000/svg";
      this.svg.innerHTML = "";
      const defs = document.createElementNS(ns, "defs");
      for (const [nombre, color] of Object.entries(COLORES)) {
        const m = document.createElementNS(ns, "marker");
        m.setAttribute("id", "punta-" + nombre + this.idUnico());
        m.setAttribute("viewBox", "0 0 10 10"); m.setAttribute("refX", "5"); m.setAttribute("refY", "5");
        m.setAttribute("markerWidth", "3"); m.setAttribute("markerHeight", "3"); m.setAttribute("orient", "auto");
        const p = document.createElementNS(ns, "path"); p.setAttribute("d", "M0,0 L10,5 L0,10 z"); p.setAttribute("fill", color);
        m.append(p); defs.append(m);
      }
      this.svg.append(defs);
      const centro = sq => { const [x, y] = this.xyDeCasilla(sq); return [x + 0.5, y + 0.5]; };
      for (const m of this.marcas) {
        const [cx, cy] = centro(m.sq);
        const c = document.createElementNS(ns, "circle");
        c.setAttribute("cx", cx); c.setAttribute("cy", cy); c.setAttribute("r", 0.44);
        c.setAttribute("fill", "none"); c.setAttribute("stroke", COLORES[m.color] || m.color); c.setAttribute("stroke-width", 0.08); c.setAttribute("opacity", 0.85);
        this.svg.append(c);
      }
      for (const f of this.previa ? [...this.flechas, this.previa] : this.flechas) {
        const [x1, y1] = centro(f.de), [x2, y2] = centro(f.a);
        const ddx = x2 - x1, ddy = y2 - y1;
        // Salto de caballo: dos casillas en línea y una de lado, como se mueve el caballo
        const caballo = (Math.abs(ddx) === 1 && Math.abs(ddy) === 2) || (Math.abs(ddx) === 2 && Math.abs(ddy) === 1);
        const [cx, cy] = caballo ? (Math.abs(ddx) === 2 ? [x2, y1] : [x1, y2]) : [x1, y1];
        const largo = Math.hypot(x2 - cx, y2 - cy);
        const k = (largo - 0.35) / largo;
        const fin = [cx + (x2 - cx) * k, cy + (y2 - cy) * k];
        const l = document.createElementNS(ns, "polyline");
        l.setAttribute("points", (caballo ? [[x1, y1], [cx, cy], fin] : [[x1, y1], fin]).map(p => p.join(",")).join(" "));
        l.setAttribute("fill", "none");
        l.setAttribute("stroke", COLORES[f.color] || f.color); l.setAttribute("stroke-width", 0.16);
        l.setAttribute("stroke-linecap", "round"); l.setAttribute("stroke-linejoin", "round"); l.setAttribute("opacity", f === this.previa ? 0.55 : 0.8);
        l.setAttribute("marker-end", `url(#punta-${f.color}${this.idUnico()})`);
        this.svg.append(l);
      }
    }
    idUnico() { if (!this._id) this._id = "-" + Math.random().toString(36).slice(2, 8); return this._id; }

    /* ---------- Entrada táctil ---------- */
    setInteractivo(v) { this.op.interactivo = v; if (!v) this.deseleccionar(); }
    deseleccionar() { if (this.seleccion) { this.seleccion = null; this.redibujarResaltes(); } }

    /* Marca de agua del tablero (logo del 60 aniversario): solo se muestra, destacada, cuando la partida va a empezar,
       y se desvanece al seleccionar la primera pieza. Fuera de ese momento no aparece, para no distraer. */
    mostrarMarca(v) {
      this.conMarca = !!v;
      this.marcaAgua.classList.toggle("visible", this.conMarca && !this.marcaAgua.hidden);
    }

    seleccionar(sq) {
      if (this.conMarca) this.mostrarMarca(false);
      const destinos = this.op.destinos(sq);
      this.seleccion = { sq, destinos: destinos || [], libre: destinos === null || !!this.op.cualquierDestino };
      this.redibujarResaltes();
    }
    esDestino(sq) {
      if (!this.seleccion) return false;
      if (this.seleccion.libre) return sq !== this.seleccion.sq;
      return this.seleccion.destinos.some(d => d.a === sq);
    }

    /* Casilla final de una flecha que sale de «de» hacia el punto (cx, cy):
       - si el dedo está sobre un salto de caballo, ese salto (se dibuja en «L»);
       - si no, la dirección recta más cercana de las 8 (horizontal, vertical o diagonal), con el largo que marca
         el dedo y recortada para no salir del tablero. Cerca de la casilla de inicio devuelve la misma (marca). */
    destinoFlecha(de, cx, cy) {
      const [lx, ly, lado] = this.aLocal(cx, cy);
      const t = lado / 8;
      const [x0, y0] = this.xyDeCasilla(de);
      const dx = lx / t - (x0 + 0.5), dy = ly / t - (y0 + 0.5);
      const dentro = (x, y) => x >= 0 && x <= 7 && y >= 0 && y <= 7;
      const gx = x0 + Math.round(dx), gy = y0 + Math.round(dy);
      const ax = Math.abs(gx - x0), ay = Math.abs(gy - y0);
      if (((ax === 1 && ay === 2) || (ax === 2 && ay === 1)) && dentro(gx, gy) && Math.abs(dx - (gx - x0)) < 0.5 && Math.abs(dy - (gy - y0)) < 0.5) return this.casillaDeXY(gx, gy);
      if (Math.hypot(dx, dy) < 0.5) return de;
      const dir = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      const sx = Math.round(Math.cos(dir * Math.PI / 4)), sy = Math.round(Math.sin(dir * Math.PI / 4));
      let n = Math.max(1, Math.round(sx && sy ? (Math.abs(dx) + Math.abs(dy)) / 2 : Math.max(Math.abs(dx), Math.abs(dy))));
      while (n > 0 && !dentro(x0 + sx * n, y0 + sy * n)) n--;
      return n ? this.casillaDeXY(x0 + sx * n, y0 + sy * n) : de;
    }

    alPulsar(ev) {
      if (ev.button > 0) return;
      const sq = this.casillaDePunto(ev.clientX, ev.clientY);
      if (!sq) return;
      ev.preventDefault();

      if (this.op.herramienta === "flecha" && this.op.alDibujar) {
        // La flecha se ve mientras se arrastra, siempre recta (8 direcciones) o en «L» de caballo, y sin salir del tablero
        let a = sq;
        const mover = e => {
          const n = this.destinoFlecha(sq, e.clientX, e.clientY);
          if (n === a) return;
          a = n;
          this.previa = a !== sq ? { de: sq, a, color: this.op.colorFlecha } : null;
          this.dibujarFlechas();
        };
        const fin = e => {
          window.removeEventListener("pointermove", mover);
          window.removeEventListener("pointerup", fin);
          window.removeEventListener("pointercancel", fin);
          if (e.type === "pointerup") a = this.destinoFlecha(sq, e.clientX, e.clientY);
          this.previa = null;
          this.dibujarFlechas();
          if (e.type === "pointerup") this.op.alDibujar(sq, a);
        };
        window.addEventListener("pointermove", mover);
        window.addEventListener("pointerup", fin);
        window.addEventListener("pointercancel", fin);
        return;
      }
      if (!this.op.interactivo) return;
      if (this.op.alTocarCasilla && this.op.alTocarCasilla(sq)) return;

      // Tocar otra pieza del mismo color que la marcada cambia la selección (no se mueve encima de ella)
      if (this.seleccion && sq !== this.seleccion.sq && this.mapa[sq] && this.mapa[this.seleccion.sq] &&
          this.mapa[sq][0] === this.mapa[this.seleccion.sq][0] && this.op.puedeMover(sq, this.mapa[sq]) &&
          !this.seleccion.destinos.some(d => d.a === sq)) {   // (en Ajedrez 960 se enroca tocando el rey y después su torre)
        this.seleccionar(sq);
        if (this.seleccion && !this.seleccion.destinos.length) this.noPermitido(sq);
        if (this.op.arrastrar) this.iniciarArrastre(ev, sq, false);
        return;
      }
      if (this.seleccion && this.esDestino(sq)) {
        const de = this.seleccion.sq;
        this.deseleccionar();
        this.op.alMover(de, sq);
        return;
      }
      if (this.seleccion && this.seleccion.sq === sq) {
        if (this.op.arrastrar) this.iniciarArrastre(ev, sq, true); else this.deseleccionar();
        return;
      }
      if (this.mapa[sq] && this.op.puedeMover(sq, this.mapa[sq])) {
        this.seleccionar(sq);
        if (this.seleccion && !this.seleccion.destinos.length) this.noPermitido(sq);
        if (this.op.arrastrar) this.iniciarArrastre(ev, sq, false);
        return;
      }
      if (this.seleccion) this.noPermitido(this.seleccion.sq, sq);
      else if (this.mapa[sq]) this.noPermitido(sq);
      this.deseleccionar();
    }
    /* Se ha intentado algo que no se puede: tocar una pieza que no mueve, o llevarla de «de» a «a» */
    noPermitido(de, a = null) { if (this.op.alNoPermitido) this.op.alNoPermitido(de, a); }

    iniciarArrastre(ev, sq, yaSeleccionada) {
      const el = this.elementos[sq];
      if (!el) return;
      const lado = this.raiz.getBoundingClientRect().width / 8;
      const [x, y] = this.xyDeCasilla(sq);
      const ox = x * lado + lado / 2, oy = y * lado + lado / 2;   // centro de la casilla, en el tablero sin girar
      let arrastrando = false;
      const mover = e => {
        if (e.pointerId !== ev.pointerId) return;   // otro dedo (en el duelo se juega en dos tableros a la vez)
        const [lx, ly] = this.aLocal(e.clientX, e.clientY);
        const dx = lx - ox, dy = ly - oy;
        if (!arrastrando && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < lado * 0.15) return;
        arrastrando = true;
        el.classList.add("arrastrando");
        el.style.transform = `translate(${dx}px,${dy}px) scale(1.2)`;
      };
      const soltar = e => {
        if (e.pointerId !== ev.pointerId) return;
        window.removeEventListener("pointermove", mover);
        window.removeEventListener("pointerup", soltar);
        window.removeEventListener("pointercancel", soltar);
        el.classList.remove("arrastrando");
        if (!arrastrando) {
          if (yaSeleccionada) this.deseleccionar();   // segundo toque en la misma pieza: se suelta
          return;
        }
        const a = this.casillaDePunto(e.clientX, e.clientY);
        el.style.transform = "";
        if (a && a !== sq && this.esDestino(a)) {
          this.colocar(el, a);
          this.ultimoArrastre = { de: sq, a };
          this.deseleccionar();
          this.op.alMover(sq, a);
        } else if (a === sq) {
          // Se suelta en la misma casilla: queda seleccionada para tocar el destino
        } else {
          if (a) this.noPermitido(sq, a);
          this.deseleccionar();
        }
      };
      window.addEventListener("pointermove", mover);
      window.addEventListener("pointerup", soltar);
      window.addEventListener("pointercancel", soltar);
    }

    /* Gira el tablero (0, 90, 180 o 270 grados).
       modo "mesa": pantalla tumbada; las piezas negras se dibujan del revés para que las vea derechas su jugador.
       modo "pared": pantalla vertical en la pared; las piezas, coordenadas y carteles se mantienen derechos. */
    setRotacion(grados, modo = null) {
      this.rotacion = ((grados % 360) + 360) % 360;
      this.marco.style.transform = this.rotacion ? `rotate(${this.rotacion}deg)` : "";
      this.raiz.classList.toggle("enfrentado", modo === "mesa");
      this.raiz.classList.toggle("derechas", modo === "pared" && this.rotacion !== 0);
      this.marco.classList.toggle("derechas", modo === "pared" && this.rotacion !== 0);
      this.raiz.style.setProperty("--contra", -this.rotacion + "deg");
      this.marco.style.setProperty("--contra", -this.rotacion + "deg");
      if (this.alGirar) this.alGirar();
    }

    /* Devuelve cada pieza a su casilla (por ejemplo, si se cancela una jugada arrastrada). */
    recolocar() {
      this.ultimoArrastre = null;
      for (const [sq, el] of Object.entries(this.elementos)) { el.style.transform = ""; this.colocar(el, sq); }
    }

    destruir() { this.terminarAnimaciones(); this.marco.remove(); }
  }

  Tablero.fenAMapa = fenAMapa;
  Tablero.COLORES_FLECHA = COLORES_FLECHA;
  window.Tablero = Tablero;
})();
