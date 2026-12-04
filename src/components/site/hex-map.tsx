"use client"

import { MapView, type MapViewState } from "@deck.gl/core"
import { H3HexagonLayer } from "@deck.gl/geo-layers"
import { PathLayer, ScatterplotLayer } from "@deck.gl/layers"
import DeckGL from "@deck.gl/react"
import { useEffect, useMemo, useRef, useState } from "react"

import type { Geomodelo, Hexagono, Via } from "@/lib/site/types"
import { useMenosMovimiento } from "@/lib/site/use-menos-movimiento"

export type Metrica = "margen" | "neta" | "dem" | "pob" | "comp"

/** El valor de un hexágono en la métrica (0 si el archivo no la trae). */
export const valor = (h: Hexagono, metrica: Metrica) => h[metrica] ?? 0

type Color = [number, number, number, number]

/** Rampa de un azul petróleo oscuro a ámbar: lo que más vale es lo que más brilla. */
const RAMPA: [number, number, number][] = [
  [18, 44, 58],
  [22, 78, 92],
  [36, 128, 124],
  [69, 214, 196],
  [242, 181, 68],
  [255, 226, 150],
]

function color(t: number, alpha = 235): Color {
  const x = Math.min(0.9999, Math.max(0, t)) * (RAMPA.length - 1)
  const i = Math.floor(x)
  const f = x - i
  const a = RAMPA[i]
  const b = RAMPA[i + 1]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, alpha]
}

const VISTA: MapViewState = { longitude: -63.182, latitude: -17.8, zoom: 10.95, pitch: 50, bearing: -18 }
const RELIEVE = 1900
const VIA_COLOR: Record<Via["c"], Color> = {
  t: [233, 237, 242, 150],
  p: [233, 237, 242, 105],
  s: [233, 237, 242, 55],
}

export function HexMap({
  datos,
  vias,
  metrica = "neta",
  seleccion,
  onSeleccion,
  interactivo = true,
  girar = false,
  vistaInicial,
  marca,
  className,
}: {
  datos: Geomodelo
  vias: Via[] | null
  metrica?: Metrica
  seleccion?: string | null
  onSeleccion?: (hexagono: Hexagono | null) => void
  interactivo?: boolean
  girar?: boolean
  vistaInicial?: Partial<MapViewState>
  /** Nombre de un `performance.mark` que se pone al dibujar el primer cuadro (lo lee tests/peso.mjs). */
  marca?: string
  className?: string
}) {
  // En pantallas angostas la ciudad entera tiene que caber: se aleja la cámara.
  const [vista, setVista] = useState<MapViewState>(() => {
    const base = { ...VISTA, ...vistaInicial }
    const angosta = typeof window !== "undefined" && window.innerWidth < 640
    return angosta ? { ...base, zoom: base.zoom - 0.95 } : base
  })
  const tocado = useRef(false)
  const marcado = useRef(false)
  const quieto = useMenosMovimiento()

  // Giro lento mientras nadie toca el mapa: deja ver el relieve. No gira si el sistema pide menos movimiento.
  useEffect(() => {
    if (!girar || quieto) return
    let cuadro = 0
    const paso = () => {
      if (!tocado.current) setVista((v) => ({ ...v, bearing: (v.bearing ?? 0) + 0.04 }))
      cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [girar, quieto])

  const maximo = useMemo(() => {
    const valores = datos.hexagonos.map((h) => valor(h, metrica)).sort((a, b) => a - b)
    return valores[Math.floor(valores.length * 0.97)] || 1
  }, [datos, metrica])
  // Los mejores sitios se marcan en la métrica que los ordena: margen o venta neta.
  const mejores = useMemo(
    () => new Set(metrica === "margen" ? (datos.comparacion?.ranking ?? []) : metrica === "neta" ? datos.mejores : []),
    [datos, metrica]
  )

  const capas = [
    new H3HexagonLayer<Hexagono>({
      id: "hexagonos",
      data: datos.hexagonos,
      getHexagon: (h) => h.h,
      getFillColor: (h) => (h.h === seleccion ? [255, 255, 255, 255] : color(Math.max(0, valor(h, metrica)) / maximo)),
      getElevation: (h) => Math.max(0, valor(h, metrica)) / maximo,
      elevationScale: RELIEVE,
      extruded: true,
      coverage: 0.9,
      pickable: interactivo,
      autoHighlight: interactivo,
      highlightColor: [255, 255, 255, 70],
      material: { ambient: 0.55, diffuse: 0.6, shininess: 20 },
      updateTriggers: { getFillColor: [metrica, maximo, seleccion], getElevation: [metrica, maximo] },
      transitions: { getElevation: 500, getFillColor: 400 },
      onClick: (info) => onSeleccion?.(info.object ?? null),
    }),
    vias &&
      new PathLayer<Via>({
        id: "vias",
        data: vias,
        getPath: (via) => via.p,
        getColor: (via) => VIA_COLOR[via.c],
        getWidth: (via) => (via.c === "s" ? 1 : 2),
        widthUnits: "pixels",
        widthMinPixels: 0.6,
      }),
    new ScatterplotLayer<[number, number]>({
      id: "competencia",
      data: datos.competencia,
      getPosition: (punto) => [punto[0], punto[1], RELIEVE + 100],
      getFillColor: [255, 107, 90, 230],
      getRadius: 55,
      radiusMinPixels: 2.5,
    }),
    new ScatterplotLayer<Geomodelo["propias"][number]>({
      id: "propias",
      data: datos.propias,
      getPosition: (tienda) => [tienda.lon, tienda.lat, RELIEVE + 150],
      getFillColor: [255, 255, 255, 255],
      getLineColor: [9, 12, 17, 255],
      stroked: true,
      lineWidthMinPixels: 1.5,
      getRadius: 90,
      radiusMinPixels: 4.5,
    }),
    new H3HexagonLayer<Hexagono>({
      id: "mejores",
      data: datos.hexagonos.filter((h) => mejores.has(h.h)),
      getHexagon: (h) => h.h,
      getElevation: (h) => Math.max(0, valor(h, metrica)) / maximo,
      elevationScale: RELIEVE,
      extruded: true,
      wireframe: true,
      filled: false,
      coverage: 0.9,
      getLineColor: [255, 255, 255, 255],
      lineWidthMinPixels: 2,
      updateTriggers: { getElevation: [metrica, maximo] },
    }),
  ]

  return (
    <div className={className} onPointerDown={() => (tocado.current = true)}>
      <DeckGL
        views={new MapView({ repeat: false })}
        viewState={vista}
        onViewStateChange={({ viewState }) => setVista(viewState as MapViewState)}
        controller={interactivo ? { scrollZoom: { smooth: true }, dragRotate: true } : false}
        // En el celular, deslizar en vertical mueve la página; en horizontal o con dos dedos, el mapa.
        touchAction={interactivo ? "pan-y" : "manipulation"}
        layers={capas}
        getCursor={({ isHovering }) => (isHovering ? "pointer" : "grab")}
        onAfterRender={() => {
          if (marca && !marcado.current) {
            marcado.current = true
            performance.mark(marca)
          }
        }}
        style={{ position: "relative", width: "100%", height: "100%" }}
      />
    </div>
  )
}
