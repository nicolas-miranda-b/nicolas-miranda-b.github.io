/** Las cuentas del simulador de operación minera, fuera del componente para poder probarlas (`tests/operacion.test.mjs`). */

import type { Operacion } from "./types"

export type Simulador = Operacion["simulador"]

export type ClaveControl = "diesel_bs" | "tipo_cambio" | "zinc_usd_t" | "plata_usd_oz" | "litros_por_tonelada"

/**
 * Los controles del simulador. El del tipo de cambio va de antes del 6,96 (fijo hasta el 26 de junio de
 * 2026) a bastante más que el oficial de hoy, que cambia cada día.
 */
export const CONTROLES: { clave: ClaveControl; nombre: string; min: number; max: number; paso: number; unidad: string }[] = [
  { clave: "diesel_bs", nombre: "Diésel", min: 9, max: 26, paso: 0.01, unidad: "Bs/l" },
  { clave: "tipo_cambio", nombre: "Tipo de cambio", min: 6.5, max: 20, paso: 0.01, unidad: "Bs/USD" },
  { clave: "litros_por_tonelada", nombre: "Litros por tonelada movida", min: 0.8, max: 1.2, paso: 0.01, unidad: "l/t" },
  { clave: "zinc_usd_t", nombre: "Zinc", min: 2000, max: 3800, paso: 10, unidad: "USD/t" },
  { clave: "plata_usd_oz", nombre: "Plata", min: 20, max: 45, paso: 0.5, unidad: "USD/oz" },
]

/** Diésel del mes en USD e ingreso, costo y margen por tonelada tratada. */
export function calcular(x: Simulador) {
  const dieselUsd = (x.toneladas_mes * x.litros_por_tonelada * x.diesel_bs) / x.tipo_cambio
  const factor = (x.recuperacion_pct / 100) * (x.pagable_pct / 100)
  const ingreso = (x.ley_zn_pct / 100) * factor * x.zinc_usd_t + (x.ley_ag_gpt / 31.1035) * factor * x.plata_usd_oz
  const costo = dieselUsd / x.planta_t_mes + x.otros_costos_usd_t
  return { dieselUsd, ingreso, costo, margen: ingreso - costo, margenMes: (ingreso - costo) * x.planta_t_mes }
}
