/**
 * Colores y escalas del mapa del censo. Van aparte del mapa para que la leyenda y la ficha los usen
 * sin cargar deck.gl.
 */
import type { ClusterCenso, HexCenso } from "@/lib/site/types"

export type CapaCenso = "dens" | "nse" | "dif" | "lisa" | "int" | "auto"

export type RGB = [number, number, number]

/** Un solo tono, del azul oscuro al claro: sobre el fondo oscuro, lo que más vale es lo que más brilla. */
export const AZULES: RGB[] = [
  [14, 61, 126],
  [42, 104, 190],
  [86, 150, 232],
  [148, 192, 247],
  [204, 227, 253],
]
/** Polos de la capa «regla − censo»: azul si la regla pone menos gente, rojo si pone más; gris al medio. */
export const MENOS: RGB = [86, 150, 232]
export const MAS: RGB = [232, 93, 80]
export const MEDIO: RGB = [112, 120, 132]
/** Hexágonos sin dato, o sin valor en la capa elegida. */
export const SIN_DATO: RGB = [44, 52, 64]

/**
 * Capa «Dónde falla la regla»: los clústeres LISA del error, con los polos de «regla − censo» (rojo,
 * le sobra gente; azul, le falta) y sus mixtos más claros. Lo no significativo, gris neutro un paso
 * más oscuro que el medio del divergente para que las manchas se lean primero; lo que queda fuera del
 * análisis, el mismo color que «sin dato». En el orden de la leyenda.
 */
export const CLUSTER: { id: ClusterCenso; color: RGB; nombre: string }[] = [
  { id: "AA", color: MAS, nombre: "Le sobra gente" },
  { id: "BB", color: MENOS, nombre: "Le falta gente" },
  { id: "AB", color: [246, 168, 158], nombre: "Sobra, rodeado de falta" },
  { id: "BA", color: [172, 206, 248], nombre: "Falta, rodeado de sobra" },
  { id: "ns", color: [86, 94, 106], nombre: "No significativo" },
]
const COLOR_CLUSTER = new Map<ClusterCenso, RGB>(CLUSTER.map((c) => [c.id, c.color] as const))

const mezcla = (a: RGB, b: RGB, f: number): RGB => [
  a[0] + (b[0] - a[0]) * f,
  a[1] + (b[1] - a[1]) * f,
  a[2] + (b[2] - a[2]) * f,
]

function azul(t: number): RGB {
  const x = Math.min(0.9999, Math.max(0, t)) * (AZULES.length - 1)
  const i = Math.floor(x)
  return mezcla(AZULES[i], AZULES[i + 1], x - i)
}

/** El percentil `p` (0 a 1) de una lista ya ordenada. */
const percentil = (ordenados: number[], p: number) =>
  ordenados[Math.min(ordenados.length - 1, Math.floor(ordenados.length * p))] ?? 0

/** Lo que la mejor regla pone de más (o de menos) en un hexágono, en personas. */
export const diferencia = (h: HexCenso) => (h.est === null || h.pob === null ? null : h.est - h.pob)

/** Extremos de la escala de cada capa, para pintar el mapa y para rotular la leyenda. */
export type Escala = { min: number; max: number }

export function escalaDe(hexagonos: HexCenso[], capa: CapaCenso): Escala {
  if (capa === "nse" || capa === "lisa") return { min: 1, max: 5 }
  if (capa === "dif") {
    const abs = hexagonos
      .map(diferencia)
      .filter((v): v is number => v !== null)
      .map(Math.abs)
      .sort((a, b) => a - b)
    return { min: 0, max: percentil(abs, 0.97) || 1 }
  }
  const valores = hexagonos
    .map((h) => h[capa])
    .filter((v): v is number => v !== null)
    .sort((a, b) => a - b)
  if (capa === "dens") return { min: 0, max: percentil(valores, 0.97) || 1 }
  return { min: percentil(valores, 0.03), max: percentil(valores, 0.97) || 1 }
}

export function colorDe(h: HexCenso, capa: CapaCenso, escala: Escala): RGB {
  if (capa === "lisa") return (h.cl && COLOR_CLUSTER.get(h.cl)) || SIN_DATO
  if (capa === "dif") {
    const d = diferencia(h)
    if (d === null) return SIN_DATO
    return mezcla(MEDIO, d < 0 ? MENOS : MAS, Math.min(1, Math.abs(d) / escala.max))
  }
  const v = h[capa]
  if (v === null) return SIN_DATO
  if (capa === "nse") return AZULES[Math.min(4, Math.max(0, Math.round(v) - 1))]
  // La densidad va con raíz cuadrada: si no, la periferia entera quedaría del mismo color.
  if (capa === "dens") return azul(Math.sqrt(Math.min(1, v / escala.max)))
  return azul((v - escala.min) / (escala.max - escala.min || 1))
}
