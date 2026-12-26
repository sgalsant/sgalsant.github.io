# Ajedrez en el aula · IES Ana Luisa Benítez

Aplicación de ajedrez para las pantallas táctiles de las aulas. Funciona en el navegador, sin instalación y sin Internet. El diseño completo está en [DISENO.md](DISENO.md).

## Qué incluye (fase 1)

- **Presentación al abrir:** una pantalla de bienvenida invita a jugar («¿Echamos una partida?»), explica en tres frases qué se puede hacer y muestra un tablero animado. Se quita al tocar la pantalla y se puede desactivar en Profesorado → Ajustes.
- **Jugar en un toque:** al pulsar «Jugar» se elige el tiempo (3+2, 5, 5+3, 10, 10+5, 15+10, 30, sin reloj u otro) y la partida empieza con la configuración de siempre. «⚙ Configurar la partida» abre todos los parámetros.
- **Partidas entre dos personas:**
  - No permite movimientos ilegales.
  - Reloj configurable con incremento por jugada.
  - Deshacer con permiso del rival y con un límite que se fija al empezar.
  - Ofrecer tablas y rendirse.
  - Todos los finales: mate, ahogado, triple repetición, regla de los 50 movimientos, material insuficiente y tiempo.
  - Guardado automático tras cada jugada, y reanudación desde el inicio.
- **Sin nombres, grupos ni ranking:** todas las partidas se juegan entre «Blancas» y «Negras» (con sorteo opcional). Las versiones anteriores sí permitían registrar participantes: esos nombres y grupos se borran solos, sin copia, la primera vez que se abre la aplicación actualizada. Se conservan las partidas y las estrellas; las partidas importadas de un PGN mantienen los suyos.
- **Inicio y fin de cada partida** con fecha y hora, visibles en el visor, la lista, el PGN (etiquetas Time, EndDate y EndTime) y las hojas de cálculo.
- **Continuar partida:** las partidas en pausa ya no aparecen en el menú principal; están en «⏯ Continuar partida», que indica cuántas hay. Una partida protegida solo se puede dar por terminada con su contraseña o con la contraseña docente.
- **Contraseña al salir:** al salir de una partida a medias se puede poner una contraseña de 5 cifras (opcional), que hará falta para continuarla. Si la partida ya tenía contraseña, no se vuelve a pedir.
- **La contraseña se mantiene hasta el final de la partida:** se pide cada vez que se quiere continuar, no se borra al continuar y no se pide otra al parar o salir. Solo el profesorado puede quitarla.
- **Contraseña al parar:** al parar los relojes se puede poner una contraseña de 5 cifras, que hará falta para continuar. El profesorado la quita con la contraseña docente («La ha olvidado») o desde Profesorado → Partidas.
- **Partidas guardadas y visor:**
  - Botones de avanzar, retroceder y reproducción automática.
  - Muestra los comentarios del PGN, incluidas las flechas y casillas de Lichess, en las partidas históricas y en las importadas. Solo se leen: no se pueden añadir ni cambiar. Ni las partidas jugadas ni el modo explicación tienen comentarios: los que se escribieron con versiones anteriores se borran solos, sin copia, al abrir la aplicación actualizada y al importar una copia antigua. Se conservan las partidas y las explicaciones, con sus pasos, flechas y marcas.
  - Para comentar una partida histórica, se pega su PGN con comentarios { entre llaves } en `jugadas` (`js/historicas.js`). Los de los problemas van en `js/problemas-comentarios.js` y aparecen a medida que se resuelven. Ojo: los comentarios de libros, revistas o webs tienen derechos de autor.
  - Exporta en PGN e importa archivos PGN.
