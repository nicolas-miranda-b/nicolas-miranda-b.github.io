/**
 * Prueba de la página contra la exportación estática (out/), servida como la sirve Caddy.
 *
 *   npm run build && npm test
 *
 * Comprueba que cada página carga sin errores, que los proyectos dibujan su mapa o sus gráficos, la
 * sección de clientes y que nada desborda en un celular. Con SITE_BASE_URL prueba otra dirección
 * (por ejemplo, la publicada); con SITE_SHOTS=carpeta guarda capturas.
 */
import { existsSync, readFileSync, statSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join, normalize } from "node:path"

import { chromium } from "playwright"

const OUT = new URL("../out/", import.meta.url).pathname
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".xml": "application/xml",
}

/** Lo mismo que `try_files {path} {path}/index.html` y `file_server` de Caddy, sin listar carpetas. */
function serve() {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname))
    const candidates = [join(OUT, path), join(OUT, path, "index.html")]
    const file = candidates.find((candidate) => candidate.startsWith(OUT) && existsSync(candidate) && statSync(candidate).isFile())
    if (!file) {
      response.writeHead(404, { "content-type": TYPES[".html"] })
      return response.end(readFileSync(join(OUT, "404.html")))
    }
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" })
    response.end(readFileSync(file))
  })
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)))
}

let server = null
let BASE = process.env.SITE_BASE_URL
if (!BASE) {
  if (!existsSync(join(OUT, "index.html"))) {
    console.error("Falta la exportación: corre `npm run build` antes.")
    process.exit(1)
  }
  server = await serve()
  BASE = `http://127.0.0.1:${server.address().port}`
}
const SHOTS = process.env.SITE_SHOTS
const PAGES = [
  ["/", "Dónde abrir", "canvas"],
  ["/proyectos/", "Míralo funcionar", null],
  ["/proyectos/geomodelo/", "Geomodelo de expansión", "canvas"],
  ["/proyectos/censo/", "Censo 2024 por hexágono", "canvas"],
  ["/proyectos/ruteo/", "Ruteo de reparto", "canvas"],
  ["/proyectos/operacion-minera/", "Tablero de operación minera", ".recharts-surface"],
  ["/proyectos/acopio/", "Pronóstico de acopio de soya", ".recharts-surface"],
  ["/proyectos/inmobiliario/", "Cuánto pagar por un terreno", ".recharts-surface"],
  ["/proyectos/obra/", "Control de una obra", ".recharts-surface"],
  ["/proyectos/tienda/", "La tienda en 3D", "canvas"],
  ["/proyectos/atlas/", "Atlas del Suelo", "canvas"],
  ["/contacto/", "Cuéntame la decisión", null],
]

/** Las gráficas nuevas de cada proyecto (por su data-testid): tienen que dibujar en escritorio y en el celular. */
const GRAFICAS = {
  "/proyectos/geomodelo/": ["geomodelo-incertidumbre", "geomodelo-replicas"],
  "/proyectos/acopio/": ["acopio-turnos", "acopio-sensibilidad"],
  "/proyectos/inmobiliario/": ["inmobiliario-riesgo"],
  "/proyectos/obra/": ["obra-frontera", "obra-verificacion"],
  "/proyectos/ruteo/": ["ruteo-holgura", "ruteo-metodos"],
}
const DIBUJO = "svg[data-grafica], .recharts-surface"
const NL = String.fromCharCode(10)

/** Lee un JSON de la exportación, el mismo que sirve la página. */
const demo = (nombre) => JSON.parse(readFileSync(join(OUT, "demos", nombre), "utf8"))

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
})
/**
 * Abre una dirección y espera a que la red quede quieta. Si se pasa del tiempo, antes de fallar dice
 * qué peticiones quedaron abiertas y si el hilo de la página responde: así se distingue la red de un
 * mapa que dejó a la página sin responder.
 */
async function ir(page, url) {
  const abiertas = new Set()
  const alPedir = (peticion) => abiertas.add(peticion)
  const alCerrar = (peticion) => abiertas.delete(peticion)
  page.on("request", alPedir)
  page.on("requestfinished", alCerrar)
  page.on("requestfailed", alCerrar)
  try {
    return await page.goto(url, { waitUntil: "networkidle" })
  } catch (error) {
    if (error.name === "TimeoutError") {
      const lista = [...abiertas].map((peticion) => `${peticion.resourceType()} ${peticion.url()}`)
      console.log(`  … ${url} no llegó a «red quieta»`)
      console.log(`    peticiones abiertas (${lista.length}): ${lista.join(" | ") || "ninguna"}`)
      const estado = await Promise.race([
        page.evaluate(() => `${location.pathname} · ${document.readyState}`),
        new Promise((resolve) => setTimeout(() => resolve("el hilo de la página no responde en 5 s"), 5000)),
      ]).catch((fallo) => `no se pudo consultar: ${String(fallo.message).split("\n")[0]}`)
      console.log(`    estado de la página: ${estado}`)
    }
    throw error
  } finally {
    page.off("request", alPedir)
    page.off("requestfinished", alCerrar)
    page.off("requestfailed", alCerrar)
  }
}

let failed = 0
const check = (ok, message) => {
  console.log(`  ${ok ? "✔" : "✖"} ${message}`)
  if (!ok) failed += 1
}

/** La sección de empresas del inicio. Corre con el inicio ya abierto, sin cargarlo otra vez. */
async function empresasDelInicio(page, label) {
  const clientes = page.locator("#clientes")
  const nombres = await clientes.locator("li > span").allInnerTexts()
  check(
    (await clientes.getByRole("heading", { name: "Empresas con las que trabajé" }).count()) === 1 &&
      ["Farmacorp", "Amarket", "Dr. Osvaldo Brands", "Andes Films", "Pentágono", "tuGerente", "AQ Estudios", "Bendita S.A.", "Granja"].every(
        (nombre) => nombres.some((texto) => texto.trim() === nombre)
      ),
    "inicio: «Empresas con las que trabajé» nombra a las nueve empresas"
  )
  check((await clientes.locator("svg, img").count()) === 9, "inicio: cada cliente tiene su emblema o su logo")
  if (SHOTS) await clientes.screenshot({ path: `${SHOTS}/${label}-clientes.png` })
}

/**
 * La ficha del geomodelo dice por qué un hexágono no tiene habitantes: un caso de cada estado del
 * censo. Corre con la página ya abierta y cambia el #hex de la dirección, sin volver a cargarla.
 */
