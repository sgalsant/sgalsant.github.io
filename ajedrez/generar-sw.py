#!/usr/bin/env python3
"""Regenera sw.js con la lista de archivos de la aplicación (ejecutar tras añadir piezas o archivos)."""
import os, json, hashlib
raiz = os.path.dirname(os.path.abspath(__file__))
archivos, h = [], hashlib.sha1()
for carpeta in ["", "css", "js", "js/vendor", "img", "piezas"]:
    base = os.path.join(raiz, carpeta)
    for dirpath, _, files in os.walk(base):
        if carpeta == "" and dirpath != base: continue
        for f in sorted(files):
            if f.endswith((".html", ".css", ".js", ".svg", ".png", ".webp", ".wasm", ".webmanifest")) and f not in ("sw.js", "muestrario-piezas.html"):
                ruta = os.path.relpath(os.path.join(dirpath, f), raiz).replace(os.sep, "/")
                archivos.append(ruta); h.update(open(os.path.join(raiz, ruta), "rb").read())
archivos = sorted(set(archivos))
version = h.hexdigest()[:10]
sw = f"""/* Generado por generar-sw.py: permite usar la aplicación sin conexión. */
const CACHE = "ajedrez-{version}";
const ARCHIVOS = {json.dumps(["./"] + archivos, indent=0)};
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, {{ cache: "reload" }})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
/* Primero la copia guardada; la red solo se usa para lo que no esté en ella. Al abrir, el navegador comprueba si este
   archivo ha cambiado: si es así, descarga la versión nueva en segundo plano y se ve al volver al inicio o al abrir de nuevo. */
self.addEventListener("fetch", e => {{
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, {{ ignoreSearch: true }})).then(r => r || fetch(e.request)).catch(() => caches.match("./index.html")));
}});
"""
open(os.path.join(raiz, "sw.js"), "w").write(sw)
print(f"sw.js: {len(archivos)} archivos, versión {version}")
