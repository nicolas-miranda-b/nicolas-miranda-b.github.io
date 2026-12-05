/**
 * El giro del mapa de la portada, contra la exportación (out/).
 *
 *   npm run build && node tests/giro.mjs
 *
 * site.mjs prueba todo con «menos movimiento» porque el mapa girando sin placa de video colgaba el
 * navegador del CI. Aquí se prueba el giro aparte, en un contexto propio y chico (800×500, el mínimo
 * en el que la portada monta el mapa) que se cierra antes de seguir:
 *
 * - el rumbo (`data-bearing`) cambia en un par de segundos;
 * - se detiene con el mapa fuera de la pantalla y vuelve a girar al volver;
 * - se detiene con la pestaña oculta y vuelve al mostrarla;
 * - con «menos movimiento», el rumbo no cambia nunca, desde el primer valor que se escribe.
 *
 * Cada espera tiene su tiempo máximo y un vigía corta todo a los 3 minutos.
 */
import { chromium } from "playwright"

import { servir } from "./servir.mjs"

const vigia = setTimeout(() => {
  console.error("giro: se pasó de 3 minutos; corto la prueba")
  process.exit(1)
}, 3 * 60_000)
vigia.unref()

const HEROE = '[data-testid="heroe-mapa"]'
const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const conTiempo = (promesa, ms, que) =>
  Promise.race([promesa, esperar(ms).then(() => Promise.reject(new Error(`${que}: más de ${ms} ms`)))])

let failed = 0
const check = (ok, message) => {
  console.log(`  ${ok ? "✔" : "✖"} ${message}`)
  if (!ok) failed += 1
}

/** Anota cada valor de data-girando y data-bearing del héroe desde que la página existe. */
const ANOTADOR = () => {
  const vistos = { girando: [], bearing: [] }
  window.__giro = vistos
  const anotar = (el) => {
    if (!(el instanceof Element) || el.getAttribute("data-testid") !== "heroe-mapa") return
    for (const clave of ["girando", "bearing"]) {
      const valor = el.getAttribute(`data-${clave}`)
      if (valor !== null && vistos[clave].at(-1) !== valor) vistos[clave].push(valor)
    }
  }
  new MutationObserver((cambios) => {
    for (const cambio of cambios) {
      if (cambio.type === "attributes") anotar(cambio.target)
      for (const nodo of cambio.addedNodes ?? []) {
        if (nodo instanceof Element) [nodo, ...nodo.querySelectorAll('[data-testid="heroe-mapa"]')].forEach(anotar)
      }
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-girando", "data-bearing"] })
}

async function leer(page) {
  return conTiempo(
    page.locator(HEROE).evaluate((el) => ({ girando: el.dataset.girando, bearing: Number(el.dataset.bearing) })),
    5000,
    "leer el héroe"
  )
}

/** Lee hasta que se cumpla la condición o se acabe el tiempo; devuelve la última lectura. */
async function hasta(page, condicion, ms) {
  const fin = Date.now() + ms
  let lectura = await leer(page)
  while (!condicion(lectura) && Date.now() < fin) {
    await esperar(100)
    lectura = await leer(page)
  }
  return lectura
}

/** Oculta o muestra la pestaña como lo vería la página: `visibilityState` y el evento. */
const pestana = (page, estado) =>
  conTiempo(
    page.evaluate((valor) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => valor })
      Object.defineProperty(document, "hidden", { configurable: true, get: () => valor === "hidden" })
      document.dispatchEvent(new Event("visibilitychange"))
    }, estado),
    5000,
    `pestaña ${estado}`
  )

