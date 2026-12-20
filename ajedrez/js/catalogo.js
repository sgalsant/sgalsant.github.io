/* Catálogo de juegos de piezas. Para añadir uno: crear piezas/<id>/ con wK.svg … bP.svg y añadirlo aquí. */
window.PIEZAS = [
 {
  "id": "alb60",
  "nombre": "60 aniversario IES ALB",
  "autor": "IES Ana Luisa Benítez",
  "licencia": "Diseño propio del centro",
  "tipo": "centro",
  "cat": "Del centro",
  "nota": "Símbolos de las enseñanzas del centro: libro (ESO y Bachillerato), engranaje (Fabricación Mecánica), veta (Madera, Mueble y Corcho), hoja (Agraria), rueda (Transporte y Mantenimiento de Vehículos) y microchip (Informática y Comunicaciones)."
 },
 {
  "id": "cburnett",
  "nombre": "Clásico (Cburnett)",
  "autor": "Colin M.L. Burnett",
  "licencia": "GPL v2+",
  "tipo": "libre",
  "cat": "Clásico"
 },
 {
  "id": "merida",
  "nombre": "Mérida",
  "autor": "Armando H. Marroquín",
  "licencia": "GPL v2+",
  "tipo": "libre",
  "cat": "Clásico"
 },
 {
  "id": "chessnut",
  "nombre": "Chessnut",
  "autor": "Alexis Luengas",
  "licencia": "Apache 2.0",
  "tipo": "libre",
  "cat": "Clásico"
 },
 {
  "id": "mpchess",
  "nombre": "MPChess",
  "autor": "Maxime Chupin",
  "licencia": "GPL v3+",
  "tipo": "libre",
  "cat": "Clásico"
 },
 {
  "id": "staunty",
  "nombre": "Staunty",
  "autor": "sadsnake1",
  "licencia": "CC BY-NC-SA 4.0",
  "tipo": "nc",
  "cat": "Clásico"
 },
 {
  "id": "california",
  "nombre": "California",
  "autor": "Jerry S.",
  "licencia": "CC BY-NC-SA 4.0",
  "tipo": "nc",
  "cat": "Clásico"
 },
 {
  "id": "cardinal",
  "nombre": "Cardinal",
  "autor": "sadsnake1",
  "licencia": "CC BY-NC-SA 4.0",
  "tipo": "nc",
  "cat": "Clásico"
 },
 {
  "id": "maestro",
  "nombre": "Maestro",
  "autor": "sadsnake1",
  "licencia": "CC BY-NC-SA 4.0",
  "tipo": "nc",
  "cat": "Clásico"
 },
 {
  "id": "fantasy",
  "nombre": "Fantasy",
  "autor": "Maurizio Monge",
  "licencia": "MIT",
  "tipo": "libre",
  "cat": "Fantasía"
 },
 {
  "id": "celtic",
  "nombre": "Celtic",
  "autor": "Maurizio Monge",
  "licencia": "MIT",
  "tipo": "libre",
  "cat": "Fantasía"
 },
 {
  "id": "spatial",
  "nombre": "Spatial",
  "autor": "Maurizio Monge",
  "licencia": "MIT",
  "tipo": "libre",
  "cat": "Moderno"
 },
 {
  "id": "firi",
  "nombre": "Firi",
  "autor": "James Faure",
  "licencia": "CC BY 4.0",
  "tipo": "libre",
  "cat": "Moderno"
 },
 {
  "id": "kiwen-suwi",
  "nombre": "Kiwen-suwi",
  "autor": "neverRare",
  "licencia": "CC BY 4.0",
  "tipo": "libre",
  "cat": "Moderno"
 },
 {
  "id": "shapes",
  "nombre": "Formas",
  "autor": "flugsio",
  "licencia": "CC BY-SA 4.0",
  "tipo": "libre",
  "cat": "Moderno"
 },
 {
  "id": "papercut",
  "nombre": "Papercut",
  "autor": "Nikolay Anzarov",
  "licencia": "CC BY 4.0",
  "tipo": "libre",
  "cat": "Divertido"
 },
 {
  "id": "totoy",
  "nombre": "Totoy",
  "autor": "Kosal Sen",
  "licencia": "CC BY 4.0",
  "tipo": "libre",
  "cat": "Divertido"
 },
 {
  "id": "rhosgfx",
  "nombre": "Pixel (RhosGFX)",
  "autor": "RhosGFX",
  "licencia": "CC0 (dominio público)",
  "tipo": "libre",
  "cat": "Divertido"
 },
 {
  "id": "horsey",
  "nombre": "Horsey",
  "autor": "cham, michael1241",
  "licencia": "CC BY-NC-SA 4.0",
  "tipo": "nc",
  "cat": "Divertido"
 },
 {
  "id": "anarcandy",
  "nombre": "Anarcandy",
  "autor": "caderek",
  "licencia": "CC BY-NC-SA 4.0",
  "tipo": "nc",
  "cat": "Divertido"
 },
 {
  "id": "xkcd",
  "nombre": "xkcd",
  "autor": "Randall Munroe",
  "licencia": "CC BY-NC-SA 2.5",
  "tipo": "nc",
  "cat": "Divertido"
 }
];
window.TABLEROS = [
 {id:"madera", nombre:"Madera", claro:"#f0d9b5", oscuro:"#b58863"},
 {id:"verde",  nombre:"Verde",  claro:"#eeeed2", oscuro:"#769656"},
 {id:"azul",   nombre:"Azul",   claro:"#dee3e6", oscuro:"#8ca2ad"},
 {id:"gris",   nombre:"Gris",   claro:"#e8e8e8", oscuro:"#a0a0a0"},
 {id:"coral",  nombre:"Coral",  claro:"#f6e3d4", oscuro:"#d9826b"},
 {id:"morado", nombre:"Morado", claro:"#ece4f5", oscuro:"#9a7fbf"},
 // Diseño del 60 aniversario del centro: marco violeta y marca de agua del aniversario (54 % del tablero, opacidad 19 %)
 {id:"alb60", nombre:"60 aniversario IES ALB", claro:"#eae8f5", oscuro:"#a29bc7", marco:"#2e268f", marcaAgua:"img/alb60/marca-agua-alb60.png"}
];
window.ANIMACIONES = [
 {id:"no", nombre:"Sin animación"},
 {id:"sutil", nombre:"Sutiles"},
 {id:"divertido", nombre:"Divertidas"}
];
window.CONFIG_INICIAL = {piezas:"cburnett", tablero:"madera", animacion:"sutil", velocidad:1, sonido:true};
window.rutaPieza = (set, codigo) => "piezas/" + set + "/" + codigo + ".svg";
window.infoPiezas = id => window.PIEZAS.find(p => p.id === id) || window.PIEZAS[0];
window.infoTablero = id => window.TABLEROS.find(t => t.id === id) || window.TABLEROS[0];
