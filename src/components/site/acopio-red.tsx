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

import { CAJA, EJE } from "@/components/site/graficas"
import { Cifra } from "@/components/site/ui"
import { bs, dec, eje, num } from "@/lib/site/format"
import type { DecisionRevisada, EscenarioAcopio, FilaSensibilidadHoraria, NombrePlan, RedAcopio } from "@/lib/site/types"
import { cn } from "@/lib/utils"

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

const ESCENARIOS: { id: EscenarioAcopio; nombre: string }[] = [
  { id: "seco", nombre: "Seca" },
  { id: "normal", nombre: "Normal" },
  { id: "lluvioso", nombre: "Lluviosa" },
]
const PLANES: { id: NombrePlan; nombre: string }[] = [
  { id: "habitual", nombre: "Habitual" },
  { id: "robusto", nombre: "Programa semanal" },
  { id: "perfecto", nombre: "Sabiendo el año" },
]

/** "14 abr": la semana, a partir del lunes en que empieza. */
function semana(iso: string) {
  const dia = new Date(`${iso}T12:00:00Z`)
  return `${dia.getUTCDate()} ${MESES[dia.getUTCMonth()]}`
}

/** 0,5 → «medio día»; 1 → «1 día»; 2 → «2 días». */
export function diasCola(dias: number) {
  if (dias === 0.5) return "medio día"
  return `${eje(dias)} ${dias === 1 ? "día" : "días"}`
}

/** «3 la semana del 14 abr, 6 la del 21 abr y 3 la del 28 abr» */
function porSemana(semanas: { semana: string; turnos: number }[]) {
  const partes = semanas.map((s, i) => `${s.turnos} ${i === 0 ? "la semana" : "la"} del ${semana(s.semana)}`)
  return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes.join("")
}

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1)

/**
 * Qué conviene contratar antes de la cosecha. La decisión es `decision_revisada` (el programa con la
 * cola tolerada que eligió la fila hora por hora); `red.decision`, el programa semanal, es el paso
 * anterior. Si el JSON no trae la revisada, se muestra el programa semanal.
 */
