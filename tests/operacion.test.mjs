/**
 * El simulador de operación minera arranca con el tipo de cambio oficial vigente, con su fecha y su
 * fuente, y los controles contienen los valores de partida.
 *
 *   node --test tests/operacion.test.mjs
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { calcular, CONTROLES } from "../src/lib/site/operacion.ts"

const datos = JSON.parse(readFileSync(new URL("../public/demos/operacion.json", import.meta.url), "utf8"))
const { simulador, tipo_cambio: oficial } = datos

test("el tipo de cambio es el oficial, con fecha y fuente", () => {
  assert.equal(simulador.tipo_cambio, oficial.bs_por_usd)
  assert.match(oficial.fecha, /^\d{4}-\d{2}-\d{2}$/)
  assert.match(oficial.fuente, /Banco Central de Bolivia/)
  assert.match(oficial.enlace, /^https:\/\/www\.bcb\.gob\.bo\//)
  // El 6,96 dejó de valer: solo puede aparecer como el anterior.
  assert.notEqual(oficial.bs_por_usd, oficial.anterior.bs_por_usd)
  assert.ok(oficial.fecha > oficial.anterior.hasta, "la fecha del vigente es posterior a la del anterior")
})

test("cada control contiene su valor de partida, y el del tipo de cambio, también el anterior y margen para que suba", () => {
  for (const c of CONTROLES) {
    assert.ok(simulador[c.clave] >= c.min && simulador[c.clave] <= c.max, `${c.nombre}: ${simulador[c.clave]} fuera de ${c.min} a ${c.max}`)
  }
  const cambio = CONTROLES.find((c) => c.clave === "tipo_cambio")
  assert.ok(cambio.min <= oficial.anterior.bs_por_usd)
  assert.ok(cambio.max >= oficial.bs_por_usd * 1.5, "el control deja probar un tipo de cambio 50 % más alto")
})

test("el diésel del mes en dólares usa ese tipo de cambio", () => {
  const { dieselUsd, margen, margenMes } = calcular(simulador)
  const litros = simulador.toneladas_mes * simulador.litros_por_tonelada
  assert.ok(Math.abs(dieselUsd - (litros * simulador.diesel_bs) / oficial.bs_por_usd) < 1e-6)
  assert.ok(Math.abs(margenMes - margen * simulador.planta_t_mes) < 1e-6)
  // Con el valor viejo el mismo diésel parecía costar un 73 % más en dólares.
  const viejo = calcular({ ...simulador, tipo_cambio: oficial.anterior.bs_por_usd }).dieselUsd
  assert.ok(Math.abs(viejo / dieselUsd - oficial.bs_por_usd / oficial.anterior.bs_por_usd) < 1e-9)
})
