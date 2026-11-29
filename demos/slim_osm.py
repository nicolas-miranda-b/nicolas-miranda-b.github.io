"""Reduce una descarga de Overpass (``out geom``) a lo que usan los proyectos de muestra.

Uso: ``python demos/slim_osm.py principal.json terciarias.json``

Escribe ``demos/data/scz_vias.json``: una lista de vías con clase, nombre, sentido y
geometría redondeada. Datos © colaboradores de OpenStreetMap, licencia ODbL.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

OUT = Path(__file__).parent / "data" / "scz_vias.json"


def main(paths: list[str]) -> None:
    ways = []
    for path in paths:
        for element in json.loads(Path(path).read_text(encoding="utf-8"))["elements"]:
            tags = element.get("tags", {})
            geometry = [[round(p["lon"], 5), round(p["lat"], 5)] for p in element["geometry"]]
            if len(geometry) < 2:
                continue
            ways.append(
                {
                    "clase": tags["highway"].replace("_link", ""),
                    "nombre": tags.get("name", ""),
                    "puntos": geometry,
                }
            )
    OUT.write_text(json.dumps(ways, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(ways)} vías, {OUT.stat().st_size / 1e6:.2f} MB en {OUT}")


if __name__ == "__main__":
    main(sys.argv[1:])
