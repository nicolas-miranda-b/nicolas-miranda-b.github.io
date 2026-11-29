"use client"

import { useState } from "react"
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { Cifra } from "@/components/site/ui"
import { bs, num } from "@/lib/site/format"
import type { EscenarioAcopio, NombrePlan, RedAcopio } from "@/lib/site/types"

const EJE = { fill: "#93a0b1", fontSize: 11 }
const CAJA = { background: "#0f141b", border: "1px solid #232c38", borderRadius: 8, fontSize: 12 }
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

const ESCENARIOS: { id: EscenarioAcopio; nombre: string }[] = [
  { id: "seco", nombre: "Seca" },
  { id: "normal", nombre: "Normal" },
  { id: "lluvioso", nombre: "Lluviosa" },
]
const PLANES: { id: NombrePlan; nombre: string; ayuda: string }[] = [
  { id: "habitual", nombre: "Habitual", ayuda: "Todo a la planta propia, sin contratar nada: lo que no entra hace cola." },
  { id: "robusto", nombre: "Recomendado", ayuda: "Lo que conviene contratar antes de saber cómo viene el año." },
  { id: "perfecto", nombre: "Sabiendo el año", ayuda: "El mejor plan si se supiera la cosecha de antemano: un límite, no una opción." },
]

/** "14 abr": la semana, a partir del lunes en que empieza. */
function semana(iso: string) {
  const dia = new Date(`${iso}T12:00:00Z`)
  return `${dia.getUTCDate()} ${MESES[dia.getUTCMonth()]}`
}

