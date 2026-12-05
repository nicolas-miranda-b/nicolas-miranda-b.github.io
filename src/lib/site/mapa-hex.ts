/**
 * Lo que comparten el mapa de hexágonos (`hex-map.tsx`, en el navegador) y el fondo fijo de la portada
 * en el celular (`heroe.ts`, al compilar): la cámara, la rampa de colores y el relieve. Sin "use client":
 * lo importan también las rutas que se generan en el build.
 */
import type { MapViewState } from "@deck.gl/core"

import type { Via } from "./types"

export type Metrica = "margen" | "neta" | "dem" | "pob" | "comp"

/** Lo mínimo de un hexágono para dibujarlo: su id H3 y los valores que trae. */
export type HexBase = { h: string } & Partial<Record<Metrica, number>>

/** Lo que dibuja el mapa. El geomodelo completo cumple esta forma; la portada usa un recorte. */
export type DatosMapa<H extends HexBase> = {
  hexagonos: H[]
  propias: { lon: number; lat: number }[]
  competencia: [number, number][]
  mejores: string[]
  comparacion?: { ranking: string[] }
}

/** El valor de un hexágono en la métrica (0 si el archivo no la trae). */
export const valor = (h: HexBase, metrica: Metrica) => h[metrica] ?? 0

export type Color = [number, number, number, number]

/** Rampa de un azul petróleo oscuro a ámbar: lo que más vale es lo que más brilla. */
const RAMPA: [number, number, number][] = [
  [18, 44, 58],
  [22, 78, 92],
  [36, 128, 124],
  [69, 214, 196],
  [242, 181, 68],
  [255, 226, 150],
]

export function color(t: number, alpha = 235): Color {
  const x = Math.min(0.9999, Math.max(0, t)) * (RAMPA.length - 1)
  const i = Math.floor(x)
  const f = x - i
  const a = RAMPA[i]
  const b = RAMPA[i + 1]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, alpha]
}

export const VISTA: MapViewState = { longitude: -63.182, latitude: -17.8, zoom: 10.95, pitch: 50, bearing: -18 }
/** La cámara de la portada, sobre la `VISTA` de siempre. */
export const VISTA_HEROE: Partial<MapViewState> = { zoom: 11.15, pitch: 56, latitude: -17.795 }
/** En pantallas angostas (< 640 px) la ciudad entera tiene que caber: se aleja la cámara. */
export const ANGOSTA_PX = 640
export const ALEJAR_ANGOSTA = 0.95

/** Metros de alto del hexágono que más vale. */
export const RELIEVE = 1900

export const VIA_COLOR: Record<Via["c"], Color> = {
  t: [233, 237, 242, 150],
  p: [233, 237, 242, 105],
  s: [233, 237, 242, 55],
}

/** El valor del percentil 97 de la métrica: de ahí para arriba, el color y el alto quedan al máximo. */
export function maximoDe(hexagonos: HexBase[], metrica: Metrica) {
  const valores = hexagonos.map((h) => valor(h, metrica)).sort((a, b) => a - b)
  return valores[Math.floor(valores.length * 0.97)] || 1
}

/** Los mejores sitios se marcan en la métrica que los ordena: margen o venta neta. */
export function mejoresDe(datos: DatosMapa<HexBase>, metrica: Metrica) {
  return new Set(metrica === "margen" ? (datos.comparacion?.ranking ?? []) : metrica === "neta" ? datos.mejores : [])
}
