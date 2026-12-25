> **Nota (dic. 2026):** documento inicial. Los nombres, los grupos, el ranking y los comentarios en las partidas se eliminaron después; el README describe la aplicación actual.

# Ajedrez en el aula: documento de diseño

Aplicación de ajedrez para las pantallas táctiles de las aulas del **IES Ana Luisa Benítez**.
Versión del diseño: 19-12-2026. Estado: **fase 1 implementada** (ver README.md).

## 1. Plataforma

- **Aplicación web** (HTML, CSS y JavaScript) que se abre en el navegador de las pantallas, que llevan Windows y Android integrados.
- **Funciona sin conexión.** Se puede instalar como aplicación web (PWA) en modo pantalla completa.
- **Sin servidor:** cada pantalla guarda sus datos en el propio navegador (IndexedDB). Hay exportación e importación para copias de seguridad.
- **Preparada para un servidor futuro:** todo el acceso a datos pasa por un único módulo (`store.js`). Más adelante se puede sustituir o sincronizar con un servidor sin tocar el resto de la aplicación. Cada registro lleva un identificador único (UUID) y su fecha de modificación, para poder fusionar los datos de varias pantallas.
- **Sin instalación ni compilación:** es una carpeta con archivos que funciona abriendo `index.html` directamente o desde cualquier servidor web.
- **Reglas:** se usa la librería `chess.js` (licencia BSD-2). No permite ningún movimiento ilegal.
- **Siempre visible:** en una esquina de todas las pantallas aparecen el nombre "IES Ana Luisa Benítez" y el logo. Mientras no llegue el logo, se muestra solo el nombre.
- **Idioma:** español.

## 2. Pantallas

| Pantalla | Contenido |
|---|---|
| **Inicio** | Botones grandes: Jugar, Explicación, Partidas guardadas, Ranking, Tutorial (fase 2) y Profesorado |
| **Nueva partida** | Elegir los dos participantes (de la lista o crear uno nuevo), el ritmo de juego, el límite de deshacer y la configuración visual |
| **Partida** | Tablero, dos relojes, lista de jugadas, piezas capturadas y botones de Deshacer, Ofrecer tablas y Rendirse |
| **Explicación** | Tablero de trabajo con paleta de piezas, dos modos, flechas, navegación y guardado |
| **Partidas guardadas** | Lista con filtros (participante, fecha, tipo) y visor |
| **Ranking** | Tabla de participantes con puntos y estadísticas |
| **Profesorado (contraseña)** | Gestión de participantes, partidas y ranking, ajustes y copias de seguridad |

## 3. Partida

### 3.1 Antes de empezar

- **Participantes:** se eligen de un registro con nombre de pila y grupo, por ejemplo "Lucía – 2ºB". Si no existe, se crea en el momento. Un participante no puede jugar contra sí mismo. Se puede sortear quién lleva blancas.
- **Ritmo:** 5+0, 10+0, 10+5, 15+10, sin reloj o personalizado (minutos más segundos de incremento).
- **Límite de deshacer:** 0, 1, 3, 5 o sin límite. Es por participante y por partida.
- **Configuración visual:** juego de piezas, colores del tablero, estilo de animación, velocidad y sonido. La elige cada pareja; por defecto aparece la última que se usó en esa pantalla.

### 3.2 Durante la partida

- **Mover:** se toca la pieza y luego el destino, o se arrastra. Se resaltan las jugadas legales, el último movimiento y el rey en jaque.
- **Promoción:** aparece un selector grande con dama, torre, alfil y caballo.
- **Reloj:** botón grande para cada participante. El reloj se pausa durante las peticiones (deshacer o tablas) y en la pausa manual.
- **Deshacer:** quien juega lo pide y el rival acepta o rechaza en un aviso. Cada petición aceptada gasta una del cupo. Lo que se deshace queda anotado en el registro interno de la partida.
- **Ofrecer tablas:** el rival acepta o rechaza.
- **Rendirse:** pide confirmación.
- **Guardado automático** tras cada jugada. Una partida interrumpida (por el timbre, un apagado…) se puede reanudar desde Inicio.

### 3.3 Fin de la partida

| Causa | Resultado |
|---|---|
| Jaque mate | Gana quien da mate |
| Rendición | Gana el rival |
| Tiempo agotado | Gana el rival. Es tablas si el rival no tiene material para dar mate |
| Ahogado, triple repetición, regla de los 50 movimientos, material insuficiente | Tablas |
| Tablas acordadas | Tablas |
| Abandonada (no se termina) | Se guarda sin resultado y no puntúa |

### 3.4 Puntuación

- Victoria **4**, tablas **2** y derrota **1**.
- **Solo puntúa** si cada participante ha hecho **al menos 10 movimientos**. Si no, se guarda marcada como "No puntúa". Las partidas de torneo puntúan siempre.
- El ranking **no se reinicia** salvo que lo haga el profesorado. Antes de reiniciar se ofrece exportar una copia.
- La tabla muestra puntos, partidas, victorias, tablas, derrotas y porcentaje. En caso de empate a puntos se ordena por victorias y, después, por menos partidas jugadas.

