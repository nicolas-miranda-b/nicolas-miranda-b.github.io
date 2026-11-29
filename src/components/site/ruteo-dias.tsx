"use client"

import { useState } from "react"

import { dec, num } from "@/lib/site/format"
import type { DiaReparto, PlanDia, Recuperacion } from "@/lib/site/types"
import { cn } from "@/lib/utils"

type Clave = "normal" | "demanda_alta" | "sin_solucion"

const DIAS: { id: Clave; nombre: string }[] = [
  { id: "normal", nombre: "Día normal" },
  { id: "demanda_alta", nombre: "Demanda alta" },
  { id: "sin_solucion", nombre: "Con una sola vuelta" },
]

const bs = (valor: number) => `Bs ${num(valor)}`

/** Qué se rompe en un plan, en palabras. */
function problemas(plan: PlanDia) {
  const partes: string[] = []
  if (plan.cajas_de_mas) partes.push(`${num(plan.cajas_de_mas)} cajas de más en los camiones`)
  if (plan.no_entregados) partes.push(`${plan.no_entregados} ${plan.no_entregados === 1 ? "pedido no entra" : "pedidos no entran"}`)
  const tarde = plan.entregados - plan.a_tiempo
  if (tarde > 0) partes.push(`${tarde} ${tarde === 1 ? "llega tarde" : "llegan tarde"}`)
  if (plan.horas_extra) partes.push(`${dec(plan.horas_extra)} h extra`)
  return partes.length ? partes.join(", ") : "nada: todo a tiempo y dentro de la capacidad"
}

/** El plan manual contra el optimizado en tres días, y qué hacer el día que la flota no alcanza. */
export function RuteoDias({
  escenarios,
  recuperacion,
  flota,
}: {
  escenarios: Record<Clave, DiaReparto>
  recuperacion?: Recuperacion
  flota: number
}) {
  const [clave, setClave] = useState<Clave>("demanda_alta")
  const dia = escenarios[clave]
  const filas: { nombre: string; valor: (p: PlanDia) => string; fuerte?: boolean }[] = [
    { nombre: "Costo del día", valor: (p) => bs(p.costo_bs), fuerte: true },
    { nombre: "Entregas a tiempo", valor: (p) => `${p.a_tiempo} de ${dia.pedidos} (${dec(p.a_tiempo_pct)} %)` },
    { nombre: "Kilómetros", valor: (p) => `${dec(p.km)} km` },
    { nombre: "Horas en ruta", valor: (p) => `${dec(p.horas)} h` },
    { nombre: "Camiones (salidas)", valor: (p) => `${p.camiones} (${p.vueltas})` },
  ]
  const recomendada = recuperacion?.salidas.find((s) => s.clave === recuperacion.recomendada)

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-linea bg-panel p-5">
        <p className="font-display text-2xl">¿Y el día que llegan más pedidos?</p>
        <p className="max-w-3xl text-sm text-niebla">
          La misma flota de {flota} camiones, tres días distintos. El costo suma el diésel y las horas de chofer y ayudante, en bolivianos por día.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {DIAS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setClave(d.id)}
              aria-pressed={clave === d.id}
              className="rounded-lg border border-linea px-3 py-1.5 text-xs hover:border-niebla aria-pressed:border-ambar aria-pressed:text-ambar"
            >
              {d.nombre}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm">
          {dia.pedidos} pedidos y {num(dia.cajas)} cajas; la flota lleva {num(dia.capacidad_flota)} cajas ({dia.regla}).
          {dia.faltan_cajas > 0 && (
            <span className="text-coral"> Faltan {num(dia.faltan_cajas)} cajas de lugar: así no hay plan que entregue todo.</span>
          )}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[460px] text-sm">
            <thead>
              <tr className="text-left text-xs text-niebla">
                <th className="py-1 font-normal" />
                <th className="py-1 text-right font-normal">Plan por zonas</th>
                <th className="py-1 text-right font-normal">Plan optimizado</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {filas.map((fila) => (
                <tr key={fila.nombre} className="border-t border-linea">
                  <td className="py-1.5 font-sans text-niebla">{fila.nombre}</td>
                  <td className={cn("py-1.5 text-right", fila.fuerte && "font-medium")}>{fila.valor(dia.manual)}</td>
                  <td className={cn("py-1.5 text-right text-ambar", fila.fuerte && "font-medium")}>{fila.valor(dia.optimizado)}</td>
                </tr>
              ))}
              <tr className="border-t border-linea align-top">
                <td className="py-1.5 font-sans text-niebla">Qué se rompe</td>
                <td className={cn("py-1.5 text-right font-sans", !dia.manual.completo && "text-coral")}>
                  {problemas(dia.manual)}
                </td>
                <td className={cn("py-1.5 text-right font-sans", !dia.optimizado.completo && "text-coral")}>
                  {problemas(dia.optimizado)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {recuperacion && (
        <div className="rounded-2xl border border-linea bg-panel p-5">
          <p className="font-display text-2xl">Qué hacer el día que no alcanza</p>
          <p className="max-w-3xl text-sm text-niebla">
            Con una sola vuelta por camión faltan {num(recuperacion.faltan_cajas)} cajas de lugar: el optimizador deja fuera{" "}
            {recuperacion.pedidos_fuera} pedidos y dice cuáles. Estas son las salidas, con su costo. «Cumple» es entregar hoy
            todo, dentro del horario de cada cliente, sin pasar la capacidad ni pagar horas extra.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {recuperacion.salidas.map((s) => (
              <div
                key={s.clave}
                className={cn(
                  "rounded-xl border p-4",
                  s.clave === recuperacion.recomendada ? "border-ambar" : "border-linea"
                )}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{s.nombre}</p>
                  <p className="font-mono text-sm tabular-nums">{s.factible ? bs(s.costo_bs) : "—"}</p>
                </div>
                <p className={cn("mt-1 text-xs", s.cumple ? "text-turquesa" : "text-coral")}>
                  {s.clave === recuperacion.recomendada ? "Recomendada · " : ""}
                  {s.cumple ? "cumple" : s.factible ? "no cumple" : "no recupera"} · {dec(s.a_tiempo_pct)} % a tiempo
                </p>
                <p className="mt-2 text-sm text-niebla">{s.nota}</p>
              </div>
            ))}
          </div>
          {recomendada && (
            <p className="mt-4 text-sm">
              La salida más barata que cumple: {recomendada.nombre.toLowerCase()}, {bs(recomendada.costo_bs)} por día y{" "}
              {dec(recomendada.a_tiempo_pct)} % de las entregas a tiempo.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
