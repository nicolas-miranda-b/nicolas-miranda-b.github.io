"use client"

import dynamic from "next/dynamic"
import { useState } from "react"
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { Cargando, Cifra, NotaDatos } from "@/components/site/ui"
import { dec, decimales, num } from "@/lib/site/format"
import type { Combustible, Ruteo, Via } from "@/lib/site/types"
import { useCarga, useJson } from "@/lib/site/use-json"
import { cn } from "@/lib/utils"

import { COLORES } from "./route-map"
import { RuteoDias } from "./ruteo-dias"
import { RuteoHolgura, RuteoMetodos } from "./ruteo-holgura"

type Momento = "antes" | "recomendado" | "despues"

const RouteMap = dynamic(() => import("./route-map").then((m) => m.RouteMap), { ssr: false })

export function RuteoDemo() {
  const { datos, fallo } = useCarga<Ruteo>("/demos/ruteo.json")
  const vias = useJson<Via[]>("/demos/vias.json")
  const [momento, setMomento] = useState<Momento>("recomendado")
  const [resaltada, setResaltada] = useState<number | null>(null)

  if (!datos) return <Cargando fallo={fallo} />
  const rec = datos.recomendado
  // Sin la clave `recomendado` (un JSON viejo), el plan optimizado es `despues`, como antes.
  const vista: Momento = momento === "recomendado" && !rec ? "despues" : momento
  const plan = vista === "antes" ? datos.antes : vista === "recomendado" && rec ? rec : datos.despues
  const sobrecarga = datos.antes.rutas.filter((ruta) => ruta.carga > datos.capacidad).length
  const momentos: { id: Momento; nombre: string }[] = rec
    ? [
        { id: "antes", nombre: "Por zonas" },
        { id: "recomendado", nombre: "Recomendado" },
        { id: "despues", nombre: "Sin holgura" },
      ]
    : [
        { id: "antes", nombre: "Plan por zonas" },
        { id: "despues", nombre: "Plan optimizado" },
      ]
  const sinHolgura = rec?.sin_holgura
  const titulo =
    vista === "antes"
      ? "Plan por zonas fijas"
      : vista === "recomendado" && rec
        ? `Plan recomendado: optimizado con ${rec.holgura_min} minutos de holgura`
        : rec
          ? "Sin holgura: el paso anterior"
          : "Plan optimizado"
  const explicacion =
    vista === "antes"
      ? "La ciudad se parte en seis zonas y cada chofer va siempre al cliente más cercano. Es como se planifica a mano."
      : vista === "recomendado" && rec
        ? `Un optimizador reparte los clientes y ordena las paradas respetando la capacidad de cada camión y el horario de entrega de cada cliente, con cada ventana cerrada ${rec.holgura_min} minutos antes para absorber el tráfico y las demoras. Simulando ${num(rec.dias_simulados)} días, llega tarde ${decimales(rec.tardias_media, 2)} veces por día (alguna en el ${dec(rec.p_alguna_tarde_pct)} % de los días).`
        : rec && sinHolgura
          ? `El mismo optimizador con las ventanas justas. En el papel cumple los ${rec.pedidos} horarios, pero simulando ${num(rec.dias_simulados)} días con tráfico y atención variables llega tarde ${decimales(sinHolgura.tardias_media, 2)} veces por día (alguna en el ${num(sinHolgura.p_alguna_tarde_pct)} % de los días), por los mismos Bs ${num(sinHolgura.costo_bs)} por día.`
          : "Un optimizador reparte los clientes y ordena las paradas respetando la capacidad de cada camión y el horario de entrega de cada cliente."
  const tarde = vista === "recomendado" && rec ? rec.tardias_media : vista === "despues" && sinHolgura ? sinHolgura.tardias_media : null

  return (
    <div className="space-y-4">
      {rec && sinHolgura ? (
        <div className="grid gap-3 sm:grid-cols-4" data-testid="ruteo-cifras">
          <Cifra valor={`${rec.vehiculos} camiones`} texto={`para los ${rec.pedidos} pedidos del día, en vez de ${datos.antes.vehiculos}`} />
          <Cifra valor={`− ${dec(rec.ahorro.km_pct)} %`} texto={`de kilómetros: ${dec(rec.ahorro.km)} km menos por día`} tono="ambar" />
          <Cifra
            valor={`− Bs ${num(rec.ahorro.costo_bs)}`}
            texto={`por día (${num(rec.ahorro.costo_pct)} % menos) que el plan por zonas fijas`}
            tono="turquesa"
          />
          <Cifra
            valor={decimales(rec.tardias_media, 2)}
            texto={`entregas tarde por día, en ${num(rec.dias_simulados)} días simulados; sin holgura, ${decimales(sinHolgura.tardias_media, 2)}`}
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-4">
          <Cifra valor={`${datos.clientes.length} entregas`} texto="en un día, desde un depósito" />
          <Cifra valor={`− ${dec(datos.ahorro.km_pct)} %`} texto={`de kilómetros: ${dec(datos.ahorro.km)} km menos por día`} tono="ambar" />
          <Cifra valor={`− ${dec(datos.ahorro.horas)} h`} texto="de trabajo en ruta por día" tono="turquesa" />
          <Cifra valor={`${datos.despues.vehiculos} camiones`} texto={`para el mismo reparto, en vez de ${datos.antes.vehiculos}`} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="relative overflow-hidden rounded-2xl border border-linea bg-panel">
          <RouteMap datos={datos} plan={plan} vias={vias} resaltada={resaltada} className="h-[62svh] min-h-[420px]" />
          <div className="absolute top-3 left-3 flex rounded-full border border-linea bg-tinta/85 p-0.5 text-sm">
            {momentos.map((opcion) => (
              <button
                key={opcion.id}
                type="button"
                onClick={() => setMomento(opcion.id)}
                aria-pressed={vista === opcion.id}
                className={cn(
                  "rounded-full px-3 py-1.5 transition-colors sm:px-4",
                  vista === opcion.id ? "bg-ambar font-medium text-tinta" : "text-niebla hover:text-papel"
                )}
              >
                {opcion.nombre}
              </button>
            ))}
          </div>
          <p className="pointer-events-none absolute bottom-3 left-3 text-xs text-niebla">
            <i className="mr-1.5 inline-block size-2.5 rounded-full border border-tinta bg-white align-middle" />
            Depósito · cada punto es una entrega, más grande cuanto más carga
          </p>
        </div>

        <aside className="rounded-2xl border border-linea bg-panel p-4">
          <p className="text-sm font-medium">{titulo}</p>
          <p className="mt-1 text-xs text-niebla">{explicacion}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <Dato nombre="Kilómetros" valor={dec(plan.km)} />
            <Dato nombre="Horas en ruta" valor={dec(plan.horas)} />
            <Dato nombre="Camiones" valor={String(plan.vehiculos)} />
            <Dato nombre="Ruta más larga" valor={`${Math.floor(plan.ruta_mas_larga_min / 60)} h ${plan.ruta_mas_larga_min % 60} min`} />
            {tarde !== null && <Dato nombre="Tarde por día (simulado)" valor={decimales(tarde, 2)} />}
            {vista === "recomendado" && rec && <Dato nombre="Sobre la cota" valor={`como mucho +${dec(rec.sobre_cota_pct)} %`} />}
          </div>
          <p className="mt-4 text-xs text-niebla">Toca un camión, o pasa sobre él, para resaltar su ruta en el mapa.</p>
          <ul className="mt-1 space-y-1 text-sm" onMouseLeave={() => setResaltada(null)}>
            {plan.rutas.map((ruta) => {
              const base = COLORES[(ruta.vehiculo - 1) % COLORES.length]
              const pasada = ruta.carga > datos.capacidad
              return (
                <li
                  key={ruta.vehiculo}
                  tabIndex={0}
                  onMouseEnter={() => setResaltada(ruta.vehiculo)}
                  onFocus={() => setResaltada(ruta.vehiculo)}
                  onBlur={() => setResaltada(null)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 outline-none focus-visible:ring-1 focus-visible:ring-ambar",
                    resaltada === ruta.vehiculo && "bg-panel-2"
                  )}
                >
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <i className="h-1 w-5 shrink-0 rounded-full" style={{ background: `rgb(${base.join(",")})` }} />
                    Camión {ruta.vehiculo}
                  </span>
                  <span className={cn("text-right font-mono text-xs tabular-nums", pasada ? "text-coral" : "text-niebla")}>
                    {ruta.paradas.length} paradas · {dec(ruta.km)} km
                    <br />
                    {ruta.carga}/{datos.capacidad} cajas
                  </span>
                </li>
              )
            })}
          </ul>
          {vista === "antes" && sobrecarga > 0 && (
            <p className="mt-3 text-xs text-coral">
              {sobrecarga} {sobrecarga === 1 ? "camión sale" : "camiones salen"} con más carga de la que admite: las zonas fijas
              no miran la capacidad.
            </p>
          )}
        </aside>
      </div>

      {datos.robustez && rec && <RuteoHolgura robustez={datos.robustez} recomendado={rec} />}
      {datos.metodos && rec && <RuteoMetodos metodos={datos.metodos} recomendado={rec} />}

      {datos.escenarios && (
        <RuteoDias escenarios={datos.escenarios} recuperacion={datos.recuperacion} flota={datos.antes.vehiculos} />
      )}

      <NotaDatos>
        las calles son las reales de Santa Cruz de la Sierra (OpenStreetMap, {num(datos.red.tramos)} tramos de avenidas y calles
        principales). El depósito, los clientes, las cargas y los horarios de entrega son simulados; la flota, su capacidad,
        las velocidades y los costos del diésel y de las horas de chofer son supuestos.
      </NotaDatos>
    </div>
  )
}

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <div className="rounded-lg bg-panel-2 px-3 py-2">
      <p className="text-xs text-niebla">{nombre}</p>
      <p className="font-mono tabular-nums">{valor}</p>
    </div>
  )
}