## 4. Modo explicación

- **Lo puede usar cualquiera** y no cuenta para el ranking.
- **Preparar la posición:**
  - Paleta con las 12 piezas y una goma. Se toca la pieza y luego la casilla, o se arrastra.
  - Botones para empezar desde la posición inicial, desde el tablero vacío o desde cualquier jugada de una partida guardada ("Explicar desde aquí").
  - Se elige el bando que mueve y se puede girar el tablero.
- **Actualización (19-12-2026):** los dos modos se han unificado. Cualquier pieza se mueve tocándola; si el movimiento no es válido, se avisa con el motivo y se pide confirmación, y el aviso se puede desactivar. La paleta no permite superar las piezas de un juego real (1 rey, 1 dama, 2 torres, 2 alfiles, 2 caballos y 8 peones por color). Diseño original:
  - **Con reglas:** solo se permiten jugadas legales. Antes comprueba que la posición sea válida (un rey por bando, ningún peón en la primera ni en la última fila, el bando que no mueve no está en jaque, etc.).
  - **Libre:** cualquier pieza a cualquier casilla, y se pueden añadir o quitar piezas en mitad de la explicación.
- **Flechas y casillas marcadas** en varios colores. Se dibujan arrastrando de una casilla a otra con la herramienta Flecha y se borran tocándolas.
- **Navegación:** principio, atrás, adelante, final y la lista de pasos (se toca uno para saltar a él). Si se retrocede y se hace otra cosa, se sustituyen los pasos siguientes.
- **Comentarios por paso.** Esta opción está activa siempre en este modo.
- **Guardar** con título y autor. Se reproduce en el visor como una partida.

## 5. Partidas guardadas y visor

- **Lista** con filtros por participante, fecha y tipo (partida o explicación).
- **Visor:**
  - Botones de principio, atrás, adelante, final y reproducción automática con velocidad ajustable.
  - Lista de jugadas que se puede tocar para saltar a una de ellas.
  - Muestra los comentarios y las flechas.
  - Botón "Explicar desde aquí".
- **Configuración:** se ve con la configuración con la que se guardó. Un botón permite verla con la configuración actual.
- **Exportar:**
  - Las partidas en PGN.
  - Las explicaciones en el formato propio de la aplicación (JSON), y también en PGN si todas sus jugadas son legales.
- **Comentarios en partidas:** el alumnado pueden escribirlos durante la partida y el profesorado después, en el visor. Están **desactivados inicialmente** y se activan en los ajustes del profesorado.

## 6. Librería visual

- **Juegos de piezas:** carpeta `piezas/<id>/` con 12 SVG (`wK.svg` … `bP.svg`) y un `manifest.json` con id, nombre, autor, licencia y categoría. Por defecto se usa **Cburnett** (clásico).
  - Se parte de los 20 juegos del muestrario: 13 libres y 7 de uso no comercial.
  - Se ven en la aplicación con su autor y su licencia (pantalla "Créditos").
- **Tableros:** madera, verde, azul y gris. Están definidos como pares de colores y es fácil añadir más.
- **Estilos de animación:**
  - **Sin animación.**
  - **Sutil:** deslizamiento suave.
  - **Divertido:** salto, rebote, partículas al capturar, temblor, destello al promocionar, rey que cae en el mate y confeti.
  - Se ajustan la velocidad y el sonido (los sonidos los sintetiza el navegador).
  - Se respeta la opción del equipo de reducir las animaciones.
  - En el modo explicación, las piezas colocadas aparecen con un pequeño "pop".

## 7. Datos

Se guardan en IndexedDB, en el navegador de cada pantalla.

```
Jugador     { id, nombre, grupo, creado, activo }
Partida     { id, tipo:"partida", blancas, negras, inicio, fin,
              ritmo:{min, inc}, limiteDeshacer,
              pgn,                       // con comentarios
              resultado, causa,          // "mate", "tiempo", "tablas-acuerdo"…
              puntua:bool, deshechas:[…],
              config:{piezas, tablero, animacion, velocidad, sonido} }
Explicacion { id, tipo:"explicacion", titulo, autor, fecha,
              fenInicial, pasos:[{accion, fen, comentario, flechas, marcas}],
              config:{…} }
Torneo      { id, nombre, sistema:"suizo"|"liguilla", ritmo, rondas,
              jugadores:[{id, inicial, baja}], emparejamientos:[[{mesa, blancas, negras, partidaId, resultado}]] }
Ajustes     { pin, comentariosActivos, configPorDefecto, ... }
```

- **Ranking:** se calcula a partir de las partidas que puntúan, así que siempre es coherente con ellas. El reinicio guarda una "fecha de corte" y las partidas anteriores dejan de contar, pero no se borran.
- **PGN:** usa las etiquetas estándar `Event`, `Site` ("IES Ana Luisa Benítez"), `Date`, `White`, `Black`, `Result`, `TimeControl` y `Termination`, más etiquetas propias `PieceSet`, `BoardTheme` y `Animations`.

