/**
 * Formas de los JSON de `public/demos/`. `geomodelo.json`, `ruteo.json`, `combustible.json` y `agro.json`
 * salen del `export-web` de cada proyecto (geomodelo-retail, ruteo-reparto y acopio-soya); el resto, de `demos/build.py`.
 */

import type { Cobertura } from "./cobertura"

export type Via = { c: "t" | "p" | "s"; p: [number, number][] }

export type Hexagono = {
  h: string
  /** Habitantes según el Censo 2024; 0 si no hay manzanos o el INE no publica el dato. */
  pob: number
  /** Índice de ingreso de 1 a 5, del nivel socioeconómico del censo; 3 de relleno si `pob` es 0. */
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
  /** Estado del hexágono en el censo: con `sin_dato`, `pob` vale 0 pero hay gente que el INE no publica. */
  cob?: Cobertura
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
  /** La segunda regla: el hexágono libre con más gasto por tienda alrededor. `perdida` y `puesto`, según el modelo. */
  regla_gasto?: { regla: string; radio_km: number; sitio: Sitio; perdida: number; puesto: number }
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
  cobertura?: CoberturaCenso
  /** Intervalos de margen y probabilidad de ser el mejor de cada sitio del ranking (geomodelo-retail). */
  incertidumbre?: Incertidumbre
  /** La decisión del modelo contra la verdad de la simulación. */
  verdad?: Verdad
  /** La decisión repetida en otras ciudades simuladas. */
  replicas?: Replicas
}

export type Incertidumbre = {
  nivel: number
  simulaciones: number
  cuantiles_de: number[]
  /** Los 10 del ranking, en orden. Montos en Bs al mes. */
  sitios: {
    h: string
    margen: number
    margen_bajo: number
    margen_alto: number
    p_mejor: number
    p_top3: number
    cuantiles: number[]
  }[]
  arrepentimiento_esperado: number
}

export type Verdad = {
  aviso: string
  mape_loo: number
  /** Venta nueva estimada contra la verdadera, en hexágonos libres (sin tienda). */
  error?: { id: string; nombre: string; mape: number; sesgo: number }[]
  sitio_1: {
    h: string
    margen: number
    margen_verdad: number
    venta: number
    venta_verdad: number
    puesto_verdad: number
    venta_en_intervalo?: boolean
    margen_en_intervalo?: boolean
  }
  oraculo: { h: string; margen_verdad: number; puesto_ranking?: number | null }
  /** El titular del README: cómo le va al sitio 1 contra la verdad y qué hacer. */
  recomendacion?: string
  /** El dato de campo que cambiaría la decisión, comparado con el error donde no hay tiendas. */
  dato_campo?: string
}

export type Replicas = {
  ciudades: number
  metodos: { id: string; nombre: string; media: number; mediana: number; p90: number; mejor: number; top3: number; valores: number[] }[]
  lista_corta?: { sitios: number; mejor_dentro: number; puesto_mejor: (number | null)[]; valores: number[] }
  cobertura?: { nivel: number; valores: number[] }
  /** Las mismas ciudades con ventas que salen de otra gravedad, sin decírselo al modelo. */
  otras_gravedades?: {
    alcance_km: number
    exponente: number
    ciudades: number
    /** Qué parte de los hexágonos cubre el intervalo del modelo, en promedio de las ciudades. */
    cobertura: number
    metodos: { id: string; nombre: string; mediana: number; mejor: number; top3: number; aqui: number; puesto_aqui: number | null }[]
  }[]
}

