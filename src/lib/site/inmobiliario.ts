/**
 * El modelo del caso inmobiliario (factibilidad-inmobiliaria) en TypeScript, para recalcular en el navegador.
 *
 * Es el port línea por línea de `src/inmobiliario/flujos.py` de
 * https://github.com/nicolas-miranda-b/factibilidad-inmobiliaria: parámetros → flujos mensuales por componente →
 * indicadores, y el precio máximo del terreno. Los pasos van numerados igual que en su
 * `docs/metodo.md` §2. `tests/inmobiliario.test.mjs` lo compara con los `casos_prueba` del JSON que
 * exporta el repo, así que si el modelo de Python cambia, la prueba avisa.
 *
 * Montos en USD; flujos con signo (+ entra, − sale); el mes 0 es la compra del lote. La tasa exigida
 * es anual efectiva (a mensual compuesta) y la del crédito, nominal (r / 12).
 */

export type Parametros = {
  precio_terreno: number
  superficie_lote_m2: number
  unidades: number
  m2_vendibles: number
  m2_construidos: number
  precio_m2: number
  costo_obra_m2: number
  proyecto_pct: number
  /** Imprevistos y supervisión, sobre el costo de obra y con su avance; gastos de compra, sobre el precio del lote. */
  imprevistos_pct: number
  supervision_pct: number
  gastos_compra_pct: number
  meses_proyecto: number
  meses_obra: number
  mes_inicio_preventa: number
  absorcion: number
  descuento_preventa: number
  anticipo: number
  cuotas_avance: number
  comision: number
  marketing_mes: number
  gastos_generales_mes: number
  it: number
  iue: number
  credito_pct: number
  tasa_credito: number
  capitalizar_intereses: boolean
  repago_escrituras: number
  meses_repago: number
  tasa_exigida: number
}

export type Resultado = {
  meses: number[]
  flujo_proyecto: number[]
  flujo_capital: number[]
  saldo_deuda: number[]
  van: number
  van_proyecto: number
  tir_proyecto: number | null
  tir_capital: number | null
  utilidad: number
  deuda_maxima: number
  cobertura_minima: number | null
  mes_cierre: number
  mes_entrega: number
}

const EPS = 1e-9
const TIR_MENSUAL_MIN = -0.05
const TIR_MENSUAL_MAX = 1.0
const ITERACIONES = 100
const TOLERANCIA_VAN = 0.01

const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** Avance acumulado de obra con una fracción `x` del plazo: 3x² − 2x³, de 0 a 1. */
function curvaS(x: number) {
  const y = Math.min(1, Math.max(0, x))
  return 3 * y * y - 2 * y * y * y
}

export const tasaMensual = (anual: number) => (1 + anual) ** (1 / 12) - 1

export function van(flujo: number[], tasaMes: number) {
  return flujo.reduce((acc, f, t) => acc + f / (1 + tasaMes) ** t, 0)
}

/** TIR anual por bisección sobre la tasa mensual; null si el VAN no cambia de signo en el rango. */
export function tir(flujo: number[]): number | null {
  let bajo = TIR_MENSUAL_MIN
  let alto = TIR_MENSUAL_MAX
  let vanBajo = van(flujo, bajo)
  if (vanBajo * van(flujo, alto) > 0) return null
  for (let i = 0; i < ITERACIONES; i++) {
    const medio = (bajo + alto) / 2
    const vanMedio = van(flujo, medio)
    if ((vanMedio > 0) === (vanBajo > 0)) {
      bajo = medio
      vanBajo = vanMedio
    } else {
      alto = medio
    }
  }
  return (1 + (bajo + alto) / 2) ** 12 - 1
}

