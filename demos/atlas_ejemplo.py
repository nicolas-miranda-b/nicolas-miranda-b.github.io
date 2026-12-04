"""
Escribe `public/demos/atlas.json` de EJEMPLO para la página del Atlas del Suelo.

Cumple el contrato de `atlas exportar-web` (versión 1, repo atlas-del-suelo), con `"ejemplo": true`.
Todo es inventado: los proyectos se llaman «Edificio de ejemplo E-01» y parecidos, los precios salen
de una semilla fija y los polígonos de corredor son anillos aproximados dibujados a ojo. Nada sale de
avisos reales. Cuando el repo del atlas publique su JSON real, este archivo se reemplaza por el suyo
(y en `demos/manifiesto.json` la entrada pasa de «local» a «copiado» o «generado»).

    python demos/atlas_ejemplo.py     # necesita h3 (pip install h3)

La salida es la misma byte a byte en cada corrida.
"""

from __future__ import annotations

import json
import math
import random
from datetime import date, timedelta
from pathlib import Path

import h3

SALIDA = Path(__file__).resolve().parent.parent / "public" / "demos" / "atlas.json"
FECHA = date(2026, 12, 4)
PRIMERA = date(2026, 10, 5)

# Anillos aproximados, inventados para el ejemplo: [lon, lat], cerrados.
CORREDORES = [
    {
        "id": "equipetrol",
        "nombre": "Equipetrol",
        "anillo": [
            [-63.2075, -17.7590], [-63.1985, -17.7520], [-63.1890, -17.7555], [-63.1860, -17.7650],
            [-63.1905, -17.7745], [-63.2005, -17.7770], [-63.2085, -17.7700], [-63.2075, -17.7590],
        ],
    },
    {
        "id": "zona-norte",
        "nombre": "Zona Norte",
        "anillo": [
            [-63.1920, -17.7480], [-63.1800, -17.7505], [-63.1650, -17.7430], [-63.1610, -17.7250],
            [-63.1680, -17.7080], [-63.1830, -17.7040], [-63.1935, -17.7180], [-63.1960, -17.7360],
            [-63.1920, -17.7480],
        ],
    },
    {
        "id": "urubo",
        "nombre": "Urubó",
        "anillo": [
            [-63.2560, -17.7700], [-63.2420, -17.7760], [-63.2280, -17.7700], [-63.2235, -17.7570],
            [-63.2300, -17.7440], [-63.2450, -17.7400], [-63.2580, -17.7500], [-63.2560, -17.7700],
        ],
    },
]

# Por corredor: letra del nombre, USD/m² típico, cuántos proyectos, mezcla de dormitorios (0 = monoambiente)
# y las entregas anunciadas (año, mes o None) de los que la tienen.
PERFIL = {
    "equipetrol": {
        "letra": "E", "um2": 1600, "proyectos": 16,
        "mezcla": {0: 0.26, 1: 0.34, 2: 0.28, 3: 0.10, 4: 0.02},
        "entregas": [(2026, 12), (2027, 10), (2028, 5), (2029, 2)],
    },
    "zona-norte": {
        "letra": "N", "um2": 1200, "proyectos": 14,
        "mezcla": {0: 0.12, 1: 0.28, 2: 0.38, 3: 0.19, 4: 0.03},
        "entregas": [(2027, 6), (2028, 9), (2029, None)],
    },
    "urubo": {
        "letra": "U", "um2": 1350, "proyectos": 10,
        "mezcla": {0: 0.05, 1: 0.20, 2: 0.42, 3: 0.28, 4: 0.05},
        "entregas": [(2027, 12), (2028, 12)],
    },
}
M2 = {0: (30, 42), 1: (44, 66), 2: (70, 102), 3: (108, 158), 4: (165, 230)}
FACTOR_D = {0: 1.08, 1: 1.03, 2: 1.0, 3: 0.96, 4: 0.94}
FACTOR_ETAPA = {"preventa": 0.93, "en_obra": 0.97, "a_estrenar": 1.04, "usado": 0.86, None: 1.0}

rnd = random.Random(20261204)


