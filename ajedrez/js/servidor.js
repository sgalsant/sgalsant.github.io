/* Envío de datos al servidor (opcional y apagado de fábrica: se activa en Modo docente › Servidor).
   La pantalla guarda siempre primero en local. Aquí se apunta lo que ha cambiado y, cada hora, se envía solo eso.
   Nunca salen de la pantalla nombres, comentarios ni contraseñas: «ficha» es la lista cerrada de lo que se envía. */
(function () {
  const CLAVE = "ajedrez-servidor", PEND = "ajedrez-pend:", USO = "ajedrez-uso";
  const CADA = 60 * 60000, LOTE = 40, PAUSA_MAXIMA = 5 * 60000;
  const POR_DEFECTO = "https://ajedrez-datos.sgalsant.workers.dev";
  const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const estado = () => leer(CLAVE, {});
  const cambiar = c => escribir(CLAVE, Object.assign(estado(), c));
  const vinculado = () => !!estado().clave;
  /* Nombre del centro: el que dé el servidor a la pantalla vinculada; si no, el de siempre */
  const CENTRO = "IES Ana Luisa Benítez";
  const centro = () => estado().centro || CENTRO;
  function pintarCentro() {
    const n = document.querySelector(".marca-nombre"), logo = document.getElementById("marca-logo");
    if (n) { n.textContent = centro(); n.title = centro(); }
    if (logo) logo.hidden = centro() !== CENTRO;
    document.title = "Ajedrez · " + centro();
  }

  /* ---------- Lo que se envía de una partida ---------- */
  function ficha(p, breve = false) {
    const estrellas = c => { const v = Store.obtener("valoraciones", `${p.id}-${c}`); return v ? v.estrellas : null; };
    return {
      id: p.id, estado: breve ? "abandonada" : p.estado, oficial: p.oficial !== false, breve, puntua: !!p.puntua && !p.anulada,
      posicion960: p.variante === "960" ? p.posicion960 : null, inicio: p.inicio, fin: p.fin || null, cambio: p.modificado || new Date().toISOString(),
      minutos: p.ritmo ? p.ritmo.min : null, incremento: p.ritmo ? p.ritmo.inc : null, resultado: p.resultado || null, causa: breve ? "abandonada" : p.causa || null,
      jugadas: p.jugadas.map(j => j.de + j.a + (j.promocion || "")).join(" "), estrellas_b: estrellas("w"), estrellas_n: estrellas("b")
    };
  }

  /* ---------- Lo pendiente: una anotación por partida, que solo se quita cuando el servidor confirma ---------- */
  let marca = 0;
  const apuntar = (id, datos = {}) => { if (vinculado()) escribir(PEND + id, Object.assign({ m: Date.now() + "." + marca++ }, datos)); };
  const pendientes = () => { try { return Object.keys(localStorage).filter(k => k.startsWith(PEND)); } catch (e) { return []; } };
  function apuntarTodo() { for (const p of Store.todos("partidas")) if (App.esPropia(p)) apuntar(p.id); }

  function alGuardar(col, o) {
    if (col === "partidas" && App.esPropia(o)) apuntar(o.id);
    if (col === "valoraciones") alValorar(o);
  }
  const alValorar = v => { const p = v && Store.obtener("partidas", v.partidaId); if (p && App.esPropia(p)) apuntar(p.id); };
  function alBorrar(col, id, o) {
    if (col === "partidas" && o && App.esPropia(o)) apuntar(id, { borrada: true });
    if (col === "valoraciones") alValorar(o);
  }

  /* ---------- Tiempo de uso: lo que pasa entre un toque y el siguiente, si no son más de 5 minutos ---------- */
  const SECCION = { nueva: "partidas", partida: "partidas", continuar: "partidas", problemas: "problemas", problema: "problemas", duelo: "problemas",
    aprender: "aprender", tutorial: "aprender", leccion: "aprender", quiz: "aprender", quizJugar: "aprender", quizFin: "aprender", explicacion: "explicacion",
    visor: "repaso", guardadas: "repaso", historicas: "repaso", maquina: "maquina", maquinaPartida: "maquina" };
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  function alTocar() {
    if (!vinculado()) return;
    const u = leer(USO, {}), ahora = Date.now(), ms = ahora - (u.toque || 0);   // compartido por los dos tableros: el tiempo no se cuenta dos veces
    u.toque = ahora;
    if (ms > 0 && ms <= PAUSA_MAXIMA) {
      const a = App.actual(), s = (a && SECCION[a.nombre]) || "otros", d = ((u.dias ||= {})[hoy()] ||= {});
      d[s] = Math.round(((d[s] || 0) + ms / 1000) * 10) / 10;
    }
    escribir(USO, u);
  }
  function usoPendiente() {
    const u = leer(USO, {}), l = [];
    for (const [dia, d] of Object.entries(u.dias || {})) for (const [seccion, s] of Object.entries(d)) {
      const segundos = Math.min(86400, Math.round(s));
      if (segundos && ((u.enviado || {})[dia] || {})[seccion] !== segundos) l.push({ dia, seccion, segundos });
    }
    return l;
  }
  function usoEnviado(l) {
    const u = leer(USO, {});
    for (const x of l) ((u.enviado ||= {})[x.dia] ||= {})[x.seccion] = x.segundos;
    for (const dia of Object.keys(u.dias || {})) if (dia !== hoy() && Object.entries(u.dias[dia]).every(([s, v]) => !Math.round(v) || ((u.enviado || {})[dia] || {})[s] === Math.min(86400, Math.round(v)))) { delete u.dias[dia]; if (u.enviado) delete u.enviado[dia]; }
    escribir(USO, u);
  }

  /* Totales de problemas de esta pantalla, por nivel */
  function problemas() {
    const m = {}, fin = "@" + Store.dispositivo();
    for (const r of Store.todos("problemas")) if (r.id.endsWith(fin)) { const t = (m[r.nivel] ||= { nivel: String(r.nivel), intentos: 0, resueltos: 0 }); t.intentos += r.intentos || 0; t.resueltos += r.resueltos || 0; }
    return Object.values(m);
  }

  /* ---------- Conexión ---------- */
  async function llamar(url, ruta, datos, clave) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
    try {
      const r = await fetch(url + ruta, { method: "POST", signal: c.signal, credentials: "omit", referrerPolicy: "no-referrer",
        headers: Object.assign({ "Content-Type": "application/json" }, clave ? { Authorization: "Bearer " + clave } : {}), body: JSON.stringify(datos) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(d.error || "servidor"), { codigo: r.status, datos: d });
      return d;
    } finally { clearTimeout(t); }
  }

  let enCurso = null;
  /* Solo una a la vez, también con dos tableros */
  function sincronizar() {
    if (!vinculado() || estado().anulada) return Promise.resolve(false);
    const hacer = () => (navigator.locks ? navigator.locks.request("ajedrez-servidor", { ifAvailable: true }, l => (l ? enviar() : false)) : enviar());
    return (enCurso ||= hacer().finally(() => { enCurso = null; }));
  }
  async function enviar() {
    const { url, clave } = estado();
    cambiar({ intento: Date.now() });
    try {
      const omitir = new Set();
      let primera = true, rechazadas = 0;
      for (;;) {
        const lote = pendientes().filter(k => !omitir.has(k)).slice(0, LOTE).map(k => ({ k, v: leer(k, {}), id: k.slice(PEND.length) }));
        const partidas = [], borradas = [];
        for (const x of lote) {
          const p = Store.obtener("partidas", x.id);
          if (p) partidas.push(ficha(p)); else if (x.v.breve) partidas.push(x.v.breve); else if (x.v.borrada) borradas.push(x.id);
        }
        const uso = primera ? usoPendiente() : [], pr = primera ? problemas() : [], sello = JSON.stringify(pr);
        const nuevos = pr.length && sello !== estado().problemas;
        if (!lote.length && !uso.length && !nuevos) break;
        const r = await llamar(url, "/sincronizar", { origen: Store.dispositivo(), partidas, borradas, uso, problemas: nuevos ? pr : [] }, clave);
        if (estado().clave !== clave) return false;   // se ha desvinculado mientras tanto
        rechazadas += (r.rechazadas || []).length;
        // Si una partida ha cambiado mientras se enviaba, su anotación es otra y queda para la próxima vez
        for (const x of lote) { omitir.add(x.k); if (leer(x.k, {}).m === x.v.m) localStorage.removeItem(x.k); }
        if (uso.length) usoEnviado(uso);
        cambiar({ nombre: r.nombre, centro: r.centro, ultimo: Date.now(), ...(nuevos ? { problemas: sello } : {}) });
        pintarCentro();
        primera = false;
      }
      if (rechazadas) console.warn("El servidor no ha admitido", rechazadas, "partidas");
      cambiar({ fallos: 0, error: null });
      return true;
    } catch (e) {
      if (estado().clave !== clave) return false;
      if (e.codigo === 401) cambiar({ anulada: true, error: "clave" });
      // En pausa desde el panel: no es un fallo. Lo pendiente se queda aquí y se vuelve a probar cada hora
      else if (e.codigo === 423) cambiar({ fallos: 0, error: "pausa", pausa: e.datos.en === "centro" ? "centro" : "pantalla", nombre: e.datos.nombre, centro: e.datos.centro });
      else cambiar({ fallos: (estado().fallos || 0) + 1, error: e.codigo ? "servidor" : "red" });
      return false;
    }
  }
  const hayAlgo = () => pendientes().length > 0 || usoPendiente().length > 0;
  /* Cada hora; tras un fallo se reintenta a los 5, 10, 20, 40 minutos y después cada hora */
  function toca() {
    const e = estado();
    if (!e.clave || e.anulada || navigator.onLine === false) return false;
    return Date.now() - (e.intento || 0) >= (e.fallos ? Math.min(CADA, 5 * 60000 * 2 ** (e.fallos - 1)) : CADA) && hayAlgo();
  }

  /* ---------- Vincular y desvincular ---------- */
  function direccion(texto) {
    let u;
    try { u = new URL(/^[a-z]+:\/\//i.test(texto) ? texto : "https://" + texto); } catch (e) { return null; }
    return u.protocol === "https:" || (u.protocol === "http:" && /^(localhost|127\.0\.0\.1)$/.test(u.hostname)) ? u.origin : null;   // siempre cifrada
  }
  async function vincular(texto, codigo) {
    const url = direccion(texto.trim());
    if (!url) throw new Error("La dirección no es válida. Debe empezar por https://");
    let r;
    try { r = await llamar(url, "/vincular", { codigo }); } catch (e) {
      throw new Error(e.codigo === 403 ? "El código no es correcto, ya se ha usado o ha caducado. Pide otro en el panel." : e.codigo === 429 ? "Demasiados intentos. Espera un minuto."
        : e.codigo ? "El servidor no ha podido responder. Inténtalo otra vez." : "No se puede conectar con el servidor. Comprueba la conexión a internet.");
    }
    olvidar();
    if (!escribir(CLAVE, { url, clave: r.clave, nombre: r.nombre, centro: r.centro })) throw new Error("Este navegador no permite guardar la conexión.");
    pintarCentro();
    if (!Store.ajustes().nombrePantalla) await Store.guardarAjustes({ nombrePantalla: r.nombre });
    apuntarTodo();
    return sincronizar();
  }
  function olvidar() { try { pendientes().concat(CLAVE, USO).forEach(k => localStorage.removeItem(k)); } catch (e) {} pintarCentro(); }

  function iniciar() {
    pintarCentro();
    window.addEventListener("storage", e => { if (e.key === CLAVE) pintarCentro(); });   // cambiado desde el otro tablero
    ["pointerdown", "keydown"].forEach(ev => window.addEventListener(ev, alTocar, true));
    // No todas las pantallas a la vez al encender el aula
    setTimeout(() => { if (vinculado() && !estado().anulada && hayAlgo() && navigator.onLine !== false && Date.now() - (estado().intento || 0) > 5 * 60000) sincronizar(); }, 10000 + Math.random() * 50000);
    window.addEventListener("online", () => setTimeout(() => { if (estado().error && hayAlgo()) sincronizar(); }, 5000 + Math.random() * 25000));
    setInterval(() => { if (toca()) sincronizar(); }, 60000);
  }

  /* ---------- Modo docente › Servidor ---------- */
  function seccion(cont, repintar) {
    const { el } = UI, e = estado();
    const queSeEnvia = el("div", { class: "seccion" }, el("h2", {}, "Qué se envía"),
      el("p", {}, el("b", {}, "Sí: "), "las partidas (jugadas, resultado, fecha y hora, modalidad y ritmo), también las que no se terminan; las estrellas de las valoraciones, el tiempo de uso y los totales de problemas."),
      el("p", {}, el("b", {}, "No: "), "nombres (la aplicación no los pide), comentarios, explicaciones ni contraseñas."),
      el("p", { class: "nota" }, "Se envía cada hora, y solo lo que ha cambiado. Sin conexión se puede seguir jugando: lo pendiente se envía cuando vuelve."));
    if (e.clave) {
      const n = pendientes().length;
      const como = e.anulada ? "⛔ Esta pantalla se ha anulado en el panel. Para volver a conectarla hace falta un código nuevo."
        : e.error === "pausa" ? `⏸ ${e.pausa === "centro" ? "El centro está" : "Esta pantalla está"} en pausa en el servidor: no se registran datos. Se puede seguir jugando; lo pendiente se guarda aquí y se enviará cuando se reanude.`
        : e.error === "red" ? "📴 Sin conexión con el servidor. Se volverá a intentar solo." : e.error ? "⚠ El servidor no ha podido guardar los datos. Se volverá a intentar solo." : "✓ Conectada";
      const boton = el("button", { class: "btn prim", disabled: !!e.anulada, onclick: async () => {
        boton.disabled = true; boton.textContent = "Enviando…";
        const bien = await sincronizar();
        if (!boton.isConnected) return;
        UI.aviso(bien ? "✓ Datos enviados" : estado().error === "pausa" ? "⏸ El registro está en pausa en el servidor" : "No se han podido enviar. Se volverá a intentar.", 3500); repintar();
      } }, "↻ Sincronizar ahora");
      cont.append(el("div", { class: "seccion" }, el("h2", {}, `☁ Vinculada como «${e.nombre}»${e.centro ? ` · ${e.centro}` : ""}`), el("p", {}, como),
        el("p", { class: "nota" }, `Servidor: ${e.url}. Último envío: ${e.ultimo ? UI.fecha(new Date(e.ultimo).toISOString()) : "todavía ninguno"}. ${n ? `${n} ${n === 1 ? "partida pendiente" : "partidas pendientes"} de enviar.` : "No hay partidas pendientes."}`),
        el("div", { class: "fila" }, boton, el("button", { class: "btn borde-peligro", onclick: async () => {
          if (await UI.confirmar("Desvincular la pantalla", "Dejará de enviar datos. No se borra nada, ni aquí ni en el servidor. Para volver a conectarla hará falta un código nuevo.", "Desvincular", "Cancelar")) { olvidar(); repintar(); }
        } }, "Desvincular"))));
      if (!e.anulada) { cont.append(queSeEnvia); return; }
    }
    if (!Store.ajustes().pinCambiado) {
      cont.append(el("div", { class: "seccion" }, el("h2", {}, "☁ Enviar datos a un servidor"),
        el("p", {}, "Antes de conectar la pantalla hay que cambiar la contraseña docente de fábrica (botón «Cambiar la contraseña ahora», arriba).")), queSeEnvia);
      return;
    }
    const cod = el("input", { type: "text", maxlength: 14, placeholder: "XXXXX-XXXXX", autocomplete: "off", autocapitalize: "characters", spellcheck: "false" });
    const error = el("p", { class: "error-servidor", role: "alert" });
    const boton = el("button", { class: "btn prim", onclick: async () => {
      error.textContent = ""; boton.disabled = true; boton.textContent = "Conectando…";
      try { await vincular(POR_DEFECTO, cod.value); UI.aviso("✓ Pantalla vinculada"); repintar(); }
      catch (x) { error.textContent = x.message; boton.disabled = false; boton.textContent = "Vincular esta pantalla"; }
    } }, "Vincular esta pantalla");
    cont.append(el("div", { class: "seccion" }, el("h2", {}, "☁ Enviar datos a un servidor"),
      el("p", { class: "nota" }, "Es opcional: sirve para seguir desde un panel las partidas de todas las pantallas de cada centro. El código se crea en el panel de administración, dentro del centro, con «Añadir pantalla», y solo sirve una vez."),
      el("label", { class: "campo", style: "max-width:620px" }, el("span", {}, "Código de la pantalla"), cod), error, boton), queSeEnvia);
  }

  window.Servidor = { centro, iniciar, seccion, sincronizar, vincular, olvidar, apuntarTodo, alGuardar, alBorrar, estado, pendientes, ficha,
    alAbandonarBreve: p => { if (p.jugadas.length) apuntar(p.id, { breve: ficha(p, true) }); } };
})();
