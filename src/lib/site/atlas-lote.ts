/**
 * El piloto de lote del Atlas del Suelo en el navegador: las claves `normativa`, `lote_supuestos`,
 * `lotes_ejemplo` y `casos_paridad` de `atlas.json` (contrato versión 1, aditivas) y la **capacidad** de
 * un lote recalculada con las fórmulas de `docs/metodo.md` §22.2–22.4 del repo atlas-del-suelo
 * (`src/atlas/lote.py`), en el mismo orden de operaciones para dar los mismos números.
 *
 * El precio máximo NO se calcula aquí: la página muestra el que trae el JSON para los lotes de ejemplo
 * y, si se cambia el lote o la mezcla, pide recalcularlo con `atlas lote`.
 *
 * Sin imports, para que la prueba de Node (`tests/atlas-lote.test.mjs`) lo corra sin compilar.
 */

export type ValorRegla = number | string | boolean | null

export type ReglaNormativa = {
  clave: string
  nombre: string
  valor: ValorRegla
  unidad: string | null
  estado: "verificado" | "por_verificar"
  verificado_el: string | null
  cita: string | null
  url: string | null
  nota: string | null
}

export type ZonaNormativa = {
  zona: string
  nombre: string
  codigo: string
  corredor: string | null
  ubicacion: string
  aplicacion: string
  aviso: string
  reglas: ReglaNormativa[]
}

export type SupuestoLote = { clave: string; nombre: string; valor: number | boolean | string; unidad: string | null; fuente: string }
export type EscenarioLote = { clave: string; nombre: string; costo: number; precio: number; meses_atraso: number }
export type Dependencia = { nombre: string; repo: string; commit: string; uso: string }

export type LoteSupuestos = {
  aviso: string
  capacidad: SupuestoLote[]
  precio_maximo: SupuestoLote[]
  escenarios: EscenarioLote[]
  dependencias: Dependencia[]
}

export type LoteDatos = { superficie: number; frente: number; fondo: number | null; esquina: boolean }
/** Una tipología de la mezcla: dormitorios, m² y participación (se normaliza a suma 1). */
export type TipologiaLote = { d: number; m2: number; p: number }

export type SupuestosCapacidad = {
  vendible_computable: number
  eficiencia: number
  computable_por_planta: number
  planta_minima_m2: number
  categoria_retiro: number
  ecosostenible: boolean
  /** Sin basamento ni apoyos en las colindancias: tiene otro índice (Ley 1933/2026). */
  torre_aislada: boolean
  niveles_max: number
}

export type Limite = "indice" | "retiros" | "niveles_max"
export type ParteEdificio = "basamento" | "torre"

/** La capacidad como la escribe `capacidad_dict` del repo atlas: m² a 2 decimales, fracciones a 4. */
export type CapacidadSalida = {
  huella_m2: number
  ocupacion: number
  m2_computables_norma: number
  m2_computables: number
  limitado_por: Limite
  pisos: number
  niveles_basamento: number
  niveles_torre: number
  altura_m: number
  m2_vendibles: number
  m2_vendibles_usados: number
  m2_construidos: number
  eficiencia_efectiva: number
  unidades: { d: number; m2: number; n: number }[]
  unidades_total: number
  estacionamientos: { base: number; visitas: number; total: number }
  m2_estacionamiento: number
  area_uso_colectivo_m2: number
  plantas: { n: number; parte: ParteEdificio; m2: number; computable: number }[] | null
  avisos: string[]
}

export type PrecioTipologia = { d: number; um2: number | null; n: number | null; fuente: "tipologia" | "corredor" | "manual" | "sin_dato" }
export type SensibilidadLote = { clave: string; nombre: string; precio_maximo: number; delta: number; delta_pct: number }

export type ConfiguracionLote = {
  nombre: string
  mezcla: TipologiaLote[]
  supuestos: SupuestosCapacidad
  capacidad: CapacidadSalida
  precios: PrecioTipologia[]
  precio_m2: number | null
  absorcion: number | null
  ventas_usd: number | null
  precio_maximo: number | null
  precio_maximo_m2_lote: number | null
  incidencia: number | null
  metodo: string | null
  sensibilidad: SensibilidadLote[]
}

