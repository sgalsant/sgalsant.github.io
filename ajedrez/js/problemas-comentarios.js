/* Comentarios de los problemas, en PGN: { entre llaves }, detrás de cada jugada. Los textos son propios.
   Clave: identificador del problema en js/problemas-datos.js. Las jugadas deben ser las de la solución completa (la primera es la del rival);
   si no coinciden, los comentarios no se muestran. Cada uno aparece al llegar a su jugada: lo que se escriba en la primera se lee antes de resolver.
   Solo se leen: en la aplicación no se pueden añadir ni cambiar. generar-problemas.py no toca este archivo. */
window.PROBLEMAS_PGN = {
  "078kF": "Kb2 Rxa2+ {Enfilada: la torre da jaque al rey y, detrás de él, en la misma fila, está la torre de d2.} Kb1 {El rey no puede capturar, porque el alfil de c4 defiende la casilla a2.} Rxd2 {Al apartarse el rey, cae la torre.}",
  "hGiJs": "Rfe8 Qg3+ {La columna g está abierta. El alfil de h6 controla f8 y g7, así que el rey solo puede ir a h7 o a h8.} Kh7 Qg7# {Mate: el alfil de h6 defiende a la dama.}",
  "x56CV": "Rd4 Ne2+ {Ataque doble: el caballo da jaque al rey y ataca a la vez la torre de d4.} Kf1 Nxd4 {El rey ha tenido que moverse y la torre se pierde.}",
  "ozVmj": "a6 Ra1+ {Enfilada por la primera fila: jaque al rey y, detrás, la dama de f1.} Kc2 Rxf1 {Al apartarse el rey, cae la dama.}",
  "nZz16": "bxc6 Rb8+ {Al capturar, el peón abrió la columna b. El rey no puede tomar la torre, porque la otra la defiende desde b1.} Kd7 R1b7# {Mate de la escalera: una torre domina la octava fila y la otra, la séptima. El peón de c5 cubre d6.}",
  "z3qwe": "Bf1 Bh2+ {Sacrificio para atraer al caballo de f3, que defendía la casilla h2.} Nxh2 Qxh2# {Mate: el caballo de g4 defiende a la dama.}"
};