def dentro(punto: tuple[float, float], anillo: list[list[float]]) -> bool:
    x, y = punto
    adentro = False
    for (x1, y1), (x2, y2) in zip(anillo, anillo[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            adentro = not adentro
    return adentro


def punto_en(anillo: list[list[float]]) -> tuple[float, float]:
    lons = [p[0] for p in anillo]
    lats = [p[1] for p in anillo]
    while True:
        p = (rnd.uniform(min(lons), max(lons)), rnd.uniform(min(lats), max(lats)))
        if dentro(p, anillo):
            return p


def elegir(pesos: dict) -> object:
    r = rnd.random()
    acumulado = 0.0
    for clave, peso in pesos.items():
        acumulado += peso
        if r <= acumulado:
            return clave
    return list(pesos)[-1]


def percentil(valores: list[float], q: float) -> float:
    orden = sorted(valores)
    k = (len(orden) - 1) * q
    i = math.floor(k)
    j = min(i + 1, len(orden) - 1)
    return orden[i] + (orden[j] - orden[i]) * (k - i)


def dia(desde: date, hasta: date) -> date:
    return desde + timedelta(days=rnd.randint(0, (hasta - desde).days))


def main() -> None:
    proyectos: list[dict] = []
    unidades: list[dict] = []
    aviso = 0

    for corredor in CORREDORES:
        cid = corredor["id"]
        perfil = PERFIL[cid]
        entregas = list(perfil["entregas"])
        # Los que tienen entrega anunciada están en preventa o en obra; van primero para fijar cuáles son.
        for i in range(perfil["proyectos"]):
            con_entrega = i < len(entregas)
            if con_entrega:
                anio, mes = entregas[i]
                etapa = "en_obra" if (anio, mes or 12) <= (2027, 6) else "preventa"
                entrega = {"anio": anio, "mes": mes, "fuente": "ficha" if i % 2 == 0 else "titulo"}
            else:
                etapa = elegir({"preventa": 0.24, "en_obra": 0.22, "a_estrenar": 0.28, "usado": 0.06, None: 0.20})
                entrega = None
            pid = f"p-{perfil['letra'].lower()}{i + 1:02d}"
            lon, lat = punto_en(corredor["anillo"])
            celda = h3.latlng_to_cell(lat, lon, 9)
            clat, clon = h3.cell_to_latlng(celda)
            nombre = None if i % 7 == 6 else f"Edificio de ejemplo {perfil['letra']}-{i + 1:02d}"
            sin_avisos = cid == "zona-norte" and i == perfil["proyectos"] - 1
            disponibles = 0 if sin_avisos else rnd.randint(7, 30)
            anunciadas = disponibles + rnd.randint(1, 9)
            factor = math.exp(rnd.gauss(0, 0.09))
            primera = dia(PRIMERA, FECHA - timedelta(days=4))
            if i % 5 == 4:
                primera = dia(FECHA - timedelta(days=20), FECHA - timedelta(days=1))
            precios: list[float] = []
            for _ in range(disponibles):
                aviso += 1
                d = elegir(perfil["mezcla"])
                lo, hi = M2[d]
                m2 = round(rnd.uniform(lo, hi) * 2) / 2
                um2 = perfil["um2"] * factor * FACTOR_D[d] * FACTOR_ETAPA[etapa] * math.exp(rnd.gauss(0, 0.06))
                usd = round(um2 * m2 / 500) * 500
                um2_final = round(usd / m2)
                plausible = rnd.random() > 0.015
                # El aviso a veces no dice la etapa ni los dormitorios: el contrato los deja en null.
                # `url` va en null: el ejemplo no enlaza avisos reales.
                etapa_aviso = etapa if rnd.random() > 0.08 else None
                unidades.append({
                    "p": pid, "c": cid, "d": d if rnd.random() > 0.05 else None, "m2": m2, "usd": usd,
                    "um2": um2_final if plausible else None, "e": etapa_aviso,
                    "fa": dia(primera, FECHA).isoformat(), "url": None,
                })
                if plausible:
                    precios.append(um2_final)
            proyectos.append({
                "id": pid, "nombre": nombre, "corredor": cid, "h3": celda,
                "lon": round(clon, 4), "lat": round(clat, 4),
                "etapa": etapa, "etapa_fuente": None if etapa is None else rnd.choice(["titulo", "ficha", "modelo"]),
                "entrega": entrega,
                "unidades_anunciadas": anunciadas, "unidades_disponibles": disponibles,
                "oficinas": rnd.randint(1, 4),
                "primera_vez": primera.isoformat(),
                "ultima_vez": (FECHA - timedelta(days=9)).isoformat() if sin_avisos else FECHA.isoformat(),
                "usd_m2_mediana": round(percentil(precios, 0.5)) if len(precios) >= 5 else None,
                "revision": i % 9 == 8,
            })

        # Avisos del corredor que no se asignan a ningún proyecto.
        for _ in range(rnd.randint(14, 24)):
            aviso += 1
            d = elegir(perfil["mezcla"])
            lo, hi = M2[d]
            m2 = round(rnd.uniform(lo, hi) * 2) / 2
            etapa = elegir({"a_estrenar": 0.25, "usado": 0.35, None: 0.40})
            um2 = perfil["um2"] * FACTOR_D[d] * FACTOR_ETAPA[etapa] * math.exp(rnd.gauss(0, 0.1))
            usd = round(um2 * m2 / 500) * 500
            unidades.append({
                "p": None, "c": cid, "d": d, "m2": m2, "usd": usd, "um2": round(usd / m2), "e": etapa,
                "fa": dia(PRIMERA, FECHA).isoformat(), "url": None,
            })

    oferta = []
    for corredor in CORREDORES:
        cid = corredor["id"]
        del_corredor = [u for u in unidades if u["c"] == cid]
        n = len(del_corredor)
        precios = [u["um2"] for u in del_corredor if u["um2"] is not None]
        mezcla = {str(d): round(sum(u["d"] == d for u in del_corredor) / n, 2) for d in range(5)}
        mezcla["sd"] = round(sum(u["d"] is None for u in del_corredor) / n, 2)
        etapas = {e: round(sum(u["e"] == e for u in del_corredor) / n, 2) for e in ["preventa", "en_obra", "a_estrenar", "usado"]}
        etapas["sd"] = round(sum(u["e"] is None for u in del_corredor) / n, 2)
        oferta.append({
            "c": cid, "mes": "2026-12", "n": n,
            "um2_p50": round(percentil(precios, 0.5)), "um2_p10": round(percentil(precios, 0.1)),
            "um2_p90": round(percentil(precios, 0.9)), "mezcla": mezcla, "etapa": etapas,
        })

    por_id = {p["id"]: p for p in proyectos}
    nombre = lambda pid: por_id[pid]["nombre"] or "un proyecto sin nombre"  # noqa: E731
    cambios = [
        {"fecha": "2026-12-04", "tipo": "nuevo_proyecto", "p": "p-e05", "c": "equipetrol",
         "detalle": f"Aparece {nombre('p-e05')}: primeros avisos en preventa."},
        {"fecha": "2026-12-03", "tipo": "cambio_precio", "p": "p-e02", "c": "equipetrol",
         "detalle": "La mediana de USD/m² pedida baja de 1.640 a 1.585 (−3 %)."},
        {"fecha": "2026-12-02", "tipo": "deja_de_verse", "p": "p-n14", "c": "zona-norte",
         "detalle": "Ningún aviso en las últimas 3 corridas completas. No se cuenta como venta."},
        {"fecha": "2026-11-30", "tipo": "entrega_reprogramada", "p": "p-n02", "c": "zona-norte",
         "detalle": "La entrega anunciada pasa de marzo de 2028 a septiembre de 2028."},
        {"fecha": "2026-11-28", "tipo": "nuevo_proyecto", "p": "p-u05", "c": "urubo",
         "detalle": f"Aparece {nombre('p-u05')}: primeros avisos."},
        {"fecha": "2026-11-26", "tipo": "cambio_precio", "p": "p-n04", "c": "zona-norte",
         "detalle": "La mediana de USD/m² pedida sube de 1.150 a 1.190 (+3 %)."},
        {"fecha": "2026-11-22", "tipo": "nuevo_proyecto", "p": "p-n10", "c": "zona-norte",
         "detalle": f"Aparece {nombre('p-n10')}: primeros avisos."},
        {"fecha": "2026-11-19", "tipo": "entrega_reprogramada", "p": "p-e03", "c": "equipetrol",
         "detalle": "La entrega anunciada pasa de diciembre de 2027 a mayo de 2028."},
        {"fecha": "2026-11-15", "tipo": "cambio_precio", "p": "p-u02", "c": "urubo",
         "detalle": "La mediana de USD/m² pedida baja de 1.390 a 1.340 (−4 %)."},
        {"fecha": "2026-11-10", "tipo": "nuevo_proyecto", "p": "p-e10", "c": "equipetrol",
         "detalle": f"Aparece {nombre('p-e10')}: primeros avisos."},
        {"fecha": "2026-11-04", "tipo": "cambio_precio", "p": "p-e07", "c": "equipetrol",
         "detalle": "La mediana de USD/m² pedida sube de 1.520 a 1.575 (+4 %)."},
        {"fecha": "2026-10-29", "tipo": "deja_de_verse", "p": None, "c": "urubo",
         "detalle": "Tres avisos sin proyecto asignado dejan de verse. No se cuenta como venta."},
    ]

    datos = {
        "version": 1,
        "ejemplo": True,
        "aviso": (
            "Precio pedido, no de cierre. Fuente prevista: Century 21 Bolivia (c21.com.bo), listado público. "
            "Este archivo es de ejemplo: los proyectos, los precios y los polígonos son inventados."
        ),
        "fecha_datos": FECHA.isoformat(),
        "primera_fecha": PRIMERA.isoformat(),
        "tc": {"valor": 12.03, "fecha": FECHA.isoformat(), "fuente": "BCB, tipo de cambio oficial (valor de ejemplo)"},
        "corredores": [{**c, "estado": "borrador"} for c in CORREDORES],
        "proyectos": proyectos,
        "unidades": unidades,
        "oferta_corredor": oferta,
        "cambios": cambios,
        "calidad": {
            "unidades_sin_proyecto": sum(u["p"] is None for u in unidades),
            "unidades_sin_dormitorios": sum(u["d"] is None for u in unidades),
            "unidades_sin_etapa": sum(u["e"] is None for u in unidades),
            "proyectos_con_entrega": sum(p["entrega"] is not None for p in proyectos),
            "coordenadas_sospechosas_excluidas": 37,
            "unidades_con_ficha": sum(u["p"] is not None for u in unidades) // 3,
            "saltos_absurdos_excluidos": 1,
        },
    }
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    SALIDA.write_bytes(texto.encode("utf-8"))
    print(f"{SALIDA.name}: {len(proyectos)} proyectos, {len(unidades)} departamentos, {len(texto.encode()) // 1024} KB")


if __name__ == "__main__":
    main()