- **Modo explicación:**
  - Paleta para colocar y quitar piezas.
  - Máximo de piezas como en un juego real: por color, 1 rey, 1 dama, 2 torres, 2 alfiles, 2 caballos y 8 peones.
  - Cualquier pieza se mueve tocándola. Las jugadas válidas se marcan en el tablero. Si un movimiento no es válido, se avisa con el motivo (por ejemplo, «el alfil solo se mueve en diagonal») y se pide confirmación. El aviso se puede desactivar («No volver a avisar» o el interruptor de Herramientas).
  - Flechas y casillas marcadas en cuatro colores.
  - Se mueve tocando la pieza y después la casilla, también con una pieza de la paleta elegida (que se coloca al tocar una casilla vacía). Dos toques seguidos sobre una pieza (menos de 400 ms) la quitan.
  - «💡 Mejor jugada» se activa y se desactiva (de entrada, desactivada). Mientras está activada, señala con una flecha morada la que haría la máquina en el nivel Experto; al cambiar el tablero se quita y se calcula la nueva. No se guarda.
  - Bifurcaciones: al hacer otra cosa en un paso intermedio se crea una alternativa y se conserva lo que había. Aparecen sangradas en la lista y, donde el camino se divide, con botones «Seguir por». También se ven al repasar. Se guardan en `variantes`, dentro del paso al que sustituyen (`js/arbol.js`); el PGN solo lleva la línea principal.
  - Pasos con navegación y guardado.
  - En el marco, «▲ Blancas» y «▼ Negras» indican de qué lado es cada bando y hacia dónde avanza. El giro del tablero se guarda con la explicación y se mantiene al usar «Explicar desde aquí».
  - Se puede empezar desde cualquier jugada de una partida guardada.
- **Librería visual:**
  - 20 juegos de piezas, 6 colores de tablero y 3 estilos de animación, con velocidad y sonido ajustables.
  - Cada pareja elige el aspecto al empezar y se guarda con la partida.
- **Modo docente (con contraseña):**
  - Borrar partidas.
  - Fijar el tiempo de inactividad.
  - Cambiar el PIN.
  - Copias de seguridad.

- **Diseño de gran pantalla** (65 pulgadas o más):
  - Tema oscuro, con todas las medidas proporcionales a la altura de la pantalla: se ve igual en 1080p y en 4K.
  - Relojes enormes y portada con la clasificación.
  - Se activa automáticamente a partir de 1600 × 880 píxeles, o desde «Ajustes».
- **Tres disposiciones para jugar:**
  - Lado a lado.
  - Uno en cada extremo (pantalla de pared): el tablero gira y los textos quedan derechos.
  - Cara a cara (pantalla tumbada en una mesa): cada panel mira hacia quien lo usa.
- **Dos tableros a la vez** en pantallas grandes (a partir de 1600 × 880 píxeles): la pantalla se divide en dos partidas independientes que comparten partidas y ajustes. Se activa desde el inicio con «Dos tableros» y se sale con «Volver a un tablero». Se puede desactivar en Profesorado → Ajustes. El navegador no conoce las pulgadas de la pantalla, así que se usa la resolución.
- **Adaptada a móviles y tabletas.** El nombre del instituto cambia de tamaño con la pantalla para no tapar nada.
- **Pantalla completa:** al primer toque, la aplicación ocupa toda la pantalla, sin la barra del navegador. Se puede activar o quitar con ⛶ en la barra, o hacer que solo funcione con el botón (Profesorado → Ajustes).
- **Barra superior ocultable** con «▴»: el nombre del instituto sigue siempre visible, el tablero gana altura y «▾ Menú» vuelve a mostrar la barra.
- **El tablero ocupa la mayor parte de la pantalla.** Las piezas comidas se muestran en el panel de quien las comió.
- **Escaparate:** cuando nadie usa la pantalla, se reproducen partidas históricas.
- **Descargar todo (ZIP)** desde el modo docente: copia completa, partidas en PGN y hojas de cálculo de las partidas, las valoraciones y los problemas. Las copias de varias pantallas se pueden reunir en una con «Importar y fusionar».

- **Reloj de torneo:**
  - Dos estilos: pulsadores en cada extremo (la tarjeta de cada participante es su pulsador; es el estilo por defecto) o reloj LED único con dos pulsadores.
  - Hay que pulsar el reloj después de mover. Hasta entonces sigue corriendo tu tiempo y el rival no puede mover. Pulsar sin haber movido no cuenta.
  - Se puede cambiar a «el reloj cambia solo».
  - «Parar relojes» detiene los dos y deja el tablero a la vista; «Continuar» los reanuda.

