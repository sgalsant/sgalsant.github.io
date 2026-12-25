/* Panel de administración. Solo responde a quien Cloudflare Access ha identificado. */
import { preparar, huella, codigoNuevo, CODIGO_MINUTOS } from "../comun.js";
import PAGINA from "./pagina.html";
import ESTILO from "./estilo.txt";
import PROGRAMA from "./programa.txt";

const CABECERAS = {
  "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};
const texto = (cuerpo, tipo, estado = 200) => new Response(cuerpo, { status: estado, headers: { ...CABECERAS, "Content-Type": tipo + "; charset=utf-8" } });
const json = (datos, estado = 200) => texto(JSON.stringify(datos), "application/json", estado);

export default {
  async fetch(peticion, env, ctx) {
    // Sin Access no se muestra nada: si alguien lo desactivara por error, el panel se cierra en vez de quedar abierto
    if (!ctx.access) return texto("El panel está cerrado: falta activar Cloudflare Access en este servicio (ajedrez-panel).", "text/plain", 403);
    const url = new URL(peticion.url), ruta = url.pathname;
    try {
      if (peticion.method === "GET") {
        if (ruta === "/") return texto(PAGINA, "text/html");
        if (ruta === "/estilo.css") return texto(ESTILO, "text/css");
        if (ruta === "/programa.js") return texto(PROGRAMA, "text/javascript");
        if (ruta === "/api/resumen") return json(await resumen(env, ctx, url));
      }
      if (peticion.method === "POST") {
        // Otra web abierta en el mismo navegador no puede dar órdenes en nombre de quien administra
        if (peticion.headers.get("Origin") !== url.origin || peticion.headers.get("Content-Type") !== "application/json") return json({ error: "origen" }, 403);
        await preparar(env.BD);
        const datos = await peticion.json().catch(() => null) || {};
        if (ruta === "/api/centros") return await guardarCentro(env, null, datos);
        if (ruta === "/api/pantallas") return await crear(env, datos);
        const m = ruta.match(/^\/api\/(centros|pantallas)\/([0-9a-f-]{36})(?:\/(codigo|anular|pausa))?$/), centro = m && m[1] === "centros";
        if (m && !m[3]) return await (centro ? guardarCentro : renombrar)(env, m[2], datos);
        if (m && m[3] === "pausa") return await pausar(env, centro, m[2], datos);
        if (m && !centro) return m[3] === "codigo" ? await darCodigo(env, m[2]) : await anular(env, m[2]);
      }
      return json({ error: "no_existe" }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: "interno" }, 500);
    }
  }
};

const limpio = (v, max) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");
const repetido = e => /UNIQUE constraint/i.test(String(e && e.message));

/* Da de alta un centro o, con «id», cambia sus datos */
async function guardarCentro(env, id, datos) {
  const codigo = limpio(datos.codigo, 20).toUpperCase(), nombre = limpio(datos.nombre, 80);
  if (!/^[A-Z0-9][A-Z0-9-]{1,11}$/.test(codigo)) return json({ error: "codigo_centro" }, 400);
  if (!nombre) return json({ error: "nombre" }, 400);
  try {
    const r = await (id ? env.BD.prepare("UPDATE centros SET codigo = ?, nombre = ? WHERE id = ? RETURNING id").bind(codigo, nombre, id)
      : env.BD.prepare("INSERT INTO centros (codigo, nombre, id, creado) VALUES (?, ?, ?, ?) RETURNING id").bind(codigo, nombre, crypto.randomUUID(), new Date().toISOString())).first();
    return r ? json({ id: r.id }) : json({ error: "no_existe" }, 404);
  } catch (e) { if (repetido(e)) return json({ error: "centro_repetido" }, 409); throw e; }
}
/* En pausa no se registra ningún dato; lo ya enviado se conserva y la conexión no se pierde */
async function pausar(env, centro, id, datos) {
  if (typeof datos.pausa !== "boolean") return json({ error: "datos" }, 400);
  const r = await env.BD.prepare(centro ? "UPDATE centros SET pausado = ? WHERE id = ? RETURNING id" : "UPDATE pantallas SET pausada = ? WHERE id = ? RETURNING id").bind(+datos.pausa, id).first();
  return r ? json({ bien: true }) : json({ error: "no_existe" }, 404);
}

