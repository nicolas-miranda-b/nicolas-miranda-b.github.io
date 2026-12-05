/**
 * El mapa de la portada, derivado al compilar de `public/demos/geomodelo.json` y `vias.json` (que no se
 * tocan: los fija `demos/manifiesto.json`). Dos salidas, las dos generadas en `npm run build`, sin
 * versionar:
 *
 * - `/portada/heroe.json`: solo lo que dibuja el mapa que gira en escritorio (cada hexágono con su venta
 *   neta, las tiendas, la competencia, los mejores sitios y las vías troncales y principales).
 * - `fondoDelHeroe()`: el mismo mapa, quieto, para el celular, como SVG en línea en el HTML de la portada
 *   (`heroe-fondo.tsx`): la cámara de la portada proyectada a mano (la misma de deck.gl), prismas
 *   ordenados de atrás hacia adelante y sin una línea de JS.
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { cellToBoundary, cellToLatLng } from "h3-js"

import {
  ALEJAR_ANGOSTA,
  color,
  type DatosMapa,
  maximoDe,
  mejoresDe,
  RELIEVE,
  VIA_COLOR,
  VISTA,
  VISTA_HEROE,
} from "./mapa-hex"
import type { Geomodelo, Via } from "./types"

export type HexHeroe = { h: string; neta: number }
export type DatosHeroe = DatosMapa<HexHeroe> & { vias: Via[] }

/** Lee los JSON de `public/demos/` (al compilar, desde la raíz del proyecto). */
function leer<T>(nombre: string): T {
  return JSON.parse(readFileSync(join(process.cwd(), "public", "demos", nombre), "utf8")) as T
}

