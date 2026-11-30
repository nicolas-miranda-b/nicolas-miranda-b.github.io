"use client"

import { MapView, type MapViewState } from "@deck.gl/core"
import { H3HexagonLayer } from "@deck.gl/geo-layers"
import { PathLayer, ScatterplotLayer } from "@deck.gl/layers"
import DeckGL from "@deck.gl/react"
import { cellToLatLng } from "h3-js"
import { useMemo, useState } from "react"

import { type CapaCenso, colorDe, escalaDe } from "@/lib/site/censo-escala"
import type { Censo, HexCenso, Via } from "@/lib/site/types"

type Color = [number, number, number, number]

// De Warnes, al norte, a El Torno, al suroeste: la mancha urbana entera. El resto se ve moviendo el mapa.
const VISTA: MapViewState = { longitude: -63.17, latitude: -17.745, zoom: 9.3, pitch: 0, bearing: 0 }
const VIA_COLOR: Record<Via["c"], Color> = {
  t: [233, 237, 242, 120],
  p: [233, 237, 242, 80],
  s: [233, 237, 242, 40],
}

export function CensoMap({
  datos,
  vias,
  capa,
  seleccion,
  onSeleccion,
  onSobre,
  className,
}: {
  datos: Censo
  vias: Via[] | null
  capa: CapaCenso
  seleccion?: string | null
  onSeleccion?: (hexagono: HexCenso | null) => void
  onSobre?: (hexagono: HexCenso | null) => void
  className?: string
}) {
  // En pantallas angostas el área metropolitana entera tiene que caber: se aleja la cámara.
  const [vista, setVista] = useState<MapViewState>(() => {
    const angosta = typeof window !== "undefined" && window.innerWidth < 640
    return angosta ? { ...VISTA, zoom: VISTA.zoom - 0.85 } : VISTA
  })
  const escala = useMemo(() => escalaDe(datos.hexagonos, capa), [datos, capa])
  const principales = useMemo(() => vias?.filter((via) => via.c !== "s") ?? null, [vias])

  const capas = [
    new H3HexagonLayer<HexCenso>({
      id: "censo",
      data: datos.hexagonos,
      getHexagon: (h) => h.h3,
      getFillColor: (h): Color => {
        const [r, g, b] = colorDe(h, capa, escala)
        return [r, g, b, 228]
      },
      extruded: false,
      coverage: 0.94,
      pickable: true,
      autoHighlight: true,
      highlightColor: [255, 255, 255, 70],
      updateTriggers: { getFillColor: [capa, escala] },
      onClick: (info) => onSeleccion?.(info.object ?? null),
      onHover: (info) => onSobre?.(info.object ?? null),
    }),
    principales &&
      new PathLayer<Via>({
        id: "vias",
        data: principales,
        getPath: (via) => via.p,
        getColor: (via) => VIA_COLOR[via.c],
        getWidth: 1.2,
        widthUnits: "pixels",
        widthMinPixels: 0.5,
      }),
    // El hexágono elegido, con borde blanco, por encima de todo.
    new H3HexagonLayer<HexCenso>({
      id: "elegido",
      data: datos.hexagonos.filter((h) => h.h3 === seleccion),
      getHexagon: (h) => h.h3,
      extruded: false,
      filled: false,
      stroked: true,
      coverage: 0.94,
      getLineColor: [255, 255, 255, 255],
      getLineWidth: 2.5,
      lineWidthUnits: "pixels",
    }),
    // Un anillo alrededor: de lejos, el borde solo no alcanza para encontrarlo.
    new ScatterplotLayer<HexCenso>({
      id: "elegido-anillo",
      data: datos.hexagonos.filter((h) => h.h3 === seleccion),
      getPosition: (h) => {
        const [lat, lon] = cellToLatLng(h.h3)
        return [lon, lat]
      },
      filled: false,
      stroked: true,
      getLineColor: [255, 255, 255, 255],
      getLineWidth: 2,
      lineWidthUnits: "pixels",
      getRadius: 900,
      radiusMinPixels: 13,
    }),
    new ScatterplotLayer<[number, number]>({
      id: "plaza",
      data: [datos.centro],
      // `centro` viene como [lat, lon].
      getPosition: (centro) => [centro[1], centro[0]],
      getFillColor: [255, 255, 255, 255],
      getLineColor: [9, 12, 17, 255],
      stroked: true,
      lineWidthMinPixels: 1.5,
      getRadius: 150,
      radiusMinPixels: 4,
    }),
  ]

  return (
    <div className={className}>
      <DeckGL
        views={new MapView({ repeat: false })}
        viewState={vista}
        onViewStateChange={({ viewState }) => setVista(viewState as MapViewState)}
        controller={{ dragRotate: false, scrollZoom: { smooth: true } }}
        // En el celular, deslizar en vertical mueve la página; en horizontal o con dos dedos, el mapa.
        touchAction="pan-y"
        layers={capas}
        getCursor={({ isHovering }) => (isHovering ? "pointer" : "grab")}
        style={{ position: "relative", width: "100%", height: "100%" }}
      />
    </div>
  )
}
