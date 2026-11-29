"use client"

import { COORDINATE_SYSTEM, MapView, type MapViewState } from "@deck.gl/core"
import { TripsLayer } from "@deck.gl/geo-layers"
import { PolygonLayer, TextLayer } from "@deck.gl/layers"
import DeckGL from "@deck.gl/react"
import { useEffect, useMemo, useRef, useState } from "react"

import type { EscenarioTienda, Gondola, Tienda } from "@/lib/site/types"
import { useMenosMovimiento } from "@/lib/site/use-menos-movimiento"

export type MetricaTienda = "ventas" | "pasan"

type Color = [number, number, number, number]
type Celda = { caja: [number, number, number, number]; valor: number }
type Rotulo = { texto: string; pos: [number, number, number]; fuerte?: boolean }

const ORIGEN: [number, number] = [-63.1821, -17.7833]
const RAMPA: [number, number, number][] = [
  [22, 52, 66],
  [26, 92, 104],
  [42, 142, 136],
  [69, 214, 196],
  [242, 181, 68],
  [255, 226, 150],
]

function rampa(t: number, alpha = 255): Color {
  const x = Math.min(0.9999, Math.max(0, t)) * (RAMPA.length - 1)
  const i = Math.floor(x)
  const f = x - i
  const a = RAMPA[i]
  const b = RAMPA[i + 1]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, alpha]
}

