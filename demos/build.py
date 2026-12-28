"""Genera los datos de los proyectos de muestra de la página pública.

Uso: ``python demos/build.py``

Todo es reproducible (semilla fija). Lo único real es la red vial de
OpenStreetMap; población, tiendas, clientes, flotas y producción son simulados
con reglas explícitas, y cada proyecto lo dice en pantalla.

Salidas en ``public/demos/``:

* ``operacion.json``   operación minera diaria y parámetros del simulador;
* ``tienda.json``      la tienda en 3D, antes y después del cambio de lugar elegido, y cuánto rinde
  ese cambio en poblaciones de compradores que no se usaron para elegirlo.

``python demos/build.py tienda`` genera solo la tienda (tiene su propia semilla).

``vias.json``, ``geomodelo.json``, ``ruteo.json``, ``combustible.json`` y ``agro.json`` ya no
salen de aquí: los escribe el ``export-web`` de su repositorio (geomodelo-retail, ruteo-reparto y
acopio-soya), que trae el modelo completo y sus pruebas. Este script todavía calcula su
versión vieja, solo para que los números aleatorios de la operación minera y de la tienda
sigan siendo los mismos, pero no la escribe.
"""

from __future__ import annotations

import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import h3
import networkx as nx
import numpy as np
from ortools.constraint_solver import pywrapcp, routing_enums_pb2

HERE = Path(__file__).parent
OUT = HERE.parent / "public" / "demos"
SEED = 20261128
CENTER = (-17.7833, -63.1821)  # plaza 24 de Septiembre (lat, lon)
#: Tipo de cambio oficial de venta, con su fecha y su fuente. Hasta el 26-jun-2026 fue de 6,96; desde el
#: 27-jun-2026 el BCB publica cada día un tipo de cambio oficial único.
TIPO_CAMBIO = {
    "bs_por_usd": 12.03,
    "fecha": "2026-12-03",
    "fuente": "Banco Central de Bolivia, tipo de cambio oficial",
    "enlace": "https://www.bcb.gob.bo/librerias/indicadores/dolar/periodos.php",
    "anterior": {"bs_por_usd": 6.96, "hasta": "2026-06-26"},
}
#: Poblaciones nuevas de compradores con que se mide el cambio de lugar ya elegido.
POBLACIONES_NUEVAS = 30
SPEED_KMH = {"trunk": 45, "primary": 35, "secondary": 28, "tertiary": 22}


def km(a: tuple[float, float], b: tuple[float, float]) -> float:
    """Distancia en km entre dos puntos (lat, lon)."""
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371.0088 * 2 * math.asin(math.sqrt(h))


#: Archivos que escribe el ``export-web`` de cada repositorio de proyecto: no se pisan.
DE_SU_REPO = {
    "vias.json": "geomodelo-retail",
    "geomodelo.json": "geomodelo-retail",
    "censo.json": "censo-h3-bolivia",
    "ruteo.json": "ruteo-reparto",
    "combustible.json": "ruteo-reparto",
    "agro.json": "acopio-soya",
}


def write(name: str, data: object) -> None:
    if name in DE_SU_REPO:
        print(f"  {name}: lo escribe el export-web de {DE_SU_REPO[name]}; no se pisa")
        return
    path = OUT / name
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  {name}: {path.stat().st_size / 1024:.0f} KB")


def load_ways() -> list[dict]:
    return json.loads((HERE / "data" / "scz_vias.json").read_text(encoding="utf-8"))


# --------------------------------------------------------------------------- #
# Red vial
# --------------------------------------------------------------------------- #


def build_roads(ways: list[dict]) -> None:
    """Avenidas para dibujar: sin terciarias y con un punto de cada dos."""
    drawn = []
    for way in ways:
        if way["clase"] == "tertiary":
            continue
        points = way["puntos"]
        thin = points[::2] if len(points) > 4 else points
        if thin[-1] != points[-1]:
            thin.append(points[-1])
        drawn.append({"c": way["clase"][0], "p": thin})
    write("vias.json", drawn)


def build_graph(ways: list[dict]) -> nx.Graph:
    """Grafo no dirigido de la red, con largo (km) y tiempo (min) por tramo."""
    graph = nx.Graph()
    for way in ways:
        speed = SPEED_KMH[way["clase"]]
        nodes = [(lon, lat) for lon, lat in way["puntos"]]
        for a, b in zip(nodes, nodes[1:], strict=False):
            length = km((a[1], a[0]), (b[1], b[0]))
            if length > 0:
                graph.add_edge(a, b, km=length, min=length / speed * 60)
    main = max(nx.connected_components(graph), key=len)
    return graph.subgraph(main).copy()


# --------------------------------------------------------------------------- #
# Geomodelo de expansión
# --------------------------------------------------------------------------- #


