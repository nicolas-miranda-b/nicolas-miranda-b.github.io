"use client"

import { useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { CAJA, EJE } from "@/components/site/graficas"
import {
  ObraFrontera,
  ObraPlanFijo,
  ObraTitular,
  ObraVerificacion,
  type Frontera,
  type PlanFijo,
  type Titular,
  type Verificacion,
} from "@/components/site/obra-decision"
import { Cargando, Cifra, NotaDatos } from "@/components/site/ui"
import { dec, num } from "@/lib/site/format"
import { useCarga } from "@/lib/site/use-json"
import { cn } from "@/lib/utils"

type Actividad = {
  id: string
  nombre: string
  partida: string
  inicio_base: number
  fin_base: number
  inicio: number
  fin: number
  critica: boolean
  critica_base: boolean
  avance: number
  estado: "terminada" | "en curso" | "sin empezar"
}

type Opcion = {
  id: string
  nombre: string
  costo_final: number
  semana_fin: number
  fecha_fin: string
  ahorro: number
  costo_esperado: number
  ahorro_esperado: number
  p_a_tiempo: number
  p50: number
  p80: number
  ruta_critica: string[]
  cambios: { id: string; nombre: string; como: string; antes: number; despues: number; costo: number }[]
}

type Obra = {
  aviso: string
  proyecto: { nombre: string; semanas_base: number; semana_contractual: number; fecha_contractual: string; bac: number }
  corte: { semana: number; fecha: string; avance_fisico: number; avance_planificado: number }
  actividades: Actividad[]
  semanas: { semana: number; pv: number; ev: number | null; ac: number | null; ev_proyectado: number | null; ac_proyectado: number | null }[]
  indicadores: {
    spi: number
    cpi: number
    eac: { id: string; nombre: string; supuesto: string; valor: number }[]
    eac_recomendada: string
    es: { semana_fin: number; fecha_fin: string; atraso: number }
  }
  decisiones: { recomendada: string; valor_semana: { gastos_generales: number; multa: number }; opciones: Opcion[] }
  montecarlo: { corridas: number; histograma: { semanas: number[]; conteos: Record<string, number[]> } }
  linea_base: {
    costo: { regla: string; valor: number; eac: number; real: number }
    fecha: { regla: string; fin: number; earned_schedule: number; real: number }
  }
  /** Las mismas reglas en otras obras simuladas: error medio por corte (control-obra). */
  validacion?: {
    replicas?: {
      n: number
      cortes: number[]
      costo: { id: string; error: number[] }[]
      fecha: { id: string; error: number[] }[]
    }
    formula_elegida?: string
    fecha_elegida?: string
  }
  /** La decisión aplicada a la obra simulada en otros futuros (control-obra). */
  verificacion?: Verificacion
  /** Costo de cada decisión contra las semanas esperadas de término. */
  frontera?: Frontera
  /** Qué pasa si el proveedor no cumple, con el plan ya pagado. */
  sensibilidad?: { plan_fijo?: PlanFijo | null }
  /** Las cifras de apertura de la recomendada: el ahorro simulado primero, el del Monte Carlo al lado. */
  titular?: Titular
}

/**
 * Lo que dicen las otras obras simuladas al corte más cercano al de esta: el error medio del valor
 * ganado y de la regla, en el costo (fracción del costo final) y en la fecha (semanas).
 */
function enLasReplicas(datos: Obra) {
  const rep = datos.validacion?.replicas
  if (!rep || rep.cortes.length === 0) return null
  const semana = datos.corte.semana
  const i = rep.cortes.reduce((mejor, c, j) => (Math.abs(c - semana) < Math.abs(rep.cortes[mejor] - semana) ? j : mejor), 0)
  const error = (filas: { id: string; error: number[] }[], id: string) => filas.find((f) => f.id === id)?.error[i]
  const costoEv = error(rep.costo, datos.validacion?.formula_elegida ?? datos.indicadores.eac_recomendada)
  const costoRegla = error(rep.costo, "presupuesto")
  const fechaEs = error(rep.fecha, datos.validacion?.fecha_elegida ?? "es")
  const fechaRegla = error(rep.fecha, "lineal")
  if (costoEv == null || costoRegla == null || fechaEs == null || fechaRegla == null) return null
  return { n: rep.n, corte: rep.cortes[i], costoEv, costoRegla, fechaEs, fechaRegla }
}

const bs = (valor: number) => `${valor < 0 ? "−" : ""}Bs ${num(Math.abs(valor))}`
const bsM = (valor: number) => `Bs ${dec(valor / 1e6)} M`
const dos = (valor: number) => valor.toFixed(2).replace(".", ",")
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
const fecha = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`)
  return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export function ObraDemo() {
  const { datos, fallo } = useCarga<Obra>("/demos/obra.json")
  const [opcionId, setOpcionId] = useState<string | null>(null)

  if (!datos) return <Cargando fallo={fallo} />
  const { indicadores: ind, proyecto, corte, decisiones } = datos
  const eac = ind.eac.find((e) => e.id === ind.eac_recomendada)!
  const elegida = decisiones.opciones.find((o) => o.id === (opcionId ?? decisiones.recomendada))!
  const nada = decisiones.opciones.find((o) => o.id === "nada")!
  const contrato = proyecto.semana_contractual
  const semanas = datos.semanas.map((s) => ({ ...s, pvM: s.pv / 1e6, evM: s.ev && s.ev / 1e6, acM: s.ac && s.ac / 1e6, evP: s.ev_proyectado && s.ev_proyectado / 1e6, acP: s.ac_proyectado && s.ac_proyectado / 1e6 }))
  const histograma = datos.montecarlo.histograma.semanas.map((semana, i) => ({
    semana,
    corridas: datos.montecarlo.histograma.conteos[elegida.id]?.[i] ?? 0,
    tarde: semana > contrato,
  }))
  const replicas = enLasReplicas(datos)
  const lb = datos.linea_base.costo
  const reglaMasCerca = Math.abs(lb.valor - lb.real) < Math.abs(lb.eac - lb.real)
  const verificada = (id: string) => datos.verificacion?.opciones.find((o) => o.id === id)
  const recomendada = decisiones.opciones.find((o) => o.id === decisiones.recomendada)
  const simulada = verificada(elegida.id)
  const plan = datos.sensibilidad?.plan_fijo ?? undefined

  return (
    <div className="space-y-4">
      {datos.titular && datos.verificacion && recomendada && (
        <ObraTitular
          titular={datos.titular}
          nombre={recomendada.nombre}
          cambios={recomendada.cambios}
          futuros={datos.verificacion.futuros}
          corte={corte.semana}
          plan={plan}
        />
      )}
      <div className="grid gap-3 sm:grid-cols-4">
        <Cifra valor={dos(ind.spi)} texto={`índice de plazo: por cada semana planificada se avanzan ${dec(ind.spi * 7)} días`} tono="coral" />
        <Cifra valor={dos(ind.cpi)} texto="índice de costo: cada boliviano gastado rinde menos de lo presupuestado" tono="coral" />
        <Cifra valor={bsM(eac.valor)} texto={`costaría al final, contra ${bsM(proyecto.bac)} de presupuesto (${eac.nombre.split("=")[1].trim()})`} tono="ambar" />
        <Cifra valor={`semana ${ind.es.semana_fin}`} texto={`termina (${fecha(ind.es.fecha_fin)}), contra la ${contrato} del contrato`} />
      </div>

      <div className="rounded-2xl border border-linea bg-panel p-5">
        <p className="font-display text-2xl">Cómo va a la semana {corte.semana}</p>
        <p className="text-sm text-niebla">
          Avance físico {num(corte.avance_fisico * 100)} %, contra {num(corte.avance_planificado * 100)} % planificado. La curva S
          compara lo que se planificó ganar (PV), lo que se ganó (EV) y lo que se gastó (AC); desde el corte, la proyección.
        </p>
        <div className="mt-3 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={semanas} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#232c38" vertical={false} />
              <XAxis dataKey="semana" tick={EJE} tickLine={false} axisLine={{ stroke: "#232c38" }} tickFormatter={(s) => `sem ${s}`} interval={9} />
              <YAxis tick={EJE} tickLine={false} axisLine={false} tickFormatter={(v) => `${num(Number(v))} M`} width={44} />
              <Tooltip
                contentStyle={CAJA}
                labelFormatter={(s) => `Semana ${s}`}
                formatter={(v, nombre) => [bsM(Number(v) * 1e6), String(nombre)]}
              />
              <Legend wrapperStyle={{ fontSize: 11, color: "#93a0b1" }} />
              <ReferenceLine x={corte.semana} stroke="#93a0b1" strokeDasharray="4 4" label={{ value: "corte", fill: "#93a0b1", fontSize: 11, position: "insideTopLeft" }} />
              <ReferenceLine x={contrato} stroke="#ff6b5a" strokeDasharray="4 4" label={{ value: "contrato", fill: "#ff6b5a", fontSize: 11, position: "insideTopLeft" }} />
              <Line dataKey="pvM" name="Planificado (PV)" stroke="#93a0b1" strokeWidth={1.5} dot={false} isAnimationActive={false} />
              <Line dataKey="evM" name="Ganado (EV)" stroke="#45d6c4" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
              <Line dataKey="acM" name="Gastado (AC)" stroke="#f2b544" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
              <Line dataKey="evP" name="Ganado, proyectado" stroke="#45d6c4" strokeDasharray="5 4" dot={false} isAnimationActive={false} legendType="none" />
              <Line dataKey="acP" name="Gastado, proyectado" stroke="#f2b544" strokeDasharray="5 4" dot={false} isAnimationActive={false} legendType="none" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <Gantt actividades={datos.actividades} corte={corte.semana} contrato={contrato} fin={Math.max(...datos.actividades.map((a) => a.fin))} />

      <div className="rounded-2xl border border-linea bg-panel p-5">
        <p className="font-display text-2xl">¿Qué conviene hacer ahora?</p>
        <p className="max-w-3xl text-sm text-niebla">
          Cada semana de más cuesta {bs(decisiones.valor_semana.gastos_generales)} de gastos generales y, pasado el contrato,{" "}
          {bs(decisiones.valor_semana.multa)} de multa. El costo final suma lo que falta (al ritmo de costo de hoy), lo que cuesta la
          decisión, los gastos generales y la multa. Cada opción se compara por su costo esperado en {num(datos.montecarlo.corridas)}{" "}
          corridas de Monte Carlo con duraciones PERT, que cuentan también las semanas de atraso que pueden venir.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {decisiones.opciones.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setOpcionId(o.id)}
              aria-pressed={o.id === elegida.id}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors hover:border-niebla",
                o.id === elegida.id ? "border-ambar" : "border-linea"
              )}
            >
              <p className="font-medium">
                {o.nombre}
                {o.id === decisiones.recomendada && <span className="ml-2 text-xs text-ambar">recomendada</span>}
              </p>
              <p className={cn("mt-2 font-mono text-xl tabular-nums", o.semana_fin <= contrato ? "text-turquesa" : "text-coral")}>
                semana {o.semana_fin}
              </p>
              <p className="font-mono text-sm tabular-nums">{bsM(o.costo_esperado)} esperado</p>
              <p className="mt-1 text-xs text-niebla">
                {o.id === "nada"
                  ? "la línea base de la comparación"
                  : verificada(o.id)
                    ? `ahorra ${bs(verificada(o.id)!.ahorro_simulado)} en la obra simulada (el Monte Carlo prometía ${bs(o.ahorro_esperado)})`
                    : `ahorra ${bs(o.ahorro_esperado)} en promedio`}
              </p>
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <div className="space-y-2 text-sm">
            <p>
              <span className="font-medium">{elegida.nombre}:</span> termina la semana {elegida.semana_fin} ({fecha(elegida.fecha_fin)})
              si se cumple el cronograma, y en ese caso cuesta {bs(elegida.costo_final)} en total. Con los atrasos posibles, el Monte
              Carlo con que se elige le da un costo esperado de {bs(elegida.costo_esperado)}
              {elegida.id !== "nada" ? ` (${bs(nada.costo_esperado - elegida.costo_esperado)} menos que no hacer nada)` : ""}.
              {simulada && elegida.id !== "nada"
                ? ` Aplicada a la obra simulada en ${num(datos.verificacion!.futuros)} futuros, ahorra ${bs(simulada.ahorro_simulado)} (IC 95 %: ${bs(simulada.ahorro_ic95[0])} a ${bs(simulada.ahorro_ic95[1])}).`
                : ""}
            </p>
            {elegida.cambios.length > 0 && (
              <ul className="space-y-1 text-niebla">
                {elegida.cambios.map((c) => (
                  <li key={`${c.id}-${c.como}`}>
                    {c.como === "acelerar" ? "Acelerar" : "Renegociar"} {c.nombre.toLowerCase()}: de {dec(c.antes)} a {dec(c.despues)}{" "}
                    semanas, por {bs(c.costo)}.
                  </li>
                ))}
              </ul>
            )}
            <p className="text-niebla">
              Con riesgo ({num(datos.montecarlo.corridas)} corridas de Monte Carlo con duraciones PERT), termina a tiempo en el{" "}
              <span className={cn("font-mono", elegida.p_a_tiempo < 0.5 ? "text-coral" : "text-turquesa")}>
                {dec(elegida.p_a_tiempo * 100)} %
              </span>{" "}
              de los casos; la mitad de las veces, antes de la semana {dec(elegida.p50)}, y 8 de cada 10, antes de la {dec(elegida.p80)}.
              {simulada ? ` En la obra simulada, a tiempo en el ${dec(simulada.p_a_tiempo_simulado * 100)} % de los futuros.` : ""}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium">Semana de término en las corridas del Monte Carlo</p>
            <div className="mt-2 h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={histograma} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke="#232c38" vertical={false} />
                  <XAxis dataKey="semana" tick={EJE} tickLine={false} axisLine={{ stroke: "#232c38" }} />
                  <YAxis tick={EJE} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={CAJA} labelFormatter={(s) => `Semana ${s}`} formatter={(v) => [`${num(Number(v))} corridas`, "Terminan"]} />
                  <ReferenceLine x={contrato} stroke="#ff6b5a" strokeDasharray="4 4" />
                  <Bar dataKey="corridas" isAnimationActive={false} fill="#2a6f73" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {plan && datos.verificacion && (
        <ObraPlanFijo
          plan={plan}
          nombreAlternativa={decisiones.opciones.find((o) => o.id === plan.alternativa)?.nombre ?? plan.alternativa}
          futuros={datos.verificacion.futuros}
        />
      )}
      {datos.frontera && datos.titular && <ObraFrontera frontera={datos.frontera} titular={datos.titular} />}
      {datos.verificacion && (
        <ObraVerificacion
          verificacion={datos.verificacion}
          nombres={Object.fromEntries(decisiones.opciones.map((o) => [o.id, o.nombre]))}
        />
      )}

      <div className="rounded-2xl border border-linea bg-panel p-5">
        <p className="text-xs font-medium tracking-wide text-ambar uppercase">Contra las reglas de la obra</p>
        <div className="mt-2 grid gap-4 text-sm md:grid-cols-2">
          <p>
            «{datos.linea_base.costo.regla[0].toUpperCase()}
            {datos.linea_base.costo.regla.slice(1)}» da {bsM(datos.linea_base.costo.valor)}; el valor ganado,{" "}
            {bsM(datos.linea_base.costo.eac)}. La obra simulada hasta el final costó {bsM(datos.linea_base.costo.real)}.
          </p>
          <p>
            «{datos.linea_base.fecha.regla[0].toUpperCase()}
            {datos.linea_base.fecha.regla.slice(1)}» da la semana {dec(datos.linea_base.fecha.fin)}; <em>earned schedule</em>, la{" "}
            {dec(datos.linea_base.fecha.earned_schedule)}. La obra terminó en la {dec(datos.linea_base.fecha.real)}.
          </p>
        </div>
        {replicas && (
          <p className="mt-4 border-t border-linea pt-3 text-sm text-niebla">
            {reglaMasCerca ? "En esta obra la regla del costo quedó más cerca del final, pero una" : "Una"} obra es un solo
            caso. En las {num(replicas.n)} obras simuladas de la validación, al corte de la semana {replicas.corte}, el valor
            ganado se equivoca en promedio un {dec(replicas.costoEv * 100)} % del costo final y la regla un{" "}
            {dec(replicas.costoRegla * 100)} %; en la fecha, <em>earned schedule</em> erra {dec(replicas.fechaEs)} semanas y la
            proyección lineal {dec(replicas.fechaRegla)}.
          </p>
        )}
      </div>

      <NotaDatos>{datos.aviso}</NotaDatos>
    </div>
  )
}

/** Rayas para la ruta crítica: se distingue sin depender del color (daltonismo, impresión). */
const RAYADO: React.CSSProperties = {
  backgroundImage: "repeating-linear-gradient(135deg, rgba(9, 12, 17, 0.55) 0 2px, transparent 2px 5px)",
}

/** Las partidas en el tiempo: la línea base (fina) y lo real o proyectado (gruesa); en coral y rayada, la ruta crítica de hoy. */
function Gantt({ actividades, corte, contrato, fin }: { actividades: Actividad[]; corte: number; contrato: number; fin: number }) {
  const total = Math.ceil(Math.max(fin, contrato) + 2)
  const x = (semana: number) => `${(semana / total) * 100}%`
  const ancho = (desde: number, hasta: number) => `${Math.max(0.4, ((hasta - desde) / total) * 100)}%`
  return (
    <div className="rounded-2xl border border-linea bg-panel p-5">
      <p className="font-display text-2xl">Las 30 partidas en el tiempo</p>
      <p className="text-sm text-niebla">
        La línea fina es la línea base; la barra, lo real hasta el corte y lo proyectado después.{" "}
        <span className="inline-block h-2.5 w-4 rounded-sm bg-coral align-middle" style={RAYADO} aria-hidden /> ruta crítica
        de hoy (rayada) · <span className="inline-block h-2.5 w-4 rounded-sm bg-turquesa/70 align-middle" aria-hidden />{" "}
        terminada (✓) · <span className="inline-block h-2.5 w-4 rounded-sm bg-ambar/80 align-middle" aria-hidden /> en curso
        o por empezar
      </p>
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[640px]">
          {actividades.map((a) => (
            <div key={a.id} className="grid grid-cols-[13rem_1fr] items-center gap-3 py-[3px] text-xs">
              <span className="truncate text-niebla" title={a.nombre}>
                <span className="font-mono text-papel">{a.id}</span> {a.nombre}
                {a.estado === "terminada" && (
                  <span className="text-turquesa" aria-hidden>
                    {" "}
                    ✓
                  </span>
                )}
                <span className="sr-only">
                  {`: ${a.critica ? "ruta crítica, " : ""}${a.estado}, semanas ${dec(a.inicio)} a ${dec(a.fin)}`}
                </span>
              </span>
              <div className="relative h-3.5" aria-hidden>
                <span className="absolute top-1/2 h-px bg-niebla/50" style={{ left: x(a.inicio_base), width: ancho(a.inicio_base, a.fin_base) }} />
                <span
                  className={cn(
                    "absolute top-[2px] h-2.5 rounded-sm",
                    a.critica ? "bg-coral" : a.estado === "terminada" ? "bg-turquesa/70" : "bg-ambar/80"
                  )}
                  style={{ left: x(a.inicio), width: ancho(a.inicio, a.fin), ...(a.critica ? RAYADO : {}) }}
                  title={`${a.nombre}${a.critica ? " (ruta crítica)" : ""}, ${a.estado}: semanas ${dec(a.inicio)} a ${dec(a.fin)} (base ${dec(a.inicio_base)} a ${dec(a.fin_base)})`}
                />
                <span className="absolute inset-y-0 w-px bg-papel/40" style={{ left: x(corte) }} />
                <span className="absolute inset-y-0 w-px bg-coral/60" style={{ left: x(contrato) }} />
              </div>
            </div>
          ))}
          <div className="grid grid-cols-[13rem_1fr] gap-3 pt-2 text-[11px] text-niebla">
            <span />
            <div className="relative h-4">
              {Array.from({ length: Math.floor((total - 3) / 10) + 1 }, (_, i) => i * 10).map((s) => (
                <span key={s} className="absolute -translate-x-1/2" style={{ left: x(s) }}>
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