export type LoteEjemplo = {
  id: string
  nombre: string
  hipotetico: boolean
  zona: string
  corredor: string | null
  lote: LoteDatos
  configuraciones: ConfiguracionLote[]
}

/** Las reglas numéricas que usa el cálculo (`Norma` de `lote.py`). */
export type Norma = {
  zona: string
  ia: number
  ia_torre: number
  rfo: number
  lmc: number
  niveles_basamento: number
  altura_piso: number
  apoyo: number
  retiro: number[]
  incremento: number[]
  incentivo_eco: number
  eco_minimo: number
  est_mayor_80: number
  est_menor_80: number
  est_visitas: number
  modulo_est: number
  uso_colectivo: number
}

export type CasoCapacidad = {
  id: string
  tipo: "capacidad"
  zona: string
  lote: LoteDatos
  norma: Norma
  mezcla: TipologiaLote[]
  supuestos: SupuestosCapacidad
  salida: CapacidadSalida
}

export type CasoResidual = {
  id: string
  tipo: "precio_maximo"
  descripcion: string
  parametros: Record<string, number | boolean>
  salida: { precio_maximo: number; metodo: string; ventas_usd: number }
}

export type CasoParidad = CasoCapacidad | CasoResidual

export const EPS = 1e-9
/** El cuadro de estacionamientos separa los departamentos de más y de menos de 80 m² (art. 539). */
export const UMBRAL_ESTACIONAMIENTO_M2 = 80

/**
 * `round(x, d)` de Python: redondeo al decimal más cercano sobre el valor exacto del número, y en un
 * empate exacto, al par. Así los m² redondeados son los mismos que los del JSON.
 */
export function redondear(x: number, d = 2): number {
  if (!Number.isFinite(x)) return x
  const signo = x < 0 ? -1 : 1
  const exacto = Math.abs(x).toFixed(60)
  const [entero, decimales = ""] = exacto.split(".")
  const resto = decimales.slice(d)
  if (/^50*$/.test(resto)) {
    const cabeza = decimales.slice(0, d)
    const truncado = Number(d > 0 ? `${entero}.${cabeza}` : entero)
    const ultimo = Number((d > 0 ? cabeza : entero).slice(-1))
    const valor = ultimo % 2 === 0 ? truncado : truncado + 10 ** -d
    return signo * Number(valor.toFixed(d))
  }
  return signo * Number(Math.abs(x).toFixed(d))
}

/** `:g` de Python para los avisos: hasta 6 cifras significativas, sin ceros de más. */
const g = (x: number) => String(Number(x.toPrecision(6)))

const REGLAS_NORMA = {
  ia: "indice_aprovechamiento",
  ia_torre: "indice_aprovechamiento_torre_aislada",
  rfo: "retiro_frontal_obligatorio",
  lmc: "linea_maxima_construccion",
  niveles_basamento: "niveles_basamento",
  altura_piso: "altura_piso_a_piso",
  apoyo: "apoyo_colindancias_basamento",
  incentivo_eco: "incentivo_ecosostenible",
  eco_minimo: "superficie_minima_ecosostenible",
  est_mayor_80: "estacionamiento_mayor_80",
  est_menor_80: "estacionamiento_menor_80",
  est_visitas: "estacionamiento_visitas",
  modulo_est: "modulo_estacionamiento",
  uso_colectivo: "area_uso_colectivo",
} as const

const numeroDe = (zona: ZonaNormativa, clave: string): number | null => {
  const regla = zona.reglas.find((r) => r.clave === clave)
  return regla && typeof regla.valor === "number" ? regla.valor : null
}