async function crear(env, datos) {
  const nombre = limpio(datos.nombre, 40), id = crypto.randomUUID();
  if (!nombre) return json({ error: "nombre" }, 400);
  try {
    const r = await env.BD.prepare("INSERT INTO pantallas (id, centro_id, nombre, creada) SELECT ?, id, ?, ? FROM centros WHERE id = ? RETURNING id")
      .bind(id, nombre, new Date().toISOString(), String(datos.centro || "")).first();
    if (!r) return json({ error: "no_existe" }, 404);
  } catch (e) { if (repetido(e)) return json({ error: "repetida" }, 409); throw e; }
  return darCodigo(env, id);
}
async function renombrar(env, id, datos) {
  const nombre = limpio(datos.nombre, 40);
  if (!nombre) return json({ error: "nombre" }, 400);
  try {
    const r = await env.BD.prepare("UPDATE pantallas SET nombre = ? WHERE id = ? RETURNING id").bind(nombre, id).first();
    return r ? json({ bien: true }) : json({ error: "no_existe" }, 404);
  } catch (e) { if (repetido(e)) return json({ error: "repetida" }, 409); throw e; }
}
/* La clave que tuviera la pantalla sigue valiendo hasta que se use el código nuevo */
async function darCodigo(env, id) {
  const codigo = codigoNuevo(), caduca = new Date(Date.now() + CODIGO_MINUTOS * 60000).toISOString();
  const p = await env.BD.prepare("UPDATE pantallas SET codigo_hash = ?, codigo_caduca = ? WHERE id = ? RETURNING nombre").bind(await huella(codigo), caduca, id).first();
  return p ? json({ nombre: p.nombre, codigo: codigo.slice(0, 5) + "-" + codigo.slice(5), caduca }) : json({ error: "no_existe" }, 404);
}
/* Deja de poder conectarse; lo que ya había enviado se conserva */
async function anular(env, id) {
  await env.BD.prepare("UPDATE pantallas SET anulada = 1, clave_hash = NULL, codigo_hash = NULL, codigo_caduca = NULL WHERE id = ?").bind(id).run();
  return json({ bien: true });
}

async function resumen(env, ctx, url) {
  await preparar(env.BD);
  const dias = [7, 30, 365].includes(+url.searchParams.get("dias")) ? +url.searchParams.get("dias") : 30;
  const desde = new Date(Date.now() - dias * 864e5).toISOString(), hoy = new Date().toISOString();
  // «centro» limita las cifras, el uso y las partidas a un centro; la lista de centros y pantallas va siempre entera
  const centro = url.searchParams.get("centro") || null, DEL_CENTRO = "(?2 IS NULL OR pantalla_id IN (SELECT id FROM pantallas WHERE centro_id = ?2))";
  const [centros, pantallas, partidas, uso, ultimas, problemas] = await env.BD.batch([
    env.BD.prepare("SELECT id, codigo, nombre, pausado FROM centros ORDER BY nombre COLLATE NOCASE"),
    env.BD.prepare("SELECT id, centro_id, nombre, vinculada, ultima, anulada, pausada, clave_hash IS NOT NULL AS activa, codigo_caduca > ? AS codigo FROM pantallas ORDER BY nombre COLLATE NOCASE").bind(hoy),
    env.BD.prepare(`SELECT pantalla_id, estado, breve, COUNT(*) AS n FROM partidas WHERE borrada = 0 AND inicio >= ?1 AND ${DEL_CENTRO} GROUP BY pantalla_id, estado, breve`).bind(desde, centro),
    env.BD.prepare(`SELECT pantalla_id, seccion, SUM(segundos) AS segundos FROM uso WHERE dia >= ?1 AND ${DEL_CENTRO} GROUP BY pantalla_id, seccion`).bind(desde.slice(0, 10), centro),
    env.BD.prepare(`SELECT p.id, s.nombre AS pantalla, c.nombre AS centro, p.estado, p.breve, p.posicion960, p.inicio, p.fin, p.minutos, p.incremento, p.resultado, p.causa, p.num_jugadas, p.estrellas_b, p.estrellas_n
      FROM partidas p JOIN pantallas s ON s.id = p.pantalla_id JOIN centros c ON c.id = s.centro_id WHERE p.borrada = 0 AND p.inicio >= ?1 AND (?2 IS NULL OR s.centro_id = ?2) ORDER BY p.inicio DESC LIMIT 100`).bind(desde, centro),
    env.BD.prepare("SELECT pantalla_id, SUM(intentos) AS intentos, SUM(resueltos) AS resueltos FROM problemas GROUP BY pantalla_id")
  ]);
  const quien = await ctx.access.getIdentity().catch(() => null);
  return { dias, quien: quien && quien.email || "", centros: centros.results, pantallas: pantallas.results, partidas: partidas.results, uso: uso.results, ultimas: ultimas.results, problemas: problemas.results };
}