def build_geomodel(ways: list[dict], rng: np.random.Generator) -> None:
    """Hexágonos con demanda y venta estimada de una tienda nueva (modelo de Huff)."""
    resolution = 8
    # Máscara urbana: celdas que toca alguna vía, y sus vecinas.
    touched: dict[str, float] = defaultdict(float)
    weight = {"trunk": 3.0, "primary": 2.5, "secondary": 1.5, "tertiary": 1.0}
    for way in ways:
        for lon, lat in way["puntos"]:
            touched[h3.latlng_to_cell(lat, lon, resolution)] += weight[way["clase"]]
    cells = set(touched)
    for cell in list(touched):
        cells.update(h3.grid_disk(cell, 1))
    cells = {c for c in cells if km(CENTER, h3.cell_to_latlng(c)) <= 11.5}
    order = sorted(cells)
    centers = {c: h3.cell_to_latlng(c) for c in order}
    area = h3.cell_area(order[0], unit="km^2")

    population, spend = {}, {}
    for cell in order:
        lat, lon = centers[cell]
        d = km(CENTER, (lat, lon))
        roads = touched.get(cell, 0.0)
        density = 9500 * math.exp(-d / 6.0) * (0.55 + min(roads, 60) / 60)
        density *= float(rng.lognormal(0, 0.30))
        population[cell] = max(0, round(density * area))
        # Ingreso: más alto hacia el norte y el oeste, y dentro del cuarto anillo.
        bearing = math.degrees(math.atan2(lon - CENTER[1], lat - CENTER[0]))
        north_west = math.exp(-((bearing + 20) / 55) ** 2)
        income = 1.6 + 2.2 * north_west * math.exp(-d / 9) + 1.0 * math.exp(-d / 3.5)
        income = float(np.clip(income * rng.lognormal(0, 0.12), 1.0, 5.0))
        spend[cell] = (round(income, 2), 38 + 34 * income)  # Bs por persona al mes en la categoría
    demand = {c: population[c] * spend[c][1] for c in order}

    def place(count: int, min_gap_km: float, bias: float) -> list[str]:
        """Celdas para tiendas: sobre avenidas, separadas y con sesgo al centro."""
        scores = np.array(
            [touched.get(c, 0.0) ** 0.7 * math.exp(-km(CENTER, centers[c]) / bias) for c in order]
        )
        chosen: list[str] = []
        usable = int((scores > 0).sum())  # una celda sin vías no recibe tienda
        for index in rng.choice(len(order), size=usable, replace=False, p=scores / scores.sum()):
            cell = order[int(index)]
            if all(km(centers[cell], centers[other]) >= min_gap_km for other in chosen):
                chosen.append(cell)
            if len(chosen) == count:
                break
        return chosen

    own = place(24, 1.1, 5.0)
    rivals = place(52, 0.6, 6.5)
    stores = [(c, 1.0, True) for c in own] + [(c, float(rng.uniform(0.75, 1.05)), False) for c in rivals]
    reach_km, leak = 3.0, 0.12

    def utility(cell: str, store: str, pull: float) -> float:
        d = km(centers[cell], centers[store])
        return pull / (d + 0.25) ** 2 if d <= reach_km else 0.0

    base = {c: [utility(c, s, pull) for s, pull, _ in stores] for c in order}
    totals = {c: sum(values) + leak for c, values in base.items()}
    own_sales = [0.0] * len(own)
    for cell in order:
        for index in range(len(own)):
            own_sales[index] += demand[cell] * base[cell][index] / totals[cell]

    hexes = []
    for cand in order:
        new_sales, losses = 0.0, [0.0] * len(own)
        for cell in h3.grid_disk(cand, 8):
            if cell not in demand:
                continue
            u = utility(cell, cand, 1.0)
            if u == 0.0:
                continue
            total = totals[cell]
            new_sales += demand[cell] * u / (total + u)
            for index in range(len(own)):
                if base[cell][index]:
                    losses[index] += demand[cell] * base[cell][index] * (1 / total - 1 / (total + u))
        hit = sorted(((loss, index) for index, loss in enumerate(losses) if loss > 500), reverse=True)[:3]
        cannibal = sum(losses)
        near = sum(1 for s, _, mine in stores if not mine and km(centers[cand], centers[s]) <= 1.0)
        hexes.append(
            {
                "h": cand,
                "pob": population[cand],
                "ing": spend[cand][0],
                "dem": round(demand[cand]),
                "comp": near,
                "venta": round(new_sales),
                "canibal": round(cannibal),
                "neta": round(new_sales - cannibal),
                "afecta": [[index, round(loss)] for loss, index in hit],
            }
        )

    occupied = set(own) | set(rivals)
    ranking: list[dict] = []
    for item in sorted(hexes, key=lambda x: -x["neta"]):
        spot = centers[item["h"]]
        if item["h"] in occupied or any(km(spot, centers[r["h"]]) < 1.2 for r in ranking):
            continue
        ranking.append(item)
        if len(ranking) == 10:
            break

    write(
        "geomodelo.json",
        {
            "centro": [CENTER[1], CENTER[0]],
            "resolucion": resolution,
            "hexagonos": hexes,
            "propias": [
                {"h": c, "lon": round(centers[c][1], 5), "lat": round(centers[c][0], 5), "venta": round(own_sales[i])}
                for i, c in enumerate(own)
            ],
            "competencia": [[round(centers[c][1], 5), round(centers[c][0], 5)] for c in rivals],
            "mejores": [item["h"] for item in ranking],
            "resumen": {
                "hexagonos": len(hexes),
                "poblacion": sum(population.values()),
                "demanda": round(sum(demand.values())),
                "venta_red": round(sum(own_sales)),
            },
        },
    )