/** `Norma.desde_zona`: las reglas numéricas de la zona; `null` si falta alguna. */
export function normaDesdeZona(zona: ZonaNormativa): Norma | null {
  const valores: Record<string, number> = {}
  for (const [campo, clave] of Object.entries(REGLAS_NORMA)) {
    const valor = numeroDe(zona, clave)
    if (valor === null) return null
    valores[campo] = valor
  }
  const retiro = ["retiro_primera_categoria", "retiro_segunda_categoria", "retiro_tercera_categoria"].map((c) => numeroDe(zona, c))
  const incremento = ["incremento_torre_primera", "incremento_torre_segunda", "incremento_torre_tercera"].map((c) => numeroDe(zona, c))
  if ([...retiro, ...incremento].some((v) => v === null)) return null
  return {
    zona: zona.zona,
    ia: valores.ia,
    ia_torre: valores.ia_torre,
    rfo: valores.rfo,
    lmc: valores.lmc,
    niveles_basamento: Math.trunc(valores.niveles_basamento),
    altura_piso: valores.altura_piso,
    apoyo: valores.apoyo,
    retiro: retiro as number[],
    incremento: incremento as number[],
    incentivo_eco: valores.incentivo_eco,
    eco_minimo: valores.eco_minimo,
    est_mayor_80: valores.est_mayor_80,
    est_menor_80: valores.est_menor_80,
    est_visitas: valores.est_visitas,
    modulo_est: valores.modulo_est,
    uso_colectivo: valores.uso_colectivo,
  }
}

export const profundidad = (lote: LoteDatos) => (lote.fondo !== null ? lote.fondo : lote.superficie / lote.frente)

/** Superficie de la planta del nivel `nivel` (1 = planta baja), §22.2. */
export function planta(lote: LoteDatos, norma: Norma, sup: SupuestosCapacidad, nivel: number): [ParteEdificio, number] {
  const frente = lote.frente
  const fondo = profundidad(lote)
  const i = sup.categoria_retiro - 1
  const basamento = sup.torre_aislada ? 0 : norma.niveles_basamento
  if (nivel <= basamento) {
    const frontal = nivel === 1 ? norma.rfo : norma.lmc
    const ancho = frente - (lote.esquina ? frontal : 0)
    const prof = fondo - frontal
    if (ancho <= 0 || prof <= 0) return ["basamento", 0]
    const colindancias = lote.esquina ? prof + ancho : 2 * prof + ancho
    return ["basamento", Math.max(0, ancho * prof - (1 - norma.apoyo) * colindancias * norma.retiro[i])]
  }
  const k = nivel - basamento
  const r = norma.retiro[i] + norma.incremento[i] * k
  const ancho = frente - (lote.esquina ? norma.rfo + r : 2 * r)
  const prof = fondo - norma.rfo - r
  return ["torre", ancho > 0 && prof > 0 ? ancho * prof : 0]
}

/** Participaciones que suman 1, en proporción a lo que se dio. */
export function normalizarMezcla(mezcla: TipologiaLote[]): TipologiaLote[] {
  const total = mezcla.reduce((s, t) => s + t.p, 0)
  return mezcla.map((t) => ({ ...t, p: t.p / total }))
}

/** Departamentos por tipología sin pasarse de los m² vendibles, §22.4. */
export function repartir(vendibles: number, mezclaDada: TipologiaLote[]) {
  const mezcla = normalizarMezcla(mezclaDada)
  const promedio = mezcla.reduce((s, t) => s + t.p * t.m2, 0)
  const total = Math.floor(vendibles / promedio + EPS)
  const cantidades = mezcla.map((t) => Math.floor(total * t.p + EPS))
  let usados = cantidades.reduce((s, n, j) => s + n * mezcla[j].m2, 0)
  const restos = mezcla
    .map((_, j) => j)
    .sort((a, b) => {
      const ra = -(total * mezcla[a].p - cantidades[a])
      const rb = -(total * mezcla[b].p - cantidades[b])
      return ra !== rb ? ra - rb : a - b
    })
  for (const j of restos) {
    if (cantidades.reduce((s, n) => s + n, 0) >= total) break
    if (usados + mezcla[j].m2 <= vendibles + EPS) {
      cantidades[j] += 1
      usados += mezcla[j].m2
    }
  }
  return mezcla.map((t, j) => ({ d: t.d, m2: t.m2, n: cantidades[j] }))
}

