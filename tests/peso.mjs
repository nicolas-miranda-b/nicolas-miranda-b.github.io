/**
 * Cuánto pesa la portada y cuánto tarda, en un celular modesto emulado, contra la exportación (out/).
 *
 *   npm run build && node tests/peso.mjs
 *
 * Celular: 390×844 a 2×, táctil, red «Slow 4G» (1,6 Mbps de bajada, 150 ms de latencia) y CPU 4 veces
 * más lenta, todo por CDP. Cada corrida es en frío: contexto nuevo y caché apagada. Mide los bytes
 * transferidos (total y por tipo), los pedidos, el LCP, el primer cuadro del mapa del héroe y el tiempo
 * bloqueado (suma de lo que pasa de 50 ms cada tarea larga, en los primeros `ventana` ms). Corre
 * PESO_VECES veces (3) cada perfil y se queda con la mediana. El escritorio se mide igual, sin
 * limitar la red ni la CPU y con «menos movimiento» (el mapa grande girando sin placa de video colgaba
 * el navegador del CI): sirve para ver los bytes, no los tiempos.
 *
 * El servidor comprime el texto con gzip, como GitHub Pages. Con PESO_SALIDA=carpeta deja `peso.json`
 * con todas las corridas; en GitHub Actions escribe el resumen en $GITHUB_STEP_SUMMARY. Si existe
 * `tests/peso-presupuesto.json`, falla cuando una mediana del celular se pasa de su presupuesto (ver el README).
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join, relative } from "node:path"
import { gzipSync } from "node:zlib"

import { chromium } from "playwright"

import { OUT, servir } from "./servir.mjs"

const VECES = Number(process.env.PESO_VECES ?? 3)
const SALIDA = process.env.PESO_SALIDA
const PRESUPUESTO = new URL("./peso-presupuesto.json", import.meta.url)
const MARCA = "heroe-primer-cuadro"

// Nada de esto puede colgar el CI: un vigía corta todo a los 8 minutos.
const vigia = setTimeout(() => {
  console.error("peso: se pasó de 8 minutos; corto la medición")
  process.exit(1)
}, 8 * 60_000)
vigia.unref()

const PERFILES = [
  {
    id: "celular",
    nombre: "Celular modesto (390×844 a 2×, Slow 4G, CPU 4×)",
    contexto: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    red: { offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 },
    cpu: 4,
    ventana: 20_000,
  },
  {
    id: "escritorio",
    nombre: "Escritorio (1440×900, sin límites, menos movimiento)",
    contexto: { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" },
    red: null,
    cpu: 1,
    ventana: 8_000,
  },
]

/** Corre antes que la página: anota el LCP y las tareas largas desde el principio. */
const OBSERVADORES = () => {
  const peso = { lcp: null, largas: [], elementos: [] }
  window.__peso = peso
  try {
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) {
        const el = e.element
        peso.lcp = {
          t: e.startTime,
          elemento: el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}` : String(e.url || "?"),
          texto: el?.textContent?.trim().slice(0, 40) ?? "",
          tamano: e.size,
        }
      }
    }).observe({ type: "largest-contentful-paint", buffered: true })
  } catch {}
  try {
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) peso.largas.push([e.startTime, e.duration])
    }).observe({ type: "longtask", buffered: true })
  } catch {}
  try {
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) peso.elementos.push([e.identifier, e.renderTime || e.loadTime])
    }).observe({ type: "element", buffered: true })
  } catch {}
}

function tipo(pedido) {
  const url = pedido.url.split("?")[0]
  const mime = pedido.mime ?? ""
  if (mime.includes("html")) return "html"
  if (mime.includes("javascript") || url.endsWith(".js")) return "js"
  if (mime.includes("css") || url.endsWith(".css")) return "css"
  if (mime.startsWith("font/") || /\.(woff2?|ttf|otf)$/.test(url)) return "fuentes"
  if (mime.includes("json") || url.endsWith(".json")) return "json"
  if (url.endsWith(".txt") || mime.includes("x-component")) return "rsc"
  if (mime.startsWith("image/")) return "imagenes"
  return "otros"
}
const TIPOS = ["html", "js", "css", "fuentes", "json", "rsc", "imagenes", "otros"]

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
/** Una promesa con tiempo máximo: si la página deja de responder, falla en vez de colgarse. */
const conTiempo = (promesa, ms, que) =>
  Promise.race([promesa, esperar(ms).then(() => Promise.reject(new Error(`${que}: más de ${ms} ms`)))])

async function medir(browser, base, perfil) {
  const context = await browser.newContext(perfil.contexto)
  try {
    await context.addInitScript(OBSERVADORES)
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    await cdp.send("Network.enable")
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true })
    if (perfil.red) await cdp.send("Network.emulateNetworkConditions", perfil.red)
    if (perfil.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: perfil.cpu })

    const pedidos = new Map()
    let ultimo = Date.now()
    cdp.on("Network.requestWillBeSent", (e) => {
      if (!/^https?:/.test(e.request.url)) return
      pedidos.set(e.requestId, { url: e.request.url, recurso: e.type, bytes: 0, cuerpo: 0, listo: false })
      ultimo = Date.now()
    })
    cdp.on("Network.responseReceived", (e) => {
      const p = pedidos.get(e.requestId)
      if (p) Object.assign(p, { mime: e.response.mimeType, estado: e.response.status })
    })
    cdp.on("Network.dataReceived", (e) => {
      const p = pedidos.get(e.requestId)
      if (p) p.cuerpo += e.dataLength
    })
    cdp.on("Network.loadingFinished", (e) => {
      const p = pedidos.get(e.requestId)
      if (p) Object.assign(p, { bytes: e.encodedDataLength, listo: true })
      ultimo = Date.now()
    })
    cdp.on("Network.loadingFailed", (e) => {
      const p = pedidos.get(e.requestId)
      if (p) Object.assign(p, { listo: true, fallo: e.errorText })
      ultimo = Date.now()
    })

    const inicio = Date.now()
    await page.goto(`${base}/`, { waitUntil: "load", timeout: 90_000 })
    const load = Date.now() - inicio
    // Se mide hasta cumplir la ventana y con la red quieta 2 s (como mucho, 90 s).
    while (Date.now() - inicio < 90_000) {
      const abiertos = [...pedidos.values()].filter((p) => !p.listo).length
      if (Date.now() - inicio >= perfil.ventana && abiertos === 0 && Date.now() - ultimo >= 2000) break
      await esperar(250)
    }
    const pagina = await conTiempo(
      page.evaluate((marca) => {
        const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null
        const primer = performance.getEntriesByName(marca, "mark")[0]?.startTime ?? null
        // El SVG en línea del celular llega con el HTML y se pinta en el primer pintado (FCP).
        const svg = document.querySelector("[data-heroe-fondo] svg")?.getBoundingClientRect()
        const enLinea = Boolean(svg && svg.width > 0 && svg.height > 0)
        return { fcp, primer, enLinea, ...window.__peso }
      }, MARCA),
      15_000,
      "leer las métricas de la página"
    )
    const lista = [...pedidos.values()]
    const porTipo = Object.fromEntries(TIPOS.map((t) => [t, { bytes: 0, pedidos: 0 }]))
    for (const p of lista) {
      const t = tipo(p)
      porTipo[t].bytes += p.bytes
      porTipo[t].pedidos += 1
    }
    const fondo = pagina.elementos.find(([id]) => id === MARCA)?.[1] ?? null
    const bloqueado = pagina.largas
      .filter(([t]) => t < perfil.ventana)
      .reduce((suma, [, d]) => suma + Math.max(0, d - 50), 0)
    return {
      bytes: lista.reduce((s, p) => s + p.bytes, 0),
      sin_comprimir: lista.reduce((s, p) => s + p.cuerpo, 0),
      pedidos: lista.length,
      por_tipo: porTipo,
      fcp_ms: pagina.fcp,
      lcp_ms: pagina.lcp?.t ?? null,
      lcp_elemento: pagina.lcp ? `${pagina.lcp.elemento} «${pagina.lcp.texto}»` : null,
      primer_cuadro_ms: pagina.primer ?? fondo ?? (pagina.enLinea ? pagina.fcp : null),
      primer_cuadro_de: pagina.primer != null ? "mapa (performance.mark)" : fondo != null ? "imagen (Element Timing)" : pagina.enLinea ? "SVG en línea (FCP)" : null,
      load_ms: load,
      bloqueado_ms: bloqueado,
      tareas_largas: pagina.largas.filter(([t]) => t < perfil.ventana).length,
      fallidos: lista.filter((p) => p.fallo || (p.estado ?? 200) >= 400).map((p) => `${p.estado ?? p.fallo} ${p.url}`),
      detalle: lista
        .map((p) => ({ url: p.url.replace(base, ""), tipo: tipo(p), bytes: p.bytes, cuerpo: p.cuerpo }))
        .sort((a, b) => b.bytes - a.bytes),
    }
  } finally {
    await conTiempo(context.close(), 15_000, "cerrar el contexto").catch((error) => console.log(`  … ${error.message}`))
  }
}

const mediana = (valores) => {
  const v = valores.filter((x) => typeof x === "number").sort((a, b) => a - b)
  if (!v.length) return null
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

function resumir(corridas) {
  const de = (f) => mediana(corridas.map(f))
  return {
    bytes: de((c) => c.bytes),
    sin_comprimir: de((c) => c.sin_comprimir),
    pedidos: de((c) => c.pedidos),
    por_tipo: Object.fromEntries(TIPOS.map((t) => [t, de((c) => c.por_tipo[t].bytes)])),
    fcp_ms: de((c) => c.fcp_ms),
    lcp_ms: de((c) => c.lcp_ms),
    primer_cuadro_ms: de((c) => c.primer_cuadro_ms),
    load_ms: de((c) => c.load_ms),
    bloqueado_ms: de((c) => c.bloqueado_ms),
  }
}

/** Los JS de la exportación, del más pesado al más liviano, con su tamaño en gzip. */
function chunks() {
  const raiz = join(OUT, "_next", "static")
  const todos = []
  const recorrer = (dir) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre)
      if (statSync(ruta).isDirectory()) recorrer(ruta)
      else if (nombre.endsWith(".js")) {
        const bytes = readFileSync(ruta)
        todos.push({ ruta: `/${relative(OUT, ruta).replaceAll("\\", "/")}`, bytes: bytes.length, gzip: gzipSync(bytes, { level: 6 }).length })
      }
    }
  }
  if (existsSync(raiz)) recorrer(raiz)
  return todos.sort((a, b) => b.bytes - a.bytes)
}

const kb = (b) => (b == null ? "—" : `${(b / 1024).toFixed(1).replace(".", ",")} KB`)
const ms = (t) => (t == null ? "—" : `${Math.round(t).toLocaleString("es-BO")} ms`)

const { server, base } = await servir({ gzip: true })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
})
const resultado = { fecha: new Date().toISOString(), sha: process.env.GITHUB_SHA ?? null, veces: VECES, perfiles: {} }
let error = null
try {
  for (const perfil of PERFILES) {
    const corridas = []
    for (let i = 0; i < VECES; i += 1) {
      const c = await medir(browser, base, perfil)
      console.log(
        `${perfil.id} #${i + 1}: ${kb(c.bytes)} en ${c.pedidos} pedidos (JS ${kb(c.por_tipo.js.bytes)}, JSON ${kb(c.por_tipo.json.bytes)}) · ` +
          `LCP ${ms(c.lcp_ms)} · primer cuadro ${ms(c.primer_cuadro_ms)} · bloqueado ${ms(c.bloqueado_ms)}`
      )
      if (c.fallidos.length) console.log(`  pedidos fallidos: ${c.fallidos.join(" | ")}`)
      corridas.push(c)
    }
    resultado.perfiles[perfil.id] = { nombre: perfil.nombre, ventana_ms: perfil.ventana, mediana: resumir(corridas), corridas }
  }
} catch (e) {
  error = e
} finally {
  await conTiempo(browser.close(), 15_000, "cerrar el navegador").catch(() => undefined)
  server.close()
}
if (error) {
  console.error(`peso: la medición falló: ${error.message}`)
  process.exit(1)
}
resultado.chunks = chunks()

