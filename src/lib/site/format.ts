const entero = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** 1.234.567 */
export const num = (value: number) => entero.format(value)
/** 12,3 */
export const dec = (value: number) => decimal.format(value)
/** Bs 1,2 M · Bs 340 mil · Bs 950 */
export function bs(value: number) {
  if (Math.abs(value) >= 1e6) return `Bs ${dec(value / 1e6)} M`
  if (Math.abs(value) >= 1e3) return `Bs ${num(value / 1e3)} mil`
  return `Bs ${num(value)}`
}