export function AcopioRed({ red, revisada }: { red: RedAcopio; revisada?: DecisionRevisada }) {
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
  const recomendada = revisada ?? decision
  const contratar =
    recomendada.turnos_total > 0
      ? `${recomendada.turnos_total} turnos extra de recepción (${porSemana(recomendada.semanas_con_turnos)})`
      : "ningún turno extra"
  const silo = recomendada.silo_total_t > 0 ? `${num(recomendada.silo_total_t)} t de silo bolsa` : "ningún silo bolsa"
  const ayuda: Record<NombrePlan, string> = {
    habitual: "Todo a la planta propia, sin contratar nada: lo que no entra hace cola.",
    robusto: `Los ${decision.turnos_total} turnos del programa semanal, en la cuenta semanal: no ve la fila dentro de la semana.${
      revisada ? ` La recomendación revisada hora por hora reserva ${revisada.turnos_total}.` : ""
    }`,
    perfecto: "El mejor plan si se supiera la cosecha de antemano: un límite, no una opción.",
  }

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

      {revisada ? (
        <DecisionRevisadaBloque revisada={revisada} contratar={contratar} silo={silo} />
      ) : (
        <>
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
          <p className="mt-3 text-sm">Recomendación: reservar {contratar} y {silo}.</p>
        </>
      )}
      <p className="mt-3 text-sm text-niebla">
        En la cuenta semanal, saber de antemano cómo viene el año valdría {bs(red.valor_informacion_bs)} más por campaña: es lo
        máximo que convendría pagar por un mejor pronóstico.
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
      <p className="mt-2 text-xs text-niebla">{ayuda[plan]}</p>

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
                <th className="py-1 pl-3 text-right font-normal">Costo</th>
                <th className="py-1 pl-3 text-right font-normal">Sin atender</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {PLANES.map((p) => (
                <tr key={p.id} className={p.id === plan ? "border-t border-linea text-ambar" : "border-t border-linea"}>
                  <td className="py-1.5 font-sans">{p.nombre}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3 text-right">{bs(elegido[p.id].costo_bs.total)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-3 text-right">{elegido[p.id].sin_atender_t ? `${num(elegido[p.id].sin_atender_t)} t` : "—"}</td>
                </tr>
              ))}
              <tr className="border-t border-linea text-niebla">
                <td className="py-1.5 font-sans">Promedio de las {decision.n_campanas}, programa semanal</td>
                <td className="whitespace-nowrap py-1.5 pl-3 text-right">{bs(red.esperado_bs.robusto)}</td>
                <td className="whitespace-nowrap py-1.5 pl-3 text-right">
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

/**
 * La decisión revisada: los turnos que se recomiendan, de dónde salen, lo que valen fuera de muestra
 * y, con la misma claridad, con qué supuesto de llegada dejan de ganarle al programa semanal.
 */
function DecisionRevisadaBloque({ revisada, contratar, silo }: { revisada: DecisionRevisada; contratar: string; silo: string }) {
  const fuera = revisada.fuera_de_muestra
  const semanal = revisada.programa_semanal
  const sens = revisada.sensibilidad_horaria
  const caso = sens?.filas.find((f) => f.clave === "caso")
  const pierden = sens ? sens.filas.filter((f) => !f.gana) : []
  const ganan = sens ? sens.filas.filter((f) => f.gana && f.clave !== "caso") : []
  const menor = ganan.reduce<FilaSensibilidadHoraria | null>((m, f) => (!m || f.ahorro_frente_a_semanal_bs.fuera < m.ahorro_frente_a_semanal_bs.fuera ? f : m), null)
  const mayor = ganan.reduce<FilaSensibilidadHoraria | null>((m, f) => (!m || f.ahorro_frente_a_semanal_bs.fuera > m.ahorro_frente_a_semanal_bs.fuera ? f : m), null)
  const colas = revisada.reglas_comparadas.map((d) => (d === 0.5 ? "medio" : eje(d)))
  const listaColas = `${colas.slice(0, -1).join(", ")} y ${colas[colas.length - 1]} días`
  return (
    <div data-testid="acopio-decision">
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Cifra
          valor={`${revisada.turnos_total} turnos`}
          texto={`extra de recepción y ${silo}: es lo que se recomienda reservar (el programa semanal pedía ${semanal.turnos_total})`}
          tono="ambar"
        />
        <Cifra
          valor={bs(fuera.ahorro_frente_a_habitual_bs)}
          texto={`de ahorro por campaña frente a lo de siempre, y ${bs(fuera.ahorro_frente_a_semanal_bs)} frente a los ${semanal.turnos_total} turnos del programa semanal: cada una de las ${fuera.n_campanas} campañas decidida sin ella y revisada hora por hora`}
          tono="turquesa"
        />
        <Cifra
          valor={`${num(fuera.revisada.sin_atender_t)} t`}
          texto={`de soya se siguen yendo de la fila por campaña (con ${semanal.turnos_total} turnos, ${num(fuera.semanal.sin_atender_t)} t; con lo de siempre, ${num(fuera.habitual.sin_atender_t)} t). Más de 500 t en ${fuera.revisada.campanas_mas_de_500_t} de las ${fuera.n_campanas} campañas`}
          tono="coral"
        />
      </div>
      <p className="mt-3 text-sm">
        <span className="font-medium">Recomendación: reservar {contratar} y {silo}.</span> Sale del mismo programa entero que,
        tolerando {diasCola(semanal.dias_cola)} de cola al cierre de cada semana, pedía {semanal.turnos_total} turnos: una
        simulación de los camiones hora por hora mostró que con esos se va soya de la fila y, entre {colas.length} colas toleradas
        ({listaColas}), eligió {diasCola(revisada.dias_cola)}, que son {revisada.turnos_total} turnos. Espera media de un camión:{" "}
        {dec(fuera.revisada.espera_media_h)} h, contra {dec(fuera.semanal.espera_media_h)} h con {semanal.turnos_total} turnos.
      </p>
      {sens && (
        <div className={cn("mt-3 rounded-xl border p-4 text-sm", pierden.length ? "border-coral/60" : "border-linea")}>
          <p>
            <span className="font-medium">
              El paso de {semanal.turnos_total} a {revisada.turnos_total} turnos descansa en supuestos de llegada horaria simulados, no
              medidos
            </span>
            {caso ? ` (${caso.valor})` : ""}.{" "}
            {pierden.map((f) => (
              <span key={f.clave} className="font-medium text-papel">
                {mayuscula(f.frase)}, los {revisada.turnos_total} turnos dejan de ganarle a los {semanal.turnos_total}: cuestan{" "}
                {bs(-f.ahorro_frente_a_semanal_bs.fuera)} más por campaña.{" "}
              </span>
            ))}
            {menor && mayor
              ? `Con los otros ${ganan.length} supuestos probados ${pierden.length ? "siguen ganando" : "ganan"}: entre ${bs(menor.ahorro_frente_a_semanal_bs.fuera)} por campaña (${menor.frase}) y ${bs(mayor.ahorro_frente_a_semanal_bs.fuera)} (${mayor.frase}).`
              : ""}
          </p>
        </div>
      )}
    </div>
  )
}
