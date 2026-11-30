/**
 * Formas de los JSON de `public/demos/`. `geomodelo.json`, `ruteo.json`, `combustible.json` y `agro.json`
 * salen del `export-web` de cada proyecto (geomodelo-retail, ruteo-reparto y acopio-soya); el resto, de `demos/build.py`.
 */

export type Via = { c: "t" | "p" | "s"; p: [number, number][] }

export type Hexagono = {
  h: string
  pob: number
  ing: number
  dem: number
  comp: number
  venta: number
  canibal: number
  neta: number
  afecta: [number, number][]
  /** Bs por m² al mes (simulado). */
  alquiler?: number
  /** Margen de contribución de abrir aquí, en Bs al mes: puede ser negativo. */
  margen?: number
}

/** Un sitio candidato, con su venta, sus costos y su margen (Bs al mes). */
export type Sitio = {
  h: string
  lon: number
  lat: number
  zona: string
  puesto: number | null
  puesto_neta: number | null
  puesto_libres: number
  venta: number
  canibal: number
  neta: number
  alquiler: number
  alquiler_mes: number
  costo_fijo: number
  margen: number
  comp: number
  propia_km: number
  troncal_km: number
  pob_2km: number
}

export type Comparacion = {
  unidades: string
  supuestos: { local_m2: number; margen_bruto: number; costo_fijo: number }
  ranking: string[]
  sitios: Sitio[]
  por_que: string
  dato_campo: string
}

export type Sensibilidad = {
  rango_quiebre: [number, number]
  factores: {
    id: "alquiler" | "demanda" | "exponente"
    nombre: string
    valores: { mult: number; valor: number; ganador: string; margen: number; cambia: boolean; sitios: number[] }[]
  }[]
  quiebres: {
    factor: string
    nombre: string
    contra: string
    rival: string | null
    mult: number | null
    umbral: number | null
    unidad: string
    en_rango: boolean
  }[]
}

export type LineaBase = {
  regla: string
  criterio: string
  radio_km: number
  distancia_km: number
  regla_sitio: Sitio
  modelo_sitio: Sitio
  perdida: number
  puesto: number
  libres: number
}

export type Validacion = {
  metodo: string
  tiendas: number
  modelos: { id: string; nombre: string; mape: number; sesgo: number }[]
  elegido: string
}

export type Geomodelo = {
  centro: [number, number]
  hexagonos: Hexagono[]
  propias: { h: string; lon: number; lat: number; venta: number }[]
  competencia: [number, number][]
  mejores: string[]
  resumen: { hexagonos: number; poblacion: number; demanda: number; venta_red: number }
  comparacion?: Comparacion
  sensibilidad?: Sensibilidad
  linea_base?: LineaBase | null
  validacion?: Validacion
}

export type Ruta = {
  vehiculo: number
  paradas: number[]
  km: number
  min: number
  carga: number
  linea: [number, number][]
}

export type Plan = { rutas: Ruta[]; km: number; horas: number; vehiculos: number; ruta_mas_larga_min: number }

export type Ruteo = {
  deposito: [number, number]
  clientes: { lon: number; lat: number; cajas: number }[]
  capacidad: number
  antes: Plan
  despues: Plan
  ahorro: { km: number; km_pct: number; horas: number; horas_pct: number }
  red: { nodos: number; tramos: number }
  /** Los días normal, de demanda alta y sin solución, con el plan manual y el optimizado (ruteo-reparto). */
  escenarios?: Record<"normal" | "demanda_alta" | "sin_solucion", DiaReparto>
  /** Qué recupera el día sin solución (ruteo-reparto). */
  recuperacion?: Recuperacion
}

/** Un plan de un día, medido: costo en Bs por día, km, horas en ruta y entregas a tiempo. */
export type PlanDia = {
  km: number
  horas: number
  camiones: number
  vueltas: number
  costo_bs: number
  a_tiempo_pct: number
  a_tiempo: number
  entregados: number
  no_entregados: number
  cajas_de_mas: number
  horas_extra: number
  completo: boolean
}

export type DiaReparto = {
  nombre: string
  regla: string
  pedidos: number
  cajas: number
  capacidad_flota: number
  faltan_cajas: number
  manual: PlanDia
  optimizado: PlanDia
}

export type Recuperacion = {
  escenario: string
  faltan_cajas: number
  pedidos_fuera: number
  recomendada: string
  salidas: {
    clave: string
    nombre: string
    nota: string
    factible: boolean
    cumple: boolean
    km: number
    horas: number
    camiones: number
    costo_bs: number
    a_tiempo_pct: number
  }[]
}

export type Combustible = {
  dias: number
  unidades: {
    unidad: string
    base: number
    km: number[]
    l100: number[]
    litros: number[]
    alerta: number[]
    real: number[]
  }[]
  resumen: {
    inyectadas: number
    detectadas: number
    falsas: number
    litros: number
    robos: number
    robos_detectados: number
    ralenti_dias_hasta_alerta: number | null
    dias_unidad: number
  }
}

