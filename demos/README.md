# Datos de los proyectos de muestra

Los proyectos públicos de la página (`/proyectos`) no usan datos de ningún cliente.
Todo lo que muestran sale de aquí:

| Archivo | Qué es |
|---|---|
| `data/scz_vias.json` | Avenidas y calles principales de Santa Cruz de la Sierra. **Dato real**: © colaboradores de OpenStreetMap, licencia ODbL. Se baja con Overpass y se reduce con `slim_osm.py`. |
| `data/lluvia_scz.json` | Lluvia mensual de cinco zonas productoras, 2001 a 2024. **Dato real**: estimación satelital de NASA POWER (dominio público), en una grilla de medio grado. Se baja con `lluvia.py`. |
| `build.py` | Genera, con semilla fija, los datos **simulados** de la operación minera y de la tienda en 3D y los deja en `public/demos/`. |
| `og.py` | Dibuja `public/og.png`, la imagen que se ve al compartir un enlace de la página. Solo usa matplotlib; la ciudad de fondo es inventada. |
El geomodelo, el censo, el terreno, la obra, el acopio y el ruteo tienen su propio repositorio
([geomodelo-retail](https://github.com/nicolas-miranda-b/geomodelo-retail),
[censo-h3-bolivia](https://github.com/nicolas-miranda-b/censo-h3-bolivia),
[factibilidad-inmobiliaria](https://github.com/nicolas-miranda-b/factibilidad-inmobiliaria),
[control-obra](https://github.com/nicolas-miranda-b/control-obra),
[acopio-soya](https://github.com/nicolas-miranda-b/acopio-soya) y
[ruteo-reparto](https://github.com/nicolas-miranda-b/ruteo-reparto)), con el modelo completo, sus pruebas
y sus datos. Sus archivos de `public/demos/` (`vias.json`, `geomodelo.json`, `censo.json`, `inmobiliario.json`,
`obra.json`, `agro.json`, `ruteo.json` y `combustible.json`) se copian del `outputs/web/` que deja
`make reproducir` en cada uno; `build.py` no los pisa.

Para regenerar:

```bash
python -m venv demos/.venv && demos/.venv/bin/pip install h3 networkx ortools numpy
demos/.venv/bin/python demos/build.py
```

Los precios del diésel del tablero minero son los que fijó Bolivia en 2026; todo lo demás de ese
tablero es simulado. En la serie, los cambios de agosto y septiembre empiezan el día 1 del mes.

| Desde | Bs por litro | Norma | Fuente |
|---|---|---|---|
| enero | 9,80 | DS 5516 (reemplaza al DS 5503 de diciembre de 2025) | [Correo del Sur, 14-ene-2026](https://correodelsur.com/economia/20260114/conoce-los-nuevos-precios-de-gasolina-diesel-y-gnv-tras-la-promulgacion-del-ds-5516.html) |
| mediados de agosto | 18,00 para grandes consumidores | DS 5676 | [Correo del Sur, 16-ago-2026](https://correodelsur.com/economia/20260816/bolivia-grandes-consumidores-de-diesel-pagaran-bs-18-el-litro.html) |
| 19 de septiembre | 17,95 para todos | DS 5716 | [Correo del Sur, 19-sep-2026](https://correodelsur.com/economia/20260919/el-nuevo-precio-del-diesel-en-bolivia-es-de-bs-17-95-el-litro.html) |
| 24 de noviembre | 20,57 | ANH, según el DS 5716 | [El Diario, 24-nov-2026](https://www.eldiario.net/portal/2026/11/24/anh-actualiza-el-precio-del-litro-de-diesel-de-bs-1795-a-bs-2057-desde-hoy/) |

`build.py` tarda unos seis minutos: para la tienda prueba 118 cambios de lugar, cada uno con
1.400 compradores simulados. En el acopio de soya la lluvia es real y los rendimientos se
simulan para responder a ella, así que el ajuste del modelo muestra el método, no un hallazgo.
