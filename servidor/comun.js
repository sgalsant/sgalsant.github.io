/* Lo que comparten el servidor de datos y el panel */
const TABLAS = [
  // «codigo»: el código oficial del centro. Con el centro o la pantalla en pausa no se registra ningún dato
  `CREATE TABLE IF NOT EXISTS centros (id TEXT PRIMARY KEY, codigo TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL, creado TEXT NOT NULL, pausado INTEGER NOT NULL DEFAULT 0)`,
  // «clave_hash» y «codigo_hash»: solo se guardan las huellas; ni la clave de la pantalla ni el código se pueden leer aquí
  `CREATE TABLE IF NOT EXISTS pantallas (id TEXT PRIMARY KEY, centro_id TEXT NOT NULL REFERENCES centros (id), nombre TEXT NOT NULL, creada TEXT NOT NULL, vinculada TEXT, ultima TEXT,
     anulada INTEGER NOT NULL DEFAULT 0, pausada INTEGER NOT NULL DEFAULT 0, clave_hash TEXT UNIQUE, codigo_hash TEXT UNIQUE, codigo_caduca TEXT)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS pantallas_nombre ON pantallas (centro_id, nombre COLLATE NOCASE)`,
  `CREATE TABLE IF NOT EXISTS partidas (id TEXT PRIMARY KEY, pantalla_id TEXT NOT NULL, estado TEXT NOT NULL, oficial INTEGER NOT NULL, breve INTEGER NOT NULL,
     puntua INTEGER NOT NULL, posicion960 INTEGER, inicio TEXT NOT NULL, fin TEXT, cambio TEXT NOT NULL, recibida TEXT NOT NULL, minutos REAL, incremento REAL,
     resultado TEXT, causa TEXT, jugadas TEXT NOT NULL, num_jugadas INTEGER NOT NULL, estrellas_b INTEGER, estrellas_n INTEGER, borrada INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS partidas_inicio ON partidas (inicio)`,
  // «origen»: instalación de la aplicación. Si la pantalla se reinicia, empieza otra cuenta que se suma a la anterior
  `CREATE TABLE IF NOT EXISTS uso (pantalla_id TEXT, origen TEXT, dia TEXT, seccion TEXT, segundos INTEGER NOT NULL, PRIMARY KEY (pantalla_id, origen, dia, seccion)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS problemas (pantalla_id TEXT, origen TEXT, nivel TEXT, intentos INTEGER NOT NULL, resueltos INTEGER NOT NULL, PRIMARY KEY (pantalla_id, origen, nivel)) WITHOUT ROWID`
];
let preparada = null;
/* Crea las tablas la primera vez */
export function preparar(bd) {
  preparada ||= bd.batch(TABLAS.map(t => bd.prepare(t))).catch(e => { preparada = null; throw e; });
  return preparada;
}

export async function huella(texto) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}

/* Códigos de alta: 10 caracteres sin los que se confunden (0 O, 1 I L…). Un solo uso y una hora de validez. */
const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODIGO_MINUTOS = 60;
export function codigoNuevo() {
  let c = "";
  while (c.length < 10) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && c.length < 10) c += LETRAS[b % 31];
  return c;
}
export const limpiarCodigo = t => String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