export type Operacion = {
  dias: {
    fecha: string
    toneladas: number
    litros: number
    l_t: number
    disponibilidad: number
    planta_tpd: number
    recuperacion: number
    diesel_bs: number
    costo_diesel_bs: number
  }[]
  flota: { equipo: string; l_t: number; toneladas: number }[]
  simulador: {
    toneladas_mes: number
    litros_por_tonelada: number
    planta_t_mes: number
    ley_zn_pct: number
    ley_ag_gpt: number
    recuperacion_pct: number
    pagable_pct: number
    otros_costos_usd_t: number
    diesel_bs: number
    tipo_cambio: number
    zinc_usd_t: number
    plata_usd_oz: number
  }
}

export type Agro = {
  zonas: { zona: string; ha: number; factor: number; normal_mm: number; curva: number[] }[]
  campanas: { campana: number; mm: Record<string, number> }[]
  historia: { zona: string; campana: number; mm: number; t_ha: number }[]
  modelo: { a: number; b: number; c: number; r2: number; mae: number }
  planta: { participacion: number; recepcion_t_dia: number; dias_semana: number; camion_t: number; primera_semana: string }
  /** El modelo por tramos que eligió la validación dejando una campaña fuera (acopio-soya). */
  modelo_tramos?: ModeloTramos
  /** La red de acopio y lo que conviene contratar antes de la cosecha (acopio-soya). */
  red?: RedAcopio
}

export type PlanAcopio = {
  costo_bs: { flete: number; tarifas: number; silo: number; turnos: number; penalidad: number; total: number }
  sin_atender_t: number
  recibido_t: { planta: number; terceros: number }
  silo_t: Record<string, number>
  turnos: number[]
  cola_max_t: number
  uso: {
    cosecha_t: number[]
    planta_t: number[]
    terceros_t: number[]
    capacidad_planta_t: number[]
    turnos: number[]
    silo_t: number[]
    cola_t: number[]
    sin_atender_t: number[]
  }
}

export type NombrePlan = "habitual" | "robusto" | "perfecto"
export type EscenarioAcopio = "seco" | "normal" | "lluvioso"

export type RedAcopio = {
  aviso: string
  moneda: "Bs"
  unidad: "t"
  horizonte: string
  primera_semana: string
  supuestos: {
    flete_bs_t_km: number
    rodeo: number
    silo_bs_t: number
    silo_tope_t: number
    silo_bolsa_t: number
    turno_bs: number
    turno_t: number
    turnos_tope_semana: number
    margen_bs_t: number
    dias_cola: number
  }
  destinos: {
    clave: "planta" | "terceros"
    nombre: string
    lat: number
    lon: number
    recepcion_t_dia: number
    dias_semana: number
    tarifa_bs_t: number
    propio: boolean
  }[]
  pesos: { criterio: string; campanas: number[]; peso: number }
  decision: {
    silo_t: Record<string, number>
    silo_total_t: number
    turnos: number[]
    turnos_total: number
    semanas_con_turnos: { semana: string; turnos: number }[]
    costo_contratado_bs: number
    n_campanas: number
    campanas_con_sin_atender: Record<NombrePlan, number>
  }
  planes: Record<EscenarioAcopio, { campana: number } & Record<NombrePlan, PlanAcopio>>
  esperado_bs: Record<NombrePlan, number>
  sin_atender_esperado_t: Record<NombrePlan, number>
  valor_informacion_bs: number
  ahorro_robusto_bs: number
  /** Cada campaña decidida sin ella y operada con su cosecha simulada (prueba fuera de muestra). */
  fuera_de_muestra: {
    criterio: string
    n_campanas: number
    esperado_bs: Record<NombrePlan, number>
    sin_atender_esperado_t: Record<NombrePlan, number>
    campanas_con_sin_atender: Record<NombrePlan, number[]>
    no_alcanza: Record<string, number>
    ahorro_robusto_bs: number
    valor_informacion_bs: number
    turnos: { min: number; max: number }
    silo_t: { min: number; max: number }
  }
}

/** t/ha relativas = nivel + pendiente_seca·min(x − quiebre_seco, 0) + pendiente_humeda·max(x − quiebre_humedo, 0), x = mm/1000. */
export type ModeloTramos = {
  nivel: number
  pendiente_seca: number
  pendiente_humeda: number
  quiebre_seco: number
  quiebre_humedo: number
  limites: [number, number]
  elegido: boolean
  r2: number
  mae: number
  r2_fuera: number
  mae_fuera: number
}

export type Gondola = {
  id: string
  cat: string
  caja: [number, number, number, number]
  alto: number
  ventas: number
  plan: number
  impulso: number
  pasan: number
}

export type EscenarioTienda = {
  gondolas: Gondola[]
  calor: [number, number, number][]
  viajes: { p: [number, number][]; t0: number }[]
  kpi: { ventas: number; impulso: number; zona_fria_pct: number; metros: number }
}

export type Tienda = {
  ancho: number
  fondo: number
  celda: number
  entrada: [number, number]
  caja: [number, number]
  compradores: number
  probados: number
  cambio: { a: string; b: string; cat_a: string; cat_b: string }
  antes: EscenarioTienda
  despues: EscenarioTienda
}
