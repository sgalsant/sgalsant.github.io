#!/usr/bin/env python3
"""Regenera sw.js con la lista de archivos de la aplicación (ejecutar tras añadir piezas o archivos)."""
import os, json, hashlib
raiz = os.path.dirname(os.path.abspath(__file__))
archivos, h = {}, hashlib.sha1()
for carpeta in ["", "css", "js", "js/vendor", "img", "piezas"]:
    base = os.path.join(raiz, carpeta)
    for dirpath, _, files in os.walk(base):
        if carpeta == "" and dirpath != base: continue
        for f in sorted(files):
            if f.endswith((".html", ".css", ".js", ".svg", ".png", ".webp", ".wasm", ".webmanifest")) and f not in ("sw.js", "muestrario-piezas.html"):
                ruta = os.path.relpath(os.path.join(dirpath, f), raiz).replace(os.sep, "/")
                datos = open(os.path.join(raiz, ruta), "rb").read()
                if ruta not in archivos: h.update(datos)
                archivos[ruta] = hashlib.sha256(datos).hexdigest()[:16]
archivos = dict(sorted(archivos.items()))
h.update(open(os.path.join(raiz, "_headers"), "rb").read())   # las páginas guardadas llevan sus cabeceras
h.update(open(os.path.abspath(__file__), "rb").read())   # si cambia la forma de instalar, también es otra versión
version = h.hexdigest()[:10]
sw = f"""/* Generado por generar-sw.py: permite usar la aplicación sin conexión. */
const CACHE = "ajedrez-{version}";
/* Cada archivo con su huella (SHA-256 abreviado) */
const ARCHIVOS = {json.dumps({"./": archivos["index.html"], **archivos}, indent=0)};
/* Cloudflare redirige «index.html» a «./» y «pagina.html» a «pagina». El navegador no admite una respuesta redirigida
   al abrir una página, así que se guarda una copia limpia. */
async function guardar(c, a) {{
  for (let intento = 0; ; intento++) {{
    const r = await fetch(new Request(a, {{ cache: "reload" }}));
    const datos = await r.arrayBuffer();
    /* Recién publicada una versión, el servidor puede repartir un rato archivos de la anterior. Si uno no es el que toca, se
       vuelve a pedir; si sigue sin serlo, no se instala nada: la pantalla continúa con la versión que tenía y lo intenta al abrir otra vez. */
    if (r.ok && await huella(datos) === ARCHIVOS[a]) {{
      const cabeceras = new Headers(r.headers);
      cabeceras.delete("content-encoding"); cabeceras.delete("content-length");   // los datos ya están descomprimidos
      await c.put(a, new Response(datos, {{ status: 200, headers: cabeceras }}));
      return;
    }}
    if (intento >= 5) throw new Error("No coincide: " + a);
    await new Promise(ok => setTimeout(ok, 3000));
  }}
}}
async function huella(datos) {{
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", datos))].slice(0, 8).map(x => x.toString(16).padStart(2, "0")).join("");
}}
/* Busca en la copia guardada, también sin la terminación «.html» */
async function guardado(p) {{
  const c = await caches.open(CACHE), u = new URL(p.url);
  return await c.match(p, {{ ignoreSearch: true }}) || (p.mode === "navigate" ? c.match(u.origin + u.pathname + ".html") : undefined);
}}
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(Object.keys(ARCHIVOS).map(a => guardar(c, a)))).then(() => self.skipWaiting(), e => caches.delete(CACHE).then(() => {{ throw e; }}))));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
/* Primero la copia guardada; la red solo se usa para lo que no esté en ella. Al abrir, el navegador comprueba si este
   archivo ha cambiado: si es así, descarga la versión nueva en segundo plano y se ve al volver al inicio o al abrir de nuevo. */
self.addEventListener("fetch", e => {{
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(guardado(e.request).then(r => r || fetch(e.request)).catch(() => caches.match("./index.html")));
}});
"""
open(os.path.join(raiz, "sw.js"), "w").write(sw)
print(f"sw.js: {len(archivos)} archivos, versión {version}")
