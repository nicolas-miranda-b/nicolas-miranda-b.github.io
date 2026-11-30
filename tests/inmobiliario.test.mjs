/**
 * El port a TypeScript del caso inmobiliario (src/lib/site/inmobiliario.ts) da lo mismo que el modelo
 * de Python de factibilidad-inmobiliaria: se compara con los `casos_prueba` que exporta el repo en su JSON.
 *
 *   node tests/inmobiliario.test.mjs      (Node 22.18 o más nuevo: corre TypeScript sin compilar)
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { flujos, precioMaximoTerreno } from "../src/lib/site/inmobiliario.ts"

const datos = JSON.parse(readFileSync(new URL("../public/demos/inmobiliario.json", import.meta.url), "utf8"))
const cerca = (a, b, tol, que) => assert.ok(Math.abs(a - b) <= tol, `${que}: ${a} contra ${b} (tolerancia ${tol})`)

for (const caso of datos.casos_prueba) {
  test(`caso «${caso.clave}»: VAN, TIR y precio máximo como en Python`, () => {
    const { esperado, tolerancias } = caso
    const r = flujos(caso.parametros)
    // La suma de cientos de flujos en otro orden puede mover centavos: se acepta 1 USD en los VAN.
    cerca(r.van, esperado.van, Math.max(tolerancias.usd, 1), "VAN del capital")
    cerca(r.van_proyecto, esperado.van_proyecto, Math.max(tolerancias.usd, 1), "VAN del proyecto")
    for (const clave of ["tir_proyecto", "tir_capital"]) {
      if (esperado[clave] === null) assert.equal(r[clave], null, clave)
      else cerca(r[clave], esperado[clave], 1e-6, clave)
    }
    assert.equal(r.mes_cierre, esperado.mes_cierre, "mes de cierre")
    cerca(r.deuda_maxima, esperado.deuda_maxima, 1, "deuda máxima")
    const precio = precioMaximoTerreno(caso.parametros)
    assert.equal(precio.metodo, esperado.metodo_precio_maximo, "método del precio máximo")
    cerca(precio.precio, esperado.precio_maximo, 1, "precio máximo del terreno")
  })
}
