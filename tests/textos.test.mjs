/**
 * Las pocas cifras escritas a mano en los textos (`src/lib/site/content.ts`) son las de los JSON que publica
 * la página: si al copiar un JSON nuevo cambia el dato, esta prueba avisa qué frase hay que revisar.
 *
 *   node --test tests/textos.test.mjs
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { PROYECTOS, SECTORES } from "../src/lib/site/content.ts"

const demo = (nombre) => JSON.parse(readFileSync(new URL(`../public/demos/${nombre}`, import.meta.url), "utf8"))
const proyecto = (slug) => PROYECTOS.find((p) => p.slug === slug)
const EN_LETRAS = { 2: "dos", 3: "tres", 4: "cuatro", 5: "cinco", 6: "seis", 7: "siete" }

test("censo: «una de cada N» es la parte mal ubicada por la mejor regla", () => {
  const { linea_base: base } = demo("censo.json").resumen
  const mejor = base.reglas.find((r) => r.clave === base.mejor_regla && r.resolucion === 8)
  const cada = EN_LETRAS[Math.round(1 / mejor.mal_ubicada)]
  assert.ok(proyecto("censo").resultado.includes(`una de cada ${cada} `), `debería decir «una de cada ${cada}»`)
})

test("tienda: la suba de venta es la medida en poblaciones nuevas, no la de los compradores con que se eligió", () => {
  const { medicion, compradores } = demo("tienda.json")
  assert.ok(medicion.poblaciones >= 30 && compradores > 0)
  for (const clave of ["ventas", "impulso", "metros"]) {
    const { minimo, media, maximo } = medicion[clave]
    assert.ok(minimo < media && media < maximo, clave)
  }
  assert.ok(proyecto("tienda").resultado.includes(`cerca de un ${Math.round(medicion.ventas.media * 100)} %`))
})

test("operación: el costo del diésel por tonelada se duplicó, casi todo por el precio", () => {
  const { dias } = demo("operacion.json")
  const semana = (filas) => filas.reduce((s, d) => s + d.l_t, 0) / filas.length
  const [antes, despues] = [dias.slice(0, 7), dias.slice(-7)]
  const consumo = semana(despues) / semana(antes)
  const precio = despues.at(-1).diesel_bs / antes[0].diesel_bs
  assert.ok(consumo * precio > 1.9 && consumo * precio < 2.5, `se multiplicó por ${consumo * precio}`)
  assert.ok(Math.log(precio) / Math.log(consumo * precio) > 0.8, "el precio explica más del 80 %")
})

test("ningún texto promete la venta de un local", () => {
  const textos = JSON.stringify([PROYECTOS, SECTORES])
  assert.doesNotMatch(textos, /cuánto venderá/i)
})
