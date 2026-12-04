/**
 * El Atlas del Suelo en el navegador: la forma de `public/demos/atlas.json` (contrato versión 1 de
 * `atlas exportar-web`, repo atlas-del-suelo) y los cálculos de la página: qué proyectos compiten en la
 * ventana de entrega, qué departamentos son comparables y sus percentiles. Todo es puro: recibe los
 * datos y el caso, y devuelve cifras con su n.
 */

import type { CasoParidad, LoteEjemplo, LoteSupuestos, ZonaNormativa } from "./atlas-lote"

export type Etapa = "preventa" | "en_obra" | "a_estrenar" | "usado"
/** Una etapa o «sin dato» (`null` en el JSON). */
export type EtapaClave = Etapa | "sd"

export type Entrega = { anio: number; mes: number | null; fuente: string | null }

export type Corredor = {
  id: string
  nombre: string
  estado: "borrador" | "revisado"
  /** [lon, lat], cerrado. */
  anillo: [number, number][]
}

export type ProyectoAtlas = {
  id: string
  nombre: string | null
  corredor: string | null
  h3: string
  /** Centro de la celda H3 de resolución 9, no la coordenada exacta. */
  lon: number
  lat: number
  etapa: Etapa | null
  etapa_fuente: "titulo" | "ficha" | "registro" | "modelo" | null
  entrega: Entrega | null
  /** Avisos únicos vistos alguna vez. */
  unidades_anunciadas: number
  /** Avisos vistos en la última corrida completa. */
  unidades_disponibles: number
  oficinas: number
  primera_vez: string
  ultima_vez: string
  usd_m2_mediana: number | null
  revision: boolean
}

/** Un departamento en venta activo en `fecha_datos`. */
export type UnidadAtlas = {
  p: string | null
  c: string
  /** Dormitorios; 0 = monoambiente; null = sin dato. */
  d: number | null
  m2: number
  usd: number
  um2: number | null
  e: Etapa | null
  fa: string
  /** Ficha original del aviso; `null` en el JSON de ejemplo, para no enlazar avisos reales. */
  url: string | null
}

export type OfertaCorredor = {
  c: string
  mes: string
  n: number
  um2_p50: number | null
  um2_p10: number | null
  um2_p90: number | null
  mezcla: Record<string, number> | null
  etapa: Record<string, number> | null
}

export type Cambio = {
  fecha: string
  tipo: "nuevo_proyecto" | "cambio_precio" | "entrega_reprogramada" | "deja_de_verse"
  p: string | null
  c: string | null
  detalle: string
}

export type Atlas = {
  version: number
  ejemplo: boolean
  aviso: string
  fecha_datos: string
  primera_fecha: string
  tc: { valor: number; fecha: string; fuente: string }
  corredores: Corredor[]
  proyectos: ProyectoAtlas[]
  unidades: UnidadAtlas[]
  oferta_corredor: OfertaCorredor[]
  cambios: Cambio[]
  calidad: {
    unidades_sin_proyecto: number
    unidades_sin_dormitorios: number
    unidades_sin_etapa: number
    proyectos_con_entrega: number
    coordenadas_sospechosas_excluidas: number
    unidades_con_ficha?: number
    saltos_absurdos_excluidos?: number
  }
  /** Piloto de lote (etapa 5): aditivas; nulas si el JSON se exportó sin normativa. */
  normativa?: ZonaNormativa[] | null
  lote_supuestos?: LoteSupuestos | null
  lotes_ejemplo?: LoteEjemplo[] | null
  casos_paridad?: CasoParidad[] | null
}

/** Con menos de esto, una cifra no se muestra: «muestra insuficiente». */
export const N_MINIMO = 5

export const TIPOLOGIAS = [0, 1, 2, 3] as const
export type Tipologia = (typeof TIPOLOGIAS)[number]
export const NOMBRE_TIPO: Record<number, string> = {
  0: "Monoambiente",
  1: "1 dormitorio",
  2: "2 dormitorios",
  3: "3 dormitorios",
  4: "4 o más",
}

export const ETAPAS: EtapaClave[] = ["preventa", "en_obra", "a_estrenar", "usado", "sd"]
export const NOMBRE_ETAPA: Record<EtapaClave, string> = {
  preventa: "Preventa",
  en_obra: "En obra",
  a_estrenar: "A estrenar",
  usado: "Usado",
  sd: "Sin dato",
}

export const NOMBRE_CAMBIO: Record<Cambio["tipo"], string> = {
  nuevo_proyecto: "Proyecto nuevo",
  cambio_precio: "Cambio de precio",
  entrega_reprogramada: "Entrega reprogramada",
  deja_de_verse: "Deja de verse",
}

/** De dónde sale la entrega anunciada, en palabras. */
export const FUENTE_ENTREGA: Record<string, string> = {
  titulo: "el título del aviso",
  ficha: "la ficha del aviso",
  registro: "el registro curado",
  modelo: "la lectura del aviso",
}