export function CombustibleDemo() {
  const { datos, fallo } = useCarga<Combustible>("/demos/combustible.json")
  const [elegida, setIndice] = useState<number | null>(null)

  if (!datos) return <Cargando fallo={fallo} className="h-80" />
  const alertas = (u: Combustible["unidades"][number]) => u.alerta.reduce((suma, a) => suma + a, 0)
  // Al entrar se muestra el camión con más alertas: el que más hay que mirar.
  const masAlertas = datos.unidades.reduce((mejor, u, i) => (alertas(u) > alertas(datos.unidades[mejor]) ? i : mejor), 0)
  const indice = elegida ?? masAlertas
  const unidad = datos.unidades[indice]
  const serie = unidad.l100.map((valor, dia) => ({
    dia: dia + 1,
    consumo: valor,
    alerta: unidad.alerta[dia] ? valor : null,
  }))
  const r = datos.resumen

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Cifra
          valor={`${r.robos_detectados} de ${r.robos}`}
          texto="cargas con faltante detectadas el mismo día"
          tono="ambar"
        />
        <Cifra
          valor={
            r.ralenti_dias_hasta_alerta
              ? `${r.ralenti_dias_hasta_alerta} ${r.ralenti_dias_hasta_alerta === 1 ? "día" : "días"}`
              : "sin alerta"
          }
          texto="para avisar de un consumo alto sostenido (motor en ralentí)"
          tono="turquesa"
        />
        <Cifra valor={`${r.falsas} falsas`} texto={`en ${num(r.dias_unidad)} días-camión revisados`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <ul className="grid max-h-80 grid-cols-2 gap-1 overflow-auto rounded-2xl border border-linea bg-panel p-2 text-sm lg:grid-cols-1">
          {datos.unidades.map((u, i) => (
            <li key={u.unidad}>
              <button
                type="button"
                onClick={() => setIndice(i)}
                aria-pressed={i === indice}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-2 py-1.5 transition-colors hover:bg-panel-2",
                  i === indice && "bg-panel-2"
                )}
              >
                <span className="font-mono">{u.unidad}</span>
                <span className={cn("text-xs", alertas(u) ? "text-coral" : "text-niebla")}>
                  {alertas(u) ? `${alertas(u)} ${alertas(u) === 1 ? "alerta" : "alertas"}` : "normal"}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="rounded-2xl border border-linea bg-panel p-4">
          <p className="text-sm">
            <span className="font-mono">{unidad.unidad}</span>
            <span className="text-niebla"> · litros cada 100 km, día por día. Su consumo normal ronda {dec(unidad.base)}.</span>
          </p>
          <div className="mt-3 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="#232c38" vertical={false} />
                <XAxis dataKey="dia" ticks={[1, 15, 30, 45, 60, 75, 90]} tick={{ fill: "#93a0b1", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "#232c38" }} />
                <YAxis domain={["dataMin - 2", "dataMax + 2"]} tick={{ fill: "#93a0b1", fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => Math.round(Number(v)).toString()} />
                <Tooltip
                  contentStyle={{ background: "#0f141b", border: "1px solid #232c38", borderRadius: 8, fontSize: 12 }}
                  labelFormatter={(dia) => `Día ${dia}`}
                  formatter={(valor, nombre) => [`${dec(Number(valor))} l/100 km`, nombre === "alerta" ? "Alerta" : "Consumo"]}
                />
                <ReferenceLine y={unidad.base} stroke="#93a0b1" strokeDasharray="4 4" />
                <Line dataKey="consumo" stroke="#45d6c4" strokeWidth={1.6} dot={false} isAnimationActive={false} />
                <Scatter dataKey="alerta" fill="#ff6b5a" isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-niebla">
            Los puntos rojos son los días que el sistema marcó. Cada camión se compara con su propia historia, no con un promedio
            de la flota: un camión viejo gasta más y eso no es una alerta.
          </p>
        </div>
      </div>
      <NotaDatos>
        los {datos.unidades.length} camiones, sus kilómetros y sus consumos de {datos.dias} días son simulados, igual que las
        cargas con faltante y el ralentí, que se esconden en los datos a propósito para medir si el sistema los encuentra.
        Ninguno es de una flota real.
      </NotaDatos>
    </div>
  )
}
