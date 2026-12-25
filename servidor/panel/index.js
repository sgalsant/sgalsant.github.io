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
        if (ruta === "/api/pantallas") return await crear(peticion, env);
        const m = ruta.match(/^\/api\/pantallas\/([0-9a-f-]{36})\/(codigo|anular)$/);
        if (m) return m[2] === "codigo" ? await darCodigo(env, m[1]) : await anular(env, m[1]);
      }
      return json({ error: "no_existe" }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: "interno" }, 500);
    }
  }
};

async function crear(peticion, env) {
  const { nombre } = await peticion.json().catch(() => ({}));
  const n = typeof nombre === "string" ? nombre.trim().slice(0, 40) : "";
  if (!n) return json({ error: "nombre" }, 400);
  if (await env.BD.prepare("SELECT 1 FROM pantallas WHERE nombre = ? COLLATE NOCASE").bind(n).first()) return json({ error: "repetida" }, 409);
  const id = crypto.randomUUID();
  await env.BD.prepare("INSERT INTO pantallas (id, nombre, creada) VALUES (?, ?, ?)").bind(id, n, new Date().toISOString()).run();
  return darCodigo(env, id);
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
  const [pantallas, partidas, uso, ultimas, problemas] = await env.BD.batch([
    env.BD.prepare("SELECT id, nombre, vinculada, ultima, anulada, clave_hash IS NOT NULL AS activa, codigo_caduca > ? AS codigo FROM pantallas ORDER BY nombre COLLATE NOCASE").bind(hoy),
    env.BD.prepare("SELECT pantalla_id, estado, breve, COUNT(*) AS n FROM partidas WHERE borrada = 0 AND inicio >= ? GROUP BY pantalla_id, estado, breve").bind(desde),
    env.BD.prepare("SELECT pantalla_id, seccion, SUM(segundos) AS segundos FROM uso WHERE dia >= ? GROUP BY pantalla_id, seccion").bind(desde.slice(0, 10)),
    env.BD.prepare(`SELECT p.id, s.nombre AS pantalla, p.estado, p.oficial, p.breve, p.posicion960, p.inicio, p.fin, p.minutos, p.incremento, p.resultado, p.causa, p.num_jugadas, p.estrellas_b, p.estrellas_n
      FROM partidas p JOIN pantallas s ON s.id = p.pantalla_id WHERE p.borrada = 0 AND p.inicio >= ? ORDER BY p.inicio DESC LIMIT 100`).bind(desde),
    env.BD.prepare("SELECT pantalla_id, SUM(intentos) AS intentos, SUM(resueltos) AS resueltos FROM problemas GROUP BY pantalla_id")
  ]);
  const quien = await ctx.access.getIdentity().catch(() => null);
  return { dias, quien: quien && quien.email || "", pantallas: pantallas.results, partidas: partidas.results, uso: uso.results, ultimas: ultimas.results, problemas: problemas.results };
}
