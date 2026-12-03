/**
 * Los JSON de `public/demos/` son los que dice `demos/manifiesto.json`: mismo sha256 y mismo blob de
 * git que en el commit del repo de origen. Si alguien cambia un JSON a mano (o lo copia de otra
 * versión), esta prueba falla. Cómo se actualiza: `demos/README.md`. Sin red.
 *
 *   node --test tests/demos.test.mjs
 */
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"

const DEMOS = new URL("../public/demos/", import.meta.url)
const manifiesto = JSON.parse(readFileSync(new URL("../demos/manifiesto.json", import.meta.url), "utf8"))
const enDisco = readdirSync(DEMOS).filter((nombre) => nombre.endsWith(".json")).sort()

/** El id que git le da al contenido (`git hash-object`), sin filtros de fin de línea. */
const blob = (bytes) =>
  createHash("sha1").update(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes])).digest("hex")

test("cada JSON de public/demos/ está en el manifiesto, y nada sobra en él", () => {
  assert.deepEqual(Object.keys(manifiesto.archivos).sort(), enDisco)
})

for (const nombre of enDisco) {
  test(`${nombre}: el sha256 y el blob son los del manifiesto`, () => {
    const bytes = readFileSync(new URL(nombre, DEMOS))
    const esperado = manifiesto.archivos[nombre]
    assert.ok(esperado, `${nombre} no está en demos/manifiesto.json`)
    assert.equal(createHash("sha256").update(bytes).digest("hex"), esperado.sha256, `sha256 de ${nombre}`)
    assert.equal(blob(bytes), esperado.blob, `blob de git de ${nombre}`)
    assert.ok(!bytes.includes(0x0d), `${nombre} no debe tener fines de línea de Windows`)
  })
}

test("cada entrada dice de dónde sale: repo, ruta y, si viene de otro repo, el commit completo", () => {
  for (const [nombre, entrada] of Object.entries(manifiesto.archivos)) {
    assert.match(entrada.repo, /^nicolas-miranda-b\/[a-z0-9.-]+$/, `${nombre}: repo`)
    assert.ok(entrada.ruta, `${nombre}: ruta`)
    assert.ok(["copiado", "generado", "local"].includes(entrada.como), `${nombre}: como`)
    if (entrada.como !== "local") assert.match(entrada.commit ?? "", /^[0-9a-f]{40}$/, `${nombre}: commit`)
  }
})
