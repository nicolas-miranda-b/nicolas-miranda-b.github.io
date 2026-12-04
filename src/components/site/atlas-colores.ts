import type { EtapaClave } from "@/lib/site/atlas"

/**
 * Colores del Atlas. Las tres etapas con color son los tres primeros tonos de la paleta categórica
 * para fondo oscuro, validados contra el panel (#0f141b) con todos los pares a la vista (mapa de
 * puntos): separación con daltonismo ΔE ≥ 12,8 y con visión normal ≥ 19,4. «Usado» y «sin dato» van
 * en gris, y en el mapa «sin dato» es solo un contorno: la etapa nunca depende solo del color.
 */
export const COLOR_ETAPA: Record<EtapaClave, string> = {
  preventa: "#338ced",
  en_obra: "#e76624",
  a_estrenar: "#00a888",
  usado: "#93a0b1",
  sd: "#4a5668",
}

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

export const COLOR_ETAPA_RGB = Object.fromEntries(
  Object.entries(COLOR_ETAPA).map(([clave, hex]) => [clave, rgb(hex)])
) as Record<EtapaClave, [number, number, number]>

/**
 * Mezcla por dormitorios: rampa ordinal de un solo tono (azul), de claro a oscuro, validada sobre el
 * panel #151c26 (monótona, saltos ≥ 0,06 de luminosidad, el extremo oscuro a 2,44:1). Sin dato, gris.
 */
export const COLOR_DORMITORIOS: Record<string, string> = {
  "0": "#9dc8f7",
  "1": "#6aabf1",
  "2": "#338ced",
  "3": "#2370cd",
  "4": "#1757ac",
  sd: "#4a5668",
}

/** Texto dentro de un relleno: casi negro sobre los claros, blanco sobre los oscuros. */
export function tintaSobre(hex: string) {
  const lineal = rgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const luminancia = 0.2126 * lineal[0] + 0.7152 * lineal[1] + 0.0722 * lineal[2]
  return luminancia > 0.18 ? "#090c11" : "#ffffff"
}