/** Tienda en 3D: el piso muestra por dónde camina la gente; cada mueble, cuánto vende. */
export function Store3D({
  tienda,
  escenario,
  metrica,
  resaltadas,
  className,
}: {
  tienda: Tienda
  escenario: EscenarioTienda
  metrica: MetricaTienda
  resaltadas: string[]
  className?: string
}) {
  const cx = tienda.ancho / 2
  const cy = tienda.fondo / 2
  const [angosta] = useState(() => typeof window !== "undefined" && window.innerWidth < 640)
  const [vista, setVista] = useState<MapViewState>({
    longitude: ORIGEN[0],
    latitude: ORIGEN[1],
    zoom: angosta ? 19.8 : 20.72,
    pitch: 44,
    bearing: -24,
    maxZoom: 23,
    minZoom: 18.5,
  })
  const [reloj, setReloj] = useState(0)
  const tocado = useRef(false)
  // Con menos movimiento la cámara no gira sola; los compradores siguen caminando, que es lo que se mira.
  const quieto = useMenosMovimiento()

  const duracion = useMemo(
    () => Math.max(...escenario.viajes.map((v) => v.t0 + v.p.length * 2)) + 20,
    [escenario]
  )
  useEffect(() => {
    let cuadro = 0
    let antes = performance.now()
    const paso = (ahora: number) => {
      const delta = (ahora - antes) / 1000
      antes = ahora
      setReloj((t) => (t + delta * 22) % duracion)
      if (!tocado.current && !quieto) setVista((v) => ({ ...v, bearing: (v.bearing ?? 0) + delta * 1.6 }))
      cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [duracion, quieto])

  const celdas = useMemo<Celda[]>(() => {
    const c = tienda.celda
    return escenario.calor.map(([i, j, valor]) => ({ caja: [i * c, j * c, (i + 1) * c, (j + 1) * c], valor }))
  }, [escenario, tienda.celda])
  const calorMax = useMemo(() => {
    const orden = celdas.map((c) => c.valor).sort((a, b) => a - b)
    return orden[Math.floor(orden.length * 0.96)] || 1
  }, [celdas])
  const maximo = Math.max(...escenario.gondolas.map((g) => g[metrica]), 1)
  const rect = ([x0, y0, x1, y1]: [number, number, number, number], z = 0) =>
    [
      [x0 - cx, y0 - cy, z],
      [x1 - cx, y0 - cy, z],
      [x1 - cx, y1 - cy, z],
      [x0 - cx, y1 - cy, z],
    ] as [number, number, number][]
  // En un celular no caben los dieciséis nombres: quedan los dos muebles del cambio.
  const rotulos: Rotulo[] = [
    ...escenario.gondolas
      .filter((g) => !angosta || resaltadas.includes(g.id))
      .map((g) => ({
        texto: g.cat,
        pos: [(g.caja[0] + g.caja[2]) / 2 - cx, (g.caja[1] + g.caja[3]) / 2 - cy, g.alto + 0.5] as [number, number, number],
        fuerte: resaltadas.includes(g.id),
      })),
    { texto: "Entrada", pos: [tienda.entrada[0] - cx, tienda.entrada[1] - cy - 0.9, 0.3] },
    { texto: "Caja", pos: [tienda.caja[0] - cx, tienda.caja[1] - cy, 1.5] },
  ]
  const comun = { coordinateSystem: COORDINATE_SYSTEM.METER_OFFSETS, coordinateOrigin: [ORIGEN[0], ORIGEN[1], 0] as [number, number, number] }

  const capas = [
    new PolygonLayer<number>({
      ...comun,
      id: "piso",
      data: [0],
      getPolygon: () => rect([-0.4, -0.4, tienda.ancho + 0.4, tienda.fondo + 0.4], -0.02),
      getFillColor: [15, 20, 27, 255],
      getLineColor: [58, 70, 86, 255],
      stroked: true,
      lineWidthMinPixels: 1.5,
    }),
    new PolygonLayer<Celda>({
      ...comun,
      id: "calor",
      data: celdas,
      getPolygon: (c) => rect(c.caja, 0.01),
      getFillColor: (c) => {
        const t = Math.sqrt(Math.min(1, c.valor / calorMax))
        return [255, 107 + 80 * t, 90, 30 + 190 * t]
      },
      stroked: false,
      updateTriggers: { getFillColor: [calorMax] },
    }),
    new PolygonLayer<{ caja: [number, number, number, number] }>({
      ...comun,
      id: "caja",
      data: [{ caja: [tienda.caja[0] - 1.6, tienda.caja[1] - 0.4, tienda.caja[0] + 1.6, tienda.caja[1] + 0.4] }],
      getPolygon: (d) => rect(d.caja),
      getFillColor: [233, 237, 242, 235],
      extruded: true,
      getElevation: 1,
      material: { ambient: 0.6, diffuse: 0.5, shininess: 10 },
    }),
    new PolygonLayer<Gondola>({
      ...comun,
      id: "gondolas",
      data: escenario.gondolas,
      getPolygon: (g) => rect(g.caja),
      getFillColor: (g) => rampa(g[metrica] / maximo),
      getLineColor: (g) => (resaltadas.includes(g.id) ? [255, 255, 255, 255] : [9, 12, 17, 255]),
      extruded: true,
      wireframe: true,
      getElevation: (g) => g.alto,
      pickable: true,
      autoHighlight: true,
      highlightColor: [255, 255, 255, 60],
      material: { ambient: 0.6, diffuse: 0.55, shininess: 18 },
      updateTriggers: { getFillColor: [metrica, maximo], getLineColor: [resaltadas.join()] },
      transitions: { getFillColor: 500 },
    }),
    new TripsLayer<EscenarioTienda["viajes"][number]>({
      ...comun,
      id: "compradores",
      data: escenario.viajes,
      getPath: (v) => v.p.map(([x, y]) => [x - cx, y - cy, 0.9] as [number, number, number]),
      getTimestamps: (v) => v.p.map((_, i) => v.t0 + i * 2),
      getColor: [244, 241, 234, 255],
      currentTime: reloj,
      trailLength: 14,
      widthUnits: "meters",
      getWidth: 0.32,
      widthMinPixels: 2.5,
      capRounded: true,
      jointRounded: true,
      fadeTrail: true,
    }),
    new TextLayer<Rotulo>({
      ...comun,
      id: "rotulos",
      data: rotulos,
      getPosition: (r) => r.pos,
      getText: (r) => r.texto,
      getSize: (r) => (r.fuerte ? 13 : 11),
      getColor: (r) => (r.fuerte ? [255, 226, 150, 255] : [233, 237, 242, 235]),
      fontFamily: "ui-sans-serif, system-ui, sans-serif",
      fontWeight: 600,
      characterSet: "auto",
      outlineWidth: 3,
      outlineColor: [9, 12, 17, 255],
      fontSettings: { sdf: true },
      billboard: true,
      updateTriggers: { getSize: [resaltadas.join()], getColor: [resaltadas.join()] },
    }),
  ]

  return (
    <div className={className} onPointerDown={() => (tocado.current = true)}>
      <DeckGL
        views={new MapView({ repeat: false })}
        viewState={vista}
        onViewStateChange={({ viewState }) => setVista(viewState as MapViewState)}
        controller={{ dragRotate: true, touchRotate: true, scrollZoom: { smooth: true }, doubleClickZoom: false }}
        // En el celular, deslizar en vertical mueve la página; en horizontal o con dos dedos, la tienda.
        touchAction="pan-y"
        layers={capas}
        getCursor={({ isDragging, isHovering }) => (isDragging ? "grabbing" : isHovering ? "pointer" : "grab")}
        getTooltip={({ object }) => {
          const g = object as Gondola | undefined
          if (!g || !("cat" in g)) return null
          return {
            text: `${g.cat}\nVenta: Bs ${g.ventas.toLocaleString("es-BO")}\nCompras planeadas: ${g.plan} · por impulso: ${g.impulso}\nPasan cerca: ${g.pasan}`,
            style: { background: "#0f141b", color: "#f4f1ea", border: "1px solid #232c38", borderRadius: "8px", fontSize: "12px", padding: "8px 10px", whiteSpace: "pre-line" },
          }
        }}
      />
    </div>
  )
}