export const etapaDe = (e: Etapa | null): EtapaClave => e ?? "sd"

/** Meses contados desde el año 0: así una ventana de ± meses es una resta. */
export const indiceMes = (anio: number, mes: number) => anio * 12 + mes - 1
export const mesDe = (indice: number) => ({ anio: Math.floor(indice / 12), mes: (indice % 12) + 1 })

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
export const NOMBRE_MES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]
/** «jun 2028» */
export const mesTexto = (indice: number) => {
  const { anio, mes } = mesDe(indice)
  return `${MESES[mes - 1]} ${anio}`
}
/** «4-dic-2026» a partir de «2026-12-04». */
export const fechaTexto = (iso: string) => {
  const [anio, mes, dia] = iso.split("-").map(Number)
  return `${dia}-${MESES[mes - 1]}-${anio}`
}
/** «jun 2028», o «2029 (sin mes)». */
export const entregaTexto = (entrega: Entrega | null) =>
  entrega === null ? "Sin fecha anunciada" : entrega.mes ? mesTexto(indiceMes(entrega.anio, entrega.mes)) : `${entrega.anio} (sin mes)`

/** Primer y último mes posibles de una entrega anunciada: con mes, uno solo; sin mes, el año entero. */
export function rangoEntrega(entrega: Entrega | null): [number, number] | null {
  if (!entrega) return null
  if (entrega.mes) {
    const i = indiceMes(entrega.anio, entrega.mes)
    return [i, i]
  }
  return [indiceMes(entrega.anio, 1), indiceMes(entrega.anio, 12)]
}

/** El proyecto propio, hipotético, y cómo se buscan sus comparables. */
export type Caso = {
  corredor: string
  /** Mes de la entrega propia (`indiceMes`). */
  entrega: number
  /** ± meses alrededor de la entrega propia. */
  ventana: number
  /** Porcentaje de cada tipología; no hace falta que sume 100: se reparte en proporción. */
  mezcla: Record<Tipologia, number>
  m2: [number, number]
  etapas: EtapaClave[]
  /** Si entran los departamentos de proyectos sin fecha anunciada (y los sin proyecto). */
  sinFecha: boolean
  /** Departamentos del proyecto propio. */
  total: number
}

/** `true` si la entrega anunciada cae en la ventana; `false` si cae afuera; `null` si no hay fecha. */
export function enVentana(proyecto: ProyectoAtlas, caso: Pick<Caso, "entrega" | "ventana">): boolean | null {
  const rango = rangoEntrega(proyecto.entrega)
  if (!rango) return null
  return rango[1] >= caso.entrega - caso.ventana && rango[0] <= caso.entrega + caso.ventana
}

/** Las tipologías del caso: las de porcentaje mayor que cero. */
export const tipologiasDe = (caso: Pick<Caso, "mezcla">) => TIPOLOGIAS.filter((t) => caso.mezcla[t] > 0)

/** Cuántos departamentos propios de cada tipología: reparto de `total` por restos mayores. */
export function reparto(caso: Pick<Caso, "mezcla" | "total">): Record<Tipologia, number> {
  const suma = TIPOLOGIAS.reduce<number>((s, t) => s + caso.mezcla[t], 0)
  const salida = { 0: 0, 1: 0, 2: 0, 3: 0 } as Record<Tipologia, number>
  if (suma <= 0) return salida
  const exactos = TIPOLOGIAS.map((t) => ({ t, v: (caso.mezcla[t] / suma) * caso.total }))
  exactos.forEach(({ t, v }) => (salida[t] = Math.floor(v)))
  let falta = caso.total - exactos.reduce((s, { t }) => s + salida[t], 0)
  for (const { t } of [...exactos].sort((a, b) => b.v - Math.floor(b.v) - (a.v - Math.floor(a.v)))) {
    if (falta <= 0) break
    salida[t] += 1
    falta -= 1
  }
  return salida
}

/** Percentil con interpolación lineal (el mismo del repo del atlas). */
export function percentil(ordenados: number[], q: number) {
  const k = (ordenados.length - 1) * q
  const i = Math.floor(k)
  const j = Math.min(i + 1, ordenados.length - 1)
  return ordenados[i] + (ordenados[j] - ordenados[i]) * (k - i)
}

export type Estadistica = { n: number; q: { p10: number; p50: number; p90: number } | null }

/** n, y mediana con p10 y p90 solo si n alcanza. */
export function estadistica(valores: number[]): Estadistica {
  const ordenados = [...valores].sort((a, b) => a - b)
  if (ordenados.length < N_MINIMO) return { n: ordenados.length, q: null }
  return {
    n: ordenados.length,
    q: { p10: percentil(ordenados, 0.1), p50: percentil(ordenados, 0.5), p90: percentil(ordenados, 0.9) },
  }
}