# --------------------------------------------------------------------------- #
# Ruteo de reparto
# --------------------------------------------------------------------------- #


def build_routing(graph: nx.Graph, rng: np.random.Generator) -> None:
    """Reparto de un día: plan por zonas contra plan optimizado, sobre la red real."""
    nodes = list(graph.nodes)
    coords = np.array(nodes)

    def nearest(lat: float, lon: float) -> tuple[float, float]:
        index = int(np.argmin((coords[:, 0] - lon) ** 2 + (coords[:, 1] - lat) ** 2))
        return nodes[index]

    depot = nearest(-17.7702, -63.1415)  # zona del Parque Industrial
    weights = np.array([math.exp(-km(CENTER, (lat, lon)) / 4.5) for lon, lat in nodes])
    picks = rng.choice(len(nodes), size=64, replace=False, p=weights / weights.sum())
    clients = [nodes[int(i)] for i in picks if nodes[int(i)] != depot]
    demand = [int(rng.integers(2, 13)) for _ in clients]
    vehicles, capacity = 6, 90
    stops = [depot, *clients]

    dist = np.zeros((len(stops), len(stops)))
    time = np.zeros_like(dist)
    paths: dict[tuple[int, int], list] = {}
    for i, origin in enumerate(stops):
        lengths, routes = nx.single_source_dijkstra(graph, origin, weight="min")
        for j, target in enumerate(stops):
            time[i, j] = lengths[target]
            path = routes[target]
            paths[i, j] = path
            dist[i, j] = sum(graph[a][b]["km"] for a, b in zip(path, path[1:], strict=False))
    service_min = 7.0

    def measure(routes: list[list[int]]) -> dict:
        legs = []
        for vehicle, route in enumerate(routes):
            full = [0, *route, 0]
            line: list[list[float]] = []
            for a, b in zip(full, full[1:], strict=False):
                segment = [[lon, lat] for lon, lat in paths[a, b]]
                line.extend(segment if not line else segment[1:])
            legs.append(
                {
                    "vehiculo": vehicle + 1,
                    "paradas": route,
                    "km": round(sum(dist[a, b] for a, b in zip(full, full[1:], strict=False)), 1),
                    "min": round(sum(time[a, b] for a, b in zip(full, full[1:], strict=False)) + service_min * len(route)),
                    "carga": sum(demand[s - 1] for s in route),
                    "linea": line,
                }
            )
        used = [leg for leg in legs if leg["paradas"]]
        return {
            "rutas": used,
            "km": round(sum(leg["km"] for leg in used), 1),
            "horas": round(sum(leg["min"] for leg in used) / 60, 1),
            "vehiculos": len(used),
            "ruta_mas_larga_min": max(leg["min"] for leg in used),
        }

    # Plan "antes": el despachador reparte por zona fija y cada chofer sigue al vecino más cercano.
    def sector(node: tuple[float, float]) -> int:
        angle = math.atan2(node[1] - CENTER[0], node[0] - CENTER[1])
        return int(((angle + math.pi) / (2 * math.pi)) * vehicles) % vehicles

    zones: list[list[int]] = [[] for _ in range(vehicles)]
    for index, node in enumerate(clients, start=1):
        zones[sector(node)].append(index)
    before_routes = []
    for zone in zones:
        route, current, pending = [], 0, set(zone)
        while pending:
            nxt = min(pending, key=lambda s: time[current, s])
            route.append(nxt)
            pending.discard(nxt)
            current = nxt
        before_routes.append(route)

    # Plan "después": ruteo con capacidad (OR-Tools), minimizando tiempo en ruta.
    manager = pywrapcp.RoutingIndexManager(len(stops), vehicles, 0)
    routing = pywrapcp.RoutingModel(manager)
    scale = 100

    def transit(i: int, j: int) -> int:
        a, b = manager.IndexToNode(i), manager.IndexToNode(j)
        return int(round((time[a, b] + (service_min if b else 0)) * scale))

    routing.SetArcCostEvaluatorOfAllVehicles(routing.RegisterTransitCallback(transit))
    load = routing.RegisterUnaryTransitCallback(
        lambda i: demand[manager.IndexToNode(i) - 1] if manager.IndexToNode(i) else 0
    )
    routing.AddDimensionWithVehicleCapacity(load, 0, [capacity] * vehicles, True, "carga")
    params = pywrapcp.DefaultRoutingSearchParameters()
    params.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    params.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    params.time_limit.FromSeconds(20)
    solution = routing.SolveWithParameters(params)
    after_routes = []
    for vehicle in range(vehicles):
        index, route = routing.Start(vehicle), []
        while not routing.IsEnd(index):
            node = manager.IndexToNode(index)
            if node:
                route.append(node)
            index = solution.Value(routing.NextVar(index))
        after_routes.append(route)

    before, after = measure(before_routes), measure(after_routes)
    write(
        "ruteo.json",
        {
            "deposito": [depot[0], depot[1]],
            "clientes": [{"lon": lon, "lat": lat, "cajas": d} for (lon, lat), d in zip(clients, demand, strict=True)],
            "capacidad": capacity,
            "antes": before,
            "despues": after,
            "ahorro": {
                "km": round(before["km"] - after["km"], 1),
                "km_pct": round(100 * (1 - after["km"] / before["km"]), 1),
                "horas": round(before["horas"] - after["horas"], 1),
                "horas_pct": round(100 * (1 - after["horas"] / before["horas"]), 1),
            },
            "red": {"nodos": graph.number_of_nodes(), "tramos": graph.number_of_edges()},
        },
    )