// Presupuesto: las medianas del celular contra tests/peso-presupuesto.json.
const fallas = []
const comparacion = []
let presupuesto = null
if (existsSync(PRESUPUESTO)) {
  presupuesto = JSON.parse(readFileSync(PRESUPUESTO, "utf8"))
  const m = resultado.perfiles.celular.mediana
  const valores = { bytes: m.bytes, js: m.por_tipo.js, html: m.por_tipo.html, lcp_ms: m.lcp_ms, pedidos: m.pedidos }
  for (const [clave, limite] of Object.entries(presupuesto.celular ?? {})) {
    const valor = valores[clave]
    const ok = valor != null && valor <= limite
    comparacion.push([clave, valor, limite, ok])
    if (!ok) fallas.push(`${clave}: ${valor} > ${limite}`)
  }
}
resultado.presupuesto = presupuesto && { ...presupuesto, fallas }

// El resumen, en la página de la corrida y en la consola.
const lineas = ["## Peso de la portada", "", `Mediana de ${VECES} corridas en frío, contra \`out/\` servido con gzip.`, ""]
const perfiles = Object.values(resultado.perfiles)
lineas.push(`| Métrica | ${perfiles.map((p) => p.nombre).join(" | ")} |`, `|---|${perfiles.map(() => "---:").join("|")}|`)
const fila = (nombre, f) => lineas.push(`| ${nombre} | ${perfiles.map((p) => f(p.mediana)).join(" | ")} |`)
fila("Bytes transferidos", (m) => kb(m.bytes))
for (const t of TIPOS) fila(`… ${t}`, (m) => kb(m.por_tipo[t]))
fila("Sin comprimir", (m) => kb(m.sin_comprimir))
fila("Pedidos", (m) => String(m.pedidos))
fila("FCP", (m) => ms(m.fcp_ms))
fila("LCP", (m) => ms(m.lcp_ms))
fila("Primer cuadro del héroe", (m) => ms(m.primer_cuadro_ms))
fila("load", (m) => ms(m.load_ms))
fila("Tiempo bloqueado (tareas > 50 ms)", (m) => ms(m.bloqueado_ms))
const cel = resultado.perfiles.celular
for (const [id, p] of Object.entries(resultado.perfiles)) {
  const elementos = [...new Set(p.corridas.map((c) => c.lcp_elemento))].join(" / ")
  const primeros = [...new Set(p.corridas.map((c) => c.primer_cuadro_de))].join(" / ")
  lineas.push("", `${id}: LCP en ${elementos}; primer cuadro del héroe: ${primeros}`)
}
lineas.push("", "### Lo que baja el celular (primera corrida)", "", "| Pedido | Tipo | Transferido | Sin comprimir |", "|---|---|---:|---:|")
for (const p of cel.corridas[0].detalle) lineas.push(`| \`${p.url.slice(0, 90)}\` | ${p.tipo} | ${kb(p.bytes)} | ${kb(p.cuerpo)} |`)
lineas.push("", "### Los JS más pesados de `out/_next/static`", "", "| Archivo | Tamaño | gzip |", "|---|---:|---:|")
for (const c of resultado.chunks.slice(0, 15)) lineas.push(`| \`${c.ruta}\` | ${kb(c.bytes)} | ${kb(c.gzip)} |`)
if (presupuesto) {
  const formato = (clave, v) => (clave.endsWith("_ms") ? ms(v) : clave === "pedidos" ? String(v) : kb(v))
  lineas.push("", "### Presupuesto (celular, `tests/peso-presupuesto.json`)", "", "| | Mediana | Presupuesto | |", "|---|---:|---:|---|")
  for (const [clave, valor, limite, ok] of comparacion) lineas.push(`| ${clave} | ${formato(clave, valor)} | ${formato(clave, limite)} | ${ok ? "✔" : "✖ se pasa"} |`)
}
const texto = lineas.join("\n")
console.log(`\n${texto}`)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${texto}\n`)
if (SALIDA) {
  mkdirSync(SALIDA, { recursive: true })
  writeFileSync(join(SALIDA, "peso.json"), JSON.stringify(resultado, null, 2))
}
if (fallas.length) {
  console.error(`\nLa portada se pasa del presupuesto: ${fallas.join("; ")}`)
  process.exit(1)
}
