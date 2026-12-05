"use client"

import { MapView, type MapViewState } from "@deck.gl/core"
import { PathLayer, PolygonLayer, ScatterplotLayer } from "@deck.gl/layers"
import DeckGL from "@deck.gl/react"
import { useMemo, useState } from "react"

import {
  type Atlas,
  type Caso,
  type Corredor,
  NOMBRE_ETAPA,
  type ProyectoAtlas,
  enVentana,
  entregaTexto,
  etapaDe,
  nombreProyecto,
} from "@/lib/site/atlas"
import type { Via } from "@/lib/site/types"

import { COLOR_ETAPA_RGB } from "./atlas-colores"

type Color = [number, number, number, number]

// Equipetrol, la Zona Norte y el Urubó, al otro lado del Piraí, en el mismo cuadro.
const VISTA: MapViewState = { longitude: -63.2095, latitude: -17.7445, zoom: 11.8, pitch: 0, bearing: 0 }

/** Radio en píxeles: crece con la raíz de las unidades disponibles, para que el área sea proporcional. */
export const radioDe = (p: ProyectoAtlas) => 3.5 + 1.6 * Math.sqrt(p.unidades_disponibles)

export function AtlasMap({
  datos,
  vias,
  caso,
  className,
  onCorredor,
}: {
  datos: Atlas
  vias: Via[] | null
  caso: Caso
  className?: string
  /** Tocar un corredor abre su lote de ejemplo (los lotes del JSON no traen coordenadas). */
  onCorredor?: (corredor: string) => void
}) {
  const conLote = useMemo(() => new Set((datos.lotes_ejemplo ?? []).map((l) => l.corredor)), [datos])
  const [vista, setVista] = useState<MapViewState>(() => {
    const angosta = typeof window !== "undefined" && window.innerWidth < 640
    return angosta ? { ...VISTA, zoom: VISTA.zoom - 0.65 } : VISTA
  })
  const principales = useMemo(() => vias?.filter((via) => via.c !== "s") ?? null, [vias])
  // Primero los grandes: los chicos quedan arriba y se pueden tocar.
  const proyectos = useMemo(
    () => [...datos.proyectos].filter((p) => p.corredor).sort((a, b) => b.unidades_disponibles - a.unidades_disponibles),
    [datos]
  )
  const estado = (p: ProyectoAtlas) =>
    p.corredor !== caso.corredor ? "fuera" : enVentana(p, caso) === true ? "compite" : "corredor"

  const capas = [
    principales &&
      new PathLayer<Via>({
        id: "vias",
        data: principales,
        getPath: (via) => via.p,
        getColor: (via) => (via.c === "t" ? [233, 237, 242, 90] : [233, 237, 242, 55]),
        getWidth: 1.2,
        widthUnits: "pixels",
        widthMinPixels: 0.5,
      }),
    new PolygonLayer<Corredor>({
      id: "corredores",
      data: datos.corredores,
      getPolygon: (c) => c.anillo,
      filled: true,
      stroked: true,
      getFillColor: (c): Color => (c.id === caso.corredor ? [242, 181, 68, 34] : [233, 237, 242, 12]),
      getLineColor: (c): Color => (c.id === caso.corredor ? [242, 181, 68, 230] : [147, 160, 177, 150]),
      getLineWidth: (c) => (c.id === caso.corredor ? 2 : 1),
      lineWidthUnits: "pixels",
      pickable: Boolean(onCorredor),
      autoHighlight: Boolean(onCorredor),
      highlightColor: [242, 181, 68, 40],
      onClick: ({ object }) => {
        const c = object as Corredor | undefined
        if (c && onCorredor && conLote.has(c.id)) onCorredor(c.id)
      },
      updateTriggers: { getFillColor: caso.corredor, getLineColor: caso.corredor, getLineWidth: caso.corredor },
    }),
    new ScatterplotLayer<ProyectoAtlas>({
      id: "proyectos",
      data: proyectos,
      getPosition: (p) => [p.lon, p.lat],
      radiusUnits: "pixels",
      getRadius: radioDe,
      // Sin etapa: solo el contorno. Así la etapa no depende solo del color.
      filled: true,
      stroked: true,
      getFillColor: (p): Color => {
        const [r, g, b] = COLOR_ETAPA_RGB[etapaDe(p.etapa)]
        const alfa = p.etapa === null ? 0 : { fuera: 70, corredor: 200, compite: 255 }[estado(p)]
        return [r, g, b, alfa]
      },
      // El anillo blanco marca a los que entregan en la ventana; el resto lleva un anillo del color del fondo.
      getLineColor: (p): Color => {
        const e = estado(p)
        if (e === "compite") return [255, 255, 255, 255]
        if (p.etapa === null) return [147, 160, 177, e === "fuera" ? 110 : 230]
        return [15, 20, 27, 220]
      },
      getLineWidth: (p) => (estado(p) === "compite" ? 2.5 : p.etapa === null ? 1.5 : 2),
      lineWidthUnits: "pixels",
      pickable: true,
      autoHighlight: true,
      highlightColor: [255, 255, 255, 60],
      updateTriggers: {
        getFillColor: [caso.corredor, caso.entrega, caso.ventana],
        getLineColor: [caso.corredor, caso.entrega, caso.ventana],
        getLineWidth: [caso.corredor, caso.entrega, caso.ventana],
      },
    }),
  ]

  return (
    <div className={className}>
      <DeckGL
        views={new MapView({ repeat: false })}
        viewState={vista}
        onViewStateChange={({ viewState }) => setVista(viewState as MapViewState)}
        controller={{ dragRotate: false, scrollZoom: { smooth: true } }}
        touchAction="pan-y"
        layers={capas}
        getCursor={({ isHovering }) => (isHovering ? "pointer" : "grab")}
        getTooltip={({ object }) => {
          const estilo = {
            background: "#0f141b",
            color: "#e9edf2",
            border: "1px solid #232c38",
            borderRadius: "8px",
            fontSize: "12px",
            padding: "8px 10px",
            whiteSpace: "pre-line",
          }
          if (object && "anillo" in (object as object)) {
            const c = object as Corredor
            return {
              text: `${c.nombre}\n${conLote.has(c.id) ? "Toca para abrir su lote de ejemplo" : "Sin lote de ejemplo en esta zona"}`,
              style: estilo,
            }
          }
          const p = object as ProyectoAtlas | undefined
          if (!p || !("unidades_disponibles" in p)) return null
          const ventana = enVentana(p, caso)
          const corredor = datos.corredores.find((c) => c.id === p.corredor)?.nombre ?? "—"
          return {
            text: [
              nombreProyecto(p),
              `${corredor} · ${NOMBRE_ETAPA[etapaDe(p.etapa)]}`,
              `Entrega anunciada: ${entregaTexto(p.entrega)}`,
              `${p.unidades_disponibles} disponibles de ${p.unidades_anunciadas} anunciadas`,
              p.usd_m2_mediana === null ? "USD/m²: muestra insuficiente" : `USD/m² mediana: ${p.usd_m2_mediana.toLocaleString("es-BO")}`,
              p.corredor === caso.corredor && ventana === true ? "Entrega en tu ventana" : "",
            ]
              .filter(Boolean)
              .join("\n"),
            style: {
              background: "#0f141b",
              color: "#e9edf2",
              border: "1px solid #232c38",
              borderRadius: "8px",
              fontSize: "12px",
              padding: "8px 10px",
              whiteSpace: "pre-line",
            },
          }
        }}
        style={{ position: "relative", width: "100%", height: "100%" }}
      />
    </div>
  )
}