# --------------------------------------------------------------------------- #
# Combustible: anomalías
# --------------------------------------------------------------------------- #


def build_fuel(rng: np.random.Generator) -> None:
    """Consumo diario por unidad, con robos y ralentí inyectados y su detección."""
    days, units = 90, 14
    series = []
    injected, detected, false_alarms, liters_at_stake = 0, 0, 0, 0.0
    spikes, spikes_found, idle_delay = 0, 0, None
    for unit in range(units):
        base = float(rng.uniform(30, 38))  # litros cada 100 km
        km_day = np.clip(rng.normal(215, 45, days), 90, 340)
        rate = base * rng.normal(1.0, 0.045, days)
        truth = np.zeros(days, dtype=int)
        if unit in (2, 5, 9, 11):  # extracción de combustible: picos sueltos
            for day in rng.choice(np.arange(20, days), size=int(rng.integers(2, 4)), replace=False):
                rate[day] *= float(rng.uniform(1.28, 1.45))
                truth[day] = 1
        if unit == 7:  # ralentí: dos semanas de consumo alto sostenido
            rate[48:62] *= 1.17
            truth[48:62] = 2
        liters = km_day * rate / 100
        # Detección: cada día se compara con la historia normal de la propia unidad
        # (mediana y desviación robusta de los días previos no alertados).
        flags = np.zeros(days, dtype=int)
        for day in range(14, days):
            normal = rate[:day][flags[:day] == 0]
            median = float(np.median(normal))
            mad = float(np.median(np.abs(normal - median))) or 0.01
            z = 0.6745 * (rate[day] - median) / mad
            if z > 3.2:
                flags[day] = 1
        spikes += int((truth == 1).sum())
        spikes_found += int(((truth == 1) & (flags > 0)).sum())
        if (truth == 2).any():
            first = int(np.argmax(truth == 2))
            hits = np.flatnonzero((truth == 2) & (flags > 0))
            idle_delay = int(hits[0] - first) + 1 if len(hits) else None
        injected += int((truth > 0).sum())
        detected += int(((truth > 0) & (flags > 0)).sum())
        false_alarms += int(((truth == 0) & (flags > 0)).sum())
        liters_at_stake += float(((rate - base) * km_day / 100)[truth > 0].sum())
        series.append(
            {
                "unidad": f"U-{unit + 1:02d}",
                "base": round(base, 1),
                "km": [round(float(v)) for v in km_day],
                "l100": [round(float(v), 1) for v in rate],
                "litros": [round(float(v), 1) for v in liters],
                "alerta": flags.tolist(),
                "real": truth.tolist(),
            }
        )
    write(
        "combustible.json",
        {
            "dias": days,
            "unidades": series,
            "resumen": {
                "inyectadas": injected,
                "detectadas": detected,
                "falsas": false_alarms,
                "litros": round(liters_at_stake),
                "robos": spikes,
                "robos_detectados": spikes_found,
                "ralenti_dias_hasta_alerta": idle_delay,
                "dias_unidad": (days - 14) * units,
            },
        },
    )


# --------------------------------------------------------------------------- #
# Operación minera
# --------------------------------------------------------------------------- #