export function flujos(p: Parametros): Resultado {
  // 1. Calendario.
  const finObra = p.meses_proyecto + p.meses_obra
  const entrega = finObra + 1
  const mesesVenta = Math.ceil(p.unidades / p.absorcion - EPS)
  const ultimaVenta = p.mes_inicio_preventa + mesesVenta - 1
  const cierre = Math.max(entrega, ultimaVenta)
  const n = cierre + 1
  const meses = Array.from({ length: n }, (_, t) => t)
  const cero = () => new Array<number>(n).fill(0)

  // 2. Terreno y sus gastos de compra (mes 0), proyecto y permisos.
  const costoObra = p.m2_construidos * p.costo_obra_m2
  const terreno = meses.map((t) => (t === 0 ? -p.precio_terreno : 0))
  const gastosCompra = meses.map((t) => p.gastos_compra_pct * terreno[t])
  const proyecto = meses.map((t) => (t >= 1 && t <= p.meses_proyecto ? (-p.proyecto_pct * costoObra) / p.meses_proyecto : 0))

  // 3. Obra según la curva en S; los imprevistos y la supervisión van con el avance.
  const avance = meses.map((t) => curvaS((t - p.meses_proyecto) / p.meses_obra))
  const construccion = meses.map((t) => -costoObra * (avance[t] - (t > 0 ? avance[t - 1] : 0)))
  const imprevistos = meses.map((t) => p.imprevistos_pct * construccion[t])
  const supervision = meses.map((t) => p.supervision_pct * construccion[t])

  // 4. Ventas por absorción.
  const vendidas = cero()
  for (let t = p.mes_inicio_preventa; t <= ultimaVenta; t++) {
    vendidas[t] = t < ultimaVenta ? p.absorcion : p.unidades - (mesesVenta - 1) * p.absorcion
  }

  // 5. Cobros: preventa con anticipo, cuotas por avance y saldo en la escritura; después, contra entrega.
  const precioUnidad = (p.precio_m2 * p.m2_vendibles) / p.unidades
  const contratos = cero()
  const anticipos = cero()
  const cuotas = cero()
  const escrituras = cero()
  for (const s of meses) {
    if (vendidas[s] <= 0) continue
    let valor: number
    if (s < entrega) {
      valor = vendidas[s] * precioUnidad * (1 - p.descuento_preventa)
      anticipos[s] += valor * p.anticipo
      const falta = 1 - avance[s]
      if (falta > EPS) {
        for (let t = s + 1; t <= finObra; t++) cuotas[t] += (valor * p.cuotas_avance * (avance[t] - avance[t - 1])) / falta
      } else {
        escrituras[entrega] += valor * p.cuotas_avance
      }
      escrituras[entrega] += valor * (1 - p.anticipo - p.cuotas_avance)
    } else {
      valor = vendidas[s] * precioUnidad
      escrituras[s] += valor
    }
    contratos[s] = valor
  }
  const cobros = meses.map((t) => anticipos[t] + cuotas[t] + escrituras[t])

  // 6. Comisiones, marketing, gastos generales e IT.
  const comisiones = meses.map((t) => -p.comision * contratos[t])
  const marketing = meses.map((t) => (t >= p.mes_inicio_preventa && t <= ultimaVenta ? -p.marketing_mes : 0))
  const gastos = meses.map((t) => (t >= 1 && t <= cierre ? -p.gastos_generales_mes : 0))
  const it = meses.map((t) => -p.it * cobros[t])
  const operativo = meses.map(
    (t) =>
      terreno[t] +
      gastosCompra[t] +
      proyecto[t] +
      construccion[t] +
      imprevistos[t] +
      supervision[t] +
      cobros[t] +
      comisiones[t] +
      marketing[t] +
      gastos[t] +
      it[t]
  )

  // 7. IUE sin deuda y flujo del proyecto.
  const iueSinDeuda = cero()
  iueSinDeuda[cierre] = -p.iue * Math.max(0, suma(operativo))
  const flujoProyecto = meses.map((t) => operativo[t] + iueSinDeuda[t])

  // 8. Crédito constructor. El tope y los desembolsos son sobre el costo de obra: los imprevistos, la
  //    supervisión y los gastos de compra los pone el capital.
  const tope = p.credito_pct * costoObra
  const vencimiento = Math.min(entrega + p.meses_repago, cierre)
  const desembolsos = cero()
  const intereses = cero()
  const pagados = cero()
  const repagos = cero()
  const saldoDeuda = cero()
  let saldo = 0
  for (const t of meses) {
    intereses[t] = (saldo * p.tasa_credito) / 12
    const capitalizado = p.capitalizar_intereses ? Math.min(intereses[t], Math.max(0, tope - saldo)) : 0
    pagados[t] = -(intereses[t] - capitalizado)
    saldo += capitalizado
    desembolsos[t] = Math.min(p.credito_pct * -construccion[t], Math.max(0, tope - saldo))
    saldo += desembolsos[t]
    const repago = t >= vencimiento ? saldo : Math.min(saldo, p.repago_escrituras * escrituras[t])
    repagos[t] = -repago
    saldo -= repago
    saldoDeuda[t] = saldo
  }

  // 9. IUE con el crédito y flujo del capital propio.
  const iue = cero()
  iue[cierre] = -p.iue * Math.max(0, suma(operativo) - suma(intereses))
  const flujoCapital = meses.map((t) => operativo[t] + desembolsos[t] + pagados[t] + repagos[t] + iue[t])

  // 10. Cobertura de la deuda con ventas firmadas.
  let porCobrar = 0
  let coberturaMinima: number | null = null
  for (const t of meses) {
    porCobrar += contratos[t] - cobros[t]
    const saldoPorCobrar = Math.max(0, porCobrar)
    if (saldoDeuda[t] > EPS) {
      const c = saldoPorCobrar / saldoDeuda[t]
      if (coberturaMinima === null || c < coberturaMinima) coberturaMinima = c
    }
  }

  // 11. Indicadores.
  const r = tasaMensual(p.tasa_exigida)
  const ingresos = suma(contratos)
  const costoTotal = ingresos - suma(operativo) + suma(intereses)
  return {
    meses,
    flujo_proyecto: flujoProyecto,
    flujo_capital: flujoCapital,
    saldo_deuda: saldoDeuda,
    van: van(flujoCapital, r),
    van_proyecto: van(flujoProyecto, r),
    tir_proyecto: tir(flujoProyecto),
    tir_capital: tir(flujoCapital),
    utilidad: ingresos - costoTotal,
    deuda_maxima: Math.max(...saldoDeuda),
    cobertura_minima: coberturaMinima,
    mes_cierre: cierre,
    mes_entrega: entrega,
  }
}

