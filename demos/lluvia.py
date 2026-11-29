"""Baja la lluvia mensual de cinco zonas productoras de Santa Cruz (NASA POWER).

    demos/.venv/bin/python demos/lluvia.py

Deja `demos/data/lluvia_scz.json`: por zona, milímetros de cada mes desde 2001.
NASA POWER es de dominio público; el dato es una estimación satelital en una grilla
de medio grado, no una estación en el campo. Solo hace falta correrlo para actualizar.
"""

from __future__ import annotations

import calendar
import json
import urllib.request
from pathlib import Path

HERE = Path(__file__).parent
API = "https://power.larc.nasa.gov/api/temporal/monthly/point"
START, END = 2001, 2024
#: Zona → (latitud, longitud) aproximadas del centro urbano.
ZONES = {
    "San Julián": (-16.91, -62.62),
    "Cuatro Cañadas": (-17.27, -62.38),
    "Charagua": (-19.79, -63.20),
    "Mineros": (-17.12, -63.23),
    "San Pedro": (-16.82, -63.48),
}


def main() -> None:
    out: dict[str, dict[str, float]] = {}
    for zone, (lat, lon) in ZONES.items():
        url = (
            f"{API}?parameters=PRECTOTCORR&community=AG&longitude={lon}&latitude={lat}"
            f"&start={START}&end={END}&format=JSON"
        )
        with urllib.request.urlopen(url, timeout=60) as response:  # noqa: S310 - dirección fija
            daily = json.load(response)["properties"]["parameter"]["PRECTOTCORR"]
        months: dict[str, float] = {}
        for key, mm_per_day in daily.items():
            year, month = int(key[:4]), int(key[4:])
            if month > 12 or mm_per_day < 0:  # el mes 13 es el promedio anual
                continue
            months[f"{year}-{month:02d}"] = round(mm_per_day * calendar.monthrange(year, month)[1], 1)
        out[zone] = months
        print(f"  {zone}: {len(months)} meses")
    path = HERE / "data" / "lluvia_scz.json"
    path.write_text(json.dumps({"fuente": "NASA POWER (PRECTOTCORR)", "zonas": out}, ensure_ascii=False), encoding="utf-8")
    print(f"{path.name}: {path.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
