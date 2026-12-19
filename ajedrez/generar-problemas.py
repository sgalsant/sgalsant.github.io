#!/usr/bin/env python3
"""Genera js/problemas-datos.js con una selección de la base de datos de problemas de Lichess.

La base completa (dominio público, CC0) se descarga de https://database.lichess.org/#puzzles
como lichess_db_puzzle.csv.zst (unos 250 MB; tiene millones de problemas).

Uso:
    pip install zstandard          # solo si el fichero está comprimido (.zst)
    python3 generar-problemas.py lichess_db_puzzle.csv.zst [problemas_por_nivel]

Se eligen problemas populares, muy jugados y con dificultad bien medida, repartidos en 5 niveles
y con variedad de temas (no todo mates en 1). La selección es reproducible (semilla fija).
"""
import csv, io, json, random, sys
from collections import defaultdict

NIVELES = [(1, 0, 900), (2, 900, 1200), (3, 1200, 1500), (4, 1500, 1800), (5, 1800, 2300)]
POR_NIVEL = int(sys.argv[2]) if len(sys.argv) > 2 else 240
MAX_JUGADAS = {1: 4, 2: 4, 3: 6, 4: 8, 5: 8}       # jugadas UCI (incluye la primera del rival)
MIN_JUEGAN, MIN_POPULARIDAD, MAX_DESVIACION = 2000, 88, 80
TEMAS_PRINCIPALES = ["mateIn1", "mateIn2", "mateIn3", "fork", "pin", "skewer", "discoveredAttack", "hangingPiece",
                     "trappedPiece", "capturingDefender", "deflection", "attraction", "backRankMate", "promotion",
                     "sacrifice", "doubleCheck", "endgame", "kingsideAttack", "intermezzo", "quietMove"]
CANDIDATOS_POR_TEMA = 400   # por nivel y tema, para no tener que guardar millones en memoria


def abrir(ruta):
    if ruta.endswith(".zst"):
        import zstandard
        lector = zstandard.ZstdDecompressor().stream_reader(open(ruta, "rb"))
        return io.TextIOWrapper(lector, encoding="utf-8")
    return open(ruta, encoding="utf-8")


def nivel_de(r):
    for n, desde, hasta in NIVELES:
        if desde <= r < hasta:
            return n
    return None


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    rnd = random.Random(2026)
    # Muestreo por depósito (reservoir) para cada nivel y tema principal
    cubos = defaultdict(list)
    vistos = defaultdict(int)
    for f in csv.DictReader(abrir(sys.argv[1])):
        try:
            r, rd, pop, nb = int(f["Rating"]), int(f["RatingDeviation"]), int(f["Popularity"]), int(f["NbPlays"])
        except (ValueError, KeyError):
            continue
        n = nivel_de(r)
        jugadas = f["Moves"].split()
        if not n or rd > MAX_DESVIACION or pop < MIN_POPULARIDAD or nb < MIN_JUEGAN or len(jugadas) > MAX_JUGADAS[n]:
            continue
        temas = f["Themes"].split()
        tema = next((t for t in TEMAS_PRINCIPALES if t in temas), "otros")
        clave = (n, tema)
        vistos[clave] += 1
        fila = [f["PuzzleId"], f["FEN"], f["Moves"], r, " ".join(temas)]
        if len(cubos[clave]) < CANDIDATOS_POR_TEMA:
            cubos[clave].append(fila)
        else:
            j = rnd.randrange(vistos[clave])
            if j < CANDIDATOS_POR_TEMA:
                cubos[clave][j] = fila
    salida = []
    for n, _, _ in NIVELES:
        temas = {t: cubos[(n, t)] for t in TEMAS_PRINCIPALES + ["otros"] if cubos[(n, t)]}
        for lista in temas.values():
            rnd.shuffle(lista)
        elegidos = []
        # Reparto por turnos entre temas para que haya variedad
        while len(elegidos) < POR_NIVEL and any(temas.values()):
            for t in list(temas):
                if temas[t] and len(elegidos) < POR_NIVEL:
                    elegidos.append(temas[t].pop())
        elegidos.sort(key=lambda p: p[3])
        salida += elegidos
        print(f"Nivel {n}: {len(elegidos)} problemas", file=sys.stderr)
    with open("js/problemas-datos.js", "w", encoding="utf-8") as g:
        g.write("/* Selección de la base de datos de problemas de Lichess (https://database.lichess.org/#puzzles),\n"
                "   de dominio público (CC0). Generado con generar-problemas.py.\n"
                "   Formato: [id, FEN antes de la jugada del rival, jugadas UCI, dificultad, temas] */\n")
        g.write("window.PROBLEMAS = [\n")
        g.write(",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in salida))
        g.write("\n];\n")
    print(f"Total: {len(salida)} problemas en js/problemas-datos.js", file=sys.stderr)


if __name__ == "__main__":
    main()