async function fichasDelCenso(page, label) {
  const geomodelo = JSON.parse(readFileSync(join(OUT, "demos", "geomodelo.json"), "utf8"))
  for (const [estado, nota] of [
    ["sin_dato", "El INE no publica este hexágono; el modelo lo toma sin habitantes."],
    ["sin_manzanos", "Sin manzanos: no vive nadie."],
    ["grupo_r7", "Población estimada a partir del grupo de hexágonos vecinos."],
  ]) {
    const hexagono = geomodelo.hexagonos.find((h) => h.cob === estado)
    await page.evaluate((id) => (window.location.hash = `hex=${id}`), hexagono?.h)
    const texto = page.getByText(nota)
    await texto.waitFor({ timeout: 5000 }).catch(() => undefined)
    check(await texto.isVisible(), `geomodelo: la ficha de un hexágono «${estado}» lo dice`)
    if (SHOTS) await page.locator("aside").first().screenshot({ path: `${SHOTS}/${label}-geomodelo-${estado}.png` })
  }
  check(
    await page.getByText("los tres mejores sitios serían los mismos").isVisible(),
    "geomodelo: el aviso dice que lo que el INE no publica no cambia los tres mejores sitios"
  )
}

/**
 * Las claves nuevas del censo: la tabla por quintil se lee de `quintiles`, la capa «Dónde falla la
 * regla» pinta `cl` con su leyenda y la conclusión de `resumen.autocorrelacion`, y la ficha de un
 * hexágono ruidoso (`r` = 1) lo marca. Corre con la página ya abierta, sin ninguna ficha elegida.
 */
/** En la captura de una sola parte de la página, la cabecera fija no tapa su borde de arriba. */
const SIN_CABECERA = "body > header.sticky { visibility: hidden !important; }"
/** Lo mismo, sin que asome nada de la cabecera (el nombre) encima de la parte capturada. */
const SIN_CABECERA_NI_NOMBRE = "body > header { opacity: 0 !important; }"

async function censoClaves(page, label) {
  const censo = demo("censo.json")
  const entero = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 0 })
  const fijo = (digitos) => new Intl.NumberFormat("es-BO", { minimumFractionDigits: digitos, maximumFractionDigits: digitos })

  // La tabla: una celda contra el JSON, redondeada como el README (100 × num / den, al entero).
  const tabla = page.getByTestId("censo-quintiles")
  const fila = censo.quintiles.filas.at(-1)
  const indicador = censo.quintiles.indicadores[0]
  const valor = fila.valores[indicador.clave]
  const esperado = `${entero.format((100 * valor.num) / valor.den)} %`
  const celda = (await tabla.locator(`[data-celda="${indicador.clave}-${fila.nse}"]`).innerText()).trim()
  check(
    celda === esperado && Math.abs((100 * valor.num) / valor.den - valor.pct) < 0.05,
    `censo: la tabla por quintil sale de «quintiles» (${indicador.nombre}, nivel ${fila.nse}: ${celda}; en el JSON, ${valor.pct})`
  )
  check(
    (await tabla.locator(`[data-celda$="-${fila.nse}"]`).count()) === censo.quintiles.indicadores.length &&
      (await tabla.locator('th[scope="row"]', { hasText: `sobre ${indicador.definicion_denominador}` }).count()) === 1 &&
      (await tabla.getByText(indicador.definicion_denominador).filter({ visible: true }).count()) > 0,
    "censo: la tabla trae todos los indicadores del JSON, cada uno con su denominador"
  )
  check(await tabla.getByText(censo.quintiles.nota).isVisible(), "censo: la tabla muestra la nota de cómo se calcula")
  if (SHOTS) await tabla.screenshot({ path: `${SHOTS}/${label}-censo-quintiles.png`, style: SIN_CABECERA })

  // La capa nueva: repinta el mapa, la leyenda trae los conteos y la conclusión, las cifras del JSON.
  const vista = page.getByTestId("censo-vista")
  const mapa = page.locator("canvas").first()
  await page.mouse.move(0, 0)
  await page.waitForTimeout(500)
  const antes = await mapa.screenshot()
  const boton = page.getByRole("button", { name: "Dónde falla la regla" })
  await boton.click()
  await page.mouse.move(0, 0)
  const leyenda = page.getByTestId("censo-leyenda-lisa")
  await leyenda.waitFor({ timeout: 5000 }).catch(() => undefined)
  await page.waitForTimeout(1000)
  const despues = await mapa.screenshot()
  check(
    (await boton.getAttribute("aria-pressed")) === "true" && !antes.equals(despues),
    "censo: la capa «Dónde falla la regla» repinta el mapa"
  )
  const a = censo.resumen.autocorrelacion
  const textoLeyenda = (await leyenda.innerText().catch(() => "")).replace(/\s+/g, " ")
  check(
    [
      `Le sobra gente (${entero.format(a.clusteres.AA.hexagonos)})`,
      `Le falta gente (${entero.format(a.clusteres.BB.hexagonos)})`,
      `No significativo (${entero.format(a.no_significativos)})`,
      `Fuera del análisis (${entero.format(censo.hexagonos.filter((h) => h.cl === null).length)})`,
    ].every((texto) => textoLeyenda.includes(texto)),
    `censo: la leyenda de la capa nueva cuenta los hexágonos de cada clúster (${textoLeyenda.slice(0, 80)}…)`
  )
  const conclusion = (await page.getByTestId("censo-lisa-conclusion").innerText().catch(() => "")).replace(/\s+/g, " ")
  check(
    [
      `= ${fijo(2).format(a.moran_i)}`,
      `p = ${fijo(3).format(a.p)}`,
      `${fijo(1).format(a.clusteres.BB.distancia_mediana_km)} km`,
      `${fijo(1).format(a.clusteres.AA.distancia_mediana_km)} km`,
    ].every((texto) => conclusion.includes(texto)),
    "censo: la conclusión de la capa nueva trae el I de Moran, su p y las distancias del JSON"
  )
  if (SHOTS) await vista.screenshot({ path: `${SHOTS}/${label}-censo-lisa.png`, style: SIN_CABECERA })

  // La ficha de un hexágono ruidoso: el menos poblado, al que se llega dando la vuelta a la lista.
  const orden = censo.hexagonos.filter((h) => h.pob !== null && h.pob > 0).sort((x, y) => (y.pob ?? 0) - (x.pob ?? 0))
  const ultimo = orden.at(-1)
  const atras = page.getByRole("button", { name: "← Más poblado" })
  await atras.click()
  await atras.click()
  await page.mouse.move(0, 0)
  const marca = page.getByTestId("censo-ruidoso")
  await marca.waitFor({ timeout: 5000 }).catch(() => undefined)
  const textoMarca = (await marca.innerText().catch(() => "")).replace(/\s+/g, " ")
  check(
    ultimo?.r === 1 &&
      textoMarca.includes("Dato ruidoso") &&
      textoMarca.includes(`más de ${entero.format(censo.resumen.ruido.umbral_pp)} puntos`),
    `censo: la ficha de un hexágono ruidoso lo marca y dice qué significa (${ultimo?.h3})`
  )
  const ficha = (await vista.locator("aside").innerText()).replace(/\s+/g, " ")
  check(
    Boolean(ultimo?.ic) &&
      ficha.includes(`${entero.format(ultimo.ic[0])}–${entero.format(ultimo.ic[1])}`) &&
      (ultimo.f !== "g" || ficha.includes("es el del grupo")),
    `censo: la ficha muestra el intervalo de cada indicador${ultimo?.f === "g" ? " y dice que es el del grupo" : ""}`
  )
  if (SHOTS) await vista.locator("aside").screenshot({ path: `${SHOTS}/${label}-censo-ruidoso.png`, style: SIN_CABECERA })
}