def build_mine(rng: np.random.Generator) -> None:
    """Seis meses de una mina a cielo abierto simulada y los parámetros del simulador."""
    days = 183  # del 1 de junio al 30 de noviembre de 2026
    start = np.datetime64("2026-06-01")
    dates = [str(start + np.timedelta64(d, "D")) for d in range(days)]

    def diesel_price(day: str) -> float:
        # Precios fijados en 2026 (Bs por litro), con sus fuentes en demos/README.md: DS 5516,
        # DS 5676 (grandes consumidores), DS 5716 y la actualización de la ANH del 24 de noviembre.
        # Los cambios de agosto y septiembre se llevan al día 1 del mes.
        if day < "2026-08-01":
            return 9.80
        if day < "2026-09-01":
            return 18.00
        return 17.95 if day < "2026-11-24" else 20.57

    trucks = [f"CAT-{n:02d}" for n in range(1, 19)]
    efficiency = rng.normal(1.0, 0.06, len(trucks))
    efficiency[[3, 11]] += 0.16  # dos equipos que gastan de más
    daily, per_truck = [], np.zeros(len(trucks))
    tonnes_truck = np.zeros(len(trucks))
    for index, day in enumerate(dates):
        available = rng.binomial(1, 0.88, len(trucks))
        tonnes_each = available * rng.normal(2650, 260, len(trucks))
        haul_km = 3.4 + 0.004 * index  # el tajo se profundiza: el acarreo se alarga
        liters_each = tonnes_each * (0.62 + 0.09 * haul_km) * efficiency * rng.normal(1, 0.04, len(trucks))
        tonnes, liters = float(tonnes_each.sum()), float(liters_each.sum())
        per_truck += liters_each
        tonnes_truck += tonnes_each
        throughput = float(np.clip(rng.normal(40500, 2300), 30000, 46000))
        recovery = float(np.clip(rng.normal(86.5, 1.3) - (0.9 if index % 29 > 25 else 0), 80, 91))
        price = diesel_price(day)
        daily.append(
            {
                "fecha": day,
                "toneladas": round(tonnes),
                "litros": round(liters),
                "l_t": round(liters / tonnes, 3),
                "disponibilidad": round(100 * float(available.mean()), 1),
                "planta_tpd": round(throughput),
                "recuperacion": round(recovery, 1),
                "diesel_bs": price,
                "costo_diesel_bs": round(liters * price),
            }
        )
    fleet = [
        {"equipo": name, "l_t": round(float(per_truck[i] / tonnes_truck[i]), 3), "toneladas": round(float(tonnes_truck[i]))}
        for i, name in enumerate(trucks)
    ]
    last = daily[-30:]
    write(
        "operacion.json",
        {
            "dias": daily,
            "flota": sorted(fleet, key=lambda item: -item["l_t"]),
            "simulador": {
                # Línea base del último mes; el navegador recalcula con estas fórmulas simples.
                "toneladas_mes": round(sum(d["toneladas"] for d in last)),
                "litros_por_tonelada": round(sum(d["litros"] for d in last) / sum(d["toneladas"] for d in last), 3),
                "planta_t_mes": round(sum(d["planta_tpd"] for d in last)),
                "ley_zn_pct": 1.55,
                "ley_ag_gpt": 48.0,
                "recuperacion_pct": round(sum(d["recuperacion"] for d in last) / len(last), 1),
                "pagable_pct": 85.0,
                "otros_costos_usd_t": 21.5,
                "diesel_bs": 20.57,
                "tipo_cambio": TIPO_CAMBIO["bs_por_usd"],
                "zinc_usd_t": 2900,
                "plata_usd_oz": 31.0,
            },
            "tipo_cambio": TIPO_CAMBIO,
        },
    )


