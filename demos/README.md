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

### Cada JSON, con su origen fijado

`manifiesto.json` dice, para cada archivo de `public/demos/`, de qué repo y de qué commit sale, su
sha256 y su blob de git. `tests/demos.test.mjs` (corre en `npm test` y en el CI) falla si un JSON
cambia sin que cambie el manifiesto, si falta o sobra uno, o si trae fines de línea de Windows.
`.gitattributes` marca esos JSON como `-text`: git no les toca un byte, así que el blob es el
mismo que en el repo de origen.

Para actualizar uno (por ejemplo, el del acopio, cuando cambia el `main` de acopio-soya):

```bash
git -C ../acopio-soya fetch origin
COMMIT=$(git -C ../acopio-soya rev-parse origin/main)
# En Git Bash, con MSYS_NO_PATHCONV=1 delante de los dos `git ... "$COMMIT:..."`.
git -C ../acopio-soya show "$COMMIT:outputs/web/agro.json" > public/demos/agro.json
# El blob tiene que ser el mismo que en el origen:
test "$(git hash-object --no-filters public/demos/agro.json)" = "$(git -C ../acopio-soya rev-parse "$COMMIT:outputs/web/agro.json")"
```

y en `manifiesto.json` se cambian `commit`, `sha256` (`sha256sum public/demos/agro.json`) y `blob`
(`git hash-object --no-filters public/demos/agro.json`). `ruteo.json` y `combustible.json` no se
versionan en ruteo-reparto: se generan en un checkout del commit (`git worktree add`) con
`make web` (`python -m ruteo export-web`, que solo lee su `outputs/` versionado); la salida es la
misma byte a byte en cada corrida. `operacion.json` y `tienda.json` los escribe `build.py` de esta
carpeta.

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

El tipo de cambio con que arranca el simulador es el oficial del Banco Central de Bolivia:

| Desde | Bs por USD | Fuente |
|---|---|---|
| hasta el 26 de junio de 2026 | 6,96 (venta, fijo) | [BCB, tipo de cambio por periodos](https://www.bcb.gob.bo/librerias/indicadores/dolar/periodos.php) |
| 3 de diciembre de 2026 | 12,03 (oficial único, cambia cada día) | la misma página; consultada para el [atlas-del-suelo](https://github.com/nicolas-miranda-b/atlas-del-suelo/blob/main/docs/metodo.md) |

Está en `TIPO_CAMBIO`, en `build.py`, con su fecha. Al actualizarlo se cambian el valor y la fecha juntos.

**La tienda.** `build.py` prueba 118 cambios de lugar con 1.400 compradores simulados y se queda con el que más
vende. Ese resultado está inflado: es el mejor de 118 con los mismos compradores. Por eso el cambio elegido se
mide aparte en 30 poblaciones nuevas, y la página publica ese promedio con su mínimo y su máximo
(`medicion` en `tienda.json`). El resultado es el mismo en cada corrida: los muebles que ve cada comprador se
recorren en el orden en que los ve, no en el de un conjunto de Python, que cambia de una corrida a otra.

`build.py` tarda unos seis minutos; `python demos/build.py tienda` genera solo la tienda. En el acopio de soya la lluvia es real y los rendimientos se
simulan para responder a ella, así que el ajuste del modelo muestra el método, no un hallazgo.
