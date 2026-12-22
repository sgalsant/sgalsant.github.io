/* Lecciones del tutorial (contenido propio). Siempre se juega con blancas; el rival no mueve.
 * Tipos de paso:
 *   ver        solo se lee (con flechas y casillas marcadas)
 *   tocar      tocar la casilla correcta (sol)
 *   estrellas  llevar piezas hasta todas las casillas con estrella (metas)
 *   capturar   capturar todas las piezas negras (menos el rey)
 *   jugada     una jugada: las de «sol», o la que cumpla «cond» (jaque, mate o legal)
 *   serie      varias jugadas seguidas, en orden (sol)
 * pieza: letra de las únicas piezas que se pueden mover en ese paso. */
(function () {
  const F = (...p) => p.map(x => ({ de: x.slice(0, 2), a: x.slice(2, 4), color: "verde" }));
  const M = (color, ...sq) => sq.map(s => ({ sq: s, color }));
  window.LECCIONES = [
    { id: "tablero", ico: "🏁", titulo: "El tablero", sub: "Casillas, filas y columnas", pasos: [
      { tipo: "ver", fen: "8/8/8/8/8/8/8/8 w - - 0 1", t: "El tablero tiene 64 casillas, claras y oscuras. Las letras señalan las columnas y los números, las filas. Con una letra y un número se nombra cualquier casilla.", marcas: M("verde", "e4") },
      { tipo: "tocar", fen: "8/8/8/8/8/8/8/8 w - - 0 1", t: "Busca la columna e y la fila 4. Toca la casilla e4.", sol: "e4" },
      { tipo: "tocar", fen: "8/8/8/8/8/8/8/8 w - - 0 1", t: "Ahora una más difícil: toca la casilla b7.", sol: "b7" },
      { tipo: "ver", fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", t: "Así empieza una partida. Fíjate en dos trucos: la casilla de abajo a tu derecha siempre es clara, y cada dama empieza en una casilla de su color.", marcas: M("verde", "h1", "d1", "d8") },
      { tipo: "tocar", fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w - - 0 1", t: "¡Falta la dama blanca! Toca la casilla donde tiene que empezar.", sol: "d1", ok: "¡Eso es! La dama blanca, en la casilla clara." }] },

    { id: "torre", ico: "♜", titulo: "La torre", sub: "En línea recta", pasos: [
      { tipo: "ver", fen: "8/8/8/8/3R4/8/8/8 w - - 0 1", t: "La torre se mueve en línea recta: hacia delante, hacia atrás y a los lados, tantas casillas como quiera.", flechas: F("d4d8", "d4d1", "d4a4", "d4h4") },
      { tipo: "estrellas", fen: "8/8/8/8/8/8/8/R7 w - - 0 1", t: "Lleva la torre hasta las dos estrellas. Tócala y después toca la casilla a la que quieres ir.", metas: ["a7", "h7"] },
      { tipo: "estrellas", fen: "8/8/8/8/P7/8/8/R7 w - - 0 1", t: "La torre no puede saltar por encima de otras piezas. Rodea el peón y consigue las estrellas.", metas: ["h8", "a8"], pieza: "R" },
      { tipo: "capturar", fen: "8/8/p4n2/8/8/8/5b2/R7 w - - 0 1", t: "Para capturar, lleva la torre a la casilla de una pieza rival y ocupa su lugar. ¡Captura las tres!" }] },

    { id: "alfil", ico: "♝", titulo: "El alfil", sub: "En diagonal", pasos: [
      { tipo: "ver", fen: "8/8/8/8/3B4/8/8/8 w - - 0 1", t: "El alfil se mueve en diagonal, tantas casillas como quiera. Tampoco puede saltar.", flechas: F("d4h8", "d4a7", "d4a1", "d4g1") },
      { tipo: "estrellas", fen: "8/8/8/8/8/8/8/2B5 w - - 0 1", t: "Lleva el alfil hasta las dos estrellas.", metas: ["g5", "d8"] },
      { tipo: "estrellas", fen: "8/8/8/8/8/8/8/2B2B2 w - - 0 1", t: "Cada bando tiene dos alfiles: uno va siempre por las casillas claras y el otro por las oscuras. ¿Cuál puede llegar a cada estrella?", metas: ["h6", "a6"] },
      { tipo: "capturar", fen: "8/2n5/8/p3r3/8/8/1B6/8 w - - 0 1", t: "Captura las tres piezas negras con el alfil." }] },

    { id: "dama", ico: "♛", titulo: "La dama", sub: "La pieza más poderosa", pasos: [
      { tipo: "ver", fen: "8/8/8/8/3Q4/8/8/8 w - - 0 1", t: "La dama une la torre y el alfil: se mueve en línea recta y en diagonal, tantas casillas como quiera. Es la pieza más poderosa.", flechas: F("d4d8", "d4d1", "d4a4", "d4h4", "d4h8", "d4a7", "d4a1", "d4g1") },
      { tipo: "estrellas", fen: "8/8/8/8/8/8/8/3Q4 w - - 0 1", t: "Consigue las tres estrellas con la dama. Se puede en tres jugadas.", metas: ["d7", "h3", "h8"] },
      { tipo: "capturar", fen: "7r/8/8/p3n3/8/8/8/Q7 w - - 0 1", t: "Captura las tres piezas negras. Piensa bien por cuál empiezas." }] },

    { id: "rey", ico: "♚", titulo: "El rey", sub: "La pieza más importante", pasos: [
      { tipo: "ver", fen: "8/8/8/8/3K4/8/8/8 w - - 0 1", t: "El rey se mueve en cualquier dirección, pero solo una casilla. Es la pieza más importante: si lo pierdes, pierdes la partida.", flechas: F("d4d5", "d4e5", "d4e4", "d4e3", "d4d3", "d4c3", "d4c4", "d4c5") },
      { tipo: "estrellas", fen: "8/8/8/8/8/8/8/4K3 w - - 0 1", t: "Paso a paso, lleva el rey hasta las estrellas.", metas: ["e3", "g3"] },
      { tipo: "ver", fen: "3r4/8/8/8/8/8/4K3/8 w - - 0 1", t: "El rey nunca puede ir a una casilla atacada por una pieza rival. Aquí la torre negra vigila toda la columna d, así que el rey no puede pisarla.", flechas: [{ de: "d8", a: "d1", color: "rojo" }], marcas: M("rojo", "d1", "d2", "d3") },
      { tipo: "jugada", fen: "8/8/6p1/3n1n2/4K3/8/8/8 w - - 0 1", t: "El rey también captura, pero solo piezas que nadie defiende. Un peón defiende a uno de estos caballos. ¿Cuál puedes capturar?", sol: ["e4d5"], mal: "Captura el caballo que no está defendido.", ok: "¡Muy bien! El otro caballo está defendido por el peón." }] },

    { id: "caballo", ico: "♞", titulo: "El caballo", sub: "Salta en forma de L", pasos: [
      { tipo: "ver", fen: "8/8/8/8/3N4/8/8/8 w - - 0 1", t: "El caballo se mueve en forma de L: dos casillas en línea recta y una hacia un lado. Siempre cae en una casilla del otro color.", marcas: M("verde", "c6", "e6", "f5", "f3", "e2", "c2", "b3", "b5"), flechas: F("d4e6") },
      { tipo: "estrellas", fen: "8/8/8/8/8/8/8/1N6 w - - 0 1", t: "Salta con el caballo hasta las tres estrellas.", metas: ["c3", "e4", "f6"] },
      { tipo: "estrellas", fen: "8/8/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1", t: "Es la única pieza que puede saltar por encima de las demás. ¡Saca un caballo y consigue las estrellas!", metas: ["f3", "e5"], pieza: "N" },
      { tipo: "capturar", fen: "8/4b3/2r5/5p2/3N4/8/8/8 w - - 0 1", t: "Captura las tres piezas negras a saltos." }] },

    { id: "peon", ico: "♟", titulo: "El peón", sub: "Pequeño, pero con ambición", pasos: [
      { tipo: "ver", fen: "8/8/8/8/8/8/4P3/8 w - - 0 1", t: "El peón avanza una casilla hacia delante y nunca retrocede. Solo la primera vez que se mueve puede avanzar dos.", flechas: F("e2e3", "e2e4") },
      { tipo: "serie", fen: "8/8/8/8/8/8/4P3/8 w - - 0 1", t: "Avanza dos casillas con el peón y después una más.", sol: ["e2e4", "e4e5"], metas: ["e5"], mal: "Primero avanza dos casillas de una vez y luego una." },
      { tipo: "ver", fen: "8/8/8/8/3n1b2/4P3/8/8 w - - 0 1", t: "El peón captura de otra manera: una casilla en diagonal hacia delante. De frente no puede capturar.", flechas: F("e3d4", "e3f4") },
      { tipo: "serie", fen: "8/8/8/4r3/3n4/2P5/8/8 w - - 0 1", t: "Captura las dos piezas negras con el peón.", sol: ["c3d4", "d4e5"], mal: "Recuerda: el peón captura en diagonal." },
      { tipo: "serie", fen: "8/P7/8/8/8/8/8/8 w - - 0 1", t: "Si un peón llega al otro extremo del tablero, se corona: se convierte en dama, torre, alfil o caballo. ¡Corónalo!", sol: ["a7a8"], ok: "¡Coronado! Casi siempre conviene elegir dama." }] },

    { id: "jaque", ico: "⚠️", titulo: "El jaque", sub: "Atacar al rey", pasos: [
      { tipo: "ver", fen: "4k3/8/8/8/8/8/8/K3R3 b - - 0 1", t: "Cuando una pieza ataca al rey rival, se dice que le da jaque. Aquí la torre blanca da jaque al rey negro.", flechas: [{ de: "e1", a: "e8", color: "rojo" }] },
      { tipo: "jugada", fen: "4k3/4pp2/8/8/8/8/4K3/R7 w - - 0 1", t: "Da jaque al rey negro con la torre.", cond: "jaque" },
      { tipo: "jugada", fen: "4k3/4pp2/8/8/8/8/3K4/5B2 w - - 0 1", t: "Ahora, da jaque con el alfil.", cond: "jaque" },
      { tipo: "jugada", fen: "4k3/8/8/8/4N3/8/8/4K3 w - - 0 1", t: "Con el caballo hay dos maneras de dar jaque. Encuentra una.", cond: "jaque" }] },

    { id: "salir", ico: "🛡️", titulo: "Salir del jaque", sub: "Tres maneras de salvar al rey", pasos: [
      { tipo: "ver", fen: "4r1k1/8/8/7B/8/8/8/4K3 w - - 0 1", t: "Si tu rey está en jaque, tienes que salir de él en esa misma jugada. Hay tres maneras: mover el rey, poner una pieza en medio o capturar la pieza que da jaque.", flechas: [{ de: "e8", a: "e1", color: "rojo" }] },
      { tipo: "jugada", fen: "4r1k1/8/8/8/8/8/8/4K3 w - - 0 1", t: "Tu rey está en jaque. Muévelo a una casilla segura.", cond: "legal" },
      { tipo: "jugada", fen: "6k1/8/8/8/8/8/3R1PPP/r5K1 w - - 0 1", t: "Aquí el rey no tiene adónde ir. Protégelo poniendo una pieza en medio.", cond: "legal" },
      { tipo: "jugada", fen: "4r2k/8/8/7B/8/8/8/4K3 w - - 0 1", t: "Ahora captura la torre que te da jaque.", sol: ["h5e8"], mal: "Así también sales del jaque, pero aquí se puede hacer algo mejor: captura la torre." }] },

    { id: "mate", ico: "👑", titulo: "El jaque mate", sub: "Así se gana la partida", pasos: [
      { tipo: "ver", fen: "R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1", t: "Si el rey está en jaque y no puede salir de él de ninguna manera, es jaque mate y se acaba la partida. Aquí los peones negros encierran a su propio rey.", flechas: [{ de: "a8", a: "g8", color: "rojo" }] },
      { tipo: "jugada", fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", t: "Te toca: da jaque mate en una jugada.", cond: "mate" },
      { tipo: "jugada", fen: "7k/R7/8/8/8/8/8/1R4K1 w - - 0 1", t: "Una torre vigila la séptima fila. Da mate con la otra.", cond: "mate" },
      { tipo: "jugada", fen: "6k1/1Q6/5K2/8/8/8/8/8 w - - 0 1", t: "La dama da mate cuando su rey la protege. Encuentra el jaque mate.", cond: "mate", mal: "Todavía puede escapar. Acerca la dama con la protección de tu rey." }] },

    { id: "enroque", ico: "🏰", titulo: "El enroque", sub: "Pon a salvo a tu rey", pasos: [
      { tipo: "ver", fen: "4k3/8/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1", t: "El enroque es la única jugada en la que se mueven dos piezas: el rey avanza dos casillas hacia una torre y la torre salta a su otro lado. Solo vale si ninguna de las dos se ha movido antes y no hay piezas en medio.", flechas: F("e1g1", "h1f1") },
      { tipo: "jugada", fen: "4k3/8/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1", t: "Haz el enroque corto: mueve el rey dos casillas hacia la torre más cercana.", sol: ["e1g1"], mal: "Toca el rey y después la casilla g1." },
      { tipo: "jugada", fen: "4k3/8/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1", t: "Ahora el enroque largo, hacia la otra torre.", sol: ["e1c1"], mal: "Toca el rey y después la casilla c1." },
      { tipo: "jugada", fen: "4k3/8/b7/8/8/8/PPPP1PPP/R3K2R w KQ - 0 1", t: "No se puede enrocar estando en jaque ni pasando por una casilla atacada. El alfil negro vigila f1. ¿Hacia qué lado puedes enrocar?", sol: ["e1c1"], flechas: [{ de: "a6", a: "f1", color: "rojo" }], mal: "Busca un enroque en el que el rey no pase por f1." }] },

    { id: "especiales", ico: "✨", titulo: "Al paso y tablas", sub: "Las últimas reglas", pasos: [
      { tipo: "ver", fen: "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2", t: "Si un peón rival avanza dos casillas y queda justo al lado del tuyo, puedes capturarlo como si hubiera avanzado solo una. Se llama captura al paso y hay que hacerla en la jugada siguiente.", flechas: [{ de: "d7", a: "d5", color: "rojo" }, { de: "e5", a: "d6", color: "verde" }] },
      { tipo: "jugada", fen: "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2", t: "El peón negro acaba de avanzar de d7 a d5. Captúralo al paso.", sol: ["e5d6"], mal: "Mueve tu peón en diagonal, a la casilla que se ha saltado el peón negro." },
      { tipo: "ver", fen: "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", t: "Cuidado: si al rival le toca jugar, no está en jaque y no puede hacer ninguna jugada, es «rey ahogado» y la partida acaba en tablas, es decir, en empate.", marcas: M("rojo", "h8", "g8", "g7", "h7") },
      { tipo: "jugada", fen: "7k/4Q3/6K1/8/8/8/8/8 w - - 0 1", t: "Da jaque mate, ¡sin ahogar al rey!", cond: "mate", mal: "Eso no es mate. Busca una jugada que dé jaque y no deje escapar al rey." },
      { tipo: "ver", fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", t: "También hay tablas si las dos personas están de acuerdo, si se repite tres veces la misma posición o si no quedan piezas suficientes para dar mate. ¡Ya conoces todas las reglas! Busca un rival y empieza a jugar." }] }
  ];
})();