/**
 * El Atlas del Suelo: el aviso de datos de ejemplo, la mezcla que cambia los comparables y la ficha
 * para comité con su vista de impresión (A4 vertical, una página). Corre con la página ya abierta.
 */
async function atlasDelSuelo(page, label) {
  const atlas = demo("atlas.json")
  if (atlas.ejemplo) {
    check(
      await page.getByText("Datos de ejemplo: la versión con datos reales se publica cuando los portales confirmen el uso.").first().isVisible(),
      "atlas: el aviso de datos de ejemplo está a la vista"
    )
  }
  const linea = page.locator('svg[data-grafica="atlas-linea-tiempo"]')
  await linea.waitFor({ timeout: 10000 }).catch(() => undefined)
  check(await linea.isVisible(), "atlas: dibuja la línea de tiempo de las entregas")
  const comparables = page.getByTestId("atlas-comparables")
  const antes = await comparables.innerText()
  await page.getByLabel("Monoambiente", { exact: true }).fill("0")
  await page.getByLabel("3 dormitorios", { exact: true }).fill("40")
  const despues = await comparables.innerText()
  // La segunda cifra: cuántos departamentos son comparables.
  const cifra = (texto) => texto.split(NL).filter(Boolean)[2]
  check(antes !== despues, `atlas: cambiar la mezcla cambia los comparables (${cifra(antes)} → ${cifra(despues)})`)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-atlas-mezcla.png`, fullPage: true })
  await atlasCobertura(page, label, atlas)
  await page.getByRole("button", { name: "Ficha para comité" }).click()
  const ficha = page.getByTestId("atlas-ficha")
  await ficha.waitFor({ timeout: 5000 }).catch(() => undefined)
  check(await ficha.getByText("Evidencia pendiente").isVisible(), "atlas: la ficha para comité se abre y tiene «Evidencia pendiente»")
  check(await ficha.getByText("Ventas confirmadas", { exact: true }).isVisible(), "atlas: la ficha separa las ventas confirmadas")
  if (atlas.cobertura) {
    const enFicha = (await ficha.getByTestId("atlas-ficha-cobertura").innerText().catch(() => "")).replace(/\s+/g, " ")
    check(
      atlas.cobertura.comparaciones.every((c) => enFicha.includes(c.orden)) && enFicha.toLowerCase().includes("no porcentaje de mercado"),
      `atlas: la ficha trae la cobertura con su orden de magnitud (${atlas.cobertura.comparaciones.map((c) => c.orden).join(", ")})`
    )
  }
  if (atlas.calidad.duplicados_entre_portales !== undefined) {
    const pie = (await ficha.locator("footer").innerText()).replace(/\s+/g, " ")
    check(
      pie.includes("se cuenta una vez") && pie.includes(`descontadas: ${atlas.calidad.duplicados_entre_portales}`),
      "atlas: el pie de la ficha nombra la regla de los repetidos entre portales con su conteo"
    )
  }
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-atlas-ficha.png` })
  if (SHOTS && atlas.cobertura) await ficha.getByTestId("atlas-ficha-cobertura").screenshot({ path: `${SHOTS}/${label}-atlas-ficha-cobertura.png` })
  if (label === "escritorio") {
    await page.emulateMedia({ media: "print" })
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, path: SHOTS ? `${SHOTS}/impresion-atlas-ficha.pdf` : undefined })
    const paginas = Number(pdf.toString("latin1").match(/\/Count\s+(\d+)/)?.[1] ?? 0)
    check(paginas === 1, `atlas: la ficha se imprime en una sola hoja A4 (${paginas})`)
    if (SHOTS) {
      await page.setViewportSize({ width: 794, height: 1123 })
      await page.screenshot({ path: `${SHOTS}/impresion-atlas-ficha.png`, fullPage: true })
      await page.setViewportSize({ width: 1440, height: 900 })
    }
    await page.emulateMedia({ media: "screen" })
  }
  await page.keyboard.press("Escape")
  check((await page.getByTestId("atlas-ficha").count()) === 0, "atlas: Escape cierra la ficha")
}

/**
 * La cobertura del Atlas en la parte de mercado (cada razón con su etiqueta, su estado y su fuente, y
 * que no es un porcentaje) y el portal de los comparables. Corre con la página del Atlas abierta.
 */