- **Valoración de la experiencia:** al terminar cada partida, cada participante puede dar de 1 a 5 estrellas. En el modo docente, «Valoraciones» muestra la media y el reparto; también van en la descarga completa.
- **Menú:** Torneo ya aparece, desactivado, hasta que esté listo. En «Aprender» están el tutorial, el quiz y las partidas históricas.

Pendiente: modo torneo (fase 2).

## Puesta en marcha

### Opción A: abrir el archivo (lo más sencillo)

1. Copia la carpeta `ajedrez-ies` a la pantalla, por ejemplo con un USB.
2. Abre `index.html` con Chrome o Edge.
3. Pulsa **F11** para verla a pantalla completa.

Los datos se guardan en el navegador de esa pantalla.

### Opción B: desde un servidor web (recomendada si hay varias pantallas)

1. Sube la carpeta a cualquier servidor web del centro, o a uno gratuito de páginas estáticas.
2. Abre la dirección en cada pantalla.
3. Usa **«Instalar aplicación»** del navegador. Así queda como una aplicación a pantalla completa que funciona también sin conexión.

Cada pantalla sigue guardando sus propios datos.

### Modo quiosco (opcional, Windows)

Crea un acceso directo con:

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk "file:///C:/ajedrez-ies/index.html"
```

## Primeros pasos del profesorado

1. Entra en **Profesorado** con la contraseña de fábrica `02468` y **cámbiala** en «Ajustes». Mientras la sesión docente está abierta, aparece «🔓 Modo docente» junto al nombre del instituto, con un botón «Salir». La sesión se cierra sola tras 60 segundos sin tocar la aplicación.
2. **Descarga una copia de seguridad cada cierto tiempo.** Los datos solo están en el navegador de la pantalla, y si alguien borra los datos del navegador se pierden.

Con «Importar y fusionar» se pueden juntar en una pantalla los datos de varias.

## Logo del centro

Guarda el logo como `img/logo.png`. Aparecerá automáticamente junto al nombre del centro, en la esquina superior izquierda. Si se usa con un servidor web, ejecuta después `python3 generar-sw.py`.

## Añadir un juego de piezas

1. Crea la carpeta `piezas/<nombre>/` con los 12 archivos SVG: `wK.svg`, `wQ.svg`, `wR.svg`, `wB.svg`, `wN.svg`, `wP.svg`, `bK.svg`, `bQ.svg`, `bR.svg`, `bB.svg`, `bN.svg` y `bP.svg`.
2. Añádelo a la lista de `js/catalogo.js` con su autor y licencia.

## Estructura

| Archivo | Para qué sirve |
|---|---|
| `index.html`, `css/app.css` | Página y estilos |
| `js/store.js` | Todos los datos (IndexedDB). Es el único módulo que habría que cambiar para usar un servidor |
| `js/reglas.js` | Reglas, PGN y puntuación (sobre `chess.js`) |
| `js/tablero.js` | Tablero táctil, animaciones, flechas |
| `js/partida.js`, `js/visor.js`, `js/explicacion.js`, `js/guardadas.js`, `js/profesor.js` | Pantallas |
| `piezas/` | Juegos de piezas, con sus licencias en «Créditos» |
| `presentacion.html` | Presentación de la aplicación para el centro (con enlace a la aplicación); imágenes en `img/presentacion/` |
| `dos.html` | Pantalla de dos tableros: dos copias de la aplicación (`index.html?mesa=1` y `?mesa=2`) que comparten datos |
| `muestrario-piezas.html` | Muestrario independiente de piezas y animaciones |

## Licencias

- `chess.js`: BSD-2.
- Juegos de piezas: cada uno con su licencia, visible en «Créditos y licencias» dentro de la aplicación. Algunos son de uso no comercial y se usan solo con fines educativos.

## Problemas

- Menú «🧩 Problemas»: 1200 problemas de la base de datos de Lichess (dominio público, CC0), 240 por nivel: Iniciación (<900), Fácil (900–1199), Medio (1200–1499), Difícil (1500–1799) y Experto (≥1800).
- Cada estudiante elige el nivel; la aplicación hace la jugada rival y quien resuelve busca la mejor respuesta. Hay pista (primero la pieza, luego la flecha), «Ver solución», «Repetir» y «Siguiente» (primero los no resueltos y menos intentados). Cualquier jugada que dé mate se acepta.
- Para cada problema se guarda cuántas veces se ha intentado y cuántas se ha resuelto (también fallos, resueltos a la primera y soluciones vistas). Ver la solución cuenta como intento, no como resuelto, tampoco si después se repite y se hace bien.
- Profesorado > «🧩 Problemas»: resumen por nivel, descarga CSV y «Poner a cero». La descarga completa (ZIP) incluye problemas.csv.
- **⚡ Duelo** (`js/duelo.js`, `css/duelo.css`): dos equipos resuelven a la vez, cada uno en su mitad, con reloj común (1, 2, 3 o 5 minutos). Cada equipo recibe problemas distintos, emparejados: mismo número de jugadas y dificultad casi idéntica (en Iniciación y Fácil, también del mismo tipo). Acertar suma un punto; fallar bloquea ese tablero 5 segundos y al tercer fallo se cambia de problema. Con empate, gana quien resuelva antes otra pareja (90 segundos como máximo). Las revanchas no repiten problemas. No cuenta para el ranking ni para las estadísticas de problemas. Hace falta una pantalla apaisada de al menos 900 × 480 píxeles; si no, la tarjeta «DUELO» se ve desactivada y al pulsarla explica el motivo (móvil, pantalla en vertical, ventana pequeña o «Dos tableros»).
- Para regenerar la selección: descargar lichess_db_puzzle.csv.zst de database.lichess.org y ejecutar `python3 generar-problemas.py lichess_db_puzzle.csv.zst [por_nivel]`.

## Instalar en el equipo

La aplicación se puede instalar como aplicación web (icono en el escritorio o en la pantalla de inicio, se abre sin barra del navegador y funciona sin internet). En el inicio aparece «⬇ Instalar en este equipo» cuando el navegador lo permite (Chrome y Edge en Windows, Android, ChromeOS, Linux y macOS) y, en iPhone/iPad, con las instrucciones de Safari («Compartir» > «Añadir a pantalla de inicio»).

La aplicación usa primero la copia guardada en el equipo (unos 8 MB). Al abrirla solo hace una petición a internet, para saber si hay una versión nueva; si la hay, se descarga en segundo plano y se ve al volver al menú de inicio o la próxima vez que se abra. Los datos (partidas, nombres, ranking) no salen de la pantalla. Después de cambiar cualquier archivo hay que ejecutar `python3 generar-sw.py` antes de publicar: si no, las pantallas instaladas no reciben el cambio.

## Ubicación de la pantalla

Profesorado > Ajustes > «📍 Ubicación de esta pantalla» (Aula 5, Taller 1, Biblioteca…). Se guarda en cada partida, valoración y problema, se muestra al pie del inicio y aparece en todos los archivos descargados (columna «Pantalla»). Los intentos de problemas se guardan por pantalla, de modo que al fusionar los datos de varias pantallas se suman.

## Contraseñas en pantallas táctiles

Todas las contraseñas (docente y partidas en pausa) se escriben con un teclado propio, pequeño y sin resalte al pulsar, cuyas cifras cambian de sitio en cada pulsación: quien mira desde lejos no puede deducir la contraseña por la posición del dedo. Para contraseñas con letras se puede pasar al teclado del dispositivo; un teclado físico funciona siempre. Mientras siga la contraseña de fábrica, el modo docente avisa de que hay que cambiarla (sin mostrarla) y ofrece cambiarla en ese momento.

## Partidas libres breves

Una partida libre con menos de 5 movimientos por participante no se guarda ni se puede continuar en otro momento, salvo que haya finalizado (mate, tablas, rendición o tiempo). Al salir se avisa. Si se deshacen jugadas y baja de ese mínimo, deja de estar guardada. Sí cuenta en «partidas iniciadas». El mínimo es `MOVIMIENTOS_MINIMOS` en `js/partida.js`. Las partidas para el ranking se guardan siempre.

## Caducidad de las partidas en pausa

Una partida guardada sin terminar que no se continúa en 10 días se da por terminada automáticamente: queda como «sin terminar» (motivo «no se continuó en el plazo») y no puntúa. El plazo es el mismo para todas las partidas, cuenta desde la última vez que se jugó y se cambia en Profesorado → Ajustes → «Caducidad de las partidas en pausa» (Nunca, 3, 7, 10, 15 o 30 días). No se comprueba periódicamente: se hace al mostrar una lista de partidas (inicio, «Continuar partida», «Partidas guardadas», modo docente), al abrir una para continuarla y al descargar datos. «Continuar partida» indica la fecha en que caduca cada una.

## Lenguaje inclusivo

Los textos usan formas neutras («participante», «profesorado», «docente», «alumnado», «quien juega», «rival») en lugar del masculino genérico, sin desdoblar con barras ni arrobas.

## Partidas históricas

Están en «Aprender». 100 partidas (`js/historicas.js`, unos 63 KB): las 10 iniciales, 28 partidas célebres con su historia (Morphy, Fischer–Spaski 1972, Kárpov–Kaspárov 1985, Deep Blue, Krámnik–Fritz, Duda–Carlsen 2020…) y partidas decisivas de los campeonatos del mundo de 1935 a 2023, 19 de ellas desde 2016 (mundiales de 2016, 2018, 2021 y 2023 y torneos de élite). Las jugadas se han tomado de las colecciones de pgnmentor.com (a través del repositorio público Dragjon/chessdatabase) y se han comprobado jugada a jugada. La lista «Partidas históricas» permite filtrar por época o solo campeonatos del mundo, y buscar por jugador, lugar o año.

## Diseño «60 aniversario IES ALB»

Juego de piezas (`piezas/alb60/`, «Siluetas de futuro»: cada pieza tiene la forma de una enseñanza del centro) y tablero del mismo nombre (casillas #EAE8F5 / #A29BC7, marco #2E268F), elegibles en «Aspecto». El logo del aniversario (`img/alb60/marca-agua-alb60.png`) solo aparece, destacado, cuando va a empezar una partida con ese tablero, y se desvanece al seleccionar la primera pieza; en el resto de pantallas no se muestra.

## Volver de dos tableros a uno

Con una partida en marcha en cada tablero no se permite volver a un solo tablero (se avisa). Con una sola partida en marcha, se pasa a un tablero y esa partida sigue tal como estaba, con su reloj, sin pausa ni contraseña. Sin partidas en marcha, solo se pide confirmar.

## Volver a la portada

Al tocar «IES Ana Luisa Benítez», arriba a la izquierda, se vuelve a la portada; con una partida en marcha se pregunta antes, igual que con «← Volver». Con dos tableros, el nombre de la franja superior hace lo mismo que «Volver a un tablero», y «Tablero 1/2» lleva al inicio de esa mitad.

## Ajedrez 960 (Fischer Random)

Se elige en «Jugar» con el selector «Clásico / Ajedrez 960»; cada partida nueva empieza en «Clásico». Al elegir 960 se sortea la posición (numeración oficial 0-959; la 518 es la clásica) y se puede pedir otra, o tocar dos piezas de la fila para intercambiarlas; si la posición no cumple las reglas (alfiles del mismo color o rey fuera de las torres) se avisa y no deja empezar. Para enrocar se toca el rey y después su torre, que se marca con un anillo azul (o se arrastra el rey sobre ella). Cuenta para el ranking con las mismas condiciones que el clásico; la revancha mantiene la modalidad y sortea otra posición.

`js/ajedrez960.js` amplía chess.js sin modificarlo: solo cambia el enroque. La partida guarda `variante: "960"`, `posicion960` y `fenInicial`; el PGN lleva `[Variant "Chess960"]`, `[SetUp "1"]` y `[FEN …]`, y se puede volver a importar. Comprobado contra python-chess: 200.188 posiciones y 4.445 enroques desde las 960 posiciones iniciales, sin diferencias.

## Aprender: tutorial

Menú «🎓 Aprender»: «Tutorial», «Partidas históricas» y «Quiz». El tutorial tiene 12 lecciones cortas con 33 desafíos en el tablero (tablero, cada pieza, jaque, salir del jaque, mate, enroque, captura al paso y tablas), con textos en un globo, sin voz. Hay pista, repetir y volver atrás; las lecciones se pueden hacer en cualquier orden. La pantalla recuerda las lecciones hechas (`leccionesHechas` en ajustes) y «↺ Empezar de cero» las borra.

- `js/lecciones.js`: contenido (posiciones y textos propios). Arriba se explican los tipos de paso.
- `js/aprender.js`: pantallas y comprobación de cada desafío.

## Quiz

**Desactivado** hasta que se revisen las preguntas: aparece como «Próximamente». Para probarlo, abrir `index.html?quiz=1`; para activarlo para todo el mundo, poner `QUIZ_ACTIVO = true` en `js/app.js`.

Refuerza el tutorial con 60 preguntas (5 por lección): elegir una opción, verdadero o falso, tocar casillas o hacer la jugada en el tablero. Se puede hacer un quiz de una lección (5 preguntas) o un repaso general (10 preguntas, cada una de una lección distinta). Hay una respuesta por pregunta, siempre con explicación; al final se enlazan las lecciones que conviene repasar y se pueden repetir las falladas. No pide nombre ni cuenta para el ranking; la pantalla guarda el mejor resultado de cada tema (`quizMejores` en ajustes).

- `js/preguntas.js`: preguntas; arriba se explica el formato.
- `js/quiz.js`: pantallas y corrección.

## Dónde se publica

El mismo código sirve para los dos sitios, desde la carpeta `ajedrez/` del repositorio `sgalsant.github.io` (rama `master`):

- **GitHub Pages:** ignora `_headers`; si se activa WebAssembly, Stockfish usa un hilo.
- **Cloudflare (Workers, archivos estáticos):** proyecto `ajedrez` conectado al repositorio, sin orden de compilación y con `npx wrangler deploy`; `wrangler.jsonc`, en la raíz del repositorio, indica la carpeta. Aplica `_headers` (COOP y COEP); si se activa WebAssembly, Stockfish usa varios hilos.

La presentación y su código QR (`img/presentacion/qr.svg`) llevan a la de Cloudflare, https://ajedrez.sgalsant.workers.dev/. La de GitHub, https://sgalsant.github.io/ajedrez/, se mantiene para quien ya la usa.

Antes de publicar hay que ejecutar `python3 generar-sw.py`. `sw.js` lleva la huella de cada archivo: una pantalla solo instala la versión nueva si todos coinciden (recién publicada, Cloudflare puede repartir un rato archivos de la anterior); si no, sigue con la que tenía y lo intenta al abrir otra vez. Cada dirección guarda sus propias partidas.

## Jugar contra la máquina

`js/maquina.js`. Tarjeta «🤖 Contra la máquina» del inicio. Cinco niveles, y ninguno comete errores graves a propósito: la máquina valora varias jugadas, descarta las que pierden más de un margen respecto a la mejor (`NIVELES`: líneas, profundidad y margen en centésimas de peón), elige al azar entre las que quedan y la comprueba más a fondo antes de mover. «Experto» juega siempre la mejor. En «Iniciación» y «Fácil» el margen es mayor y, además, en algunos turnos (`omision`) puede no aprovechar un regalo de hasta el valor de un caballo o un alfil, sin perder nada suyo por ello. Usa la misma versión de Stockfish que la barra de evaluación, en otro Web Worker. La partida no se guarda.

El motor es el del ajuste docente. Mientras la máquina piensa, la barra de evaluación espera (`MotorEvaluacion.ceder`), para que no calculen los dos motores a la vez.

## Barra de evaluación (Stockfish)

- **Repaso** (visor, partidas guardadas e históricas, y modo explicación): aparece activada; «📊 Evaluación» la oculta o la muestra.
- **Partidas:** desactivada en cada partida nueva; se activa en «⚙ Configurar la partida» o, durante la partida, con «📊 Evaluación», que también la oculta. La revancha la mantiene.

Valor en peones, siempre + para las blancas y − para las negras; «M3» es mate en 3; al acabar, 1-0, 0-1 o ½. Al tocar la barra se explica. El motor es Stockfish.js 19 (`js/motor/`, GPL-3.0, paquete npm `stockfish`), local y en un Web Worker: no bloquea la interfaz. `js/evaluacion.js` analiza como mucho 1,2 s la última posición pedida, recuerda las ya vistas y apaga el motor a los 30 s de dejar de usarse. Hay tres versiones:

- **JavaScript, sin WebAssembly** (`stockfish-19-js.js`, 3 MB): la de por defecto. Funciona en cualquier servidor, sin conexión y también al abrir `index.html` como archivo.
- **WebAssembly con un hilo** (`stockfish-19-lite-single`): se usa si el profesorado lo activa en Modo docente › Ajustes › «Motor de análisis: barra de evaluación y máquina».
- **WebAssembly con varios hilos** (`stockfish-19-lite`, hasta 4, dejando al menos dos hilos del procesador libres para la pantalla; con dos tableros se reparten; en equipos de 3 hilos o menos se usa la versión de un hilo): con ese mismo ajuste, si el servidor envía las cabeceras de `_headers`.

Si una versión falla, se pasa sola a la siguiente más segura. El ajuste es de cada pantalla.

## Mensajes de jugadas no permitidas

Al tocar una pieza que no puede mover o intentar una jugada no permitida, el panel de esa persona explica el motivo 3,5 segundos («Ahora juegan las negras», «Tu rey está en jaque: protégelo», «Dejarías a tu rey en jaque»…), sin sonido y sin tapar el tablero, el reloj ni los botones. Activados en cada partida nueva; se quitan en «⚙ Configurar la partida» y la revancha mantiene lo elegido. Los textos están en `motivoNoPermitida` (`js/reglas.js`).

## Enviar datos a un servidor (opcional)

Apagado de fábrica. Se activa en **Modo docente › Servidor** con un código de un solo uso creado en el panel, dentro del centro al que pertenece la pantalla; antes hay que cambiar la contraseña docente de fábrica. Código en `js/servidor.js` (pantalla) y en la carpeta `servidor/` del repositorio (dos Workers de Cloudflare que comparten una base de datos D1 en la Unión Europea):

- `servidor/datos` (`ajedrez-datos`): recibe los datos. Cada pantalla tiene su propia clave, de la que el servidor solo guarda la huella (SHA-256), y solo puede tocar sus partidas.
- `servidor/panel` (`ajedrez-panel`): panel de administración, protegido con Cloudflare Access. Sin Access responde 403 a todo.

**Centros y pantallas.** El servidor es único (`POR_DEFECTO`, en `js/servidor.js`) y admite varios centros. Cada pantalla vinculada muestra el nombre de su centro en la esquina, en los PGN exportados y en las descargas; sin vincular, «IES Ana Luisa Benítez». En el panel se da de alta cada centro (código de centro, que no se puede repetir, y nombre) y, dentro, sus pantallas. Un centro o una pantalla se pueden **pausar**: el servidor responde 423 y no registra nada. La pantalla sigue funcionando, guarda lo pendiente y lo envía al reanudar (prueba cada hora). «Anular» es distinto: corta la conexión y hace falta un código nuevo.

La pantalla guarda siempre primero en local, apunta lo que cambia y lo envía cada hora si hay algo pendiente (también poco después de abrir y al recuperar la conexión). Una anotación solo se quita cuando el servidor confirma, y repetir un envío no duplica nada.

Se envían las partidas (todas, también las que no se terminan y las libres breves con alguna jugada), las estrellas, el tiempo de uso por apartado y los totales de problemas por nivel. **Nunca** nombres, grupos, comentarios, explicaciones ni contraseñas: la función `ficha` es la lista cerrada, y el servidor descarta cualquier otro campo. El tiempo de uso es la suma de los ratos entre un toque y el siguiente que no pasan de 5 minutos.