## 8. Modo torneo (partidas rápidas)

Los cruces siguen los reglamentos de la FIDE: el Manual de la FIDE, sección C (Competiciones).

### 8.1 Creación

- Solo lo crea el **docente** (con PIN).
- Las partidas del torneo **suman al ranking general** (4/2/1) **sin mínimo de movimientos**.
- Todo se guarda en local en la pantalla, como el resto de la aplicación.

- **Datos del torneo:** nombre, ritmo (blitz 3+2 o 5+0, o rápidas 10+0 o 10+5) y sistema de juego.
- **Inscripción:** se apuntan las personas que juegan del registro, o se crean en el momento.
- **Orden inicial:** por puntos del ranking general. A igualdad de puntos, por sorteo.

### 8.2 Sistemas de juego

| Sistema | Cuándo | Reglas |
|---|---|---|
| **Liguilla (todos contra todos)** | De 3 a 10 participantes | Tablas de Berger (FIDE C.05, anexo 1). Con número impar de participantes, uno descansa en cada ronda. Opción de doble vuelta. |
| **Sistema suizo** | 8 participantes o más | Sistema holandés (FIDE C.04.3). La aplicación sugiere el número de rondas, ajustable por el organizador: unas 5 para 16 participantes y 7 para 64. |

Reglas del suizo que cumplirá la aplicación:

- **Rivales:** dos participantes no se enfrentan dos veces.
- **Grupos de puntuación:** se empareja dentro de cada grupo. Las personas que juegan que sobran bajan al grupo siguiente.
- **Colores:**
  - Nadie juega tres veces seguidas con el mismo color.
  - La diferencia entre blancas y negras de una persona nunca pasa de 2.
  - Se intenta dar a cada participante el color que le toca.
- **Descanso (*bye*):** con número impar, descansa quien juega peor clasificado que no haya descansado antes. El descanso vale 1 punto, como en la FIDE.

Sobre el sistema holandés: los programas homologados por la FIDE (JaVaFo, bbpPairings) no funcionan en un navegador. Programaré las reglas de C.04.3 y las comprobaré con torneos de ejemplo.

### 8.3 Puntuación y desempates

- **Clasificación del torneo:** 1 punto por victoria, ½ por tablas y 0 por derrota, como en los torneos oficiales.
- **Desempates** (FIDE C.07):
  - **Suizo:** Buchholz con el peor resultado descartado, Buchholz, enfrentamiento directo y número de victorias.
  - **Liguilla:** enfrentamiento directo, Sonneborn-Berger y número de victorias.

### 8.4 Desarrollo

- **Antes de cada ronda:** se muestra la tabla de emparejamientos (mesa, blancas y negras).
- **Partidas:**
  - Se juegan en la pantalla, una tras otra.
  - O en tableros físicos, y se introduce el resultado a mano.
- **Entre rondas:**
  - Se pueden dar de baja participantes, que no se emparejan más.
  - Se pueden apuntar participantes tarde, con 0 puntos en las rondas que no jugaron.
- **Correcciones:** el organizador puede corregir un resultado mal introducido antes de emparejar la ronda siguiente.
- **Final:** la clasificación final se puede exportar. El torneo queda guardado con sus rondas y partidas, y se puede ver en el visor.

## 9. Modo docente (PIN)

- Participantes: crear, renombrar, fusionar duplicados y desactivar.
- Partidas: borrar partidas y explicaciones, y marcar una partida como "no puntúa".
- Ranking: reiniciarlo.
- Ajustes: activar comentarios, elegir la configuración por defecto, fijar el tiempo de inactividad para volver a Inicio y cambiar el PIN.
- Copias de seguridad: exportar e importar todos los datos en un archivo JSON.

## 10. Usabilidad en la pantalla táctil

- Botones de al menos 60 px y texto grande, porque se usa de pie y a distancia.
- El tablero no gira entre turnos, ya que las personas que juegan están uno al lado del otro.
- Pensado para pantalla horizontal: tablero a un lado y relojes y jugadas al otro.
- Sin teclado salvo para escribir nombres, títulos y comentarios.
- Jugadas en notación algebraica española (R, D, T, A, C) en pantalla; el PGN exportado usa la notación estándar inglesa.
- Tras X minutos sin uso vuelve a Inicio. Si hay una partida en curso, la pausa y la guarda.

## 11. Privacidad

- Solo se guardan el nombre de pila y el grupo, nunca apellidos.
- Los datos no salen de la pantalla salvo que el profesorado exporte una copia.

## 12. Fases

1. **Fase 1:** estructura, tablero y librería visual, partida completa (reloj, deshacer, tablas, finales), participantes, guardado y reanudación, visor, ranking, modo explicación, modo docente y copias de seguridad.
2. **Fase 2:** modo torneo (liguilla y suizo).
3. **Fase 3:** tutorial interactivo (movimiento de cada pieza, reglas especiales, mate en 1).
4. **Fase 4 (opcional):** servidor para tener un ranking común en todo el centro.

## 13. Pendiente

- El logo del centro, en SVG o PNG con fondo transparente.