export function datosDelHeroe(): DatosHeroe {
  const geomodelo = leer<Geomodelo>("geomodelo.json")
  const vias = leer<Via[]>("vias.json")
  return {
    hexagonos: geomodelo.hexagonos.map((h) => ({ h: h.h, neta: h.neta })),
    propias: geomodelo.propias.map((t) => ({ lon: t.lon, lat: t.lat })),
    competencia: geomodelo.competencia,
    mejores: geomodelo.mejores,
    // Las secundarias (más de la mitad del archivo) casi no se ven detrás de los hexágonos.
    vias: vias.filter((via) => via.c !== "s"),
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* El fondo fijo del celular                                                                      */
/* ---------------------------------------------------------------------------------------------- */

const ANCHO = 390
// El alto del héroe en un celular de 844 px: min-h-[78svh].
const ALTO = 660
/** Las coordenadas van en medios píxeles, enteras: nítidas a 2× y cortas de escribir. */
const K = 2
const TIERRA = 40.03e6
const rad = (g: number) => (g * Math.PI) / 180

type Punto = [number, number]

/**
 * La cámara de deck.gl (MapView): Web Mercator de 512 px a zoom 0, altura de 1,5 veces el alto de la
 * vista y perspectiva hacia el centro. Devuelve el punto en pantalla (×K) o null si queda detrás.
 */
function camara() {
  const v = { ...VISTA, ...VISTA_HEROE }
  const zoom = v.zoom - ALEJAR_ANGOSTA
  const mundo = 512 * 2 ** zoom
  const mx = (lon: number) => ((lon + 180) / 360) * mundo
  const my = (lat: number) => (0.5 - Math.log(Math.tan(Math.PI / 4 + rad(lat) / 2)) / (2 * Math.PI)) * mundo
  const cx = mx(v.longitude)
  const cy = my(v.latitude)
  const porMetro = mundo / (TIERRA * Math.cos(rad(v.latitude)))
  const b = rad(v.bearing ?? 0)
  const p = rad(v.pitch ?? 0)
  const A = 1.5 * ALTO
  const proyectar = (lon: number, lat: number, metros = 0): Punto | null => {
    const dx = mx(lon) - cx
    const dn = -(my(lat) - cy)
    const x = dx * Math.cos(b) - dn * Math.sin(b)
    const y = -(dx * Math.sin(b) + dn * Math.cos(b))
    const z = metros * porMetro
    const profundidad = A - y * Math.sin(p) - z * Math.cos(p)
    if (profundidad < A * 0.05) return null
    const f = A / profundidad
    return [(ANCHO / 2 + x * f) * K, (ALTO / 2 + (y * Math.cos(p) - z * Math.sin(p)) * f) * K]
  }
  const profundidad = (lon: number, lat: number) => {
    const dx = mx(lon) - cx
    const dn = -(my(lat) - cy)
    return A + (dx * Math.sin(b) + dn * Math.cos(b)) * Math.sin(p)
  }
  return { proyectar, profundidad }
}

/** Una lista de números para un `d`: el signo menos separa solo, el resto lleva un espacio. */
const numeros = (valores: number[]) => valores.map((n, i) => (i === 0 || n < 0 ? `${n}` : ` ${n}`)).join("")

/** Un polígono o una línea, con coordenadas relativas y enteras. */
function trazo(puntos: Punto[], cerrar: boolean) {
  const r = puntos.map(([x, y]) => [Math.round(x), Math.round(y)] as Punto)
  const deltas: number[] = []
  for (let i = 1; i < r.length; i += 1) {
    const dx = r[i][0] - r[i - 1][0]
    const dy = r[i][1] - r[i - 1][1]
    if (dx || dy || cerrar) deltas.push(dx, dy)
  }
  if (!cerrar && !deltas.length) return ""
  return `M${numeros(r[0])}${deltas.length ? `l${numeros(deltas)}` : ""}${cerrar ? "z" : ""}`
}

const hex = ([r, g, b]: number[]) => `#${[r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`
const area = (pts: Punto[]) => pts.reduce((s, [x, y], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0) / 2

export function fondoDelHeroe(datos: DatosHeroe = datosDelHeroe()): string {
  const { proyectar, profundidad } = camara()
  const dentro = ([x, y]: Punto, margen = 40) => x > -margen * K && x < (ANCHO + margen) * K && y > -margen * K && y < (ALTO + margen) * K
  const partes: string[] = []

  // Las vías, debajo de todo: los prismas las tapan.
  for (const clase of ["t", "p"] as const) {
    const d = datos.vias
      .filter((via) => via.c === clase)
      .map((via) => {
        const pts = via.p.map(([lon, lat]) => proyectar(lon, lat)).filter((p): p is Punto => p !== null)
        return pts.some((p) => dentro(p)) ? trazo(pts, false) : ""
      })
      .join("")
    const [r, g, b, a] = VIA_COLOR[clase]
    if (d) partes.push(`<path fill="none" stroke="${hex([r, g, b])}" stroke-opacity="${(a / 255).toFixed(2)}" stroke-width="${2 * K}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`)
  }

  // Los hexágonos, de atrás hacia adelante: lados visibles, techo y, si es de los mejores, su borde.
  const maximo = maximoDe(datos.hexagonos, "neta")
  const mejores = mejoresDe(datos, "neta")
  const orden = datos.hexagonos
    .map((h) => {
      const [lat, lon] = cellToLatLng(h.h)
      return { h, lat, lon, profundidad: profundidad(lon, lat) }
    })
    .sort((a, b) => b.profundidad - a.profundidad)
  for (const { h, lat, lon } of orden) {
    const t = Math.max(0, h.neta) / maximo
    const alto = t * RELIEVE
    // Cobertura 0,9, como en el mapa: un hueco fino entre hexágonos.
    const borde = cellToBoundary(h.h).map(([la, lo]) => [lon + (lo - lon) * 0.9, lat + (la - lat) * 0.9] as Punto)
    const abajo = borde.map(([lo, la]) => proyectar(lo, la))
    const arriba = borde.map(([lo, la]) => proyectar(lo, la, alto))
    if (abajo.some((p) => !p) || arriba.some((p) => !p)) continue
    const piso = abajo as Punto[]
    const techo = arriba as Punto[]
    if (!techo.some((p) => dentro(p, 10)) && !piso.some((p) => dentro(p, 10))) continue
    const [r, g, b] = color(t)
    const sentido = Math.sign(area(techo))
    const visibles: number[] = []
    if (alto > 0) {
      const sombras = new Map<string, string[]>()
      for (let i = 0; i < borde.length; i += 1) {
        const j = (i + 1) % borde.length
        const cara: Punto[] = [piso[i], piso[j], techo[j], techo[i]]
        if (Math.sign(area(cara)) !== sentido || Math.abs(area(cara)) < 1) continue
        visibles.push(i, j)
        // Luz desde arriba a la izquierda de la pantalla: los lados de ese lado, más claros.
        const nx = (techo[j][1] - techo[i][1]) * sentido
        const ny = (techo[i][0] - techo[j][0]) * sentido
        const largo = Math.hypot(nx, ny) || 1
        const luz = 0.72 + 0.18 * ((-nx * 0.8 - ny * 0.6) / largo)
        const relleno = hex([r * luz, g * luz, b * luz])
        sombras.set(relleno, [...(sombras.get(relleno) ?? []), trazo(cara, true)])
      }
      for (const [relleno, caras] of sombras) partes.push(`<path fill="${relleno}" d="${caras.join("")}"/>`)
    }
    partes.push(`<path fill="${hex([r, g, b])}" d="${trazo(techo, true)}"/>`)
    if (mejores.has(h.h)) {
      const aristas = [...new Set(visibles)].map((i) => trazo([piso[i], techo[i]], false)).join("")
      partes.push(`<path fill="none" stroke="#fff" stroke-width="${2 * K}" stroke-linejoin="round" d="${trazo(techo, true)}${aristas}"/>`)
    }
  }

  // Las tiendas y la competencia flotan sobre el relieve, como en el mapa.
  const puntos = (lista: Punto[], metros: number, radio: number) =>
    lista
      .map(([lon, lat]) => proyectar(lon, lat, metros))
      .filter((p): p is Punto => p !== null && dentro(p, 0))
      .map(([x, y]) => `M${numeros([Math.round(x - radio), Math.round(y)])}a${radio} ${radio} 0 1 0 ${2 * radio} 0a${radio} ${radio} 0 1 0 ${-2 * radio} 0`)
      .join("")
  partes.push(`<path fill="#ff6b5a" fill-opacity=".9" d="${puntos(datos.competencia, RELIEVE + 100, 2.5 * K)}"/>`)
  partes.push(
    `<path fill="#fff" stroke="#090c11" stroke-width="${1.5 * K}" d="${puntos(
      datos.propias.map((t) => [t.lon, t.lat] as Punto),
      RELIEVE + 150,
      4.5 * K
    )}"/>`
  )

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO * K} ${ALTO * K}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
    partes.join("") +
    "</svg>"
  )
}
