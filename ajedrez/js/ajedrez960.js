/* Ajedrez 960 (Fischer Random): amplía chess.js sin modificarlo.
 * Solo cambia el enroque: rey y torres pueden empezar en cualquier columna (el rey siempre entre las torres).
 *
 * El enroque se representa como «el rey va a la casilla de su torre» ({from: rey, to: torre}). Así nunca se confunde
 * con una jugada normal del rey. Al hacerlo, las piezas acaban donde en el ajedrez clásico:
 *   corto  (O-O)    rey en g y torre en f
 *   largo  (O-O-O)  rey en c y torre en d
 *
 * En la FEN los derechos se escriben KQkq (la torre más exterior de cada lado). Solo si hay otra torre propia más
 * afuera se usa la letra de la columna (X-FEN), y al leer se admiten las dos formas.
 */
(function () {
  const { Chess, DEFAULT_POSITION } = window.ChessJS;
  const CORTO = 32, LARGO = 64;                         // los mismos valores que usa chess.js en BITS
  const LADOS = [[CORTO, 6, 5], [LARGO, 2, 3]];         // derecho, columna final del rey, columna final de la torre
  const col = sq => sq & 7;
  const nombre = sq => "abcdefgh"[sq & 7] + (8 - (sq >> 4));

  class Chess960 extends Chess {
    /* Ojo: no se pueden usar campos de clase (el constructor de Chess llama a load antes de que existan). */
    load(fen, op = {}) {
      const partes = fen.trim().split(/\s+/);
      const derechos = partes[2] || "-";
      const base = partes.slice(); if (base.length > 2) base[2] = "-";
      super.load(base.join(" "), op);                   // chess.js solo conoce el enroque clásico: se carga sin derechos
      this._torres = { w: {}, b: {} };
      const enroque = { w: 0, b: 0 };
      for (const ch of derechos === "-" ? "" : derechos) {
        const c = ch === ch.toUpperCase() ? "w" : "b", l = ch.toLowerCase();
        const rey = this._kings[c], fila = c === "w" ? 112 : 0;
        const mal = () => { if (!op.skipValidation) throw new Error("Invalid FEN: derechos de enroque imposibles (" + derechos + ")"); };
        if (rey < 0 || (rey & 0x70) !== fila) { mal(); continue; }
        const torres = [];
        for (let i = 0; i < 8; i++) { const p = this._board[fila + i]; if (p && p.type === "r" && p.color === c) torres.push(fila + i); }
        const der = torres.filter(t => t > rey), izq = torres.filter(t => t < rey);
        const torre = l === "k" ? der[der.length - 1] : l === "q" ? izq[0] : torres.find(t => col(t) === "abcdefgh".indexOf(l));
        if (torre === undefined) { mal(); continue; }
        const lado = torre > rey ? CORTO : LARGO;
        enroque[c] |= lado; this._torres[c][lado] = torre;
      }
      this._castling = enroque;
      this._hash = this._computeHash();
      this._positionCount = new Map();
      this._incPositionCount();
      this._updateSetup(partes.join(" "));
    }

    fen(op) {
      const partes = super.fen(op).split(" ");
      if (partes[2] !== "-" && this._torres) partes[2] = this._textoEnroque();
      return partes.join(" ");
    }
    _textoEnroque() {
      let t = "";
      for (const c of ["w", "b"]) for (const [lado] of LADOS) {
        if (!(this._castling[c] & lado)) continue;
        const torre = this._torres[c][lado], paso = lado === CORTO ? 1 : -1;
        let otraFuera = false;
        for (let s = torre + paso; !(s & 0x88); s += paso) { const p = this._board[s]; if (p && p.type === "r" && p.color === c) otraFuera = true; }
        const l = otraFuera ? "abcdefgh"[col(torre)] : lado === CORTO ? "k" : "q";
        t += c === "w" ? l.toUpperCase() : l;
      }
      return t || "-";
    }

    /* Los derechos solo se pierden si se mueve el rey, o se mueve o capturan la torre del enroque. */
    _ponerDerechos(d) {
      this._hash ^= this._castlingKey();
      this._castling = d;
      this._hash ^= this._castlingKey();
    }
    _updateCastlingRights() {
      if (!this._torres) return super._updateCastlingRights();
      const d = { w: this._castling.w, b: this._castling.b };
      for (const c of ["w", "b"]) for (const [lado] of LADOS) {
        const p = this._board[this._torres[c][lado]];
        if (d[c] & lado && (this._kings[c] < 0 || !p || p.type !== "r" || p.color !== c)) d[c] &= ~lado;
      }
      this._ponerDerechos(d);
    }

    _destinosEnroque(c, lado) {
      const fila = c === "w" ? 112 : 0, [, rey, torre] = LADOS.find(l => l[0] === lado);
      return { rey: fila + rey, torre: fila + torre };
    }

    _moves(op = {}) {
      // Las demás jugadas las genera chess.js, con los derechos de enroque apartados
      const derechos = this._castling;
      this._castling = { w: 0, b: 0 };
      let jugadas;
      try { jugadas = super._moves(op); } finally { this._castling = derechos; }
      const c = this._turn, rival = c === "w" ? "b" : "w", rey = this._kings[c];
      if (!derechos[c] || (op.piece && op.piece.toLowerCase() !== "k") || (op.square && op.square.toLowerCase() !== nombre(rey))) return jugadas;
      for (const [lado] of LADOS) {
        if (!(derechos[c] & lado)) continue;
        const torre = this._torres[c][lado], fin = this._destinosEnroque(c, lado);
        // Todas las casillas que recorren el rey y la torre, vacías (salvo ellos mismos)
        const desde = Math.min(rey, torre, fin.rey, fin.torre), hasta = Math.max(rey, torre, fin.rey, fin.torre);
        const recorre = s => (s >= Math.min(rey, fin.rey) && s <= Math.max(rey, fin.rey)) || (s >= Math.min(torre, fin.torre) && s <= Math.max(torre, fin.torre));
        let vale = true;
        for (let s = desde; s <= hasta && vale; s++) if (recorre(s) && s !== rey && s !== torre && this._board[s]) vale = false;
        // El rey no está en jaque ni pasa por casillas atacadas
        for (let s = Math.min(rey, fin.rey); s <= Math.max(rey, fin.rey) && vale; s++) if (this._attacked(rival, s)) vale = false;
        if (!vale) continue;
        const m = { color: c, from: rey, to: torre, piece: "k", flags: lado };
        // La torre, al moverse, puede destapar un ataque en la última fila
        this._makeMove(m);
        const enJaque = this._isKingAttacked(c);
        this._undoMove();
        if (!enJaque) jugadas.push(m);
      }
      return jugadas;
    }

    _makeMove(m) {
      const c = this._turn, rival = c === "w" ? "b" : "w";
      if (m.flags & (CORTO | LARGO)) {
        const fin = this._destinosEnroque(c, m.flags & CORTO ? CORTO : LARGO);
        this._push(m);
        delete this._board[m.from]; delete this._board[m.to];
        this._board[fin.rey] = { type: "k", color: c };
        this._board[fin.torre] = { type: "r", color: c };
        this._kings[c] = fin.rey;
        this._castling = Object.assign({}, this._castling, { [c]: 0 });
        this._epSquare = -1;
        this._halfMoves++;
        if (c === "b") this._moveNumber++;
        this._turn = rival;
        this._hash = this._computeHash();
        return;
      }
      const antes = { w: this._castling.w, b: this._castling.b };
      super._makeMove(m);
      if (m.piece === "k") antes[c] = 0;
      for (const [lado] of LADOS) {
        if (m.from === this._torres[c][lado]) antes[c] &= ~lado;
        if (m.to === this._torres[rival][lado]) antes[rival] &= ~lado;
      }
      this._ponerDerechos(antes);
    }

    _undoMove() {
      const ultimo = this._history[this._history.length - 1];
      if (!ultimo || !(ultimo.move.flags & (CORTO | LARGO))) return super._undoMove();
      this._history.pop();
      const m = ultimo.move, c = ultimo.turn, fin = this._destinosEnroque(c, m.flags & CORTO ? CORTO : LARGO);
      delete this._board[fin.rey]; delete this._board[fin.torre];
      this._board[m.from] = { type: "k", color: c };
      this._board[m.to] = { type: "r", color: c };
      this._kings = ultimo.kings; this._turn = ultimo.turn; this._castling = ultimo.castling;
      this._epSquare = ultimo.epSquare; this._halfMoves = ultimo.halfMoves; this._moveNumber = ultimo.moveNumber;
      this._hash = this._computeHash();
      return m;
    }
  }

  /* Primera fila de la posición n (0-959) según la numeración oficial de Scharnagl. La 518 es la del ajedrez clásico. */
  function fila(n) {
    const f = Array(8).fill("");
    const libres = () => f.map((p, i) => (p ? -1 : i)).filter(i => i >= 0);
    f[(n % 4) * 2 + 1] = "B"; n = Math.floor(n / 4);
    f[(n % 4) * 2] = "B"; n = Math.floor(n / 4);
    f[libres()[n % 6]] = "Q"; n = Math.floor(n / 6);
    const [a, b] = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]][n];
    const l = libres();
    f[l[a]] = "N"; f[l[b]] = "N";
    libres().forEach((i, k) => (f[i] = "RKR"[k]));
    return f.join("");
  }
  const fen = n => { const f = fila(n); return `${f.toLowerCase()}/pppppppp/8/8/8/8/PPPPPPPP/${f} w KQkq - 0 1`; };
  /* Número de una fila (0-959) o -1 si no cumple las reglas */
  let indice = null;
  const numero = f => { if (!indice) indice = new Map(Array.from({ length: 960 }, (_, n) => [fila(n), n])); return indice.has(f) ? indice.get(f) : -1; };
  /* Reglas que incumple una fila colocada a mano (vacío si es válida) */
  function problemas(f) {
    const p = [], rey = f.indexOf("K");
    if (f.indexOf("B") % 2 === f.lastIndexOf("B") % 2) p.push("los dos alfiles están en casillas del mismo color");
    if (!(f.indexOf("R") < rey && rey < f.lastIndexOf("R"))) p.push("el rey tiene que estar entre las dos torres");
    return p;
  }
  const sortear = (menos = -1) => { let n; do n = Math.floor(Math.random() * 960); while (n === menos); return n; };

  /* ¿Hay en esta FEN un enroque que chess.js no entiende (rey o torre fuera de su casilla clásica)? */
  function esFen960(texto) {
    const [pos, , der = "-"] = String(texto || "").split(/\s+/);
    if (der === "-" || !pos) return false;
    if (/[a-h]/i.test(der)) return true;
    const filas = pos.split("/").map(x => x.replace(/\d/g, d => ".".repeat(+d)));
    const mal = (f, rey, torre, i) => f[4] !== rey || f[i] !== torre;
    return (der.includes("K") && mal(filas[7], "K", "R", 7)) || (der.includes("Q") && mal(filas[7], "K", "R", 0)) ||
      (der.includes("k") && mal(filas[0], "k", "r", 7)) || (der.includes("q") && mal(filas[0], "k", "r", 0));
  }

  window.Ajedrez960 = { Chess960, fila, fen, numero, problemas, sortear, esFen960, DEFAULT_POSITION };
})();
