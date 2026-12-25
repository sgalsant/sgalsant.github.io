/* Servidor de datos de la aplicación de ajedrez.
   POST /vincular     { codigo }          → { clave, nombre, centro }   (código de un solo uso, creado en el panel)
   POST /sincronizar  con la clave de la pantalla: partidas, tiempo de uso y totales de problemas
   Si la pantalla o su centro están en pausa, responde 423 y no guarda nada: la pantalla conserva lo pendiente.
   Nunca se guardan nombres, grupos ni comentarios: solo se copian los campos de «partida», abajo; cualquier otro se descarta. */
import { preparar, huella, limpiarCodigo } from "../comun.js";

const TAMANO_MAXIMO = 1_000_000, PARTIDAS_MAXIMO = 100;
const CABECERAS = {
  "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
  // Lo que protege los datos es la clave de cada pantalla, no la dirección desde la que se abre la aplicación (también puede abrirse desde un archivo)
  "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "86400"
};
const responder = (estado, datos) => new Response(JSON.stringify(datos), { status: estado, headers: CABECERAS });
class Fallo extends Error { constructor(estado, codigo, datos) { super(codigo); this.estado = estado; this.datos = datos; } }

export default {
  async fetch(peticion, env) {
    if (peticion.method === "OPTIONS") return new Response(null, { status: 204, headers: CABECERAS });
    try {
      const ruta = new URL(peticion.url).pathname;
      if (peticion.method !== "POST" || !["/vincular", "/sincronizar"].includes(ruta)) throw new Fallo(404, "no_existe");
      return responder(200, await (ruta === "/vincular" ? vincular : sincronizar)(peticion, env));
    } catch (e) {
      if (e instanceof Fallo) return responder(e.estado, { error: e.message, ...e.datos });
      console.error(e);   // el detalle queda en el registro de Cloudflare, no se envía
      return responder(500, { error: "interno" });
    }
  }
};

async function leer(peticion) {
  if (+peticion.headers.get("Content-Length") > TAMANO_MAXIMO) throw new Fallo(413, "demasiado_grande");
  const texto = await peticion.text();
  if (texto.length > TAMANO_MAXIMO) throw new Fallo(413, "demasiado_grande");
  let d;
  try { d = JSON.parse(texto); } catch { throw new Fallo(400, "datos"); }
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Fallo(400, "datos");
  return d;
}

async function vincular(peticion, env) {
  const { success } = await env.LIMITE_ALTAS.limit({ key: peticion.headers.get("CF-Connecting-IP") || "local" });
  if (!success) throw new Fallo(429, "demasiados_intentos");
  const codigo = limpiarCodigo((await leer(peticion)).codigo);
  if (codigo.length !== 10) throw new Fallo(403, "codigo");
  await preparar(env.BD);
  const clave = "ajd_" + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  const ahora = new Date().toISOString();
  // En una sola operación: el código deja de valer en cuanto se usa. Una clave anterior de esa pantalla deja de servir.
  const p = await env.BD.prepare(`UPDATE pantallas SET clave_hash = ?1, codigo_hash = NULL, codigo_caduca = NULL, vinculada = ?2, anulada = 0
    WHERE codigo_hash = ?3 AND codigo_caduca > ?2 RETURNING nombre, (SELECT nombre FROM centros WHERE id = centro_id) AS centro`).bind(await huella(clave), ahora, await huella(codigo)).first();
  if (!p) throw new Fallo(403, "codigo");
  return { clave, nombre: p.nombre, centro: p.centro };
}

/* ---------- Comprobación de cada dato: lo que no tenga la forma esperada no entra ---------- */
const FECHA = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/;
const fecha = v => (typeof v === "string" && FECHA.test(v) && !isNaN(Date.parse(v)) ? v : null);
const entero = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
const numero = (v, max) => (typeof v === "number" && v >= 0 && v <= max ? v : null);
const uno = (v, lista) => (lista.includes(v) ? v : null);
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const CAUSAS = ["mate", "rendicion", "tiempo", "ahogado", "repeticion", "cincuenta", "material", "acuerdo", "tiempo_material", "abandonada", "caducada"];
const SECCIONES = ["partidas", "problemas", "aprender", "explicacion", "repaso", "maquina", "otros"];

function partida(p) {
  if (!p || typeof p !== "object" || !ID.test(p.id)) return null;
  const jugadas = typeof p.jugadas === "string" && p.jugadas.length <= 6000 && /^([a-h][1-8][a-h][1-8][qrbn]?( |$))*$/.test(p.jugadas) ? p.jugadas.trim() : null;
  const r = {
    id: p.id.toLowerCase(), estado: uno(p.estado, ["en_curso", "terminada", "abandonada"]), oficial: +!!p.oficial, breve: +!!p.breve, puntua: +!!p.puntua,
    posicion960: entero(p.posicion960, 0, 959), inicio: fecha(p.inicio), fin: fecha(p.fin), cambio: fecha(p.cambio),
    minutos: numero(p.minutos, 1000), incremento: numero(p.incremento, 1000), resultado: uno(p.resultado, ["1-0", "0-1", "1/2-1/2"]), causa: uno(p.causa, CAUSAS),
    jugadas, num_jugadas: jugadas ? jugadas.split(" ").length : 0, estrellas_b: entero(p.estrellas_b, 1, 5), estrellas_n: entero(p.estrellas_n, 1, 5)
  };
  return r.estado && r.inicio && r.cambio && jugadas !== null ? r : null;
}
const COLUMNAS = ["id", "estado", "oficial", "breve", "puntua", "posicion960", "inicio", "fin", "cambio", "minutos", "incremento", "resultado", "causa", "jugadas", "num_jugadas", "estrellas_b", "estrellas_n"];