export function estacionamientos(unidades: { m2: number; n: number }[], norma: Norma) {
  const grandes = unidades.filter((u) => u.m2 >= UMBRAL_ESTACIONAMIENTO_M2).reduce((s, u) => s + u.n, 0)
  const chicos = unidades.filter((u) => u.m2 < UMBRAL_ESTACIONAMIENTO_M2).reduce((s, u) => s + u.n, 0)
  const base = Math.ceil(grandes * norma.est_mayor_80 - EPS) + Math.ceil(chicos * norma.est_menor_80 - EPS)
  const visitas = Math.ceil(base * norma.est_visitas - EPS)
  return { base, visitas, total: base + visitas }
}

export type Capacidad = {
  lote: LoteDatos
  norma: Norma
  supuestos: SupuestosCapacidad
  mezcla: TipologiaLote[]
  plantas: { n: number; parte: ParteEdificio; m2: number; computable: number }[]
  limitado_por: Limite
  m2_computables_norma: number
  m2_computables: number
  m2_vendibles: number
  unidades: { d: number; m2: number; n: number }[]
  m2_vendibles_usados: number
  estacionamientos: { base: number; visitas: number; total: number }
  m2_estacionamiento: number
  m2_construidos: number
  area_uso_colectivo_m2: number
  avisos: string[]
}

/**
 * La capacidad del lote (`capacidad_con_norma`, §22.3–22.4). Con `zona`, además avisa si el lote está
 * por debajo de la superficie o el frente mínimos verificados.
 */
export function capacidad(
  lote: LoteDatos,
  norma: Norma,
  mezclaDada: TipologiaLote[],
  sup: SupuestosCapacidad,
  zona: ZonaNormativa | null = null
): Capacidad {
  const mezcla = normalizarMezcla(mezclaDada)
  const ia = sup.torre_aislada ? norma.ia_torre : norma.ia
  const eco = sup.ecosostenible && lote.superficie >= norma.eco_minimo - EPS
  const objetivo = ia * (1 + (eco ? norma.incentivo_eco : 0)) * lote.superficie
  const plantas: Capacidad["plantas"] = []
  let acumulado = 0
  let limitado: Limite = "niveles_max"
  for (let nivel = 1; nivel <= sup.niveles_max; nivel += 1) {
    const [parte, m2] = planta(lote, norma, sup, nivel)
    if (m2 < sup.planta_minima_m2 || m2 <= 0) {
      limitado = "retiros"
      break
    }
    const usa = Math.min(m2 * sup.computable_por_planta, objetivo - acumulado)
    plantas.push({ n: nivel, parte, m2, computable: usa })
    acumulado += usa
    if (acumulado >= objetivo - EPS) {
      limitado = "indice"
      break
    }
  }
  const vendibles = acumulado * sup.vendible_computable
  const unidades = vendibles > 0 ? repartir(vendibles, mezcla) : mezcla.map((t) => ({ d: t.d, m2: t.m2, n: 0 }))
  const usados = unidades.reduce((s, u) => s + u.n * u.m2, 0)
  const est = estacionamientos(unidades, norma)
  const m2Est = est.total * norma.modulo_est
  const construidos = Math.max(usados / sup.eficiencia, acumulado + m2Est)
  const totalUnidades = unidades.reduce((s, u) => s + u.n, 0)
  const colectiva = totalUnidades > 20 ? norma.uso_colectivo * lote.superficie : 0

  const avisos: string[] = []
  if (zona) {
    const minimos: [string, number, string][] = [
      [lote.esquina ? "superficie_minima_esquina" : "superficie_minima_lote", lote.superficie, "m²"],
      [lote.esquina ? "frente_minimo_esquina" : "frente_minimo", lote.frente, "m"],
    ]
    for (const [clave, valor, unidad] of minimos) {
      const regla = zona.reglas.find((r) => r.clave === clave)
      if (regla && regla.estado === "verificado" && typeof regla.valor === "number" && valor < regla.valor - EPS) {
        avisos.push(`${regla.nombre}: ${g(regla.valor)} ${unidad}; el lote tiene ${g(valor)} ${unidad}`)
      }
    }
  }
  if (sup.ecosostenible && lote.superficie < norma.eco_minimo - EPS) {
    avisos.push(`Sin incentivo ecosostenible: pide ${g(norma.eco_minimo)} m² de terreno`)
  }
  if (limitado === "retiros") avisos.push("Los retiros no dejan llegar al índice de aprovechamiento: la torre se angosta antes")
  else if (limitado === "niveles_max") avisos.push("Se cortó en el tope de niveles del cálculo")
  if (acumulado > 0 && construidos <= acumulado + m2Est + EPS && m2Est > 0) {
    avisos.push("La eficiencia supuesta no deja lugar a los estacionamientos: se usan computables + estacionamientos")
  }

  return {
    lote,
    norma,
    supuestos: sup,
    mezcla,
    plantas,
    limitado_por: limitado,
    m2_computables_norma: objetivo,
    m2_computables: acumulado,
    m2_vendibles: vendibles,
    unidades,
    m2_vendibles_usados: usados,
    estacionamientos: est,
    m2_estacionamiento: m2Est,
    m2_construidos: construidos,
    area_uso_colectivo_m2: colectiva,
    avisos,
  }
}

