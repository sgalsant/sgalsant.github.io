/* Utilidades de interfaz: pantallas, ventanas modales, avisos y formato. */
if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function () { this.textContent = ""; this.append.apply(this, arguments); };
(function () {
  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function el(tag, attrs = {}, ...hijos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const h of hijos.flat()) if (h != null && h !== false) e.append(h.nodeType ? h : document.createTextNode(h));
    return e;
  }

  /* Ventana modal. botones: [{texto, valor, clase}] — devuelve una promesa con el valor elegido. */
  function modal({ titulo, contenido, botones = [{ texto: "Aceptar", valor: true, clase: "prim" }], cerrable = true, clase = "", rotar = 0 }) {
    return new Promise(resolver => {
      const fondo = el("div", { class: "modal-fondo" });
      const caja = el("div", { class: "modal " + clase, role: "dialog", "aria-modal": "true" });
      if (titulo) caja.append(el("h2", {}, titulo));
      const cuerpo = el("div", { class: "modal-cuerpo" });
      if (typeof contenido === "string") cuerpo.innerHTML = contenido; else if (contenido) cuerpo.append(contenido);
      caja.append(cuerpo);
      const fila = el("div", { class: "modal-botones" });
      const cerrar = v => { fondo.remove(); document.removeEventListener("keydown", tecla); resolver(v); };
      botones.forEach(b => fila.append(el("button", { class: "btn " + (b.clase || ""), onclick: () => {
        if (b.antes && b.antes(cuerpo) === false) return;
        cerrar(typeof b.valor === "function" ? b.valor(cuerpo) : b.valor);
      } }, b.texto)));
      if (botones.length) caja.append(fila);
      rotar = ((rotar % 360) + 360) % 360;
      if (rotar) { caja.style.transform = `rotate(${rotar}deg)`; if (rotar % 180) caja.classList.add("de-lado"); }
      fondo.append(caja);
      if (cerrable) fondo.addEventListener("pointerdown", e => { if (e.target === fondo) cerrar(null); });
      const tecla = e => { if (e.key === "Escape" && cerrable) cerrar(null); };
      document.addEventListener("keydown", tecla);
      document.body.append(fondo);
      tecladoSeguro(cuerpo);
      const primero = $("input,textarea,select", caja);
      if (primero) setTimeout(() => primero.focus(), 50);
      modal.cerrarActual = () => cerrar(null);
    });
  }

  /* Teclado seguro para las contraseñas (campos input.pin de una ventana).
     En una pantalla táctil grande, quien mira desde lejos puede deducir la contraseña por dónde se pulsa, y el teclado
     del sistema además resalta en grande cada tecla. Por eso: teclado propio y pequeño, cifras que cambian de sitio
     en cada pulsación, sin resalte al pulsar y sin mostrar lo escrito (solo puntos). Para contraseñas con letras se
     puede pasar al teclado del dispositivo. Un teclado físico funciona siempre. */
  function tecladoSeguro(cuerpo) {
    const campos = $$("input.pin", cuerpo);
    if (!campos.length) return;
    const modos = new Map(campos.map(c => [c, c.getAttribute("inputmode") || "text"]));
    let activo = campos[0], seguro = true;
    const marcar = () => campos.forEach(c => c.classList.toggle("pin-activo", campos.length > 1 && seguro && c === activo));
    campos.forEach(c => { c.setAttribute("inputmode", "none"); c.addEventListener("focus", () => { activo = c; marcar(); }); });
    const barajar = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const rejilla = el("div", { class: "teclado-pin", role: "group", "aria-label": "Teclado para la contraseña" });
    const avisar = () => activo.dispatchEvent(new Event("input", { bubbles: true }));
    const tecla = (txt, accion, clase = "") => el("button", { type: "button", class: "tecla " + clase, tabindex: "-1", onclick: ev => { ev.preventDefault(); accion(); } }, txt);
    const pintar = () => {
      const d = barajar([..."0123456789"]);
      rejilla.replaceChildren(...d.slice(0, 9).map(n => tecla(n, () => escribir(n))),
        tecla("C", () => { activo.value = ""; avisar(); pintar(); }, "funcion"), tecla(d[9], () => escribir(d[9])),
        tecla("⌫", () => { activo.value = activo.value.slice(0, -1); avisar(); pintar(); }, "funcion"));
    };
    const escribir = n => {
      const max = activo.maxLength > 0 ? activo.maxLength : 20;
      if (activo.value.length < max) { activo.value += n; avisar(); }
      pintar();   // las cifras cambian de sitio en cada pulsación
    };
    const cambiar = el("button", { type: "button", class: "enlace cambiar-teclado", onclick: () => {
      seguro = !seguro;
      rejilla.hidden = !seguro;
      campos.forEach(c => c.setAttribute("inputmode", seguro ? "none" : modos.get(c)));
      cambiar.textContent = seguro ? "⌨ Usar el teclado del dispositivo (para letras)" : "🔢 Volver al teclado seguro";
      marcar();
      activo.focus();
    } }, "⌨ Usar el teclado del dispositivo (para letras)");
    pintar(); marcar();
    cuerpo.append(el("div", { class: "teclado-seguro" }, rejilla,
      el("p", { class: "nota" }, "Las cifras cambian de sitio en cada pulsación para que nadie pueda adivinar la contraseña mirando. Tapa el teclado con la otra mano si hay gente cerca."),
      cambiar));
  }

  const confirmar = (titulo, texto, si = "Sí", no = "No", rotar = 0) =>
    modal({ titulo, contenido: `<p>${texto}</p>`, rotar, botones: [{ texto: no, valor: false }, { texto: si, valor: true, clase: "prim" }] });

  async function pedirTexto(titulo, { valor = "", etiqueta = "", multilinea = false, max = 500 } = {}) {
    const campo = multilinea
      ? el("textarea", { rows: 4, maxlength: max })
      : el("input", { type: "text", maxlength: max });
    campo.value = valor;
    const cont = el("label", { class: "campo" }, etiqueta ? el("span", {}, etiqueta) : null, campo);
    const r = await modal({ titulo, contenido: cont, botones: [
      { texto: "Cancelar", valor: null },
      { texto: "Aceptar", valor: () => campo.value.trim(), clase: "prim" }
    ] });
    return r;
  }

  /* Contraseña del profesor. Si ya hay una sesión de profesor abierta, no se vuelve a pedir. */
  async function pedirPIN(titulo = "Modo docente") {
    if (window.App && App.profesorActivo()) { App.renovarSesion(); return true; }
    const pin = Store.ajustes().pin;
    const campo = el("input", { type: "password", inputmode: /^\d+$/.test(pin) ? "numeric" : "text", autocomplete: "off", maxlength: 20, class: "pin" });
    const cont = el("div", {}, el("p", {}, "Introduce la contraseña docente."), campo,
      el("p", { class: "nota", style: "margin-top:10px" }, "La sesión docente se cierra sola tras 60 segundos sin tocar la pantalla."));
    const valor = await modal({ titulo, contenido: cont, botones: [
      { texto: "Cancelar", valor: null },
      { texto: "Entrar", valor: () => campo.value, clase: "prim", antes: () => {
        if (campo.value === Store.ajustes().pin) return true;
        Sonido.tocar("error"); aviso("Contraseña incorrecta"); campo.value = ""; campo.focus(); return false;
      } }
    ] });
    if (valor == null) return false;
    if (window.App) App.iniciarSesion();
    return true;
  }

  let temporizadorAviso;
  function aviso(texto, ms = 2600) {
    let t = $("#aviso");
    if (!t) { t = el("div", { id: "aviso", role: "status" }); document.body.append(t); }
    t.textContent = texto;
    t.classList.add("visible");
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => t.classList.remove("visible"), ms);
  }

  const fecha = iso => {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" }) + " " +
      d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  };
  const reloj = ms => {
    if (ms == null) return "∞";
    ms = Math.max(0, ms);
    const s = ms / 1000;
    if (s < 10) return `0:0${s.toFixed(1)}`.replace(/^0:0(\d\d)/, "0:$1");
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return `${m}:${String(r).padStart(2, "0")}`;
  };

  function descargar(nombre, texto, tipo = "application/json") {
    const blob = new Blob([texto], { type: tipo + ";charset=utf-8" });
    const a = el("a", { href: URL.createObjectURL(blob), download: nombre });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  function descargarBlob(nombre, blob) {
    const a = el("a", { href: URL.createObjectURL(blob), download: nombre });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  function leerArchivoBinario(accept) {
    return new Promise(ok => {
      const i = el("input", { type: "file", accept });
      i.onchange = () => {
        const f = i.files[0]; if (!f) return ok(null);
        const r = new FileReader(); r.onload = () => ok({ nombre: f.name, datos: r.result }); r.readAsArrayBuffer(f);
      };
      i.click();
    });
  }

  function leerArchivo(accept) {
    return new Promise(ok => {
      const i = el("input", { type: "file", accept });
      i.onchange = () => {
        const f = i.files[0]; if (!f) return ok(null);
        const r = new FileReader(); r.onload = () => ok(r.result); r.readAsText(f);
      };
      i.click();
    });
  }

  /* Huella (no reversible) para no guardar las contraseñas de pausa tal cual. */
  const huella = texto => {
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < texto.length; i++) {
      const c = texto.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 + c, 2246822519) >>> 0;
    }
    return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  };
  const duracion = (a, b) => {
    if (!a || !b) return "—";
    const min = Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000));
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
  };
  /* Fin de una partida: solo la hora si terminó el mismo día que empezó. */
  const finCorto = (ini, fin) => {
    if (!fin) return "—";
    const a = new Date(ini), b = new Date(fin);
    return a.toDateString() === b.toDateString() ? b.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : fecha(fin);
  };
  /* Desplaza solo la lista para que se vea el elemento, sin mover la página (en el móvil la página saltaba). */
  const verEnLista = (cont, item) => {
    if (!cont || !item) return;
    const c = cont.getBoundingClientRect(), r = item.getBoundingClientRect();
    if (r.top < c.top) cont.scrollTop -= c.top - r.top + 6;
    else if (r.bottom > c.bottom) cont.scrollTop += r.bottom - c.bottom + 6;
  };
  /* Temporizadores de una pantalla. «esperar(ms)» devuelve una promesa; «cancelar()» anula las esperas pendientes;
     «terminar()» además impide nuevas (al salir de la pantalla las esperas no se cumplen y las animaciones se paran solas). */
  function temporizadores() {
    let ids = [], vivo = true;
    return {
      esperar: ms => new Promise(r => { if (vivo) ids.push(setTimeout(r, ms)); }),
      cancelar() { ids.forEach(clearTimeout); ids = []; },
      terminar() { vivo = false; this.cancelar(); }
    };
  }
  window.UI = { verEnLista, temporizadores, huella, duracion, finCorto, $, $$, esc, el, modal, confirmar, pedirTexto, pedirPIN, aviso, fecha, reloj, descargar, descargarBlob, leerArchivo, leerArchivoBinario };
})();
