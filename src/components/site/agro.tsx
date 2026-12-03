"use client"

import { useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { AcopioRed } from "@/components/site/acopio-red"
import { AcopioSensibilidad, AcopioTurnos } from "@/components/site/acopio-turnos"
import { CAJA, EJE } from "@/components/site/graficas"
import { Cargando, Cifra, NotaDatos } from "@/components/site/ui"
import { dec, decimales, eje, num } from "@/lib/site/format"
import type { Agro } from "@/lib/site/types"
import { useCarga } from "@/lib/site/use-json"

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

export function AgroDemo() {
  const { datos, fallo } = useCarga<Agro>("/demos/agro.json")
  const [campana, setCampana] = useState<number | null>(null)
  const [lluvia, setLluvia] = useState(0)
  const [recepcion, setRecepcion] = useState<number | null>(null)

  const extremos = useMemo(() => {
    if (!datos) return null
    const total = (c: Agro["campanas"][number]) => Object.values(c.mm).reduce((a, b) => a + b, 0)
    const orden = [...datos.campanas].sort((a, b) => total(a) - total(b))
    return { seca: orden[0].campana, normal: orden[Math.floor(orden.length / 2)].campana, lluviosa: orden[orden.length - 1].campana }
  }, [datos])

  if (!datos || !extremos) return <Cargando fallo={fallo} />

  const { modelo, planta, modelo_tramos: tramos } = datos
  const elegida = datos.campanas.find((c) => c.campana === (campana ?? extremos.normal))!
  const capacidadDia = recepcion ?? planta.recepcion_t_dia
  // El rendimiento relativo con el modelo que eligió la validación: por tramos si el archivo lo trae.
  const relativo = (mm: number) => {
    const x = mm / 1000
    if (tramos) {
      const y =
        tramos.nivel +
        tramos.pendiente_seca * Math.min(x - tramos.quiebre_seco, 0) +
        tramos.pendiente_humeda * Math.max(x - tramos.quiebre_humedo, 0)
      return Math.min(tramos.limites[1], Math.max(tramos.limites[0], y))
    }
    return Math.min(3.4, Math.max(0.3, modelo.a + modelo.b * x + modelo.c * x * x))
  }
  const ajuste = tramos
    ? {
        r2: tramos.r2_fuera,
        mae: tramos.mae_fuera,
        texto: "el modelo por tramos que eligió la validación dejando una campaña fuera: con campañas que no vio explica",
      }
    : { r2: modelo.r2, mae: modelo.mae, texto: "el modelo: explica" }
  const zonas = datos.zonas.map((zona) => {
    const mm = elegida.mm[zona.zona] * (1 + lluvia / 100)
    const tHa = relativo(mm) * zona.factor
    return { ...zona, mm, tHa, toneladas: zona.ha * tHa * planta.participacion }
  })
  const total = zonas.reduce((suma, z) => suma + z.toneladas, 0)
  const capacidadSemana = capacidadDia * planta.dias_semana
  const inicio = new Date(`${planta.primera_semana}T12:00:00Z`)
  let cola = 0
  let colaMax = 0
  const semanas = zonas[0].curva.map((_, i) => {
    const llega = zonas.reduce((suma, z) => suma + z.toneladas * z.curva[i], 0)
    cola = Math.max(0, cola + llega - capacidadSemana)
    colaMax = Math.max(colaMax, cola)
    const dia = new Date(inicio.getTime() + i * 7 * 86_400_000)
    return {
      semana: `${dia.getUTCDate()} ${MESES[dia.getUTCMonth()]}`,
      llega: Math.round(llega),
      sobre: llega > capacidadSemana,
      cola: Math.round(cola),
    }
  })
  const pico = semanas.reduce((a, b) => (b.llega > a.llega ? b : a))
  const sobre = semanas.filter((s) => s.sobre).length
  const camionesPico = pico.llega / planta.dias_semana / planta.camion_t
  const curva = Array.from({ length: 37 }, (_, i) => {
    const mm = 300 + i * 25
    return { mm, modelo: Number(relativo(mm).toFixed(2)) }
  })
  const puntos = datos.historia.map((h) => {
    const factor = datos.zonas.find((z) => z.zona === h.zona)!.factor
    return { mm: h.mm, real: Number((h.t_ha / factor).toFixed(2)), elegida: h.campana === elegida.campana, zona: h.zona, campana: h.campana }
  })
  const atajo = (nombre: string, valor: number) => (
    <button
      type="button"
      onClick={() => {
        setCampana(valor)
        setLluvia(0)
      }}
      aria-pressed={elegida.campana === valor && lluvia === 0}
      className="rounded-lg border border-linea px-3 py-1.5 text-xs hover:border-niebla aria-pressed:border-ambar aria-pressed:text-ambar"
    >
      {nombre} · {valor}
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Cifra valor={`${num(total / 1000)} mil t`} texto="de soya llegarían a la planta en la campaña" tono="ambar" />
        <Cifra valor={`${num(camionesPico)} camiones`} texto={`por día en la semana pico (${pico.semana})`} />
        <Cifra
          valor={`${sobre} semanas`}
          texto="llega más grano del que la planta puede recibir"
          tono={sobre ? "coral" : "turquesa"}
        />
        <Cifra
          valor={colaMax ? `${dec(colaMax / capacidadDia)} días` : "Sin cola"}
          texto={colaMax ? `de recepción en espera en el peor momento (${num(colaMax / 1000)} mil t)` : "la recepción alcanza toda la campaña"}
          tono={colaMax ? "coral" : "turquesa"}
        />
      </div>

      <div className="grid gap-4 rounded-2xl border border-linea bg-panel p-5 lg:grid-cols-[1fr_1.6fr]">
        <div className="space-y-4">
          <div>
            <p className="font-display text-2xl">¿Qué campaña viene?</p>
            <p className="text-sm text-niebla">
              Elige un verano que ya ocurrió, o mueve la lluvia. La cosecha y la llegada de camiones se recalculan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {atajo("Seca", extremos.seca)}
            {atajo("Normal", extremos.normal)}
            {atajo("Lluviosa", extremos.lluviosa)}
          </div>
          <label className="block text-sm">
            <span className="flex items-baseline justify-between">
              <span className="text-niebla">Lluvia de noviembre a marzo</span>
              <span className="font-mono tabular-nums">
                campaña {elegida.campana} {lluvia === 0 ? "" : `${lluvia > 0 ? "+" : "−"}${Math.abs(lluvia)} %`}
              </span>
            </span>
            <input
              type="range"
              min={-40}
              max={40}
              step={5}
              value={lluvia}
              onChange={(e) => setLluvia(Number(e.target.value))}
              className="mt-1 w-full"
              aria-label="Lluvia respecto de la campaña elegida"
            />
          </label>
          <label className="block text-sm">
            <span className="flex items-baseline justify-between">
              <span className="text-niebla">Recepción de la planta</span>
              <span className="font-mono tabular-nums">{num(capacidadDia)} t/día</span>
            </span>
            <input
              type="range"
              min={3000}
              max={12000}
              step={250}
              value={capacidadDia}
              onChange={(e) => setRecepcion(Number(e.target.value))}
              className="mt-1 w-full"
              aria-label="Capacidad de recepción de la planta"
            />
          </label>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-niebla">
                <th className="py-1 font-normal">Zona</th>
                <th className="py-1 text-right font-normal">Lluvia</th>
                <th className="py-1 text-right font-normal">t/ha</th>
                <th className="py-1 text-right font-normal">A planta</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {zonas.map((z) => (
                <tr key={z.zona} className="border-t border-linea">
                  <td className="py-1.5 font-sans">{z.zona}</td>
                  <td className="py-1.5 text-right">{num(z.mm)} mm</td>
                  <td className="py-1.5 text-right">{decimales(z.tHa, 2)}</td>
                  <td className="py-1.5 text-right">{num(z.toneladas / 1000)} mil t</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <p className="text-sm font-medium">Llegada de grano a la planta, por semana (t)</p>
          <p className="text-xs text-niebla">
            La línea es lo que la planta recibe en una semana.{" "}
            <span className="text-coral">■</span> sobre la capacidad · <span className="text-turquesa">■</span> dentro
          </p>
          <div className="mt-3 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={semanas} margin={{ top: 16, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#232c38" vertical={false} />
                <XAxis dataKey="semana" tick={EJE} tickLine={false} axisLine={{ stroke: "#232c38" }} interval={1} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} tickFormatter={(v) => `${num(Number(v) / 1000)} mil`} width={52} />
                <Tooltip
                  contentStyle={CAJA}
                  cursor={{ fill: "#151c26" }}
                  formatter={(v, _n, item) => [
                    `${num(Number(v))} t${item.payload.sobre ? " · sobre la capacidad" : ""}${item.payload.cola ? ` · ${num(item.payload.cola)} t en espera` : ""}`,
                    "Llega",
                  ]}
                />
                <ReferenceLine
                  y={capacidadSemana}
                  stroke="#f4f1ea"
                  strokeDasharray="5 4"
                  label={{ value: "capacidad", position: "insideTopRight", fill: "#f4f1ea", fontSize: 11 }}
                />
                <Bar dataKey="llega" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {semanas.map((s) => (
                    <Cell key={s.semana} fill={s.sobre ? "#ff6b5a" : "#2a6f73"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-linea bg-panel p-4">
        <p className="text-sm font-medium">De dónde sale el pronóstico: lluvia del verano contra rendimiento</p>
        <p className="text-xs text-niebla">
          Cada punto es una zona en una campaña (2002 a 2024), con el rendimiento llevado a una misma base. La curva es{" "}
          {ajuste.texto} el {Math.round(ajuste.r2 * 100)} % de la variación y se equivoca en
          promedio {decimales(ajuste.mae, 2)} t/ha. <span className="text-ambar">●</span> la campaña elegida
        </p>
        <div className="mt-3 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart margin={{ top: 8, right: 16, bottom: 4, left: -8 }}>
              <CartesianGrid stroke="#232c38" />
              <XAxis
                type="number"
                dataKey="mm"
                domain={[300, 1200]}
                ticks={[400, 600, 800, 1000, 1200]}
                tick={EJE}
                tickLine={false}
                axisLine={{ stroke: "#232c38" }}
                tickFormatter={(v) => `${v} mm`}
                allowDuplicatedCategory={false}
              />
              <YAxis type="number" domain={[0, 3.6]} tick={EJE} tickLine={false} axisLine={false} tickFormatter={(v) => `${eje(Number(v))} t/ha`} width={58} />
              <Tooltip
                contentStyle={CAJA}
                cursor={{ stroke: "#3a4656" }}
                formatter={(v, n, item) =>
                  n === "modelo"
                    ? [`${decimales(Number(v), 2)} t/ha`, "Modelo"]
                    : [`${decimales(Number(v), 2)} t/ha`, `${item.payload.zona} ${item.payload.campana}`]
                }
                labelFormatter={(mm) => `${mm} mm de lluvia`}
              />
              <Line data={curva} dataKey="modelo" stroke="#f4f1ea" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Scatter data={puntos.filter((p) => !p.elegida)} dataKey="real" fill="#5b6b80" isAnimationActive={false} />
              <Scatter data={puntos.filter((p) => p.elegida)} dataKey="real" fill="#f2b544" isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {datos.red && <AcopioRed red={datos.red} revisada={datos.decision_revisada} />}
      {datos.red?.costo_por_turnos && datos.cola_horaria && datos.decision_revisada && (
        <AcopioTurnos costo={datos.red.costo_por_turnos} cola={datos.cola_horaria} revisada={datos.decision_revisada} />
      )}
      {datos.decision_revisada?.sensibilidad_horaria && <AcopioSensibilidad revisada={datos.decision_revisada} />}

      <NotaDatos>
        la lluvia es real: estimación satelital mensual de NASA POWER para cada zona, de 2001 a 2024. Las superficies, los
        rendimientos, la participación de la planta y su capacidad son simulados; los rendimientos se generaron para
        responder a esa lluvia, así que el ajuste del modelo muestra el método, no un hallazgo.
        {datos.red
          ? " La red de acopio (ubicaciones, flete, tarifas, turnos, silo bolsa y lo que se pierde por tonelada) también es un supuesto: el ahorro es de escenario, no medido."
          : ""}
        {datos.cola_horaria
          ? " La llegada de los camiones hora por hora (el perfil del día, la variación entre días y cuánto espera un camión antes de irse) también es simulada, no medida."
          : ""}
      </NotaDatos>
    </div>
  )
}