/** La capacidad con el redondeo de `capacidad_dict`: la misma forma que la `salida` del JSON. */
export function capacidadSalida(cap: Capacidad): CapacidadSalida {
  const huella = cap.plantas.length ? cap.plantas[0].m2 : 0
  const usados = cap.m2_vendibles_usados
  return {
    huella_m2: redondear(huella),
    ocupacion: redondear(huella / cap.lote.superficie, 4),
    m2_computables_norma: redondear(cap.m2_computables_norma),
    m2_computables: redondear(cap.m2_computables),
    limitado_por: cap.limitado_por,
    pisos: cap.plantas.length,
    niveles_basamento: cap.plantas.filter((p) => p.parte === "basamento").length,
    niveles_torre: cap.plantas.filter((p) => p.parte === "torre").length,
    altura_m: redondear(cap.plantas.length * cap.norma.altura_piso),
    m2_vendibles: redondear(cap.m2_vendibles),
    m2_vendibles_usados: redondear(usados),
    m2_construidos: redondear(cap.m2_construidos),
    eficiencia_efectiva: redondear(cap.m2_construidos > 0 ? usados / cap.m2_construidos : 0, 4),
    unidades: cap.unidades.map((u) => ({ d: u.d, m2: u.m2, n: u.n })),
    unidades_total: cap.unidades.reduce((s, u) => s + u.n, 0),
    estacionamientos: { ...cap.estacionamientos },
    m2_estacionamiento: redondear(cap.m2_estacionamiento),
    area_uso_colectivo_m2: redondear(cap.area_uso_colectivo_m2),
    plantas: cap.plantas.map((p) => ({ n: p.n, parte: p.parte, m2: redondear(p.m2), computable: redondear(p.computable) })),
    avisos: [...cap.avisos],
  }
}

/** El comando que recalcula el precio máximo de un lote cambiado (`atlas lote`, §22). */
export function comandoLote(zona: string, lote: LoteDatos, mezcla: TipologiaLote[], torreAislada = false) {
  const total = mezcla.reduce((s, t) => s + t.p, 0) || 1
  const partes = mezcla.map((t) => `${t.d}:${g(t.m2)}:${g(Math.round((t.p / total) * 1000) / 10)}`).join(",")
  return [
    "atlas lote",
    `--zona ${zona}`,
    `--superficie ${g(lote.superficie)}`,
    `--frente ${g(lote.frente)}`,
    lote.fondo !== null ? `--fondo ${g(lote.fondo)}` : "",
    lote.esquina ? "--esquina" : "",
    torreAislada ? "--torre-aislada" : "",
    `--mezcla ${partes}`,
  ]
    .filter(Boolean)
    .join(" ")
}
