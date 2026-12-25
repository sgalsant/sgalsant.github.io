/* Almacenamiento local (IndexedDB).
 * Todo el acceso a datos de la aplicación pasa por aquí, para poder sustituirlo
 * o sincronizarlo con un servidor en el futuro.
 * Los datos se cargan en memoria al arrancar (son pocos) y cada cambio se escribe en disco.
 */
(function () {
  const NOMBRE_BD = "ajedrez-ies";
  const VERSION_BD = 3;
  const COLECCIONES = ["jugadores", "partidas", "explicaciones", "torneos", "valoraciones", "problemas", "ajustes"];
  let bd = null;
  const cache = {};
  COLECCIONES.forEach(c => (cache[c] = new Map()));

  function abrir() {
    return new Promise((ok, mal) => {
      if (!window.indexedDB) return ok(null);
      const pet = indexedDB.open(NOMBRE_BD, VERSION_BD);
      pet.onupgradeneeded = () => {
        const b = pet.result;
        COLECCIONES.forEach(c => { if (!b.objectStoreNames.contains(c)) b.createObjectStore(c, { keyPath: "id" }); });
      };
      pet.onsuccess = () => ok(pet.result);
      pet.onerror = () => mal(pet.error);
    });
  }

  function leerTodo(col) {
    return new Promise((ok, mal) => {
      const pet = bd.transaction(col, "readonly").objectStore(col).getAll();
      pet.onsuccess = () => ok(pet.result);
      pet.onerror = () => mal(pet.error);
    });
  }

  function escribir(col, obj) {
    if (!bd) return guardarRespaldo();
    return new Promise((ok, mal) => {
      const tx = bd.transaction(col, "readwrite");
      tx.objectStore(col).put(obj);
      tx.oncomplete = () => ok();
      tx.onerror = () => mal(tx.error);
    });
  }

  function borrarBD(col, id) {
    if (!bd) return guardarRespaldo();
    return new Promise((ok, mal) => {
      const tx = bd.transaction(col, "readwrite");
      tx.objectStore(col).delete(id);
      tx.oncomplete = () => ok();
      tx.onerror = () => mal(tx.error);
    });
  }

  /* Si el navegador no tiene IndexedDB, se usa localStorage. */
  function guardarRespaldo() {
    const datos = {};
    COLECCIONES.forEach(c => (datos[c] = [...cache[c].values()]));
    try { localStorage.setItem(NOMBRE_BD, JSON.stringify(datos)); } catch (e) { console.error(e); }
    return Promise.resolve();
  }

  /* Al abrir: borra los nombres, grupos, fichas de participantes y comentarios que guardaban las versiones anteriores.
     Las partidas, las estrellas y las explicaciones se conservan. Es una sola operación: o se hace entera o se repite la próxima vez. */
  function borrarAntiguo() {
    const cambiados = ["partidas", "valoraciones", "explicaciones"].flatMap(c => [...cache[c].values()].filter(o => Store.quitarAntiguo(c, o)).map(o => [c, o]));
    if (!cambiados.length && !cache.jugadores.size) return;
    cache.jugadores.clear();
    if (!bd) { guardarRespaldo(); return; }
    const tx = bd.transaction(["jugadores", "partidas", "valoraciones", "explicaciones"], "readwrite");
    tx.objectStore("jugadores").clear();
    cambiados.forEach(([c, o]) => tx.objectStore(c).put(o));
    tx.onerror = tx.onabort = () => console.error("No se han podido borrar los datos antiguos", tx.error);
  }

  /* Comentarios de las explicaciones y de las partidas jugadas. No toca los de un PGN importado. */
  function quitarComentarios(col, o) {
    const sitios = col === "explicaciones" ? o.pasos : col === "partidas" && !o.importada ? o.jugadas : null;
    const comentados = (sitios || []).filter(x => x && x.comentario);
    comentados.forEach(x => { delete x.comentario; });
    const inicial = col === "partidas" && !o.importada && !!o.comentarioInicial;
    if (inicial) delete o.comentarioInicial;
    return inicial || comentados.length > 0;
  }

  /* Con dos tableros, cada mitad es una copia de la aplicación: este canal mantiene sus datos al día. */
  const canal = window.BroadcastChannel ? new BroadcastChannel("ajedrez-ies") : null;
  if (canal) canal.onmessage = ({ data }) => {
    if (!data || !cache[data.col]) return;
    if (data.tipo === "guardar") cache[data.col].set(data.obj.id, data.obj);
    if (data.tipo === "borrar") cache[data.col].delete(data.id);
  };

  const uuid = () =>
    (crypto.randomUUID ? crypto.randomUUID() :
      "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
        const r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 3) | 8).toString(16);
      }));

  window.Store = {
    uuid,
    async iniciar() {
      try { bd = await abrir(); } catch (e) { console.warn("IndexedDB no disponible", e); bd = null; }
      if (bd) {
        for (const c of COLECCIONES) (await leerTodo(c)).forEach(o => cache[c].set(o.id, o));
      } else {
        const datos = JSON.parse(localStorage.getItem(NOMBRE_BD) || "{}");
        COLECCIONES.forEach(c => (datos[c] || []).forEach(o => cache[c].set(o.id, o)));
      }
      try { borrarAntiguo(); } catch (e) { console.error("No se han podido borrar los datos antiguos", e); }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    },
    todos: col => [...cache[col].values()],
    obtener: (col, id) => cache[col].get(id) || null,
    guardar(col, obj) {
      if (!obj.id) obj.id = uuid();
      obj.modificado = new Date().toISOString();
      cache[col].set(obj.id, obj);
      const copia = JSON.parse(JSON.stringify(obj));
      if (canal) canal.postMessage({ tipo: "guardar", col, obj: copia });
      if (window.Servidor) Servidor.alGuardar(col, obj);
      return escribir(col, copia).then(() => obj);
    },
    borrar(col, id, reemplazo = false) {
      if (window.Servidor && !reemplazo) Servidor.alBorrar(col, id, cache[col].get(id));   // al reemplazar por una copia, el servidor conserva lo suyo
      cache[col].delete(id);
      if (canal) canal.postMessage({ tipo: "borrar", col, id });
      return borrarBD(col, id);
    },
    /* Ajustes: un único registro con id "general". */
    ajustes() {
      const a = Object.assign({
        id: "general",
        pin: "02468",
        pinCambiado: false,
        inactividadMin: 5,
        caducidadDias: 10,      // las partidas en pausa se dan por terminadas si no se continúan en este plazo (0 = nunca)
        ultimaConfig: Object.assign({}, window.CONFIG_INICIAL)
      }, cache.ajustes.get("general") || {});
      if (!a.pinCambiado) a.pin = "02468";   // contraseña de fábrica (también para instalaciones anteriores)
      return a;
    },
    /* Identificador de esta pantalla (se crea la primera vez). Sirve para distinguir lo que se hizo aquí de lo importado de otras. */
    dispositivo() {
      let d = this.ajustes().dispositivo;
      if (!d) { d = uuid().slice(0, 8); this.guardarAjustes({ dispositivo: d }); }
      return d;
    },
    guardarAjustes(a) { return this.guardar("ajustes", Object.assign(this.ajustes(), a, { id: "general" })); },

    /* La aplicación ya no guarda nombres, grupos ni comentarios. Quita los que tenga un registro antiguo y dice si había alguno.
       Las partidas importadas de un PGN conservan sus nombres y sus comentarios. */
    quitarAntiguo(col, o) {
      const comentarios = quitarComentarios(col, o);
      return this.quitarNombres(col, o) || comentarios;
    },
    quitarNombres(col, o) {
      if (col === "partidas" && o.tipo === "partida" && ((o.blancas || {}).id || (o.negras || {}).id)) {
        o.blancas = { id: null, nombre: "Blancas", grupo: "" }; o.negras = { id: null, nombre: "Negras", grupo: "" };
        o.oficial = false; o.puntua = false;
        return true;
      }
      const bando = { w: "Blancas", b: "Negras" }[o.color] || "—";
      if (col === "valoraciones" && (o.jugadorId || o.grupo || (o.nombre || "—") !== bando)) { delete o.jugadorId; delete o.grupo; o.nombre = bando; return true; }
      if (col === "explicaciones" && o.autor) { delete o.autor; return true; }
      return false;
    },

    exportar() {
      const datos = { app: "ajedrez-ies", version: 1, exportado: new Date().toISOString() };
      COLECCIONES.forEach(c => (datos[c] = [...cache[c].values()]));
      return datos;
    },
    /* Importar: "fusionar" conserva lo que hay y gana el registro modificado más tarde;
       "reemplazar" borra todo antes. */
    async importar(datos, modo) {
      if (!datos || datos.app !== "ajedrez-ies") throw new Error("El archivo no es una copia de esta aplicación.");
      if (modo === "reemplazar") {
        for (const c of COLECCIONES) for (const id of [...cache[c].keys()]) await this.borrar(c, id, true);
      }
      let n = 0;
      for (const c of COLECCIONES) {
        if (c === "ajustes" && modo !== "reemplazar") continue;   // al fusionar, cada pantalla conserva sus ajustes y su PIN
        if (c === "jugadores") continue;   // fichas de participantes de copias antiguas
        for (const o of datos[c] || []) {
          this.quitarAntiguo(c, o);
          const actual = cache[c].get(o.id);
          if (!actual || (o.modificado || "") >= (actual.modificado || "")) {
            cache[c].set(o.id, o);
            await escribir(c, o);
            n++;
          }
        }
      }
      return n;
    }
  };
})();