def build_agro(rng: np.random.Generator) -> None:
    """Acopio de soya: lluvia real por zona, rendimientos simulados que responden a ella y su curva."""
    rain = json.loads((HERE / "data" / "lluvia_scz.json").read_text(encoding="utf-8"))["zonas"]
    # Superficie y adelanto de cosecha por zona: simulados, en el orden de magnitud de la región.
    zones = {
        "Cuatro Cañadas": {"ha": 240_000, "factor": 1.00, "atraso": 1},
        "San Julián": {"ha": 190_000, "factor": 0.97, "atraso": 0},
        "San Pedro": {"ha": 150_000, "factor": 1.06, "atraso": 2},
        "Mineros": {"ha": 110_000, "factor": 1.04, "atraso": 1},
        "Charagua": {"ha": 60_000, "factor": 0.86, "atraso": 3},
    }
    years = list(range(2002, 2025))

    def season(zone: str, year: int) -> float:
        months = [f"{year - 1}-11", f"{year - 1}-12", f"{year}-01", f"{year}-02", f"{year}-03"]
        return float(sum(rain[zone][month] for month in months))

    def response(mm: float) -> float:
        """Rendimiento relativo: cae con sequía, se aplana y cede algo con exceso de agua."""
        if mm < 650:
            return max(0.25, 1 - (650 - mm) / 520)
        if mm > 900:
            return max(0.7, 1 - (mm - 900) / 1400)
        return 1.0

    history = []
    for zone, spec in zones.items():
        for year in years:
            mm = season(zone, year)
            tons_ha = 2.75 * spec["factor"] * response(mm) * float(rng.normal(1, 0.06))
            history.append({"zona": zone, "campana": year, "mm": round(mm), "t_ha": round(max(tons_ha, 0.4), 2)})

    # Modelo: rendimiento relativo a la zona, cuadrático en la lluvia. Mínimos cuadrados.
    x = np.array([row["mm"] for row in history], dtype=float) / 1000
    y = np.array([row["t_ha"] / zones[row["zona"]]["factor"] for row in history])
    design = np.column_stack([np.ones_like(x), x, x**2])
    coef, *_ = np.linalg.lstsq(design, y, rcond=None)
    fitted = design @ coef
    r2 = 1 - float(((y - fitted) ** 2).sum() / ((y - y.mean()) ** 2).sum())
    mae = float(np.abs(y - fitted).mean())

    # Llegada a planta: doce semanas desde mediados de marzo, con forma de campana.
    weeks = np.arange(12)
    base_curve = np.exp(-0.5 * ((weeks - 4.2) / 1.9) ** 2)
    curves = {}
    for zone, spec in zones.items():
        curve = np.interp(weeks - spec["atraso"] * 0.8, weeks, base_curve, left=0, right=0)
        curves[zone] = [round(float(v), 4) for v in curve / curve.sum()]

    normal = {zone: round(float(np.median([season(zone, year) for year in years]))) for zone in zones}
    write(
        "agro.json",
        {
            "zonas": [
                {"zona": zone, "ha": spec["ha"], "factor": spec["factor"], "normal_mm": normal[zone], "curva": curves[zone]}
                for zone, spec in zones.items()
            ],
            "campanas": [
                {"campana": year, "mm": {zone: round(season(zone, year)) for zone in zones}} for year in years
            ],
            "historia": history,
            "modelo": {"a": round(float(coef[0]), 4), "b": round(float(coef[1]), 4), "c": round(float(coef[2]), 4), "r2": round(r2, 2), "mae": round(mae, 2)},
            "planta": {"participacion": 0.12, "recepcion_t_dia": 6500, "dias_semana": 6, "camion_t": 28, "primera_semana": "2025-03-17"},
        },
    )
    print(f"    agro: R² {r2:.2f}, error medio {mae:.2f} t/ha, lluvia normal {min(normal.values())}–{max(normal.values())} mm")


# ---- Tienda ---------------------------------------------------------------------------