/** Cuántos hexágonos de la grilla hay en cada estado del censo, y la cota de lo que el INE no publica. */
export type CoberturaCenso = {
  hexagonos: Record<Cobertura, number>
  /** Personas del área metropolitana que el censo no ubica en ningún hexágono. */
  sin_ubicar: number
  hexagonos_sin_dato_area: number
  /** Qué pasa si cada hexágono sin dato de la grilla tuviera a toda esa gente; `null` si no se calculó. */
  cota: {
    por_hexagono: number
    personas: number
    /** Los tres sitios de la comparación no cambian, ni con el modelo de ventas fijo ni rehaciéndolo. */
    mismos_sitios: boolean
    cambio_margen_fijo: number
    cambio_margen_rehecho: number
  } | null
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
  /** Siete métodos contra una cota inferior del manejo del día normal (ruteo-reparto). */
  metodos?: MetodosRuteo
  /** Los planes sin holgura y con 15 y 30 minutos, en días simulados con tráfico y atención variables. */
  robustez?: RobustezRuteo
  /** El plan que se recomienda: el optimizado con ventanas, resuelto con holgura. `despues` es el paso anterior. */
  recomendado?: PlanRecomendado
}

export type MetodosRuteo = {
  cota_manejo_min: number
  planes: {
    clave: string
    nombre: string
    mira_capacidad: boolean
    mira_ventanas: boolean
    km: number
    manejo_min: number
    camiones: number
    cajas_de_mas: number
    ventanas_incumplidas: number
    a_tiempo: number
    pedidos: number
    costo_bs: number
    /** % por encima de la cota: el plan está como mucho eso por encima del óptimo. `null` si pasa la capacidad. */
    sobre_cota_pct: number | null
  }[]
}

export type TardanzasSimuladas = {
  tardias_media: number
  p_alguna_tarde_pct: number
  tardias_p90: number
}

export type RobustezRuteo = {
  dias_simulados: number
  holguras_min: number[]
  planes: ({ holgura_min: number; km: number; camiones: number; costo_bs: number; histograma_tardias: number[] } & TardanzasSimuladas)[]
}