async function sincronizar(peticion, env) {
  const clave = (peticion.headers.get("Authorization") || "").match(/^Bearer (ajd_[\w-]{43})$/);
  if (!clave) throw new Fallo(401, "clave");
  const hash = await huella(clave[1]);
  const { success } = await env.LIMITE_ENVIOS.limit({ key: hash });
  if (!success) throw new Fallo(429, "demasiados_intentos");
  await preparar(env.BD);
  const pantalla = await env.BD.prepare("SELECT p.id, p.nombre, p.pausada, c.nombre AS centro, c.pausado FROM pantallas p JOIN centros c ON c.id = p.centro_id WHERE p.clave_hash = ? AND p.anulada = 0").bind(hash).first();
  if (!pantalla) throw new Fallo(401, "clave");
  if (pantalla.pausado || pantalla.pausada) throw new Fallo(423, "pausa", { en: pantalla.pausado ? "centro" : "pantalla", nombre: pantalla.nombre, centro: pantalla.centro });

  const d = await leer(peticion), ahora = new Date().toISOString(), ordenes = [];
  const lista = v => (Array.isArray(v) ? v : []);
  if (lista(d.partidas).length > PARTIDAS_MAXIMO || lista(d.borradas).length > PARTIDAS_MAXIMO) throw new Fallo(413, "demasiado_grande");
  const partidas = [], rechazadas = [];
  lista(d.partidas).forEach((p, i) => { const r = partida(p); if (r) partidas.push(r); else rechazadas.push(i); });
  // Una pantalla no puede tocar las partidas de otra: el cambio solo se aplica si la partida ya era suya
  if (partidas.length) ordenes.push(env.BD.prepare(`INSERT INTO partidas (pantalla_id, recibida, ${COLUMNAS.join(", ")})
    SELECT ?2, ?3, ${COLUMNAS.map(c => `value ->> '${c}'`).join(", ")} FROM json_each(?1) WHERE true
    ON CONFLICT (id) DO UPDATE SET borrada = 0, recibida = excluded.recibida, ${COLUMNAS.slice(1).map(c => `${c} = excluded.${c}`).join(", ")}
    WHERE partidas.pantalla_id = excluded.pantalla_id`).bind(JSON.stringify(partidas), pantalla.id, ahora));
  const borradas = lista(d.borradas).filter(x => typeof x === "string" && ID.test(x)).map(x => x.toLowerCase());
  if (borradas.length) ordenes.push(env.BD.prepare(`UPDATE partidas SET borrada = 1, recibida = ?3 WHERE pantalla_id = ?2 AND id IN (SELECT value FROM json_each(?1))`)
    .bind(JSON.stringify(borradas), pantalla.id, ahora));

  const origen = typeof d.origen === "string" && /^[0-9a-f-]{8}$/i.test(d.origen) ? d.origen : null;
  // Se envían totales, no sumas: repetir un envío no cuenta dos veces
  const uso = lista(d.uso).slice(0, 1000).filter(u => u && /^\d{4}-\d\d-\d\d$/.test(u.dia) && SECCIONES.includes(u.seccion) && entero(u.segundos, 1, 86400) !== null)
    .map(u => ({ dia: u.dia, seccion: u.seccion, segundos: u.segundos }));
  if (origen && uso.length) ordenes.push(env.BD.prepare(`INSERT INTO uso (pantalla_id, origen, dia, seccion, segundos)
    SELECT ?2, ?3, value ->> 'dia', value ->> 'seccion', value ->> 'segundos' FROM json_each(?1) WHERE true
    ON CONFLICT DO UPDATE SET segundos = MAX(segundos, excluded.segundos)`).bind(JSON.stringify(uso), pantalla.id, origen));
  const problemas = lista(d.problemas).slice(0, 20).filter(x => x && typeof x.nivel === "string" && /^[\w-]{1,20}$/.test(x.nivel) && entero(x.intentos, 0, 1e7) !== null && entero(x.resueltos, 0, 1e7) !== null)
    .map(x => ({ nivel: x.nivel, intentos: x.intentos, resueltos: x.resueltos }));
  if (origen && problemas.length) ordenes.push(env.BD.prepare(`INSERT INTO problemas (pantalla_id, origen, nivel, intentos, resueltos)
    SELECT ?2, ?3, value ->> 'nivel', value ->> 'intentos', value ->> 'resueltos' FROM json_each(?1) WHERE true
    ON CONFLICT DO UPDATE SET intentos = excluded.intentos, resueltos = excluded.resueltos`).bind(JSON.stringify(problemas), pantalla.id, origen));

  ordenes.push(env.BD.prepare("UPDATE pantallas SET ultima = ? WHERE id = ?").bind(ahora, pantalla.id));
  await env.BD.batch(ordenes);   // todo o nada
  return { nombre: pantalla.nombre, centro: pantalla.centro, rechazadas };
}
