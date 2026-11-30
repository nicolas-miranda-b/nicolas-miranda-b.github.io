/**
 * La ficha del geomodelo distingue por qué un hexágono no tiene habitantes (src/lib/site/cobertura.ts),
 * contra el `geomodelo.json` que publica la página.
 *
 *   node tests/cobertura.test.mjs      (Node 22.18 o más nuevo: corre TypeScript sin compilar)
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { NOTA_GRUPO, NOTA_SIN_DATO, NOTA_SIN_ESTADO, NOTA_SIN_MANZANOS, lecturaCenso } from "../src/lib/site/cobertura.ts"

const datos = JSON.parse(readFileSync(new URL("../public/demos/geomodelo.json", import.meta.url), "utf8"))
const de = (estado) => datos.hexagonos.filter((h) => h.cob === estado)

test("todos los hexágonos traen su estado en el censo, y los conteos son los de `cobertura`", () => {
  for (const [estado, cuantos] of Object.entries(datos.cobertura.hexagonos)) {
    assert.equal(de(estado).length, cuantos, estado)
  }
  assert.equal(
    Object.values(datos.cobertura.hexagonos).reduce((suma, n) => suma + n, 0),
    datos.hexagonos.length,
    "ningún hexágono queda sin estado"
  )
})

test("lo que el INE no publica no se muestra como cero habitantes", () => {
  assert.ok(de("sin_dato").length > 0)
  for (const h of de("sin_dato")) {
    assert.deepEqual(lecturaCenso(h), { habitantes: null, conIngreso: false, nota: NOTA_SIN_DATO })
  }
})

test("sin manzanos: cero habitantes, y lo dice", () => {
  assert.ok(de("sin_manzanos").length > 0)
  for (const h of de("sin_manzanos")) {
    assert.equal(h.pob, 0)
    assert.deepEqual(lecturaCenso(h), { habitantes: 0, conIngreso: false, nota: NOTA_SIN_MANZANOS })
  }
})

test("estimado de un grupo: muestra la población y avisa que es estimada", () => {
  assert.ok(de("grupo_r7").length > 0)
  for (const h of de("grupo_r7")) {
    assert.deepEqual(lecturaCenso(h), { habitantes: h.pob, conIngreso: true, nota: NOTA_GRUPO })
  }
})

test("con ficha propia del INE no hay aclaración", () => {
  for (const h of de("hexagono")) assert.equal(lecturaCenso(h).nota, null)
})

test("un JSON anterior, sin `cob`, no rompe la ficha", () => {
  assert.deepEqual(lecturaCenso({ pob: 1200 }), { habitantes: 1200, conIngreso: true, nota: null })
  assert.deepEqual(lecturaCenso({ pob: 0 }), { habitantes: null, conIngreso: false, nota: NOTA_SIN_ESTADO })
})