export type Indice = { proyectos: Map<string, ProyectoAtlas>; corredores: Map<string, Corredor> }
export const indexar = (datos: Atlas): Indice => ({
  proyectos: new Map(datos.proyectos.map((p) => [p.id, p])),
  corredores: new Map(datos.corredores.map((c) => [c.id, c])),
})

export const nombreProyecto = (p: ProyectoAtlas) => p.nombre ?? `Proyecto sin nombre (${p.id})`

/** Proyectos del corredor con entrega anunciada dentro de la ventana: los que competirían al entregar. */
export const competidores = (datos: Atlas, caso: Caso) =>
  datos.proyectos.filter((p) => p.corredor === caso.corredor && enVentana(p, caso) === true)

/**
 * Departamentos comparables: del corredor, de las tipologías de la mezcla, dentro del rango de m², de
 * las etapas elegidas y de proyectos que entregan en la ventana (o sin fecha, si el caso los incluye).
 */
export function comparables(datos: Atlas, indice: Indice, caso: Caso) {
  const tipos = new Set<number>(tipologiasDe(caso))
  const etapas = new Set(caso.etapas)
  return datos.unidades.filter((u) => {
    if (u.c !== caso.corredor || u.d === null || !tipos.has(u.d)) return false
    if (u.m2 < caso.m2[0] || u.m2 > caso.m2[1] || !etapas.has(etapaDe(u.e))) return false
    const proyecto = u.p ? indice.proyectos.get(u.p) : undefined
    const dentro = proyecto ? enVentana(proyecto, caso) : null
    return dentro === true || (dentro === null && caso.sinFecha)
  })
}

export type PorTipo = { tipo: number; n: number; um2: Estadistica; usd: Estadistica; m2: Estadistica }

export function porTipologia(unidades: UnidadAtlas[], tipos: readonly number[]): PorTipo[] {
  return tipos.map((tipo) => {
    const grupo = unidades.filter((u) => u.d === tipo)
    return {
      tipo,
      n: grupo.length,
      um2: estadistica(grupo.flatMap((u) => (u.um2 === null ? [] : [u.um2]))),
      usd: estadistica(grupo.map((u) => u.usd)),
      m2: estadistica(grupo.map((u) => u.m2)),
    }
  })
}

/** Lo que dicen los comparables del caso, con su n en cada cifra. */
export function resumen(datos: Atlas, indice: Indice, caso: Caso) {
  const unidades = comparables(datos, indice, caso)
  const ids = new Set(unidades.flatMap((u) => (u.p ? [u.p] : [])))
  const proyectos = [...ids].map((id) => indice.proyectos.get(id)!).filter(Boolean)
  const deSinFecha = unidades.filter((u) => {
    const p = u.p ? indice.proyectos.get(u.p) : undefined
    return !p || p.entrega === null
  }).length
  return {
    unidades,
    proyectos,
    sinProyecto: unidades.filter((u) => u.p === null).length,
    deSinFecha,
    anunciadas: proyectos.reduce((s, p) => s + p.unidades_anunciadas, 0),
    um2: estadistica(unidades.flatMap((u) => (u.um2 === null ? [] : [u.um2]))),
    porTipo: porTipologia(unidades, tipologiasDe(caso)),
    competidores: competidores(datos, caso),
  }
}
export type Resumen = ReturnType<typeof resumen>

/**
 * Un corredor para la comparación lado a lado: el segmento (tipologías de la mezcla y rango de m²)
 * en todas las etapas y entregas, la mezcla de toda la oferta del rango de m² y la oferta por etapa.
 */
export function segmento(datos: Atlas, caso: Caso, corredor: string) {
  const tipos = new Set<number>(tipologiasDe(caso))
  const enRango = datos.unidades.filter((u) => u.c === corredor && u.m2 >= caso.m2[0] && u.m2 <= caso.m2[1])
  const delSegmento = enRango.filter((u) => u.d !== null && tipos.has(u.d))
  const clavesMezcla = ["0", "1", "2", "3", "4", "sd"] as const
  const mezcla = clavesMezcla.map((clave) => ({
    clave,
    n: enRango.filter((u) => (clave === "sd" ? u.d === null : clave === "4" ? (u.d ?? -1) >= 4 : u.d === Number(clave))).length,
  }))
  const etapa = ETAPAS.map((clave) => ({ clave, n: delSegmento.filter((u) => etapaDe(u.e) === clave).length }))
  const oferta = datos.oferta_corredor
    .filter((o) => o.c === corredor)
    .sort((a, b) => b.mes.localeCompare(a.mes))[0]
  return {
    corredor,
    n: delSegmento.length,
    nRango: enRango.length,
    proyectos: new Set(delSegmento.flatMap((u) => (u.p ? [u.p] : []))).size,
    porTipo: porTipologia(delSegmento, tipologiasDe(caso)),
    mezcla,
    etapa,
    oferta: oferta ?? null,
  }
}
export type Segmento = ReturnType<typeof segmento>