async function atlasCobertura(page, label, atlas) {
  const bloque = page.getByTestId("atlas-cobertura")
  await bloque.scrollIntoViewIfNeeded().catch(() => undefined)
  const texto = (await bloque.innerText().catch(() => "")).replace(/\s+/g, " ")
  if (atlas.cobertura) {
    const cifras = new Map(atlas.cobertura.cifras.map((c) => [c.clave, c]))
    let bien = 0
    for (const c of atlas.cobertura.comparaciones) {
      const item = (await bloque.locator(`[data-cifra="${c.cifra}"]`).innerText().catch(() => "")).replace(/\s+/g, " ")
      const cifra = cifras.get(c.cifra)
      const estado = c.estado === "verificado" ? "verificado" : "por verificar"
      if (item.includes(c.orden) && item.includes(estado) && item.includes(cifra.fuente) && item.includes(`Período ${cifra.periodo}`)) bien += 1
    }
    check(
      atlas.cobertura.comparaciones.length > 0 && bien === atlas.cobertura.comparaciones.length,
      `atlas: la cobertura muestra cada razón con su etiqueta, estado, fuente y año (${bien} de ${atlas.cobertura.comparaciones.length})`
    )
    check(
      texto.toLowerCase().includes("orden de magnitud, no porcentaje") && texto.includes(atlas.cobertura.aviso.replace(/\s+/g, " ")),
      "atlas: la cobertura dice que es un orden de magnitud y no un porcentaje de mercado"
    )
    if (SHOTS) await bloque.screenshot({ path: `${SHOTS}/${label}-atlas-cobertura.png`, style: SIN_CABECERA_NI_NOMBRE })
  } else {
    check(texto.toLowerCase().includes("sin dato"), "atlas: sin «cobertura» en el JSON, la página dice «sin dato»")
  }
  const portal = (await page.getByTestId("atlas-por-portal").innerText().catch(() => "")).replace(/\s+/g, " ")
  check(portal.startsWith("Por portal:") && portal.includes("se cuenta una vez"), `atlas: los comparables dicen de qué portal son (${portal.slice(0, 60)}…)`)
  if (atlas.calidad.duplicados_entre_portales !== undefined) {
    const fuentes = await page.getByTestId("atlas-fuentes").innerText().catch(() => "")
    check(
      fuentes.includes(`descontadas: ${atlas.calidad.duplicados_entre_portales}`) && atlas.aviso.includes("RE/MAX"),
      "atlas: el pie de fuentes trae las dos fuentes y el conteo de repetidos entre portales"
    )
  }
}

/**
 * Con otro `atlas.json` servido en su lugar: (1) uno sin las claves nuevas (cobertura, portal,
 * conteos de repetidos), como los anteriores, no rompe la página ni la ficha; (2) uno con el portal de
 * cada unidad muestra «C21» y «RE/MAX» en texto y filtra los comparables por portal.
 */
async function atlasOtrosJson(page, errors) {
  const original = demo("atlas.json")
  const servir = (datos) => page.route("**/demos/atlas.json", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(datos) }))

  const viejo = structuredClone(original)
  delete viejo.cobertura
  delete viejo.calidad.duplicados_entre_portales
  delete viejo.calidad.no_disponibles_excluidas
  for (const u of viejo.unidades) delete u.f
  await servir(viejo)
  errors.length = 0
  await ir(page, `${BASE}/proyectos/atlas/`)
  await page.getByTestId("atlas-comparables").waitFor({ timeout: 10000 }).catch(() => undefined)
  check(
    (await page.getByTestId("atlas-comparables").isVisible()) && (await page.getByTestId("atlas-cobertura").innerText()).toLowerCase().includes("sin dato"),
    "atlas: un JSON sin las claves nuevas carga y la cobertura dice «sin dato»"
  )
  await page.getByRole("button", { name: "Ficha para comité" }).click()
  const ficha = page.getByTestId("atlas-ficha-cobertura")
  await ficha.waitFor({ timeout: 5000 }).catch(() => undefined)
  check((await ficha.innerText().catch(() => "")).toLowerCase().includes("sin dato"), "atlas: sin las claves nuevas, la ficha se abre y su cobertura dice «Sin dato»")
  await page.keyboard.press("Escape")
  check(errors.length === 0, `atlas: sin las claves nuevas, sin errores${errors.length ? ` (${errors[0].slice(0, 120)})` : ""}`)
  await page.unroute("**/demos/atlas.json")

  const conPortal = structuredClone(original)
  conPortal.unidades.forEach((u, i) => (u.f = i % 3 === 0 ? "remax" : "c21"))
  await servir(conPortal)
  errors.length = 0
  await ir(page, `${BASE}/proyectos/atlas/`)
  const comparables = page.getByTestId("atlas-comparables")
  await comparables.waitFor({ timeout: 10000 }).catch(() => undefined)
  const linea = () => page.getByTestId("atlas-por-portal").innerText().then((t) => t.replace(/\s+/g, " ")).catch(() => "")
  const todos = await linea()
  check(/C21 \d/.test(todos) && /RE\/MAX \d/.test(todos), `atlas: con portal en el JSON, los comparables cuentan C21 y RE/MAX (${todos.slice(0, 60)}…)`)
  const unidades = page.getByTestId("atlas-unidades")
  await unidades.locator("summary").click()
  check(
    (await unidades.locator('[data-portal="remax"]').first().innerText()) === "RE/MAX" &&
      (await unidades.locator('[data-portal="c21"]').first().innerText()) === "C21",
    "atlas: la lista de comparables rotula el portal de cada unidad en texto («C21», «RE/MAX»)"
  )
  if (SHOTS) await comparables.screenshot({ path: `${SHOTS}/escritorio-atlas-portales.png`, style: SIN_CABECERA_NI_NOMBRE })
  const antes = await comparables.innerText()
  await page.getByRole("group", { name: "Portal de los comparables" }).getByRole("button", { name: "RE/MAX" }).click()
  const solo = await linea()
  check(
    (await comparables.innerText()) !== antes && /RE\/MAX \d/.test(solo) && !/C21 \d/.test(solo),
    `atlas: el filtro por portal deja solo los comparables de RE/MAX (${solo.slice(0, 60)}…)`
  )
  await page.getByRole("button", { name: "Ficha para comité" }).click()
  const ficha2 = page.getByTestId("atlas-ficha")
  await ficha2.waitFor({ timeout: 5000 }).catch(() => undefined)
  check(await ficha2.getByText("solo los avisos de RE/MAX").isVisible(), "atlas: la ficha dice que el caso filtra por portal")
  await page.keyboard.press("Escape")
  check(errors.length === 0, `atlas: con portal en el JSON, sin errores${errors.length ? ` (${errors[0].slice(0, 120)})` : ""}`)
  await page.unroute("**/demos/atlas.json")
}

/**
 * El héroe del inicio: en escritorio, el mapa con su recorte de datos; en el celular, el SVG en línea
 * generado en el build, sin deck.gl ni los JSON. Corre con el inicio ya abierto.
 */
