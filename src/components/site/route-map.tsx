"use client"

import { MapView, type MapViewState } from "@deck.gl/core"
import { PathLayer, ScatterplotLayer } from "@deck.gl/layers"
import DeckGL from "@deck.gl/react"
import { useState } from "react"

import type { Plan, Ruta, Ruteo, Via } from "@/lib/site/types"

type Color = [number, number, number, number]

/** Un color por vehículo, distinguibles sobre fondo oscuro. */
export const COLORES: [number, number, number][] = [
  [242, 181, 68],
  [69, 214, 196],
  [255, 107, 90],
  [139, 160, 255],
  [182, 232, 110],
  [240, 140, 220],
]

const VISTA: MapViewState = { longitude: -63.176, latitude: -17.787, zoom: 11.05, pitch: 0, bearing: 0 }

export function RouteMap({
  datos,
  plan,
  vias,
  resaltada,
  className,
}: {
  datos: Ruteo
  plan: Plan
  vias: Via[] | null
  resaltada: number | null
  className?: string
}) {
  const [vista, setVista] = useState<MapViewState>(() =>
    typeof window !== "undefined" && window.innerWidth < 640 ? { ...VISTA, zoom: VISTA.zoom - 0.9 } : VISTA
  )
  const deRuta = new Map<number, number>()
  plan.rutas.forEach((ruta) => ruta.paradas.forEach((parada) => deRuta.set(parada, ruta.vehiculo)))
  const tono = (vehiculo: number, alpha: number): Color => {
    const base = COLORES[(vehiculo - 1) % COLORES.length]
    const apagado = resaltada !== null && resaltada !== vehiculo
    return [base[0], base[1], base[2], apagado ? 40 : alpha]
  }

  const capas = [
    vias &&
      new PathLayer<Via>({
        id: "vias",
        data: vias,
        getPath: (via) => via.p,
        getColor: [233, 237, 242, 34],
        getWidth: 1,
        widthUnits: "pixels",
      }),
    new PathLayer<Ruta>({
      id: `rutas-${plan.km}`,
      data: plan.rutas,
      getPath: (ruta) => ruta.linea,
      getColor: (ruta) => tono(ruta.vehiculo, 235),
      getWidth: (ruta) => (resaltada === ruta.vehiculo ? 5 : 3),
      widthUnits: "pixels",
      capRounded: true,
      jointRounded: true,
      updateTriggers: { getColor: [resaltada], getWidth: [resaltada] },
    }),
    new ScatterplotLayer<Ruteo["clientes"][number]>({
      id: `clientes-${plan.km}`,
      data: datos.clientes,
      getPosition: (cliente) => [cliente.lon, cliente.lat],
      getFillColor: (_, { index }) => tono(deRuta.get(index + 1) ?? 1, 255),
      getLineColor: [9, 12, 17, 255],
      stroked: true,
      lineWidthMinPixels: 1,
      getRadius: (cliente) => 60 + cliente.cajas * 9,
      radiusMinPixels: 3.5,
      updateTriggers: { getFillColor: [resaltada, plan.km] },
    }),
    new ScatterplotLayer<[number, number]>({
      id: "deposito",
      data: [datos.deposito],
      getPosition: (punto) => punto,
      getFillColor: [255, 255, 255, 255],
      getLineColor: [9, 12, 17, 255],
      stroked: true,
      lineWidthMinPixels: 2,
      getRadius: 240,
      radiusMinPixels: 8,
    }),
  ]

  return (
    <div className={className}>
      <DeckGL
        views={new MapView({ repeat: false })}
        viewState={vista}
        onViewStateChange={({ viewState }) => setVista(viewState as MapViewState)}
        controller={{ dragRotate: false }}
        // En el celular, deslizar en vertical mueve la página; en horizontal o con dos dedos, el mapa.
        touchAction="pan-y"
        layers={capas}
        style={{ position: "relative", width: "100%", height: "100%" }}
      />
    </div>
  )
}