/** Qué conviene contratar antes de la cosecha: el plan habitual contra el recomendado, por campaña. */
export function AcopioRed({ red }: { red: RedAcopio }) {
  const [escenario, setEscenario] = useState<EscenarioAcopio>("normal")
  const [plan, setPlan] = useState<NombrePlan>("robusto")
  const { decision, fuera_de_muestra: fuera } = red
  const cortas = fuera.campanas_con_sin_atender.robusto
  const elegido = red.planes[escenario]
  const activo = elegido[plan]
  const inicio = new Date(`${red.primera_semana}T12:00:00Z`)
  const semanas = activo.uso.cosecha_t.map((_, i) => {
    const dia = new Date(inicio.getTime() + i * 7 * 86_400_000)
    return {
      semana: `${dia.getUTCDate()} ${MESES[dia.getUTCMonth()]}`,
      planta: activo.uso.planta_t[i],
      terceros: activo.uso.terceros_t[i],
      perdida: activo.uso.sin_atender_t[i],
      capacidad: activo.uso.capacidad_planta_t[i],
      cola: activo.uso.cola_t[i],
    }
  })
  const turnos = decision.semanas_con_turnos.map((s) => `${s.turnos} la semana del ${semana(s.semana)}`)
  const contratar =
    decision.turnos_total > 0
      ? `${decision.turnos_total} turnos extra de recepción (${turnos.join(", ")})`
      : "ningún turno extra"
  const silo = decision.silo_total_t > 0 ? `${num(decision.silo_total_t)} t de silo bolsa` : "ningún silo bolsa"

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5">
      <p className="font-display text-2xl">¿Qué contrato antes de la cosecha?</p>
      <p className="max-w-3xl text-sm text-niebla">
        La planta propia recibe {num(red.destinos[0].recepcion_t_dia)} t por día. Antes de la campaña se pueden reservar turnos
        extra (Bs {num(red.supuestos.turno_bs)} cada uno, {num(red.supuestos.turno_t)} t más) o silo bolsa en el campo (Bs{" "}
        {num(red.supuestos.silo_bs_t)} por t), y en la cosecha mandar grano a un acopio de terceros (Bs{" "}
        {num(red.destinos[1]?.tarifa_bs_t ?? 0)} por t). Un programa entero (turnos y bolsas enteros) decide qué contratar
        mirando las {decision.n_campanas} campañas de la historia a la vez.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Cifra valor={`${decision.turnos_total} turnos`} texto={`y ${silo}: es lo que conviene reservar`} tono="ambar" />
        <Cifra
          valor={`${bs(fuera.ahorro_robusto_bs)}`}
          texto={`de ahorro por campaña frente al plan habitual, con cada una de las ${fuera.n_campanas} decidida sin sus propios datos (con ellos, ${bs(red.ahorro_robusto_bs)})`}
          tono="turquesa"
        />
        <Cifra
          valor={`${fuera.campanas_con_sin_atender.habitual.length} de ${fuera.n_campanas}`}
          texto={`campañas dejan soya sin atender con el plan habitual; con el recomendado, ${cortas.length}${cortas.length ? ` (${cortas.join(", ")})` : ""}, decidiendo cada una sin sus propios datos`}
          tono={fuera.campanas_con_sin_atender.habitual.length ? "coral" : "turquesa"}
        />
      </div>
      <p className="mt-3 text-sm">
        Recomendación: reservar {contratar} y {silo}. Saber de antemano cómo viene el año valdría{" "}
        {bs(red.valor_informacion_bs)} más por campaña: es lo máximo que convendría pagar por un mejor pronóstico.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {ESCENARIOS.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => setEscenario(e.id)}
            aria-pressed={escenario === e.id}
            className="rounded-lg border border-linea px-3 py-1.5 text-xs hover:border-niebla aria-pressed:border-ambar aria-pressed:text-ambar"
          >
            {e.nombre} · {red.planes[e.id].campana}
          </button>
        ))}
        <span className="mx-1 hidden h-4 w-px bg-linea sm:block" />
        {PLANES.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPlan(p.id)}
            aria-pressed={plan === p.id}
            className="rounded-full border border-linea px-3 py-1 text-xs hover:border-niebla aria-pressed:border-papel aria-pressed:bg-papel aria-pressed:text-tinta"
          >
            {p.nombre}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-niebla">{PLANES.find((p) => p.id === plan)!.ayuda}</p>

      <div className="mt-3 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <p className="text-sm font-medium">Dónde se recibe la soya, semana a semana (t)</p>
          <div className="mt-2 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={semanas} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#232c38" vertical={false} />
                <XAxis dataKey="semana" tick={EJE} tickLine={false} axisLine={{ stroke: "#232c38" }} interval={1} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} tickFormatter={(v) => `${num(Number(v) / 1000)} mil`} width={52} />
                <Tooltip
                  contentStyle={CAJA}
                  cursor={{ fill: "#151c26" }}
                  formatter={(v, nombre) => [`${num(Number(v))} t`, String(nombre)]}
                />
                <Legend wrapperStyle={{ fontSize: 11, color: "#93a0b1" }} />
                <Bar dataKey="planta" name="Planta propia" stackId="a" fill="#2a6f73" isAnimationActive={false} />
                <Bar dataKey="terceros" name="Acopio de terceros" stackId="a" fill="#f2b544" isAnimationActive={false} />
                <Bar dataKey="perdida" name="Sin atender" stackId="a" fill="#ff6b5a" isAnimationActive={false} />
                <Line
                  dataKey="capacidad"
                  name="Capacidad de la planta"
                  type="stepAfter"
                  stroke="#f4f1ea"
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="overflow-x-auto">
          <p className="text-sm font-medium">Campaña {elegido.campana}: los tres planes</p>
          <table className="mt-2 w-full min-w-[300px] text-sm">
            <thead>
              <tr className="text-left text-xs text-niebla">
                <th className="py-1 font-normal">Plan</th>
                <th className="py-1 text-right font-normal">Costo</th>
                <th className="py-1 text-right font-normal">Sin atender</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {PLANES.map((p) => (
                <tr key={p.id} className={p.id === plan ? "border-t border-linea text-ambar" : "border-t border-linea"}>
                  <td className="py-1.5 font-sans">{p.nombre}</td>
                  <td className="py-1.5 text-right">{bs(elegido[p.id].costo_bs.total)}</td>
                  <td className="py-1.5 text-right">{elegido[p.id].sin_atender_t ? `${num(elegido[p.id].sin_atender_t)} t` : "—"}</td>
                </tr>
              ))}
              <tr className="border-t border-linea text-niebla">
                <td className="py-1.5 font-sans">Promedio de las {decision.n_campanas}, recomendado</td>
                <td className="py-1.5 text-right">{bs(red.esperado_bs.robusto)}</td>
                <td className="py-1.5 text-right">
                  {red.sin_atender_esperado_t.robusto ? `${num(red.sin_atender_esperado_t.robusto)} t` : "—"}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-niebla">
            Costo de la campaña: flete, tarifas del tercero, turnos, silo y el margen de la soya que se pierde (Bs{" "}
            {num(red.supuestos.margen_bs_t)} por t más su flete).
          </p>
        </div>
      </div>
    </div>
  )
}