async function heroeDelInicio(page, label, pedidos) {
  if (label === "celular") {
    const fondo = page.locator('[data-testid="heroe"] [data-heroe-fondo] svg')
    const caja = await fondo.boundingBox().catch(() => null)
    check(
      Boolean(caja && caja.width >= 380 && caja.height > 300) && (await fondo.locator("path").count()) > 100,
      `inicio (celular): el fondo del héroe es el SVG en línea del build (${caja ? `${Math.round(caja.width)}×${Math.round(caja.height)}` : "nada"})`
    )
    check(
      (await page.locator('[data-testid="heroe"] [data-heroe-fondo]').getAttribute("aria-hidden")) === "true",
      "inicio (celular): el fondo es decorativo para lectores de pantalla"
    )
    const pesados = pedidos.filter((url) => /\/demos\/|\/portada\//.test(url))
    check(
      (await page.locator('[data-testid="heroe"] canvas').count()) === 0 && pesados.length === 0,
      `inicio (celular): no baja el mapa ni sus datos${pesados.length ? ` (${pesados[0]})` : ""}`
    )
  } else {
    const mapa = page.locator('[data-testid="heroe-mapa"]')
    check(
      (await mapa.locator("canvas").count()) === 1 && (await mapa.getAttribute("data-girando")) === "0",
      "inicio (escritorio): el mapa del héroe dibuja y, con menos movimiento, no gira"
    )
    check(
      pedidos.some((url) => url.endsWith("/portada/heroe.json")) && !pedidos.some((url) => url.includes("/demos/")),
      "inicio (escritorio): baja el recorte del héroe, no los JSON completos"
    )
    check(
      !(await page.locator('[data-testid="heroe"] [data-heroe-fondo]').isVisible()),
      "inicio (escritorio): el fondo fijo del celular no se pinta"
    )
  }
}

/**
 * El panel de lote del Atlas: se abre con el teclado desde la lista, muestra las reglas «por verificar»,
 * la capacidad del JSON, el precio máximo precalculado y, si se cambia el lote, pide `atlas lote` en vez
 * de estimarlo. La hoja del lote se imprime en una sola A4. Corre con la página ya abierta.
 */
async function atlasLote(page, label) {
  const atlas = demo("atlas.json")
  const lote = atlas.lotes_ejemplo?.[0]
  if (!lote) return check(false, "atlas: el JSON no trae lotes de ejemplo")
  const entero = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 0 })
  const lista = page.locator("#atlas-lote-elegir")
  await lista.scrollIntoViewIfNeeded()
  await lista.focus()
  await page.keyboard.press("ArrowDown")
  const panel = page.getByTestId("atlas-lote-panel")
  await panel.waitFor({ timeout: 5000 }).catch(() => undefined)
  check(
    (await panel.isVisible()) && (await lista.inputValue()) === lote.id,
    `atlas: el panel del lote se abre con el teclado desde la lista (${await lista.inputValue()})`
  )

  const zona = atlas.normativa.find((z) => z.zona === lote.zona)
  const porVerificar = zona.reglas.filter((r) => r.estado === "por_verificar")
  const caja = page.getByTestId("atlas-lote-por-verificar")
  let visibles = 0
  for (const r of porVerificar) if (await caja.getByText(r.nombre, { exact: true }).first().isVisible().catch(() => false)) visibles += 1
  check(
    porVerificar.length > 0 && visibles === porVerificar.length,
    `atlas: las reglas «por verificar» de la zona están a la vista (${visibles} de ${porVerificar.length})`
  )

  // Sin cambios, la capacidad es la del JSON y el precio máximo, el precalculado.
  const config = lote.configuraciones.find((c) => c.nombre.startsWith("Mixta")) ?? lote.configuraciones[0]
  const capacidad = page.getByTestId("atlas-lote-capacidad")
  const textoCapacidad = (await capacidad.innerText()).replace(/\s+/g, " ")
  check(
    [config.capacidad.huella_m2, config.capacidad.m2_construidos, config.capacidad.m2_vendibles_usados].every((v) =>
      textoCapacidad.includes(`${entero.format(Math.round(v))} m²`)
    ) && textoCapacidad.includes(`${config.capacidad.pisos} pisos`),
    `atlas: la capacidad en la página es la del JSON (${config.nombre}: ${config.capacidad.pisos} pisos)`
  )
  const precio = page.getByTestId("atlas-lote-precio")
  const esperado = config.precio_maximo === null ? "no hay precio máximo" : `USD ${entero.format(Math.round(config.precio_maximo))}`
  check((await precio.innerText()).includes(esperado), `atlas: el precio máximo es el precalculado del JSON (${esperado})`)
  if (SHOTS) await panel.screenshot({ path: `${SHOTS}/${label}-atlas-lote.png`, style: SIN_CABECERA })

  // Con el lote cambiado, la capacidad se recalcula y el precio pide `atlas lote`.
  await page.getByLabel("Superficie (m²)").fill(String(lote.lote.superficie + 300))
  const recalculada = (await capacidad.innerText()).replace(/\s+/g, " ")
  const textoPrecio = await precio.innerText()
  check(recalculada !== textoCapacidad, "atlas: cambiar la superficie recalcula la capacidad en el navegador")
  check(
    textoPrecio.includes("atlas lote --zona") && !textoPrecio.includes(esperado),
    "atlas: con el lote cambiado, el precio máximo pide «recalcular con atlas lote» y no se estima"
  )
  if (SHOTS) await panel.screenshot({ path: `${SHOTS}/${label}-atlas-lote-cambiado.png`, style: SIN_CABECERA })
  await page.getByRole("button", { name: "Volver al lote de ejemplo" }).click()
  check((await precio.innerText()).includes(esperado), "atlas: «Volver al lote de ejemplo» trae de vuelta el precio precalculado")

  await page.getByRole("button", { name: "Hoja del lote para imprimir" }).click()
  const hoja = page.getByTestId("atlas-hoja-lote")
  await hoja.waitFor({ timeout: 5000 }).catch(() => undefined)
  check(
    await hoja.getByText("No reemplaza una consulta al municipio ni un estudio de suelo").first().isVisible(),
    "atlas: la hoja del lote se abre con el aviso"
  )
  if (label === "escritorio") {
    await page.emulateMedia({ media: "print" })
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, path: SHOTS ? `${SHOTS}/impresion-atlas-lote.pdf` : undefined })
    const paginas = Number(pdf.toString("latin1").match(/\/Count\s+(\d+)/)?.[1] ?? 0)
    check(paginas === 1, `atlas: la hoja del lote se imprime en una sola hoja A4 (${paginas})`)
    if (SHOTS) {
      await page.setViewportSize({ width: 794, height: 1123 })
      await page.screenshot({ path: `${SHOTS}/impresion-atlas-lote.png`, fullPage: true })
      await page.setViewportSize({ width: 1440, height: 900 })
    }
    await page.emulateMedia({ media: "screen" })
  } else if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/${label}-atlas-hoja-lote.png` })
  }
  await page.keyboard.press("Escape")
  check((await page.getByTestId("atlas-hoja-lote").count()) === 0, "atlas: Escape cierra la hoja del lote")
}

for (const [label, width, height] of [["escritorio", 1440, 900], ["celular", 390, 844]]) {
  // Con «menos movimiento», el mapa del inicio no gira solo. La prueba dibuja sin placa de video, y
  // con el mapa girando la página dejaba de responder después de una captura: la navegación siguiente
  // no llegaba a empezar.
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", (error) => errors.push(String(error)))
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  const pedidos = []
  page.on("request", (pedido) => pedidos.push(pedido.url()))
  console.log(label)
  for (const [path, heading, paginaDibuja] of PAGES) {
    pedidos.length = 0
    // En el celular, la portada no dibuja el mapa: muestra su SVG fijo.
    const drawn = path === "/" && label === "celular" ? "[data-heroe-fondo] svg" : paginaDibuja
    await ir(page, `${BASE}${path}`)
    const title = await page.getByRole("heading", { level: 1 }).first().innerText()
    check(title.includes(heading), `${path}: título «${heading}»`)
    if (drawn) {
      await page.waitForSelector(drawn, { timeout: 15000 }).catch(() => undefined)
      check((await page.locator(drawn).count()) > 0, `${path}: dibuja ${drawn}`)
    }
    for (const id of GRAFICAS[path] ?? []) {
      const grafica = page.getByTestId(id).locator(DIBUJO).first()
      await grafica.waitFor({ timeout: 10000 }).catch(() => undefined)
      const caja = await grafica.boundingBox().catch(() => null)
      check(Boolean(caja && caja.width > 100 && caja.height > 100), `${path}: la gráfica «${id}» dibuja (${caja ? `${Math.round(caja.width)}×${Math.round(caja.height)}` : "nada"})`)
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check(overflow <= 0, `${path}: sin desborde horizontal`)
    check(errors.length === 0, `${path}: sin errores${errors.length ? ` (${errors[0].slice(0, 120)})` : ""}`)
    errors.length = 0
    if (SHOTS) {
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${SHOTS}/${label}${path.replaceAll("/", "-") || "-inicio"}.png`, fullPage: true })
      for (const id of GRAFICAS[path] ?? []) {
        await page.getByTestId(id).screenshot({ path: `${SHOTS}/${label}-grafica-${id}.png` }).catch(() => undefined)
      }
    }
    if (path === "/") await heroeDelInicio(page, label, pedidos)
    if (path === "/") await empresasDelInicio(page, label)
    if (path === "/proyectos/geomodelo/" && existsSync(join(OUT, "demos", "geomodelo.json"))) await fichasDelCenso(page, label)
    if (path === "/proyectos/atlas/") await atlasDelSuelo(page, label)
    if (path === "/proyectos/atlas/") await atlasLote(page, label)
    if (path === "/proyectos/censo/") await censoClaves(page, label)
  }
  if (label === "escritorio") {
    await ir(page, `${BASE}/proyectos/geomodelo/`)
    check(await page.getByText("Compara los tres mejores sitios").isVisible(), "geomodelo: compara los tres mejores sitios")
    await page.getByRole("button", { name: /^Sitio 1/ }).click()
    check(await page.getByText("Si abres aquí").isVisible(), "geomodelo: «ver en el mapa» abre la ficha del sitio")
    check(await page.getByText("Margen que deja").first().isVisible(), "geomodelo: la ficha muestra el margen")
    await page.getByRole("tab", { name: "Alquiler de todos los locales" }).click()
    await page.getByRole("button", { name: "+30 %" }).click()
    check(await page.getByText(/^Gana el sitio \d/).isVisible(), "geomodelo: la sensibilidad dice quién gana con +30 % de alquiler")
    check(await page.getByText("Contra la regla de siempre").isVisible(), "geomodelo: compara con la regla simple")
    check(await page.getByText("Cuánto creerle a la venta").isVisible(), "geomodelo: muestra el error del modelo de ventas")
    {
      // Arriba, lo que dice el README: el sitio 1 contra la verdad de la simulación y la recomendación.
      const { verdad } = demo("geomodelo.json")
      const arriba = page.getByTestId("geomodelo-verdad")
      check(
        (await arriba.getByText(verdad.recomendacion).isVisible()) && (await arriba.getByText(verdad.aviso).isVisible()),
        "geomodelo: arriba dice la recomendación contra la verdad de la simulación, con su aviso"
      )
      check(await page.getByText(verdad.dato_campo).isVisible(), "geomodelo: el dato de campo se compara con el error donde no hay tiendas")
      const sitio = page.getByTestId("geomodelo-sitio")
      const primero = await sitio.innerText()
      await page.getByRole("button", { name: `Elegir el sitio ${verdad.oraculo.puesto_ranking}:` }).click()
      const mejor = await sitio.innerText()
      check(
        primero.startsWith("Sitio 1") && mejor.includes("Es el mejor de verdad"),
        `geomodelo: elegir el sitio ${verdad.oraculo.puesto_ranking} en la gráfica lo muestra como el mejor de verdad`
      )
    }
    await ir(page, `${BASE}/proyectos/geomodelo/`)
    check(await page.getByText("según el Censo 2024").first().isVisible(), "geomodelo: dice que la población es la del censo")
    await ir(page, `${BASE}/proyectos/censo/`)
    check(await page.getByText("Fuente: INE, Censo de Población y Vivienda 2024").isVisible(), "censo: la fuente está a la vista")
    check(await page.getByText("¿Cuánto se equivoca cada regla sin el censo?").isVisible(), "censo: compara las reglas de reparto")
    const fino = await page.getByText(/· acierta \d+ de 20/).first().locator("..").innerText()
    await page.getByRole("button", { name: "36 km²" }).click()
    const grueso = await page.getByText(/· acierta \d+ de 20/).first().locator("..").innerText()
    check(fino !== grueso, `censo: el error de las reglas cambia con el tamaño del hexágono (${fino} → ${grueso})`)
    await page.getByRole("button", { name: "Nivel socioeconómico" }).click()
    check(await page.getByText("Quintil", { exact: true }).isVisible(), "censo: la leyenda cambia con la capa")
    check(await page.getByText("Quién vive en cada nivel").isVisible(), "censo: muestra la tabla por nivel socioeconómico")
    const mapa = await page.locator("canvas").first().boundingBox()
    await page.mouse.click(mapa.x + mapa.width / 2, mapa.y + mapa.height / 2)
    // El mapa responde un instante después del toque: espera a distinguirlo de un doble toque.
    const ficha = page.getByText("Con educación superior")
    await ficha.waitFor({ timeout: 5000 }).catch(() => undefined)
    check(await ficha.isVisible(), "censo: tocar un hexágono abre su ficha")
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-censo-nse.png`, fullPage: true })
    // La ficha de un hexágono, solo con teclado: sin puntero sobre el mapa, Tab hasta la lista y flechas.
    await page.mouse.move(0, 0)
    await ir(page, `${BASE}/proyectos/censo/`)
    await page.locator("canvas").first().waitFor({ timeout: 15000 }).catch(() => undefined)
    check((await page.getByText("Con educación superior").count()) === 0, "censo: al cargar no hay ninguna ficha abierta")
    let enLista = false
    for (let i = 0; i < 60 && !enLista; i += 1) {
      await page.keyboard.press("Tab")
      enLista = await page.evaluate(() => document.activeElement?.id === "censo-hexagono")
    }
    check(enLista, "censo: se llega a la lista de hexágonos con Tab")
    await page.keyboard.press("ArrowDown")
    const fichaTeclado = page.getByText("Con educación superior")
    await fichaTeclado.waitFor({ timeout: 5000 }).catch(() => undefined)
    check(await fichaTeclado.isVisible(), "censo: la lista abre la ficha de un hexágono solo con teclado")
    check(await page.getByText(/^N\.º 1 de [0-9.]+$/).isVisible(), "censo: el primero de la lista es el más poblado")
    await page.keyboard.press("Tab")
    await page.keyboard.press("Tab")
    await page.keyboard.press("Enter")
    check(await page.getByText(/^N\.º 2 de [0-9.]+$/).isVisible(), "censo: «Menos poblado» pasa al siguiente con Enter")
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-censo-teclado.png`, fullPage: true })
    await ir(page, `${BASE}/proyectos/acopio/`)
    check(await page.getByText("¿Qué contrato antes de la cosecha?").isVisible(), "acopio: dice qué contratar antes de la cosecha")
    await page.getByRole("button", { name: "Habitual" }).click()
    check(await page.getByText("Todo a la planta propia, sin contratar nada").isVisible(), "acopio: cambia al plan habitual")
    {
      // La decisión publicada es la revisada hora por hora (12 turnos), no el programa semanal (9).
      const agro = demo("agro.json")
      const turnos = agro.decision_revisada.turnos_total
      const semanal = agro.red.decision.turnos_total
      check(turnos === 12 && semanal === 9, `acopio: el JSON recomienda ${turnos} turnos; el programa semanal pedía ${semanal}`)
      const decision = page.getByTestId("acopio-decision")
      check(await decision.getByText(`${turnos} turnos`, { exact: true }).isVisible(), `acopio: la cifra de la decisión dice ${turnos} turnos`)
      check(
        (await page.getByText(`${semanal} turnos`, { exact: true }).filter({ visible: true }).count()) === 0 && (await page.getByText("es lo que conviene reservar").count()) === 0,
        `acopio: ${semanal} turnos no aparece como la recomendación`
      )
      check(
        await decision.getByText(`los ${turnos} turnos dejan de ganarle a los ${semanal}`).isVisible(),
        "acopio: dice con qué paciencia en la fila los turnos recomendados dejan de ganar"
      )
      const regla = page.getByTestId("acopio-regla")
      const antes = await regla.innerText()
      await page.getByRole("button", { name: /programa semanal\)$/ }).click()
      const despues = await regla.innerText()
      check(
        antes.startsWith(`${turnos} turnos`) && despues.startsWith(`${semanal} turnos`),
        `acopio: elegir la cola del programa semanal cambia la regla mostrada (${antes.split(" con ")[0]} → ${despues.split(" con ")[0]})`
      )
    }
    await ir(page, `${BASE}/proyectos/inmobiliario/`)
    const maximo = await page.getByText(/^USD [0-9.]+$/).first().innerText()
    await page.getByLabel("Costo de obra").fill("600")
    const caro = await page.getByText(/^USD [0-9.]+$/).first().innerText()
    check(maximo !== caro, `inmobiliario: el precio máximo cambia con el costo de obra (${maximo} → ${caro})`)
    check(await page.getByText("¿Qué haría rechazar el proyecto?").isVisible(), "inmobiliario: dice qué haría rechazar el proyecto")
    {
      // El veredicto en tres escalones y la probabilidad según lo que se pague por el lote.
      const { veredicto } = demo("inmobiliario.json")
      const pedido = veredicto.escalones.find((e) => e.clave === "pedido")
      check(
        await page.getByTestId("inmobiliario-veredicto").getByText(/conviene en el caso base, no con 80 % de confianza/).isVisible(),
        "inmobiliario: el veredicto dice que conviene en el caso base, no con 80 % de confianza"
      )
      const prob = page.getByTestId("inmobiliario-probabilidad")
      const alPedido = await prob.innerText()
      check(alPedido === `${Math.round(pedido.prob * 100)} %`, `inmobiliario: al precio pedido, ${alPedido} de llegar a la tasa exigida`)
      await page.getByRole("slider", { name: "Precio del lote" }).fill("900000")
      const caro = await prob.innerText()
      check(caro !== alPedido, `inmobiliario: mover el precio del lote cambia la probabilidad (${alPedido} → ${caro})`)
      await page.getByRole("button", { name: "Rangos asimétricos" }).click()
      const asimetrica = await prob.innerText()
      check(asimetrica !== caro, `inmobiliario: la variante asimétrica cambia la probabilidad (${caro} → ${asimetrica})`)
      if (SHOTS) await page.getByTestId("inmobiliario-riesgo").screenshot({ path: `${SHOTS}/escritorio-inmobiliario-riesgo.png` })
    }
    await ir(page, `${BASE}/proyectos/obra/`)
    check(await page.getByText("Las 30 partidas en el tiempo").isVisible(), "obra: dibuja las partidas en el tiempo")
    await page.getByRole("button", { name: /^No hacer nada/ }).click()
    check(await page.getByText(/^No hacer nada: termina la semana \d+/).isVisible(), "obra: muestra la decisión elegida")
    {
      // El ahorro que se muestra primero es el simulado; el del Monte Carlo, como lo que prometía.
      const { titular } = demo("obra.json")
      const bs = (v) => `Bs ${new Intl.NumberFormat("es-BO", { maximumFractionDigits: 0 }).format(v)}`
      const cabecera = page.getByTestId("obra-titular")
      const primera = await cabecera.locator("p.font-mono").first().innerText()
      check(primera === bs(titular.ahorro_simulado), `obra: la primera cifra es el ahorro simulado (${primera})`)
      check(
        await cabecera.getByText(`${bs(titular.ahorro_montecarlo)}`, { exact: true }).isVisible() &&
          (await cabecera.getByText("es lo que prometía el Monte Carlo").isVisible()),
        `obra: ${bs(titular.ahorro_montecarlo)} aparece como lo que prometía el Monte Carlo`
      )
      const punto = page.getByTestId("obra-frontera-punto")
      const recomendado = await punto.innerText()
      await page.getByRole("slider", { name: "Punto de la frontera" }).fill("0")
      const nada = await punto.innerText()
      check(
        recomendado.includes("Es la recomendada") && nada !== recomendado,
        `obra: recorrer la frontera cambia el punto mostrado (${recomendado.split(":")[0]} → ${nada.split(":")[0]})`
      )
    }
    await ir(page, `${BASE}/proyectos/ruteo/`)
    {
      // El plan que se muestra es el recomendado (30 min de holgura); el sin holgura es el paso anterior.
      const { recomendado: rec } = demo("ruteo.json")
      const dos = (v) => v.toFixed(2).replace(".", ",")
      check(
        (await page.getByRole("button", { name: "Recomendado", exact: true }).getAttribute("aria-pressed")) === "true" &&
          (await page.getByText(`Plan recomendado: optimizado con ${rec.holgura_min} minutos de holgura`).isVisible()),
        "ruteo: al cargar, el mapa muestra el plan recomendado"
      )
      const cifras = await page.getByTestId("ruteo-cifras").innerText()
      check(
        cifras.includes(`− Bs ${rec.ahorro.costo_bs}`) && cifras.includes(dos(rec.tardias_media)) && cifras.includes(dos(rec.sin_holgura.tardias_media)),
        `ruteo: las cifras son las del recomendado (− Bs ${rec.ahorro.costo_bs} por día; ${dos(rec.tardias_media)} contra ${dos(rec.sin_holgura.tardias_media)} tarde por día)`
      )
      check(await page.getByText("Un optimizador reparte los clientes").isVisible(), "ruteo: explica el plan recomendado")
      await page.getByRole("button", { name: "Sin holgura", exact: true }).click()
      check(await page.getByText("Sin holgura: el paso anterior").isVisible(), "ruteo: el plan sin holgura aparece como el paso anterior")
      const dato = page.getByTestId("ruteo-holgura-dato")
      const conHolgura = (await dato.innerText()).split(NL)[0]
      await page.getByRole("button", { name: /^0 min/ }).click()
      const sinHolgura = (await dato.innerText()).split(NL)[0]
      check(
        conHolgura === dos(rec.tardias_media) && sinHolgura === dos(rec.sin_holgura.tardias_media),
        `ruteo: el selector de holgura cambia las entregas tarde (${conHolgura} → ${sinHolgura})`
      )
    }
    check(await page.getByText("¿Y el día que llegan más pedidos?").isVisible(), "ruteo: compara tres días de reparto")
    await page.getByRole("button", { name: "Con una sola vuelta" }).click()
    check(await page.getByText(/Faltan \d+ cajas de lugar/).isVisible(), "ruteo: el día sin solución dice cuántas cajas faltan")
    check(await page.getByText("Qué hacer el día que no alcanza").isVisible(), "ruteo: muestra las salidas que lo recuperan")
    await ir(page, `${BASE}/proyectos/operacion-minera/`)
    const before = await page.getByText(/^USD [0-9,]+ M$/).last().innerText()
    await page.locator('input[type="range"]').first().fill("9")
    const after = await page.getByText(/^USD [0-9,]+ M$/).last().innerText()
    check(before !== after, `simulador: el margen cambia al mover el diésel (${before} → ${after})`)
    await ir(page, `${BASE}/proyectos/obra/`)
    const ogImagen = await page.locator('meta[property="og:image"]').getAttribute("content")
    const ogTitulo = await page.locator('meta[property="og:title"]').getAttribute("content")
    check(Boolean(ogImagen?.startsWith("http") && ogImagen.includes("/og.png")), `al compartir: og:image absoluta (${ogImagen})`)
    check(Boolean(ogTitulo?.includes("Control de una obra")), `al compartir: cada página con su título (${ogTitulo})`)
    const imagen = await page.request.get(`${BASE}/og.png`)
    check(imagen.status() === 200, "al compartir: la imagen existe")
    const sitemap = await page.request.get(`${BASE}/sitemap.xml`)
    check(
      sitemap.status() === 200 && (await sitemap.text()).includes("/proyectos/obra/"),
      "sitemap.xml lista las páginas de los proyectos"
    )
    const robots = await page.request.get(`${BASE}/robots.txt`)
    check(robots.status() === 200 && (await robots.text()).includes("sitemap.xml"), "robots.txt apunta al sitemap")
    await atlasOtrosJson(page, errors)
    await page.route("**/demos/obra.json", (route) => route.fulfill({ status: 404, body: "" }))
    await ir(page, `${BASE}/proyectos/obra/`)
    check(
      await page.getByText("No se pudieron cargar los datos").isVisible(),
      "si un JSON no llega, la página lo dice en vez de quedar cargando"
    )
    await page.unroute("**/demos/obra.json")
    const missing = await page.goto(`${BASE}/no-existe/`)
    check(missing.status() === 404, "una dirección que no existe responde 404")
    check(await page.getByText("Esta página no existe.").isVisible(), "el 404 está en español")
    for (const [slug, repo] of [
      ["geomodelo", "geomodelo-retail"],
      ["censo", "censo-h3-bolivia"],
      ["inmobiliario", "factibilidad-inmobiliaria"],
      ["obra", "control-obra"],
      ["ruteo", "ruteo-reparto"],
      ["acopio", "acopio-soya"],
      ["atlas", "atlas-del-suelo"],
    ]) {
      await ir(page, `${BASE}/proyectos/${slug}/`)
      const code = page.getByRole("link", { name: "Ver el código en GitHub →" })
      check(
        (await code.getAttribute("href")) === `https://github.com/nicolas-miranda-b/${repo}`,
        `${slug}: enlaza su código en GitHub`
      )
    }
    await ir(page, `${BASE}/contacto/`)
    check((await page.getByRole("link", { name: "Escribir por LinkedIn" }).count()) === 1, "contacto: LinkedIn a la vista")
    check((await page.locator("form").count()) === 0, "contacto: sin formulario (el sitio es estático)")
  }
  await page.context().close()
}
await browser.close()
server?.close()
if (failed) {
  console.error(`\n${failed} comprobaciones fallaron`)
  process.exit(1)
}
console.log("\nPágina pública: todo en orden")
