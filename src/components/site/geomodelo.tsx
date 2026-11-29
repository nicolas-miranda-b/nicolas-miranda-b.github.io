"use client"

import { cellToLatLng } from "h3-js"
import dynamic from "next/dynamic"
import { useMemo, useState } from "react"

import { Cifra, NotaDatos } from "@/components/site/ui"
import { bs, num } from "@/lib/site/format"
import type { Geomodelo, Hexagono, Via } from "@/lib/site/types"
import { useJson } from "@/lib/site/use-json"
import { cn } from "@/lib/utils"

import type { Metrica } from "./hex-map"

const HexMap = dynamic(() => import("./hex-map").then((m) => m.HexMap), { ssr: false })

const METRICAS: { id: Metrica; nombre: string; ayuda: string }[] = [
  { id: "neta", nombre: "Venta neta de un local nuevo", ayuda: "Lo que vendería, menos lo que le quita a tus tiendas." },
  { id: "dem", nombre: "Demanda", ayuda: "Gasto mensual de la zona en la categoría." },
  { id: "pob", nombre: "Población", ayuda: "Habitantes por hexágono." },
  { id: "comp", nombre: "Competencia", ayuda: "Locales de la competencia a menos de 1 km." },
]

const RUMBOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"]

/** "Noreste, a 4,2 km del centro": dónde queda un hexágono, en palabras. */
function zona(hexagono: string, centro: [number, number]) {
  const [lat, lon] = cellToLatLng(hexagono)
  const norte = (lat - centro[1]) * 110.57
  const este = (lon - centro[0]) * 111.32 * Math.cos((centro[1] * Math.PI) / 180)
  const km = Math.hypot(norte, este)
  if (km < 1) return "En el centro"
  const rumbo = RUMBOS[Math.round(((Math.atan2(este, norte) * 180) / Math.PI + 360) / 45) % 8]
  return `${rumbo[0].toUpperCase()}${rumbo.slice(1)}, a ${km.toFixed(1).replace(".", ",")} km del centro`
}

export function GeomodeloDemo() {
  const datos = useJson<Geomodelo>("/demos/geomodelo.json")
  const vias = useJson<Via[]>("/demos/vias.json")
  const [metrica, setMetrica] = useState<Metrica>("neta")
  const [elegido, setElegido] = useState<Hexagono | null>(null)

  const porId = useMemo(() => new Map(datos?.hexagonos.map((h) => [h.h, h]) ?? []), [datos])
  const mejores = useMemo(
    () => (datos ? datos.mejores.map((id) => porId.get(id)).filter((h): h is Hexagono => Boolean(h)) : []),
    [datos, porId]
  )

  if (!datos) return <div className="h-[70svh] animate-pulse rounded-2xl border border-linea bg-panel" />
  const activa = METRICAS.find((m) => m.id === metrica)!

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Cifra valor={num(datos.resumen.hexagonos)} texto="hexágonos de 0,7 km² cubren la ciudad" />
        <Cifra valor={num(datos.resumen.poblacion)} texto="habitantes en el modelo" />
        <Cifra valor={bs(datos.resumen.demanda)} texto="de gasto mensual en la categoría" tono="turquesa" />
        <Cifra valor={`${datos.propias.length} tiendas`} texto={`propias venden ${bs(datos.resumen.venta_red)} al mes`} tono="ambar" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="relative overflow-hidden rounded-2xl border border-linea bg-panel">
          <HexMap
            datos={datos}
            vias={vias}
            metrica={metrica}
            seleccion={elegido?.h ?? null}
            onSeleccion={setElegido}
            className="h-[62svh] min-h-[420px]"
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap gap-1.5">
            {METRICAS.map((m) => (
              <button
                key={m.id}
                onClick={() => setMetrica(m.id)}
                className={cn(
                  "pointer-events-auto rounded-full border px-3 py-1 text-xs transition-colors",
                  m.id === metrica
                    ? "border-ambar bg-ambar text-tinta"
                    : "border-linea bg-tinta/80 text-niebla hover:text-papel"
                )}
              >
                {m.nombre}
              </button>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-niebla">
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-full border border-tinta bg-white" /> Tus tiendas
            </span>
            <span className="flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-coral" /> Competencia
            </span>
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-sm border border-white" /> 10 mejores sitios
            </span>
            <span className="ml-auto hidden sm:inline">Arrastra para mover · Ctrl + arrastrar para girar</span>
          </div>
        </div>

        <aside className="flex flex-col gap-3">
          <div className="rounded-2xl border border-linea bg-panel p-4">
            <p className="text-xs text-niebla">{activa.ayuda}</p>
            {elegido ? (
              <div className="mt-3 space-y-3">
                <div>
                  <p className="font-display text-2xl">Si abres aquí</p>
                  <p className="text-xs text-niebla">{zona(elegido.h, datos.centro)}</p>
                </div>
                <dl className="space-y-2 text-sm">
                  <Fila nombre="Venta estimada" valor={`${bs(elegido.venta)} al mes`} fuerte />
                  <Fila nombre="Le quita a tus tiendas" valor={`− ${bs(elegido.canibal)}`} tono="text-coral" />
                  <Fila nombre="Venta neta para la red" valor={`${bs(elegido.neta)} al mes`} tono="text-ambar" fuerte />
                  <div className="my-2 border-t border-linea" />
                  <Fila nombre="Habitantes en el hexágono" valor={num(elegido.pob)} />
                  <Fila nombre="Índice de ingreso (1 a 5)" valor={elegido.ing.toFixed(1)} />
                  <Fila nombre="Competidores a 1 km" valor={String(elegido.comp)} />
                </dl>
                {elegido.afecta.length > 0 && (
                  <p className="text-xs text-niebla">
                    Tiendas que más sienten la apertura:{" "}
                    {elegido.afecta.map(([tienda, perdida]) => `n.º ${tienda + 1} (− ${bs(perdida)})`).join(", ")}.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm">
                <span className="font-display text-2xl">Toca un hexágono</span>
                <br />
                <span className="text-niebla">y mira cuánto vendería un local ahí y a qué tiendas tuyas les quitaría venta.</span>
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-linea bg-panel p-4">
            <p className="text-sm font-medium">Los 10 mejores sitios libres</p>
            <ol className="mt-2 space-y-1 text-sm">
              {mejores.map((h, i) => (
                <li key={h.h}>
                  <button
                    onClick={() => {
                      setMetrica("neta")
                      setElegido(h)
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-2 py-1 text-left transition-colors hover:bg-panel-2",
                      elegido?.h === h.h && "bg-panel-2"
                    )}
                  >
                    <span className="text-niebla">
                      <span className="mr-2 font-mono text-xs">{String(i + 1).padStart(2, "0")}</span>
                      {zona(h.h, datos.centro)}
                    </span>
                    <span className="font-mono tabular-nums text-ambar">{bs(h.neta)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      <NotaDatos>
        la red vial es la real de Santa Cruz de la Sierra (OpenStreetMap). La población, el ingreso, las tiendas y las ventas son
        simulados para mostrar el método; no son datos de ningún cliente.
      </NotaDatos>
    </div>
  )
}

function Fila({ nombre, valor, tono, fuerte }: { nombre: string; valor: string; tono?: string; fuerte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-niebla">{nombre}</dt>
      <dd className={cn("font-mono tabular-nums", fuerte && "text-base", tono)}>{valor}</dd>
    </div>
  )
}
