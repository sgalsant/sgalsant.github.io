/* Preguntas del quiz (contenido propio), agrupadas por lección del tutorial (l = id de la lección).
 *   op       opciones: la primera es la correcta; al mostrarlas se barajan
 *   vf       verdadero (true) o falso (false)
 *   toca     casillas que hay que tocar · mueve: todas las casillas a las que puede ir la pieza de esa casilla · azar: una casilla cualquiera
 *   jugada   jugadas correctas · cond: "jaque" o "mate" · pieza: única pieza que se puede mover
 * ex: explicación que se muestra al responder. */
(function () {
  const VACIO = "8/8/8/8/8/8/8/8 w - - 0 1", INICIO = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const f = x => x + " w - - 0 1";
  window.PREGUNTAS = [
    { l: "tablero", fen: VACIO, azar: true, ex: "La letra indica la columna y el número, la fila." },
    { l: "tablero", fen: VACIO, marca: "g5", t: "¿Cómo se llama la casilla marcada?", op: ["g5", "f5", "g4", "h6"], ex: "Está en la columna g y la fila 5." },
    { l: "tablero", fen: INICIO, t: "La casilla de abajo a tu derecha tiene que ser clara.", vf: true, ex: "Si es oscura, el tablero está mal colocado." },
    { l: "tablero", fen: "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1", t: "Falta la dama negra. ¿En qué casilla empieza?", op: ["d8", "e8", "c8", "d7"], ex: "Cada dama empieza en una casilla de su color: la negra, en d8, que es oscura." },
    { l: "tablero", fen: VACIO, t: "¿Cuántas casillas tiene el tablero?", op: ["64", "32", "48", "100"], ex: "Son 8 columnas por 8 filas: 64 casillas." },

    { l: "torre", fen: f("8/8/8/8/3R4/8/8/8"), t: "¿Cómo se mueve la torre?", op: ["En línea recta", "En diagonal", "En forma de L", "Una sola casilla"], ex: "Va hacia delante, hacia atrás y a los lados, tantas casillas como quiera." },
    { l: "torre", fen: f("8/8/8/8/8/P7/8/R2B4"), t: "Toca todas las casillas a las que puede ir la torre.", mueve: "a1", ex: "Sus propias piezas le cortan el paso." },
    { l: "torre", fen: f("8/3b2n1/8/8/3R4/8/1p6/8"), t: "Toca la pieza negra que puede capturar la torre.", toca: ["d7"], ex: "El alfil está en su misma columna. Las otras dos piezas están en diagonal." },
    { l: "torre", fen: f("8/8/8/8/8/8/P7/R7"), t: "La torre puede saltar por encima de otras piezas.", vf: false, ex: "Solo el caballo puede saltar." },
    { l: "torre", fen: f("4q3/8/4P3/8/b3R3/8/8/8"), t: "Captura una pieza negra con la torre.", jugada: ["e4a4"], pieza: "R", ex: "El alfil está en su misma fila. A la dama no se llega, porque el peón está en medio." },

    { l: "alfil", fen: f("8/8/8/8/8/8/3P4/2B5"), t: "Toca todas las casillas a las que puede ir el alfil.", mueve: "c1", ex: "Va en diagonal y el peón le cierra el otro lado." },
    { l: "alfil", fen: f("8/8/8/8/8/8/8/2B5"), t: "Este alfil está en una casilla oscura. En otra jugada puede acabar en una clara.", vf: false, ex: "Un alfil se mueve siempre por casillas del mismo color." },
    { l: "alfil", fen: f("8/3r2n1/8/8/3B1p2/8/8/8"), t: "Toca la pieza negra que puede capturar el alfil.", toca: ["g7"], ex: "El caballo está en su diagonal. La torre y el peón están en línea recta." },
    { l: "alfil", fen: INICIO, t: "¿Cuántos alfiles tiene cada bando al empezar?", op: ["Dos", "Uno", "Cuatro", "Ocho"], ex: "Uno va por las casillas claras y el otro por las oscuras." },
    { l: "alfil", fen: f("8/8/5n2/1r6/8/8/8/5B2"), t: "Captura una pieza negra con el alfil.", jugada: ["f1b5"], ex: "La torre está en su diagonal; el caballo, en su columna." },

    { l: "dama", fen: f("8/8/8/8/3Q4/8/8/8"), t: "¿Qué dos piezas une la dama en sus movimientos?", op: ["La torre y el alfil", "La torre y el caballo", "El alfil y el caballo", "El rey y el peón"], ex: "Se mueve en línea recta y en diagonal, tantas casillas como quiera." },
    { l: "dama", fen: f("8/8/8/8/3Q4/8/8/8"), t: "La dama también puede saltar como el caballo.", vf: false, ex: "Es la más poderosa, pero no salta ni se mueve en L." },
    { l: "dama", fen: f("8/3n2b1/4r3/8/3Q4/8/2p5/8"), t: "Toca las piezas negras que puede capturar la dama.", toca: ["d7", "g7"], ex: "Una está en su columna y la otra en su diagonal." },
    { l: "dama", fen: INICIO, t: "¿Cuál es la pieza más poderosa?", op: ["La dama", "El rey", "La torre", "El caballo"], ex: "La dama es la que más casillas domina. El rey es la más importante, pero no la más poderosa." },
    { l: "dama", fen: f("8/8/2n5/7r/8/8/8/3Q4"), t: "Captura una pieza negra con la dama.", jugada: ["d1h5"], ex: "La torre está en su diagonal." },

    { l: "rey", fen: f("8/8/8/8/8/8/8/K7"), t: "Toca todas las casillas a las que puede ir el rey.", mueve: "a1", ex: "Se mueve en cualquier dirección, pero solo una casilla." },
    { l: "rey", fen: f("3r4/8/8/8/8/8/8/4K3"), t: "Toca todas las casillas a las que puede ir el rey.", mueve: "e1", ex: "No puede pisar la columna d, porque la vigila la torre." },
    { l: "rey", fen: INICIO, t: "¿Qué pasa si pierdes el rey?", op: ["Pierdes la partida", "Pierdes un turno", "Es un empate", "Sigues con la dama"], ex: "Por eso es la pieza más importante." },
    { l: "rey", fen: f("8/8/8/3n4/4K3/8/8/8"), t: "El rey puede capturar una pieza rival si nadie la defiende.", vf: true, ex: "Si estuviera defendida, el rey quedaría en jaque." },
    { l: "rey", fen: f("8/8/8/5p2/2nKn3/8/8/8"), t: "Captura con el rey el caballo que no está defendido.", jugada: ["d4c4"], ex: "El otro caballo lo defiende el peón." },

    { l: "caballo", fen: f("8/8/8/8/8/8/8/1N6"), t: "Toca todas las casillas a las que puede saltar el caballo.", mueve: "b1", ex: "Dos casillas en línea recta y una hacia un lado." },
    { l: "caballo", fen: INICIO, t: "El caballo puede saltar por encima de otras piezas.", vf: true, ex: "Es la única pieza que salta." },
    { l: "caballo", fen: f("8/8/8/8/3N4/8/8/8"), t: "¿Qué letra dibuja el caballo al moverse?", op: ["L", "T", "X", "Z"], ex: "Dos casillas en línea recta y una hacia un lado." },
    { l: "caballo", fen: f("8/4br2/8/4N1p1/2q5/8/8/8"), t: "Toca las piezas negras que puede capturar el caballo.", toca: ["f7", "c4"], ex: "Son las que quedan a un salto en forma de L." },
    { l: "caballo", fen: f("8/8/8/8/8/5N2/8/8"), t: "Este caballo está en una casilla clara. ¿Dónde caerá al moverse?", op: ["Siempre en una oscura", "Siempre en una clara", "Depende del salto"], ex: "En cada salto cambia de color." },

    { l: "peon", fen: f("8/8/8/8/8/8/3P4/8"), t: "Toca todas las casillas a las que puede ir el peón.", mueve: "d2", ex: "Como todavía no se ha movido, puede avanzar una o dos casillas." },
    { l: "peon", fen: f("8/8/8/3npb2/4P3/8/8/8"), t: "Toca las piezas negras que puede capturar el peón.", toca: ["d5", "f5"], ex: "El peón captura en diagonal hacia delante, nunca de frente." },
    { l: "peon", fen: f("8/8/8/8/4P3/8/8/8"), t: "El peón puede retroceder.", vf: false, ex: "Los peones solo avanzan." },
    { l: "peon", fen: f("8/P7/8/8/8/8/8/8"), t: "¿En qué pieza NO se puede convertir un peón al coronar?", op: ["Rey", "Torre", "Alfil", "Caballo"], ex: "Se elige entre dama, torre, alfil y caballo." },
    { l: "peon", fen: f("6br/6P1/8/8/8/8/8/8"), t: "Corona el peón.", jugada: ["g7h8"], ex: "De frente está bloqueado, pero puede capturar la torre en diagonal y coronar a la vez." },

    { l: "jaque", fen: "4k3/4p3/8/8/8/8/8/K3R3 b - - 0 1", t: "¿Está en jaque el rey negro?", op: ["No, el peón está en medio", "Sí, lo ataca la torre"], ex: "La torre no puede saltar por encima del peón." },
    { l: "jaque", fen: f("5rk1/8/8/2b5/4n3/8/6PP/6K1"), t: "El rey blanco está en jaque. Toca la pieza que lo ataca.", toca: ["c5"], ex: "El alfil llega al rey por la diagonal." },
    { l: "jaque", fen: f("2k5/8/8/8/8/8/8/4K2R"), t: "Da jaque al rey negro con la torre.", cond: "jaque", pieza: "R", ex: "Desde h8, la torre ataca al rey por la fila 8." },
    { l: "jaque", fen: f("4r1k1/8/8/8/8/8/PP6/4K3"), t: "Si tu rey está en jaque, puedes dejarlo ahí y mover otra pieza donde quieras.", vf: false, ex: "Hay que salir del jaque en esa misma jugada." },
    { l: "jaque", fen: "4k3/8/8/8/8/8/8/K3R3 b - - 0 1", t: "¿Qué es dar jaque?", op: ["Atacar al rey rival", "Capturar la dama rival", "Ganar la partida", "Mover dos piezas a la vez"], ex: "Si el rey no puede salvarse, entonces es jaque mate." },

    { l: "salir", fen: f("4r1k1/8/8/7B/8/8/8/4K3"), t: "¿Cuál de estas NO sirve para salir del jaque?", op: ["Enrocar", "Mover el rey", "Poner una pieza en medio", "Capturar la pieza que ataca"], ex: "Estando en jaque no se puede enrocar." },
    { l: "salir", fen: f("6k1/8/8/8/8/B7/5PPP/1r4K1"), t: "Protege al rey poniendo una pieza en medio.", jugada: ["a3c1"], ex: "El alfil en c1 le corta el paso a la torre." },
    { l: "salir", fen: f("6k1/8/8/7r/8/5B2/8/7K"), t: "Captura la pieza que da jaque.", jugada: ["f3h5"], ex: "El alfil llega a la torre por la diagonal." },
    { l: "salir", fen: f("4r1k1/8/8/8/8/8/8/4K3"), t: "El rey está en jaque. Toca todas las casillas a las que puede huir.", mueve: "e1", ex: "Tiene que salir de la columna que ataca la torre." },
    { l: "salir", fen: f("6k1/8/8/8/8/5n2/8/4K3"), t: "Si quien da jaque es un caballo, puedes taparlo con una pieza en medio.", vf: false, ex: "El caballo salta: hay que mover el rey o capturar el caballo." },

    { l: "mate", fen: "R5k1/5pp1/7p/8/8/8/8/6K1 b - - 0 1", t: "¿Es jaque mate?", op: ["No, el rey puede ir a h7", "Sí, no puede escapar"], ex: "El peón ha avanzado a h6 y le ha dejado una salida." },
    { l: "mate", fen: f("k7/8/1K6/8/8/8/8/7R"), t: "Da jaque mate en una jugada.", cond: "mate", ex: "La torre ataca por la fila 8 y tu rey le quita las demás salidas." },
    { l: "mate", fen: f("3k4/8/3K4/8/8/8/8/Q7"), t: "Da jaque mate con la dama.", cond: "mate", ex: "La dama ataca por la fila 8 y tu rey vigila la fila 7." },
    { l: "mate", fen: "1R5k/R7/8/8/8/8/8/6K1 b - - 0 1", t: "¿Qué le pasa al rey negro?", op: ["Es jaque mate", "Está en jaque, pero puede escapar", "Está ahogado"], ex: "Una torre lo ataca y la otra vigila la fila 7." },
    { l: "mate", fen: "R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1", t: "Después del jaque mate, la partida sigue hasta capturar el rey.", vf: false, ex: "Con el jaque mate se acaba la partida." },

    { l: "enroque", fen: "4k3/8/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1", t: "Haz el enroque corto.", jugada: ["e1g1"], ex: "El rey va dos casillas hacia la torre más cercana y la torre salta a su otro lado." },
    { l: "enroque", fen: "4k3/8/8/8/8/8/PPPPPPPP/R3K2R w KQ - 0 1", t: "¿Cuántas casillas se mueve el rey al enrocar?", op: ["Dos", "Una", "Tres", "Las que quiera"], ex: "Siempre dos, hacia un lado o hacia el otro." },
    { l: "enroque", fen: "k3r3/8/8/8/8/8/PPPP1PPP/R3K2R w KQ - 0 1", t: "¿Pueden enrocar ahora las blancas?", op: ["No, el rey está en jaque", "Sí, hacia los dos lados", "Solo el enroque corto"], ex: "No se puede enrocar estando en jaque." },
    { l: "enroque", fen: "4k3/8/8/8/8/8/PPPPPPPP/R3K2R w - - 0 1", t: "Si el rey se ha movido y ha vuelto a su casilla, todavía puede enrocar.", vf: false, ex: "Ni el rey ni esa torre pueden haberse movido antes." },
    { l: "enroque", fen: "4k3/8/8/8/8/8/PPPPPPPP/R1B1K2R w KQ - 0 1", t: "Enroca hacia el lado que se pueda.", jugada: ["e1g1"], ex: "Al otro lado hay un alfil en medio." },

    { l: "especiales", fen: "4k3/8/8/1Pp5/8/8/8/4K3 w - c6 0 2", t: "El peón negro acaba de avanzar de c7 a c5. Captúralo al paso.", jugada: ["b5c6"], ex: "El peón va en diagonal a la casilla que se ha saltado el peón rival." },
    { l: "especiales", fen: "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2", t: "La captura al paso se puede guardar para más adelante.", vf: false, ex: "Hay que hacerla en la jugada siguiente o se pierde la ocasión." },
    { l: "especiales", fen: "k7/2Q5/8/8/8/8/8/7K b - - 0 1", t: "Les toca a las negras. ¿Qué ha pasado?", op: ["Rey ahogado: son tablas", "Es jaque mate", "El rey está en jaque", "Pueden seguir jugando"], ex: "El rey no está en jaque, pero no tiene ninguna jugada." },
    { l: "especiales", fen: INICIO, t: "¿Qué significa que una partida acabe en tablas?", op: ["Que es un empate", "Que ganan las blancas", "Que ganan las negras", "Que hay que repetirla"], ex: "También se puede acordar entre las dos personas que juegan." },
    { l: "especiales", fen: f("8/8/8/8/8/2k5/8/K1b5"), t: "Si solo quedan los dos reyes y un alfil, la partida es tablas.", vf: true, ex: "Con tan pocas piezas no se puede dar jaque mate." }
  ];
})();