const vanConTerreno = (p: Parametros, precio: number) => flujos({ ...p, precio_terreno: precio }).van

/**
 * Precio del terreno que deja el VAN del capital en cero a la tasa exigida, sin contar los gastos de
 * compra, que se pagan aparte: cerrado (el terreno y sus gastos se pagan en el mes 0 y cada dólar ahorra
 * IUE al cierre) y, si la utilidad cambia de signo en el camino,
 * por bisección.
 */
export function precioMaximoTerreno(p: Parametros): { precio: number; metodo: "cerrado" | "biseccion" } {
  const base = flujos(p)
  const d = (1 + tasaMensual(p.tasa_exigida)) ** -base.mes_cierre
  const pendiente = (1 + p.gastos_compra_pct) * (1 - (base.utilidad > 0 ? p.iue * d : 0))
  const candidato = p.precio_terreno + base.van / pendiente
  if (Math.abs(vanConTerreno(p, candidato)) <= TOLERANCIA_VAN) return { precio: candidato, metodo: "cerrado" }
  let bajo = Math.min(p.precio_terreno, candidato)
  let alto = Math.max(p.precio_terreno, candidato)
  let paso = Math.max(1, Math.abs(base.van))
  while (vanConTerreno(p, bajo) < 0) {
    bajo -= paso
    paso *= 2
  }
  while (vanConTerreno(p, alto) > 0) {
    alto += paso
    paso *= 2
  }
  for (let i = 0; i < ITERACIONES; i++) {
    const medio = (bajo + alto) / 2
    if (vanConTerreno(p, medio) > 0) bajo = medio
    else alto = medio
  }
  return { precio: (bajo + alto) / 2, metodo: "biseccion" }
}
