/**
 * La capacidad de un lote en TypeScript (src/lib/site/atlas-lote.ts) da lo mismo que `src/atlas/lote.py`
 * del repo atlas-del-suelo: se compara con los `casos_paridad` de capacidad y con los `lotes_ejemplo`
 * del `atlas.json` que publica la página. Tolerancias de `docs/metodo.md` §22: m² a 2 decimales y
 * fracciones a 4, como en el JSON; enteros iguales.
 *
 *   node tests/atlas-lote.test.mjs      (Node 22.18 o más nuevo: corre TypeScript sin compilar)
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { capacidad, capacidadSalida, comandoLote, normaDesdeZona, redondear } from "../src/lib/site/atlas-lote.ts"
import { precioMaximoTerreno } from "../src/lib/site/inmobiliario.ts"

const datos = JSON.parse(readFileSync(new URL("../public/demos/atlas.json", import.meta.url), "utf8"))
const casos = datos.casos_paridad ?? []
const deCapacidad = casos.filter((c) => c.tipo === "capacidad")
const zonas = new Map((datos.normativa ?? []).map((z) => [z.zona, z]))

test("el JSON trae la sección del lote: normativa, supuestos, lotes de ejemplo y casos de paridad", () => {
  assert.ok(zonas.size > 0, "normativa")
  assert.ok(datos.lote_supuestos?.aviso.includes("No reemplaza una consulta al municipio ni un estudio de suelo"), "aviso")
  assert.ok(datos.lotes_ejemplo.length > 0 && datos.lotes_ejemplo.every((l) => l.hipotetico === true), "lotes hipotéticos")
  assert.ok(deCapacidad.length >= 10, `casos de capacidad: ${deCapacidad.length}`)
})

test("el redondeo es el de Python: al par en un empate exacto", () => {
  assert.equal(redondear(0.125, 2), 0.12)
  assert.equal(redondear(0.375, 2), 0.38)
  assert.equal(redondear(2.675, 2), 2.67)
  assert.equal(redondear(426.5 / 600, 4), 0.7108)
  assert.equal(redondear(17 * 3.4, 2), 57.8)
})

for (const caso of deCapacidad) {
  test(`paridad ${caso.id} (${caso.zona}): la capacidad en TypeScript es la de Python`, () => {
    const salida = capacidadSalida(capacidad(caso.lote, caso.norma, caso.mezcla, caso.supuestos, null))
    assert.deepEqual(salida, caso.salida)
  })
}

test("la norma que la página arma desde `normativa` es la misma de los casos de paridad", () => {
  for (const caso of deCapacidad) {
    const zona = zonas.get(caso.zona)
    assert.ok(zona, caso.zona)
    assert.deepEqual(normaDesdeZona(zona), caso.norma, caso.id)
  }
})

test("la norma es la de la Ley 1933/2026 y los casos cubren la torre aislada", () => {
  const f1 = normaDesdeZona(zonas.get("f1-segundo-anillo"))
  const f3 = normaDesdeZona(zonas.get("f3-cristo-redentor"))
  assert.deepEqual([f1.ia, f1.ia_torre, f1.niveles_basamento], [8, 10, 5])
  assert.deepEqual([f3.ia, f3.ia_torre, f3.niveles_basamento], [10, 12, 5])
  assert.ok(deCapacidad.some((c) => c.supuestos.torre_aislada && c.salida.niveles_basamento === 0))
  const lote = { superficie: 600, frente: 20, fondo: 30, esquina: false }
  assert.ok(comandoLote("f1-segundo-anillo", lote, [{ d: 1, m2: 55, p: 1 }], true).includes("--torre-aislada"))
  assert.ok(!comandoLote("f1-segundo-anillo", lote, [{ d: 1, m2: 55, p: 1 }]).includes("--torre-aislada"))
})

for (const ejemplo of datos.lotes_ejemplo ?? []) {
  test(`lote de ejemplo ${ejemplo.id}: las tres configuraciones dan la capacidad del JSON`, () => {
    const zona = zonas.get(ejemplo.zona)
    const norma = normaDesdeZona(zona)
    for (const config of ejemplo.configuraciones) {
      const salida = capacidadSalida(capacidad(ejemplo.lote, norma, config.mezcla, config.supuestos, zona))
      assert.deepEqual(salida, config.capacidad, config.nombre)
    }
  })
}

/** El Atlas usa la versión del modelo anterior a estos tres costos; si un caso los trae, valen los suyos. */
const SIN_COSTOS_AGREGADOS = { imprevistos_pct: 0, supervision_pct: 0, gastos_compra_pct: 0 }

// Informativo: el port del método residual que ya usa la página del terreno da el precio máximo de los
// casos del Atlas. La página del Atlas igual muestra solo los precios precalculados del JSON.
for (const caso of casos.filter((c) => c.tipo === "precio_maximo")) {
  test(`paridad ${caso.id}: el port del método residual da el precio máximo a ±1 USD`, () => {
    const r = precioMaximoTerreno({ ...SIN_COSTOS_AGREGADOS, ...caso.parametros })
    assert.equal(r.metodo, caso.salida.metodo, "método")
    assert.ok(Math.abs(r.precio - caso.salida.precio_maximo) <= 1, `${r.precio} contra ${caso.salida.precio_maximo}`)
  })
}
