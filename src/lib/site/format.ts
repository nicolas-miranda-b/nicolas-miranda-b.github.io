const entero = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat("es-BO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** 1.234.567 */
export const num = (value: number) => entero.format(value)
/** 12,3 */
export const dec = (value: number) => decimal.format(value)

const fijos = new Map<number, Intl.NumberFormat>()
/** Con `digitos` decimales siempre, con coma: decimales(20.57, 2) → 20,57; decimales(1.2, 3) → 1,200 */
export function decimales(value: number, digitos: number) {
  let formato = fijos.get(digitos)
  if (!formato) {
    formato = new Intl.NumberFormat("es-BO", { minimumFractionDigits: digitos, maximumFractionDigits: digitos })
    fijos.set(digitos, formato)
  }
  return formato.format(value)
}

const hasta2 = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 2 })
/** Para ejes: solo los decimales que hacen falta, con coma. 0,9 · 1,8 · 3 */
export const eje = (value: number) => hasta2.format(value)
/** Bs 1,2 M · Bs 340 mil · Bs 950 */
export function bs(value: number) {
  if (Math.abs(value) >= 1e6) return `Bs ${dec(value / 1e6)} M`
  if (Math.abs(value) >= 1e3) return `Bs ${num(value / 1e3)} mil`
  return `Bs ${num(value)}`
}