async function conContexto(browser, opciones, prueba) {
  const context = await browser.newContext({ viewport: { width: 800, height: 500 }, ...opciones })
  try {
    await context.addInitScript(ANOTADOR)
    const page = await context.newPage()
    page.setDefaultTimeout(10_000)
    const errores = []
    page.on("pageerror", (error) => errores.push(String(error)))
    await page.goto(`${base}/`, { waitUntil: "load", timeout: 20_000 })
    await page.locator(`${HEROE}[data-bearing]`).waitFor({ timeout: 20_000 })
    await prueba(page)
    check(errores.length === 0, `sin errores en la página${errores.length ? ` (${errores[0].slice(0, 120)})` : ""}`)
  } finally {
    await conTiempo(context.close(), 10_000, "cerrar el contexto").catch((error) => console.log(`  … ${error.message}`))
  }
}

const { server, base } = await servir()
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
})
try {
  console.log("giro")
  await conContexto(browser, { reducedMotion: "no-preference" }, async (page) => {
    const inicio = await leer(page)
    const despues = await hasta(page, (l) => Math.abs(l.bearing - inicio.bearing) >= 0.5, 3000)
    check(
      inicio.girando === "1" && despues.bearing !== inicio.bearing,
      `gira solo: el rumbo pasa de ${inicio.bearing} a ${despues.bearing}`
    )

    // Fuera de la pantalla: abajo de todo.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await hasta(page, (l) => l.girando === "0", 3000)
    await esperar(200)
    const fuera = await leer(page)
    await esperar(1000)
    const fuera2 = await leer(page)
    check(fuera.girando === "0" && fuera2.bearing === fuera.bearing, `fuera de la pantalla se detiene (${fuera.bearing} → ${fuera2.bearing})`)
    await page.evaluate(() => window.scrollTo(0, 0))
    const vuelta = await hasta(page, (l) => l.girando === "1", 3000)
    const vuelta2 = await hasta(page, (l) => Math.abs(l.bearing - vuelta.bearing) >= 0.5, 3000)
    check(vuelta.girando === "1" && vuelta2.bearing !== vuelta.bearing, `al volver, gira otra vez (${vuelta.bearing} → ${vuelta2.bearing})`)

    // La pestaña oculta.
    await pestana(page, "hidden")
    await hasta(page, (l) => l.girando === "0", 3000)
    await esperar(200)
    const oculta = await leer(page)
    await esperar(1000)
    const oculta2 = await leer(page)
    check(oculta.girando === "0" && oculta2.bearing === oculta.bearing, `con la pestaña oculta se detiene (${oculta.bearing} → ${oculta2.bearing})`)
    await pestana(page, "visible")
    const visible = await hasta(page, (l) => l.girando === "1", 3000)
    const visible2 = await hasta(page, (l) => Math.abs(l.bearing - visible.bearing) >= 0.5, 3000)
    check(visible.girando === "1" && visible2.bearing !== visible.bearing, `al mostrar la pestaña, gira otra vez (${visible.bearing} → ${visible2.bearing})`)

    // Tocarlo lo detiene para siempre.
    await page.locator(HEROE).dispatchEvent("pointerdown")
    const tocado = await hasta(page, (l) => l.girando === "0", 3000)
    check(tocado.girando === "0", "al tocar el mapa deja de girar")
  })

  console.log("menos movimiento")
  await conContexto(browser, { reducedMotion: "reduce" }, async (page) => {
    await esperar(2000)
    const vistos = await conTiempo(page.evaluate(() => window.__giro), 5000, "leer lo anotado")
    check(
      vistos.bearing.length === 1 && !vistos.girando.includes("1"),
      `con menos movimiento no gira nunca: rumbos ${vistos.bearing.join(", ")}; girando ${vistos.girando.join(", ")}`
    )
  })
} catch (error) {
  check(false, `la prueba del giro no terminó: ${error.message}`)
} finally {
  await conTiempo(browser.close(), 10_000, "cerrar el navegador").catch(() => undefined)
  server.close()
}
if (failed) {
  console.error(`\n${failed} comprobaciones del giro fallaron`)
  process.exit(1)
}
console.log("\nGiro de la portada: en orden")
