/* Creación y lectura de archivos ZIP sin compresión (suficiente para texto y sin librerías). */
(function () {
  const TABLA = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  const crc32 = bytes => { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = TABLA[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

  function fechaDOS(d) {
    return {
      hora: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      dia: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
    };
  }

  /* archivos: [{nombre, texto}] → Blob */
  function crear(archivos) {
    const enc = new TextEncoder();
    const partes = [], central = [];
    let desplazamiento = 0;
    const { hora, dia } = fechaDOS(new Date());
    for (const a of archivos) {
      const nombre = enc.encode(a.nombre), datos = enc.encode(a.texto), crc = crc32(datos);
      const cab = new DataView(new ArrayBuffer(30));
      cab.setUint32(0, 0x04034b50, true); cab.setUint16(4, 20, true); cab.setUint16(6, 0x0800, true);
      cab.setUint16(8, 0, true); cab.setUint16(10, hora, true); cab.setUint16(12, dia, true);
      cab.setUint32(14, crc, true); cab.setUint32(18, datos.length, true); cab.setUint32(22, datos.length, true);
      cab.setUint16(26, nombre.length, true); cab.setUint16(28, 0, true);
      partes.push(cab.buffer, nombre, datos);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, hora, true); c.setUint16(14, dia, true);
      c.setUint32(16, crc, true); c.setUint32(20, datos.length, true); c.setUint32(24, datos.length, true);
      c.setUint16(28, nombre.length, true); c.setUint32(42, desplazamiento, true);
      central.push(c.buffer, nombre);
      desplazamiento += 30 + nombre.length + datos.length;
    }
    const tamCentral = central.reduce((s, p) => s + (p.byteLength || p.length), 0);
    const fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, tamCentral, true); fin.setUint32(16, desplazamiento, true);
    return new Blob([...partes, ...central, fin.buffer], { type: "application/zip" });
  }

  /* Lee un ZIP sin compresión (como los que crea esta aplicación): {nombre: texto} */
  function leer(buffer) {
    const v = new DataView(buffer), dec = new TextDecoder();
    const res = {};
    let p = 0;
    while (p + 30 <= buffer.byteLength && v.getUint32(p, true) === 0x04034b50) {
      const metodo = v.getUint16(p + 8, true), tam = v.getUint32(p + 18, true);
      const ln = v.getUint16(p + 26, true), le = v.getUint16(p + 28, true);
      const nombre = dec.decode(new Uint8Array(buffer, p + 30, ln));
      const ini = p + 30 + ln + le;
      if (metodo === 0) res[nombre] = dec.decode(new Uint8Array(buffer, ini, tam));
      p = ini + tam;
    }
    return res;
  }

  window.Zip = { crear, leer };
})();