export type PlanRecomendado = Plan &
  TardanzasSimuladas & {
    holgura_min: number
    costo_bs: number
    a_tiempo: number
    pedidos: number
    manejo_min: number
    sobre_cota_pct: number
    ahorro: { km: number; km_pct: number; horas: number; horas_pct: number; costo_bs: number; costo_pct: number }
    dias_simulados: number
    histograma_tardias: number[]
    sin_holgura: { km: number; horas: number; costo_bs: number } & TardanzasSimuladas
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
  /** El tipo de cambio oficial con que arranca el simulador, con su fecha y su fuente. */
  tipo_cambio: {
    bs_por_usd: number
    fecha: string
    fuente: string
    enlace: string
    anterior: { bs_por_usd: number; hasta: string }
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
  /** La fila en la balanza hora por hora: las reglas del programa revisadas con camiones (acopio-soya). */
  cola_horaria?: ColaHoraria
  /** Lo que se recomienda contratar: el programa con la cola tolerada que eligió la fila hora por hora. */
  decision_revisada?: DecisionRevisada
}

/** Un plan del acopio evaluado en la cuenta semanal y en la fila hora por hora (promedios por campaña). */
export type EvaluacionHoraria = {
  costo_semanal_bs: number
  costo_revisado_bs: number
  sin_atender_semanal_t: number
  sin_atender_t: number
  espera_media_h: number
  parte_espera_12h_o_mas: number
  campanas_mas_de_500_t: number
}

export type ReglaCola = { dias_cola: number; silo_t: number; turnos: number[]; turnos_total: number } & EvaluacionHoraria

export type ColaHoraria = {
  aviso: string
  margen_bs_t: number
  /** Cola tolerada del programa semanal (`red.decision`). */
  dias_cola_caso: number
  /** La que eligió la simulación hora por hora. */
  dias_cola_elegida: number
  habitual: EvaluacionHoraria
  /** Cola tolerada 0, 0,5, 1 (el caso) y 2 días, evaluadas dentro de muestra. */
  reglas: ReglaCola[]
  ahorro_revisado_bs: number
}

export type ComparacionHoraria = {
  criterio: string
  n_campanas: number
  replicas: number
  ahorro_frente_a_semanal_bs: number
  ahorro_frente_a_habitual_bs: number
  revisada: EvaluacionHoraria
  semanal: EvaluacionHoraria
  habitual: EvaluacionHoraria
}

export type FilaSensibilidadHoraria = {
  clave: string
  supuesto: string
  valor: string
  cambio: string
  frase: string
  perfil: "tarde" | "parejo_recepcion" | "parejo_24h"
  variacion_diaria: number
  paciencia_h: number
  dias_cola_elegida: number
  turnos_elegidos: number
  silo_elegido_t: number
  /** La recomendada menos el programa semanal; negativo: la recomendada cuesta más. */
  ahorro_frente_a_semanal_bs: { dentro: number; fuera: number }
  sin_atender_t: { semanal: number; revisada: number }
  espera_media_h: { semanal: number; revisada: number }
  gana: boolean
}

export type DecisionRevisada = {
  aviso: string
  criterio: string
  dias_cola: number
  silo_t: Record<string, number>
  silo_total_t: number
  turnos: number[]
  turnos_total: number
  semanas_con_turnos: { semana: string; turnos: number }[]
  costo_contratado_bs: number
  /** Lo mismo que `red.decision`: el paso intermedio. */
  programa_semanal: { dias_cola: number; turnos: number[]; turnos_total: number; silo_total_t: number }
  reglas_comparadas: number[]
  dentro_de_muestra: ComparacionHoraria
  fuera_de_muestra: ComparacionHoraria & {
    costo_semanal_extra_bs: number
    margen_indiferencia_bs_t: number | null
    turnos: { min: number; max: number } | null
  }
  sensibilidad_horaria?: {
    criterio: string
    replicas: number
    /** `true`: la recomendada gana fuera de muestra con todos los supuestos probados. */
    se_sostiene: boolean
    no_gana: string[]
    filas: FilaSensibilidadHoraria[]
  }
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
  /** La mejor decisión entera con 0, 1, …, 16 turnos: costo medio por campaña en la cuenta semanal. */
  costo_por_turnos?: { turnos: number[]; costo_bs: number[]; minimo: number; turnos_decididos: number; turno_bs: number; criterio: string }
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
  /**
   * Cuánto rinde el cambio en poblaciones de compradores que no se usaron para elegirlo, como fracción
   * (0,05 = 5 % más). `antes` y `despues` son los compradores con que se eligió: su mejora está inflada.
   */
  medicion: { poblaciones: number } & Record<"ventas" | "impulso" | "metros", RangoTienda>
}

export type RangoTienda = { media: number; minimo: number; maximo: number }

/** Un hexágono de `censo.json` (censo-h3-bolivia). Lo que el INE no publica llega como `null`. */
export type HexCenso = {
  h3: string
  /** h = ficha propia del INE; g = estimado a partir de un grupo de hexágonos; s = sin dato. */
  f: "h" | "g" | "s"
  /** Personas. */
  pob: number | null
  /** Habitantes por km². */
  dens: number | null
  /** Quintil de nivel socioeconómico, de 1 (más bajo) a 5. */
  nse: number | null
  /** % con educación superior. */
  sup: number | null
  /** % con caja de salud o seguro privado. */
  seg: number | null
  /** % de hogares con internet. */
  int: number | null
  /** % que se automedica o va a la farmacia sin receta. */
  auto: number | null
  /** Personas que pone la mejor regla de reparto (solo en los `h`). */
  est: number | null
  /**
   * Intervalo de Wilson al 95 %, en % entero: [sup_bajo, sup_alto, seg_bajo, seg_alto, int_bajo,
   * int_alto, auto_bajo, auto_alto]. `null` en los sin dato; en los `g`, el del grupo.
   */
  ic: [number, number, number, number, number, number, number, number] | null
  /** 1 si alguno de los cuatro intervalos mide más que `resumen.ruido.umbral_pp`. */
  r: 0 | 1 | null
  /** Clúster LISA del error de `regla_mapa`; `null` fuera del análisis (sin ficha propia o sin vecinos). */
  cl: ClusterCenso | null
}

/** AA: la regla pone gente de más en el hexágono y en sus vecinos; BB: de menos; AB y BA: mixtos; ns: no significativo. */
export type ClusterCenso = "AA" | "BB" | "AB" | "BA" | "ns"

/** Una columna de la tabla por quintil: qué se cuenta y sobre qué. */
export type IndicadorQuintil = {
  clave: string
  nombre: string
  descripcion: string
  numerador: string[]
  denominador: string
  definicion_denominador: string
}

/** La tabla por quintil de NSE del README: `pct` = 100 × `num` / `den`, con las sumas del quintil. */
export type QuintilesCenso = {
  nota: string
  indicadores: IndicadorQuintil[]
  filas: {
    nse: number
    hexagonos: number
    personas: number
    valores: Record<string, { pct: number; num: number; den: number }>
  }[]
}

/** Un clúster LISA del error de la regla del mapa. */
export type ClusterResumen = {
  hexagonos: number
  personas_censo: number
  personas_regla: number
  distancia_mediana_km: number
}

/** I de Moran global y clústeres LISA del error de `regla_mapa`. */
export type AutocorrelacionCenso = {
  regla: string
  error: string
  vecinos: string
  permutaciones: number
  semilla: number
  alfa: number
  hexagonos: number
  islas: number
  moran_i: number
  esperado: number
  p: number
  z: number
  clusteres: Record<"AA" | "BB" | "AB" | "BA", ClusterResumen>
  no_significativos: number
  clusteres_azar: Record<"AA" | "BB" | "AB" | "BA", number>
}

/** Hexágonos con algún porcentaje ruidoso: intervalo de Wilson al 95 % más ancho que `umbral_pp`. */
export type RuidoCenso = {
  metodo: string
  umbral_pp: number
  hexagonos: number
  personas: number
  hexagonos_ruidosos: number
  personas_ruidosos: number
  grupo_r7_ruidosos: number
  grupo_r7: number
  salto_max_quintiles_pp: number
  por_indicador: Record<"sup" | "seg" | "int" | "auto", { ruidosos: number; ancho_mediano_pp: number; ancho_p90_pp: number }>
  sensibilidad_quintiles: { max_cambio_pp: number; indicador: string; quintil: number; celdas_que_cambian_al_entero: number; celdas: number }
}

/** Cuánto se equivoca una regla de reparto a una resolución H3. */
export type ReglaCenso = {
  clave: string
  resolucion: number
  hexagonos: number
  /** Fracción de la población que queda en el hexágono equivocado. */
  mal_ubicada: number
  /** Cuántos de los `n_mas_poblados` hexágonos más poblados encuentra. */
  acierto_top: number
  spearman: number
  error_mediano: number
}

/** `censo.json`: el Censo 2024 del INE por hexágono H3 en el área metropolitana de Santa Cruz. */
export type Censo = {
  aviso: string
  /** [lat, lon] de la plaza 24 de Septiembre. */
  centro: [number, number]
  resolucion: number
  resumen: {
    municipios: Record<string, string>
    manzanos: number
    hexagonos: { hexagono: number; grupo_r7: number; sin_dato: number }
    poblacion: { hexagono: number; grupo_r7: number; sin_dato: number }
    poblacion_oficial: number
    poblacion_tabla: number
    coherencia: { hexagonos: number; personas_coinciden: number; hogares_coinciden: number; seguro_faltante: number }
    nse: { componentes: string[]; alfa_cronbach: number; correlacion_min: number; estabilidad_min: number }
    linea_base: {
      n_mas_poblados: number
      mejor_regla: string
      reglas: ReglaCenso[]
      /** Personas que cada regla pone de más (+) o de menos (−) según la distancia a la plaza, y de qué lado cae cerca. */
      sesgo_por_banda: { desde_km: number[]; reglas: { clave: string; personas: number[]; lado: string }[] }
    }
    autocorrelacion: AutocorrelacionCenso
    ruido: RuidoCenso
  }
  reglas: { clave: string; nombre: string; descripcion: string }[]
  regla_mapa: string
  hexagonos: HexCenso[]
  quintiles: QuintilesCenso
  /** Qué quiere decir cada código de `cl`. */
  clusteres: Record<ClusterCenso, string>
}
