"use client"

import dynamic from "next/dynamic"
import { useState } from "react"

import { Cargando, Cifra, NotaDatos } from "@/components/site/ui"
import { dec, num } from "@/lib/site/format"
import type { RangoTienda, Tienda } from "@/lib/site/types"
import { useCarga } from "@/lib/site/use-json"

import type { MetricaTienda } from "./store-3d"

const Store3D = dynamic(() => import("./store-3d").then((m) => m.Store3D), { ssr: false })

const conSigno = (fraccion: number) => `${fraccion >= 0 ? "+" : "−"}${dec(Math.abs(fraccion) * 100)} %`
const rango = (r: RangoTienda) => `de ${conSigno(r.minimo)} a ${conSigno(r.maximo)}`

export function TiendaDemo() {
  const { datos: tienda, fallo } = useCarga<Tienda>("/demos/tienda.json")
  const [momento, setMomento] = useState<"antes" | "despues">("antes")
  const [metrica, setMetrica] = useState<MetricaTienda>("ventas")

  if (!tienda) return <Cargando fallo={fallo} />

  const escenario = tienda[momento]
  const otro = tienda[momento === "antes" ? "despues" : "antes"]
  const { antes, despues, cambio, medicion } = tienda
  const enLaMuestra = (clave: "ventas" | "impulso") => conSigno(despues.kpi[clave] / antes.kpi[clave] - 1)
  const orden = [...escenario.gondolas].sort((a, b) => b[metrica] - a[metrica])
  const maximo = orden[0][metrica] || 1
  const boton = (activo: boolean) =>
    `rounded-lg border px-3 py-1.5 text-sm transition-colors ${activo ? "border-ambar bg-ambar text-tinta" : "border-linea hover:border-niebla"}`

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4" data-testid="tienda-cifras">
        <Cifra
          valor={conSigno(medicion.ventas.media)}
          texto={`de venta en promedio con un solo cambio de lugar (${rango(medicion.ventas)})`}
          tono="ambar"
        />
        <Cifra
          valor={conSigno(medicion.impulso.media)}
          texto={`de compras por impulso, lo que nadie tenía en la lista (${rango(medicion.impulso)})`}
          tono="turquesa"
        />
        <Cifra valor={conSigno(medicion.metros.media)} texto={`de recorrido por comprador (${rango(medicion.metros)})`} />
        <Cifra valor={`${tienda.probados} cambios`} texto="probados sobre los mismos compradores antes de elegir uno" />
      </div>
      <p className="text-sm text-niebla" data-testid="tienda-medicion">
        Las tres primeras cifras se miden en {num(medicion.poblaciones)} poblaciones nuevas de {num(tienda.compradores)}{" "}
        compradores simulados, que no se usaron para elegir el cambio. Con los compradores que sí se usaron, la mejora
        parecía mayor ({enLaMuestra("ventas")} de venta y {enLaMuestra("impulso")} de impulso): elegir el mejor de {num(tienda.probados)} infla el
        resultado. El plano y la lista de muebles muestran esos primeros compradores.
      </p>

      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="flex flex-col overflow-hidden rounded-2xl border border-linea bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linea p-3">
            <div className="flex gap-2" role="group" aria-label="Distribución de la tienda">
              <button type="button" className={boton(momento === "antes")} aria-pressed={momento === "antes"} onClick={() => setMomento("antes")}>
                Como está
              </button>
              <button type="button" className={boton(momento === "despues")} aria-pressed={momento === "despues"} onClick={() => setMomento("despues")}>
                Con el cambio
              </button>
            </div>
            <div className="flex gap-2" role="group" aria-label="Qué muestran los muebles">
              <button type="button" className={boton(metrica === "ventas")} aria-pressed={metrica === "ventas"} onClick={() => setMetrica("ventas")}>
                Venta
              </button>
              <button type="button" className={boton(metrica === "pasan")} aria-pressed={metrica === "pasan"} onClick={() => setMetrica("pasan")}>
                Gente que pasa
              </button>
            </div>
          </div>
          <Store3D
            tienda={tienda}
            escenario={escenario}
            metrica={metrica}
            resaltadas={[cambio.a, cambio.b]}
            className="relative min-h-[46svh] flex-1 sm:min-h-[60svh]"
          />
          <p className="border-t border-linea px-3 py-2 text-xs text-niebla">
            Arrastra para mover, clic derecho o dos dedos para girar. El piso se enciende donde la gente pasa más tiempo;
            el color de cada mueble va de <span className="text-[#2a8e88]">poco</span> a{" "}
            <span className="text-ambar">mucho</span>. Las líneas claras son compradores recorriendo la tienda.
          </p>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-linea bg-panel p-4">
            <p className="font-display text-2xl">El cambio</p>
            <p className="mt-1 text-sm text-niebla">
              <span className="text-papel">{cambio.cat_a}</span> y <span className="text-papel">{cambio.cat_b}</span>{" "}
              intercambian su lugar. La categoría de más valor por impulso queda donde pasa casi todo el que entra, y la
              tienda simulada vende más sin sumar un metro de góndola.
            </p>
            <p className="mt-3 text-xs text-niebla">
              Zona con poco tránsito: {dec(antes.kpi.zona_fria_pct)} % del piso antes, {dec(despues.kpi.zona_fria_pct)} %
              después. Un solo cambio no la resuelve: el siguiente paso es mover un destino fuerte al fondo derecho.
            </p>
          </div>
          <div className="rounded-2xl border border-linea bg-panel p-4">
            <p className="text-sm font-medium">{metrica === "ventas" ? "Venta por mueble (Bs)" : "Compradores que pasan cerca"}</p>
            <p className="text-xs text-niebla">
              {momento === "antes" ? "Distribución actual" : "Con el cambio"} · {num(tienda.compradores)} compradores
            </p>
            <ul className="mt-3 space-y-2">
              {orden.map((g) => {
                const previo = otro.gondolas.find((o) => o.id === g.id)!
                const movida = g.cat !== previo.cat
                return (
                  <li key={g.id} title={`${g.cat}: ${num(g[metrica])}`}>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className={movida ? "text-ambar" : ""}>
                        {g.cat}
                        {movida && " · se movió"}
                      </span>
                      <span className="font-mono tabular-nums">{num(g[metrica])}</span>
                    </div>
                    <div className="mt-0.5 h-1.5 rounded-sm bg-tinta">
                      <div className="h-1.5 rounded-r-sm bg-turquesa" style={{ width: `${(g[metrica] / maximo) * 100}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>

      <NotaDatos>
        la tienda, sus categorías y sus {num(tienda.compradores)} compradores son simulados: cada uno entra con una lista,
        camina por el camino más corto y a veces compra por impulso lo que ve al pasar. Con una tienda real, las listas
        salen de los tickets y el tránsito, de un conteo en sala o de cámaras.
      </NotaDatos>
    </div>
  )
}
