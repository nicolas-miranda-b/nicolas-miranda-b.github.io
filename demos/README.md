# Datos de los proyectos de muestra

Los proyectos públicos de la página (`/proyectos`) no usan datos de ningún cliente.
Todo lo que muestran sale de aquí:

| Archivo | Qué es |
|---|---|
| `data/scz_vias.json` | Avenidas y calles principales de Santa Cruz de la Sierra. **Dato real**: © colaboradores de OpenStreetMap, licencia ODbL. Se baja con Overpass y se reduce con `slim_osm.py`. |
| `data/lluvia_scz.json` | Lluvia mensual de cinco zonas productoras, 2001 a 2024. **Dato real**: estimación satelital de NASA POWER (dominio público), en una grilla de medio grado. Se baja con `lluvia.py`. |
| `build.py` | Genera, con semilla fija, los datos **simulados** de la operación minera y de la tienda en 3D y los deja en `public/demos/`. |

El geomodelo, el ruteo y el acopio tienen su propio repositorio
([proyecto-1](https://github.com/nicolas-miranda-b/proyecto-1),
[proyecto-5](https://github.com/nicolas-miranda-b/proyecto-5) y
[proyecto-4](https://github.com/nicolas-miranda-b/proyecto-4)), con el modelo completo, sus pruebas
y sus datos. Sus archivos de `public/demos/` (`vias.json`, `geomodelo.json`, `ruteo.json`,
`combustible.json` y `agro.json`) se copian del `outputs/web/` que deja `make reproducir` en cada
uno; `build.py` no los pisa.

Para regenerar:

```bash
python -m venv demos/.venv && demos/.venv/bin/pip install h3 networkx ortools numpy
demos/.venv/bin/python demos/build.py
```

Los precios del diésel del tablero minero son los publicados en 2026 (ver
`docs/sectores/mineria.md` en la raíz del radar); todo lo demás de ese tablero es simulado.

`build.py` tarda unos seis minutos: para la tienda prueba 118 cambios de lugar, cada uno con
1.400 compradores simulados. En el acopio de soya la lluvia es real y los rendimientos se
simulan para responder a ella, así que el ajuste del modelo muestra el método, no un hallazgo.
