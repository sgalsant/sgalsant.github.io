/* Reglas del ajedrez (sobre chess.js) y utilidades de partidas: pasos, PGN, resultados y puntos. */
(function () {
  const { Chess, validateFen, DEFAULT_POSITION } = window.ChessJS;

  /* Juego de reglas adecuado: chess.js, o su ampliación si la partida es de Ajedrez 960 (o la FEN tiene un enroque de 960). */
  const crearJuego = (fen, op) => new (Ajedrez960.esFen960(fen) ? Ajedrez960.Chess960 : Chess)(fen || DEFAULT_POSITION, op);
  const juegoDePartida = p => (es960(p) ? new Ajedrez960.Chess960(p.fenInicial || DEFAULT_POSITION) : crearJuego(p.fenInicial));
  const es960 = p => !!p && p.variante === "960";

  const CAUSAS = {
    mate: "jaque mate", rendicion: "rendición", tiempo: "tiempo agotado",
    ahogado: "rey ahogado", repeticion: "triple repetición", cincuenta: "regla de los 50 movimientos",
    material: "material insuficiente", acuerdo: "tablas de mutuo acuerdo", tiempo_material: "tiempo agotado sin material para ganar",
    abandonada: "partida abandonada", caducada: "no se continuó en el plazo"
  };

  function destinos(juego, sq) {
    return juego.moves({ square: sq, verbose: true })
      .filter((m, i, arr) => arr.findIndex(x => x.to === m.to) === i)
      .map(m => ({ a: m.to, captura: !!m.captured, enroque960: m.san.startsWith("O-O") && !!juego.get(m.to) }));
  }

  function casillaRey(juego, color) {
    const tablero = juego.board();
    for (const fila of tablero) for (const c of fila) if (c && c.type === "k" && c.color === color) return c.square;
    return null;
  }
  const reyEnJaque = juego => (juego.inCheck() ? casillaRey(juego, juego.turn()) : null);

  /* Casilla de captura al paso tras la última jugada (la FEN la omite si esa captura dejaría al rey en jaque) */
  function casillaAlPaso(juego) {
    const u = juego.history({ verbose: true }).pop();
    return u && u.piece === "p" && Math.abs(u.to[1] - u.from[1]) === 2 ? u.from[0] + (+u.from[1] + +u.to[1]) / 2 : null;
  }
  /* ¿Llegaría la pieza de «de» a «a» por su forma de moverse, sin mirar si su rey queda en jaque? */
  function alcanza(juego, de, a) {
    const p = juego.get(de), q = juego.get(a);
    if (!p || de === a || (q && q.color === p.color)) return false;
    if (p.type !== "p" || q || a === casillaAlPaso(juego)) return juego.attackers(a, p.color).includes(de);
    const paso = p.color === "w" ? 1 : -1, salto = (a[1] - de[1]) * paso;
    return a[0] === de[0] && (salto === 1 || (salto === 2 && de[1] === (p.color === "w" ? "2" : "7") && !juego.get(de[0] + (+de[1] + paso))));
  }
  const PIEZA = { p: "El peón", n: "El caballo", b: "El alfil", r: "La torre", q: "La dama", k: "El rey" };
  /* Explica en pocas palabras por qué no se puede mover la pieza de «de» (o llevarla a «a»). null: nada que explicar. */
  function motivoNoPermitida(juego, de, a = null) {
    const p = juego.get(de);
    if (!p) return null;
    if (p.color !== juego.turn()) return p.color === "w" ? "Ahora juegan las negras" : "Ahora juegan las blancas";
    const jaque = juego.inCheck();
    if (a) {
      if (p.type === "k" && !(juego instanceof Ajedrez960.Chess960) && de[0] === "e" && "cg".includes(a[0]) && a[1] === de[1]) return "Ahora no se puede enrocar";
      if (!alcanza(juego, de, a)) return `${PIEZA[p.type]} no puede ir a esa casilla`;
      if (p.type === "k") return "Ahí el rey estaría en jaque";
      return jaque ? "Tu rey seguiría en jaque" : "Dejarías a tu rey en jaque";
    }
    if (juego.moves({ square: de }).length) return null;
    const casillas = [..."abcdefgh"].flatMap(c => [..."12345678"].map(n => c + n));
    if (!casillas.some(x => alcanza(juego, de, x))) return jaque ? "Tu rey está en jaque: protégelo" : `${PIEZA[p.type]} no tiene casillas libres`;
    if (p.type === "k") return "El rey quedaría en jaque en cualquier casilla";
    return jaque ? "Tu rey está en jaque: protégelo" : "Si la mueves, tu rey queda en jaque".replace("la", p.type === "r" || p.type === "q" ? "la" : "lo");
  }

  /* ¿Puede el bando `color` dar mate con su material? (aproximación de la regla FIDE 6.9) */
  function puedeGanar(juego, color) {
    const piezas = [];
    for (const fila of juego.board()) for (const c of fila) if (c && c.color === color && c.type !== "k") piezas.push(c.type);
    if (!piezas.length) return false;
    if (piezas.length === 1 && (piezas[0] === "n" || piezas[0] === "b")) return false;
    return true;
  }

  /* Estado de final tras una jugada: null si la partida sigue. */
  function finalAutomatico(juego) {
    if (juego.isCheckmate()) return { resultado: juego.turn() === "w" ? "0-1" : "1-0", causa: "mate" };
    if (juego.isStalemate()) return { resultado: "1/2-1/2", causa: "ahogado" };
    if (juego.isInsufficientMaterial()) return { resultado: "1/2-1/2", causa: "material" };
    if (juego.isThreefoldRepetition()) return { resultado: "1/2-1/2", causa: "repeticion" };
    if (juego.isDrawByFiftyMoves()) return { resultado: "1/2-1/2", causa: "cincuenta" };
    return null;
  }

  /* Reproduce las jugadas de una partida y devuelve los pasos para el visor. */
  function pasosDePartida(partida) {
    const juego = juegoDePartida(partida);
    const pasos = [{ fen: juego.fen(), etiqueta: "Inicio", comentario: partida.comentarioInicial || "", flechas: partida.flechasIniciales || [], marcas: partida.marcasIniciales || [] }];
    (partida.jugadas || []).forEach((j, i) => {
      const color = juego.turn();
      const num = juego.moveNumber();
      const m = juego.move({ from: j.de, to: j.a, promotion: j.promocion || undefined });
      pasos.push({
        fen: juego.fen(), san: m.san, color, num,
        etiqueta: color === "w" ? `${num}. ${sanES(m.san)}` : `${num}… ${sanES(m.san)}`,
        pista: { de: m.from, a: m.to, promocion: m.promotion },
        jaque: juego.inCheck() ? casillaRey(juego, juego.turn()) : null,
        mate: juego.isCheckmate() ? casillaRey(juego, juego.turn()) : null,
        comentario: j.comentario || "", flechas: j.flechas || [], marcas: j.marcas || [], tiempo: j.tiempo
      });
    });
    return pasos;
  }

  function fechaPGN(iso) {
    const d = iso ? new Date(iso) : new Date();
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  }

  function pgnDePartida(partida) {
    const juego = juegoDePartida(partida);
    const cab = {
      Event: partida.torneoNombre || "Partida en el aula",
      Site: Servidor.centro() + (partida.pantalla ? " · " + partida.pantalla : ""),
      Date: fechaPGN(partida.inicio),
      Round: partida.ronda ? String(partida.ronda) : "-",
      White: partida.blancas ? App.nombre(partida, "blancas") : "?",
      Black: partida.negras ? App.nombre(partida, "negras") : "?",
      Result: partida.resultado || "*"
    };
    if (partida.ritmo) cab.TimeControl = `${partida.ritmo.min * 60}+${partida.ritmo.inc}`;
    if (partida.causa) cab.Termination = CAUSAS[partida.causa] || partida.causa;
    const hora = iso => { const d = new Date(iso); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, "0")).join(":"); };
    if (partida.inicio) cab.Time = hora(partida.inicio);
    if (partida.fin) { cab.EndDate = fechaPGN(partida.fin); cab.EndTime = hora(partida.fin); }
    if (partida.config) {
      cab.PieceSet = partida.config.piezas;
      cab.BoardTheme = partida.config.tablero;
      cab.Animations = partida.config.animacion;
    }
    if (partida.fenInicial && partida.fenInicial !== DEFAULT_POSITION) { cab.SetUp = "1"; cab.FEN = partida.fenInicial; }
    if (es960(partida)) { cab.Variant = "Chess960"; cab.SetUp = "1"; cab.FEN = partida.fenInicial; }
    for (const [k, v] of Object.entries(cab)) juego.setHeader(k, v);
    if (partida.comentarioInicial) juego.setComment(partida.comentarioInicial);
    (partida.jugadas || []).forEach(j => {
      juego.move({ from: j.de, to: j.a, promotion: j.promocion || undefined });
      if (j.comentario) juego.setComment(j.comentario);
    });
    let pgn = juego.pgn();
    if (partida.resultado && !pgn.trim().endsWith(partida.resultado)) pgn = pgn.replace(/\*\s*$/, "") + " " + partida.resultado;
    return pgn + "\n";
  }

  /* ---------- Comentarios de un PGN: { … } o desde «;» hasta el final de la línea ----------
     Deja solo la línea principal y sus comentarios: quita variantes, valoraciones ($1, !?) y une los comentarios seguidos,
     que la librería no admite. Las cabeceras quedan igual. */
  function limpiarPGN(texto) {
    const cab = texto.match(/^\s*(?:\[\s*\w+\s+"(?:[^"\\]|\\.)*"\s*\]\s*)*/)[0], t = texto.slice(cab.length).replace(/\r/g, "");
    let sale = "", com = [], nivel = 0;
    const soltar = () => { const c = com.map(x => x.replace(/[{}]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean).join(" "); if (c) sale += ` {${c}} `; com = []; };
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (ch === "{" || ch === ";" || (ch === "%" && (!i || t[i - 1] === "\n"))) {
        let f = t.indexOf(ch === "{" ? "}" : "\n", i); if (f < 0) f = t.length;
        if (!nivel && ch !== "%") com.push(t.slice(i + 1, f));
        i = f; if (!nivel) sale += com.length ? "" : " ";
      } else if (ch === "(") nivel++;
      else if (ch === ")") nivel = Math.max(0, nivel - 1);
      else if (!nivel) { if (com.length && !/\s/.test(ch)) soltar(); sale += ch; }
    }
    soltar();
    return cab + sale.split(/(\{[^}]*\})/).map((x, i) => (i % 2 ? x : x.replace(/\$\d+/g, " ").replace(/[!?]+/g, ""))).join("");
  }
  /* Jugadas sueltas (SAN) de un texto en PGN, sin números, comentarios ni resultado */
  const soloJugadas = texto => (/[{(;.$]|-[01]|\*/.test(texto) ? limpiarPGN(texto).replace(/\{[^}]*\}/g, " ").replace(/\d+\.+/g, " ") : texto)
    .split(/\s+/).filter(x => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x));
  /* Separa el texto de un comentario de las órdenes de Lichess: flechas [%cal], casillas [%csl], reloj [%clk]… */
  const COLOR_PGN = { G: "verde", R: "rojo", B: "azul", Y: "amarillo" };
  function comentarioPGN(c) {
    const r = { comentario: "", flechas: [], marcas: [] };
    r.comentario = String(c || "").replace(/\[%(\w+)\s*([^\]]*)\]/g, (_, orden, valor) => {
      for (const x of valor.split(",").map(v => v.trim())) {
        const m = x.match(/^([GRBY])([a-h][1-8])([a-h][1-8])?$/);
        if (m && orden === "cal" && m[3]) r.flechas.push({ de: m[2], a: m[3], color: COLOR_PGN[m[1]] });
        if (m && orden === "csl" && !m[3]) r.marcas.push({ sq: m[2], color: COLOR_PGN[m[1]] });
      }
      return " ";
    }).replace(/\s+/g, " ").trim();
    return r;
  }
  /* Lee jugadas y comentarios en un juego ya creado. Devuelve { inicio, jugadas }, cada una con su comentario */
  function leerPGN(juego, texto) {
    juego.loadPgn(limpiarPGN(texto));
    const com = new Map(juego.getComments().map(c => [c.fen, c.comment])), h = juego.history({ verbose: true });
    return { fen: h.length ? h[0].before : juego.fen(), inicio: comentarioPGN(com.get(h.length ? h[0].before : juego.fen())),
      jugadas: h.map(m => ({ san: m.san, de: m.from, a: m.to, promocion: m.promotion || null, ...comentarioPGN(com.get(m.after)) })) };
  }

  /* Lee un PGN y lo convierte en una partida para el visor. */
  function partidaDePGN(texto) {
    const v960 = /\[\s*Variant\s+"(chess\s*960|fischer\s*random|fischerandom)[^"]*"/i.test(texto) || Ajedrez960.esFen960((texto.match(/\[\s*FEN\s+"([^"]+)"/i) || [])[1]);
    const juego = v960 ? new Ajedrez960.Chess960() : new Chess();
    const { fen: inicial, inicio, jugadas } = leerPGN(juego, texto);
    const cab = juego.getHeaders ? juego.getHeaders() : juego.header();
    return {
      tipo: "partida", estado: "terminada", importada: true,
      blancas: { id: null, nombre: cab.White || "?" }, negras: { id: null, nombre: cab.Black || "?" },
      inicio: new Date().toISOString(), resultado: cab.Result || "*", fenInicial: v960 || inicial !== DEFAULT_POSITION ? inicial : null,
      variante: v960 ? "960" : undefined, comentarioInicial: inicio.comentario, flechasIniciales: inicio.flechas, marcasIniciales: inicio.marcas, jugadas, puntua: false,
      config: cab.PieceSet ? { piezas: cab.PieceSet, tablero: cab.BoardTheme || "madera", animacion: cab.Animations || "sutil", velocidad: 1, sonido: true } : null
    };
  }

  /* Comprueba si una posición se puede jugar con reglas. Devuelve la lista de problemas. */
  function problemasPosicion(mapa, turno) {
    const p = [];
    const cuenta = c => Object.values(mapa).filter(x => x === c).length;
    if (cuenta("wK") !== 1) p.push("Tiene que haber exactamente un rey blanco.");
    if (cuenta("bK") !== 1) p.push("Tiene que haber exactamente un rey negro.");
    for (const [sq, c] of Object.entries(mapa)) if (c[1] === "P" && (sq[1] === "1" || sq[1] === "8")) { p.push("No puede haber peones en la primera ni en la última fila."); break; }
    if (cuenta("wP") > 8 || cuenta("bP") > 8) p.push("No puede haber más de 8 peones de un color.");
    if (!p.length) {
      const fen = fenDeMapa(mapa, turno);
      const r = validateFen(fen);
      if (!r.ok) p.push("La posición no es válida.");
      else {
        const otro = new Chess(fenDeMapa(mapa, turno === "w" ? "b" : "w"), { skipValidation: true });
        if (otro.inCheck()) p.push(`El rey ${turno === "w" ? "negro" : "blanco"} está en jaque y no es su turno.`);
      }
    }
    return p;
  }

  /* FEN a partir de las piezas. Los enroques se deducen de si rey y torres están en su casilla inicial. */
  function fenDeMapa(mapa, turno = "w", alPaso = "-") {
    const COL = "abcdefgh";
    const filas = [];
    for (let r = 8; r >= 1; r--) {
      let fila = "", vacias = 0;
      for (let c = 0; c < 8; c++) {
        const p = mapa[COL[c] + r];
        if (!p) { vacias++; continue; }
        if (vacias) { fila += vacias; vacias = 0; }
        fila += p[0] === "w" ? p[1] : p[1].toLowerCase();
      }
      if (vacias) fila += vacias;
      filas.push(fila);
    }
    let enroque = "";
    if (mapa.e1 === "wK") { if (mapa.h1 === "wR") enroque += "K"; if (mapa.a1 === "wR") enroque += "Q"; }
    if (mapa.e8 === "bK") { if (mapa.h8 === "bR") enroque += "k"; if (mapa.a8 === "bR") enroque += "q"; }
    return `${filas.join("/")} ${turno} ${enroque || "-"} ${alPaso} 0 1`;
  }

  function textoResultado(p) {
    if (p.estado === "en_curso") return "En juego";
    if (p.estado === "abandonada") return "Sin terminar";
    if (p.resultado === "1-0") return "Ganan blancas";
    if (p.resultado === "0-1") return "Ganan negras";
    if (p.resultado === "1/2-1/2") return "Tablas";
    return "—";
  }
  const resultadoCorto = r => ({ "1-0": "1-0", "0-1": "0-1", "1/2-1/2": "½-½" }[r] || "*");

  /* Notación algebraica en español: R rey, D dama, T torre, A alfil, C caballo. */
  const sanES = san => String(san || "").replace(/[KQRBN]/g, c => ({ K: "R", Q: "D", R: "T", B: "A", N: "C" }[c]));

  window.Reglas = { leerPGN, soloJugadas,
    sanES, crearJuego, juegoDePartida, es960,
    Chess, DEFAULT_POSITION, CAUSAS,
    destinos, casillaRey, motivoNoPermitida, reyEnJaque, puedeGanar, finalAutomatico,
    pasosDePartida, pgnDePartida, partidaDePGN, problemasPosicion, fenDeMapa,
    textoResultado, resultadoCorto
  };
})();
