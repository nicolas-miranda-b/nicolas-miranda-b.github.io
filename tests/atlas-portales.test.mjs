/**
 * Las claves nuevas del `atlas.json` (cobertura, portal de cada unidad) en las funciones puras de la
 * página (src/lib/site/atlas.ts): cada comparación encuentra su cifra, el portal se rotula en texto y
 * el filtro por portal deja solo los de ese portal. Un JSON sin las claves nuevas sigue funcionando.
 *
 *   node --test tests/atlas-portales.test.mjs      (Node 22.18 o más nuevo: corre TypeScript sin compilar)
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { comparables, comparacionesCobertura, indexar, porPortal, portalTexto, portalesDe } from "../src/lib/site/atlas.ts"

const datos = JSON.parse(readFileSync(new URL("../public/demos/atlas.json", import.meta.url), "utf8"))

const CASO = {
  corredor: "equipetrol",
  entrega: 2028 * 12 + 5,
  ventana: 12,
  mezcla: { 0: 10, 1: 40, 2: 40, 3: 10 },
  m2: [35, 130],
  etapas: ["preventa", "en_obra", "a_estrenar", "sd"],
  sinFecha: true,
  total: 80,
}

test("cada comparación de la cobertura encuentra su cifra y trae su etiqueta de orden de magnitud", () => {
  assert.ok(datos.cobertura, "el ejemplo trae «cobertura»")
  const pares = comparacionesCobertura(datos.cobertura)
  assert.equal(pares.length, datos.cobertura.comparaciones.length)
  for (const { comparacion, cifra } of pares) {
    assert.match(comparacion.orden, /^≈ /)
    assert.ok(["verificado", "por_verificar"].includes(cifra.estado))
    assert.ok(cifra.url.startsWith("https://"))
  }
  assert.deepEqual(comparacionesCobertura(null), [])
  assert.deepEqual(comparacionesCobertura(undefined), [])
})

test("el portal se rotula en texto: C21, RE/MAX o «sin dato»", () => {
  assert.equal(portalTexto("c21"), "C21")
  assert.equal(portalTexto("remax"), "RE/MAX")
  assert.equal(portalTexto(null), "sin dato")
  assert.equal(portalTexto(undefined), "sin dato")
  assert.equal(portalTexto("infocasas"), "INFOCASAS")
  assert.deepEqual(portalesDe([{ f: "remax" }, { f: null }, { f: "c21" }, {}]), ["c21", "remax"])
  assert.deepEqual(porPortal([{ f: "remax" }, { f: "c21" }, { f: "c21" }, {}]), [
    { clave: "c21", nombre: "C21", n: 2 },
    { clave: "remax", nombre: "RE/MAX", n: 1 },
    { clave: "sd", nombre: "sin dato", n: 1 },
  ])
})

test("en el ejemplo ninguna unidad trae portal: todas cuentan como «sin dato»", () => {
  assert.deepEqual(portalesDe(datos.unidades), [])
  assert.deepEqual(porPortal(datos.unidades), [{ clave: "sd", nombre: "sin dato", n: datos.unidades.length }])
})

test("el filtro por portal deja solo los comparables de ese portal; sin filtro, todos", () => {
  const conPortal = { ...datos, unidades: datos.unidades.map((u, i) => ({ ...u, f: i % 3 === 0 ? "remax" : "c21" })) }
  const indice = indexar(conPortal)
  const todos = comparables(conPortal, indice, CASO)
  const remax = comparables(conPortal, indice, { ...CASO, portal: "remax" })
  const c21 = comparables(conPortal, indice, { ...CASO, portal: "c21" })
  assert.ok(remax.length > 0 && c21.length > 0)
  assert.ok(remax.every((u) => u.f === "remax"))
  assert.equal(remax.length + c21.length, todos.length)
  assert.equal(comparables(conPortal, indice, { ...CASO, portal: null }).length, todos.length)
})

test("un JSON sin las claves nuevas da los mismos comparables", () => {
  const viejo = { ...datos, cobertura: undefined, unidades: datos.unidades.map(({ f, ...resto }) => resto) }
  assert.equal(comparables(viejo, indexar(viejo), CASO).length, comparables(datos, indexar(datos), CASO).length)
})