def build_store(rng: np.random.Generator) -> None:
    """Una tienda simulada: recorridos, calor de tráfico, venta por góndola y un cambio de layout."""
    width, depth, cell = 24.0, 16.0, 0.5
    nx_cells, ny_cells = int(width / cell), int(depth / cell)
    entrance, checkout = (3.0, 0.5), (7.0, 2.5)
    # Categoría → (prob. de estar en la lista, prob. de compra por impulso al pasar, ticket en Bs)
    categories = {
        "Bebidas": (0.42, 0.050, 22), "Lácteos": (0.38, 0.030, 26), "Panadería": (0.30, 0.060, 14),
        "Snacks": (0.22, 0.090, 16), "Limpieza": (0.20, 0.015, 34), "Cuidado personal": (0.24, 0.030, 38),
        "Farmacia": (0.34, 0.010, 58), "Bebés": (0.10, 0.012, 64), "Mascotas": (0.08, 0.020, 42),
        "Hogar": (0.07, 0.025, 36), "Congelados": (0.14, 0.035, 30), "Abarrotes": (0.33, 0.030, 28),
        "Vinos y licores": (0.06, 0.040, 70), "Papelería": (0.05, 0.030, 18),
    }
    # Muebles: (id, x0, y0, x1, y1, alto). Perímetro y cuatro góndolas centrales partidas en dos.
    units = [
        ("F1", 1, 15, 6.5, 16, 2.1), ("F2", 6.5, 15, 12, 16, 2.1), ("F3", 12, 15, 17.5, 16, 2.1), ("F4", 17.5, 15, 23, 16, 2.1),
        ("D1", 23, 3, 24, 9, 2.1), ("D2", 23, 9, 24, 15, 2.1), ("I1", 0, 5, 1, 10, 2.1), ("I2", 0, 10, 1, 15, 2.1),
    ]
    for index, x0 in enumerate((5.0, 9.5, 14.0, 18.5), start=1):
        units.append((f"G{index}a", x0, 5.5, x0 + 1.2, 9.0, 1.6))
        units.append((f"G{index}b", x0, 9.0, x0 + 1.2, 12.5, 1.6))
    before = {
        "F1": "Lácteos", "F2": "Farmacia", "F3": "Congelados", "F4": "Vinos y licores", "D1": "Hogar", "D2": "Papelería",
        "I1": "Panadería", "I2": "Bebidas", "G1a": "Snacks", "G1b": "Abarrotes", "G2a": "Cuidado personal",
        "G2b": "Limpieza", "G3a": "Mascotas", "G3b": "Bebés", "G4a": "Abarrotes", "G4b": "Limpieza",
    }
    blocked = np.zeros((nx_cells, ny_cells), dtype=bool)
    for _, x0, y0, x1, y1, _ in units:
        blocked[int(x0 / cell) : int(np.ceil(x1 / cell)), int(y0 / cell) : int(np.ceil(y1 / cell))] = True
    grid = nx.grid_2d_graph(nx_cells, ny_cells)
    grid.remove_nodes_from([(i, j) for i in range(nx_cells) for j in range(ny_cells) if blocked[i, j]])
    grid.add_edges_from(
        ((i, j), (i + di, j + dj), {"weight": 1.414})
        for i, j in list(grid.nodes)
        for di, dj in ((1, 1), (1, -1))
        if (i + di, j + dj) in grid and (i + di, j) in grid and (i, j + dj) in grid
    )
    for _, _, data in grid.edges(data=True):
        data.setdefault("weight", 1.0)
    to_cell = lambda point: (min(int(point[0] / cell), nx_cells - 1), min(int(point[1] / cell), ny_cells - 1))
    free = np.array(list(grid.nodes))

    def access(unit: tuple) -> tuple[int, int]:
        """Celda libre más cercana al centro del mueble: donde se para quien compra ahí."""
        _, x0, y0, x1, y1, _ = unit
        centre = np.array([(x0 + x1) / 2 / cell, (y0 + y1) / 2 / cell])
        return tuple(int(v) for v in free[np.argmin(((free + 0.5 - centre) ** 2).sum(axis=1))])

    stops = {unit[0]: access(unit) for unit in units}
    special = {"entrada": to_cell(entrance), "caja": to_cell(checkout)}
    sources = {**stops, **special}
    paths = {name: nx.single_source_dijkstra_path(grid, node, weight="weight") for name, node in sources.items()}
    centres = {unit[0]: np.array([(unit[1] + unit[3]) / 2, (unit[2] + unit[4]) / 2]) for unit in units}

    names = list(categories)

    def population(draw: np.random.Generator) -> list[list[str]]:
        """1.400 compradores: la lista de categorías que cada uno trae al entrar."""
        people = []
        for _ in range(1400):
            wanted = [name for name in names if draw.random() < categories[name][0] * 0.55]
            people.append(wanted or [str(draw.choice(names, p=np.array([categories[n][0] for n in names]) / sum(categories[n][0] for n in names)))])
        return people

    chosen_with = population(rng)

    def simulate(
        layout: dict[str, str], shoppers: list[list[str]] = chosen_with, seed: int = SEED + 7, keep_trips: int = 0
    ) -> dict:
        where: dict[str, list[str]] = {}
        for unit_id, category in layout.items():
            where.setdefault(category, []).append(unit_id)
        heat = np.zeros((nx_cells, ny_cells))
        stats = {unit[0]: {"plan": 0, "impulso": 0, "pasan": 0} for unit in units}
        metres, trips = 0.0, []
        local = np.random.default_rng(seed)  # la misma semilla de impulso en ambos escenarios
        for index, wanted in enumerate(shoppers):
            targets = []
            for category in wanted:
                options = where.get(category)
                if options:
                    targets.append(options[index % len(options)])
            route, at = [], "entrada"
            pending = list(dict.fromkeys(targets))
            while pending:  # vecino más cercano
                nxt = min(pending, key=lambda u: len(paths[at][stops[u]]))
                route.append(nxt)
                pending.remove(nxt)
                at = nxt
            walk, at = [], "entrada"
            for leg in [*route, "caja"]:
                goal = stops.get(leg) or special[leg]
                walk.extend(paths[at][goal][(1 if walk else 0) :])
                at = leg
            walk.extend(paths["caja"][special["entrada"]][1:])
            # Los muebles que ve, en el orden en que los ve. Con un `set` el orden dependía de la corrida de
            # Python, y con él las compras por impulso: el resultado cambiaba con la misma semilla.
            seen: dict[str, None] = {}
            for i, j in walk:
                heat[i, j] += 1.2  # segundos por celda caminando
                here = np.array([(i + 0.5) * cell, (j + 0.5) * cell])
                for unit_id, centre in centres.items():
                    if unit_id not in seen and abs(here - centre).max() < 2.6:
                        seen[unit_id] = None
            for unit_id in route:
                heat[stops[unit_id]] += 28  # se detiene a elegir
                stats[unit_id]["plan"] += 1
            for unit_id in seen:
                stats[unit_id]["pasan"] += 1
                if unit_id not in route and local.random() < categories[layout[unit_id]][1]:
                    stats[unit_id]["impulso"] += 1
            metres += (len(walk) - 1) * cell
            if index < keep_trips:
                step = max(1, len(walk) // 60)
                points = [[round((i + 0.5) * cell, 2), round((j + 0.5) * cell, 2)] for i, j in walk[::step]]
                trips.append({"p": points, "t0": int(index * 9)})
        shelves, total, impulse = [], 0.0, 0.0
        for unit_id, x0, y0, x1, y1, height in units:
            category = layout[unit_id]
            ticket = categories[category][2]
            row = stats[unit_id]
            sales = (row["plan"] + row["impulso"]) * ticket
            total += sales
            impulse += row["impulso"] * ticket
            shelves.append({"id": unit_id, "cat": category, "caja": [x0, y0, x1, y1], "alto": height, "ventas": round(sales),
                            "plan": row["plan"], "impulso": row["impulso"], "pasan": row["pasan"]})
        walkable = ~blocked
        cold = float((heat[walkable] < 0.12 * np.percentile(heat[walkable], 95)).mean())
        cells = [[int(i), int(j), round(float(heat[i, j]))] for i in range(nx_cells) for j in range(ny_cells) if heat[i, j] > 0]
        return {"gondolas": shelves, "calor": cells, "viajes": trips,
                "kpi": {"ventas": round(total), "impulso": round(impulse), "zona_fria_pct": round(cold * 100, 1),
                        "metros": round(metres / len(shoppers), 1)}}

    base = simulate(before)
    # Se prueban todos los intercambios de dos categorías y se queda el que más vende
    # sin alargar el recorrido promedio más de un 12 %.
    best, best_layout, tried = base, before, 0
    ids = list(before)
    for a in range(len(ids)):
        for b in range(a + 1, len(ids)):
            if before[ids[a]] == before[ids[b]]:
                continue
            layout = {**before, ids[a]: before[ids[b]], ids[b]: before[ids[a]]}
            result = simulate(layout)
            tried += 1
            longer = result["kpi"]["metros"] / base["kpi"]["metros"] - 1
            if longer <= 0.12 and result["kpi"]["ventas"] > best["kpi"]["ventas"]:
                best, best_layout, moved = result, layout, (ids[a], ids[b])
    after = simulate(best_layout, keep_trips=70)
    base = simulate(before, keep_trips=70)
    # El cambio elegido es el mejor de muchos sobre estos compradores, así que parte de su mejora es suerte.
    # Lo que se publica es lo que rinde en poblaciones nuevas, que no se usaron para elegirlo.
    fresh = [measure(before, best_layout, simulate, population, k) for k in range(POBLACIONES_NUEVAS)]
    measured = {
        key: {
            "media": round(float(np.mean([f[key] for f in fresh])), 4),
            "minimo": round(min(f[key] for f in fresh), 4),
            "maximo": round(max(f[key] for f in fresh), 4),
        }
        for key in ("ventas", "impulso", "metros")
    }
    write(
        "tienda.json",
        {
            "ancho": width, "fondo": depth, "celda": cell, "entrada": entrance, "caja": checkout,
            "compradores": len(chosen_with), "probados": tried,
            "cambio": {"a": moved[0], "b": moved[1], "cat_a": before[moved[0]], "cat_b": before[moved[1]]},
            "antes": base, "despues": after,
            # Cambio relativo (0,05 = 5 % más) de «después» sobre «antes», por población.
            "medicion": {"poblaciones": POBLACIONES_NUEVAS, **measured},
        },
    )
    gain = after["kpi"]["ventas"] / base["kpi"]["ventas"] - 1
    for key, row in measured.items():
        print(f"    tienda, {POBLACIONES_NUEVAS} poblaciones nuevas, {key}: {row['media']:+.1%} ({row['minimo']:+.1%} a {row['maximo']:+.1%})")
    print(
        f"    tienda: {tried} cambios probados; mejor: {before[moved[0]]} ↔ {before[moved[1]]}, "
        f"venta {gain:+.1%}, impulso {after['kpi']['impulso'] / base['kpi']['impulso'] - 1:+.1%}, "
        f"zona fría {base['kpi']['zona_fria_pct']} → {after['kpi']['zona_fria_pct']} %, "
        f"recorrido {base['kpi']['metros']} → {after['kpi']['metros']} m"
    )


def measure(before: dict, after: dict, simulate, population, k: int) -> dict[str, float]:
    """Cuánto cambian venta, impulso y recorrido al pasar de `before` a `after` en la población nueva `k`."""
    people, seed = population(np.random.default_rng([SEED + 2, 1 + k])), SEED + 1000 + k
    old, new = (simulate(layout, people, seed)["kpi"] for layout in (before, after))
    return {key: new[key] / old[key] - 1 for key in ("ventas", "impulso", "metros")}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:] == ["tienda"]:
        build_store(np.random.default_rng(SEED + 2))
        return
    rng = np.random.default_rng(SEED)
    ways = load_ways()
    print("Generando datos de los proyectos de muestra:")
    build_roads(ways)
    build_geomodel(ways, rng)
    build_routing(build_graph(ways), rng)
    build_fuel(rng)
    build_mine(rng)
    build_agro(np.random.default_rng(SEED + 1))
    build_store(np.random.default_rng(SEED + 2))


if __name__ == "__main__":
    main()
