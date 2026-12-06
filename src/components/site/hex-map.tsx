"use client"

import { Deck, MapView, type MapViewState } from "@deck.gl/core"
import { H3HexagonLayer } from "@deck.gl/geo-layers"
import { PathLayer, ScatterplotLayer } from "@deck.gl/layers"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"

import {
  ALEJAR_ANGOSTA,
  ANGOSTA_PX,
  color,
  type DatosMapa,
  type HexBase,
  maximoDe,
  mejoresDe,
  type Metrica,
  RELIEVE,
  valor,
  VIA_COLOR,
  VISTA,
} from "@/lib/site/mapa-hex"
import type { Via } from "@/lib/site/types"
import { useMenosMovimiento } from "@/lib/site/use-menos-movimiento"

export type { Metrica } from "@/lib/site/mapa-hex"
export { valor } from "@/lib/site/mapa-hex"

/** Grados por segundo del giro de la portada (los 0,04° por cuadro de antes, a 60 cuadros por segundo). */
const GIRO = 2.4

/**
 * El mapa de hexágonos en 3D. Usa deck.gl directo, sin su componente de React: la cámara vive en una
 * ref y el giro le pasa la vista nueva a deck.gl en cada cuadro sin volver a renderizar React. Las capas
 * se arman de nuevo solo cuando cambian los datos, la métrica o la selección.
 *
 * El contenedor dice cómo va el giro, para las pruebas: `data-girando` ("1" o "0") y `data-bearing`
 * (el rumbo de la cámara, con un decimal).
 */
export function HexMap<H extends HexBase>({
  datos,
  vias,
  metrica = "neta",
  seleccion,
  onSeleccion,
  interactivo = true,
  girar = false,
  vistaInicial,
  marca,
  testId,
  className,
}: {
  datos: DatosMapa<H>
  vias: Via[] | null
  metrica?: Metrica
  seleccion?: string | null
  onSeleccion?: (hexagono: H | null) => void
  interactivo?: boolean
  girar?: boolean
  vistaInicial?: Partial<MapViewState>
  /** Nombre de un `performance.mark` que se pone al dibujar el primer cuadro (lo lee tests/peso.mjs). */
  marca?: string
  testId?: string
  className?: string
}) {
  const caja = useRef<HTMLDivElement>(null)
  const lienzo = useRef<HTMLDivElement>(null)
  const deck = useRef<Deck<MapView> | null>(null)
  // En pantallas angostas la ciudad entera tiene que caber: se aleja la cámara.
  const vista = useRef<MapViewState | null>(null)
  if (vista.current === null) {
    const base = { ...VISTA, ...vistaInicial }
    vista.current = window.innerWidth < ANGOSTA_PX ? { ...base, zoom: base.zoom - ALEJAR_ANGOSTA } : base
  }
  const quieto = useMenosMovimiento()
  const [tocado, setTocado] = useState(false)
  const [enPantalla, setEnPantalla] = useState(true)
  const [pestana, setPestana] = useState(() => document.visibilityState === "visible")
  // Gira solo si se pidió, nadie lo tocó, el sistema no pide menos movimiento y se está viendo.
  const girando = girar && !quieto && !tocado && enPantalla && pestana

  const anotarRumbo = (bearing: number) => {
    const texto = bearing.toFixed(1)
    if (caja.current && caja.current.dataset.bearing !== texto) caja.current.dataset.bearing = texto
  }

  // deck.gl se crea una vez; lo que cambia después le llega con setProps.
  useEffect(() => {
    const padre = lienzo.current
    if (!padre || !vista.current) return
    let marcado = false
    const instancia: Deck<MapView> = new Deck<MapView>({
      parent: padre,
      views: new MapView({ repeat: false }),
      viewState: vista.current,
      style: { position: "absolute", left: "0", top: "0" },
      onViewStateChange: ({ viewState }) => {
        vista.current = viewState as MapViewState
        instancia.setProps({ viewState: vista.current })
        anotarRumbo(vista.current.bearing ?? 0)
      },
      onAfterRender: () => {
        if (marca && !marcado) {
          marcado = true
          performance.mark(marca)
        }
      },
    })
    deck.current = instancia
    anotarRumbo(vista.current.bearing ?? 0)
    return () => {
      deck.current = null
      instancia.finalize()
    }
    // Se crea al montar: `marca` no cambia y el resto llega por setProps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Se detiene fuera de la pantalla y con la pestaña oculta; vuelve a girar al volver.
  useEffect(() => {
    const elemento = caja.current
    if (!girar || !elemento) return
    const observador = new IntersectionObserver(([entrada]) => setEnPantalla(entrada.isIntersecting))
    observador.observe(elemento)
    const alCambiar = () => setPestana(document.visibilityState === "visible")
    document.addEventListener("visibilitychange", alCambiar)
    return () => {
      observador.disconnect()
      document.removeEventListener("visibilitychange", alCambiar)
    }
  }, [girar])

  // El giro: solo la cámara, por fuera de React. Con useLayoutEffect se corta en el mismo commit que
  // pone data-girando="0": no queda ningún cuadro de giro después.
  useLayoutEffect(() => {
    if (!girando) return
    let cuadro = 0
    let antes = performance.now()
    const paso = (ahora: number) => {
      // Tras una pausa no salta: cada cuadro avanza a lo más un décimo de segundo.
      const delta = Math.min(0.1, Math.max(0, (ahora - antes) / 1000))
      antes = ahora
      const actual = vista.current
      if (actual) {
        vista.current = { ...actual, bearing: (actual.bearing ?? 0) + GIRO * delta }
        deck.current?.setProps({ viewState: vista.current })
        anotarRumbo(vista.current.bearing ?? 0)
      }
      cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [girando])

  const maximo = useMemo(() => maximoDe(datos.hexagonos, metrica), [datos, metrica])
  const mejores = useMemo(() => mejoresDe(datos, metrica), [datos, metrica])
  const destacados = useMemo(() => datos.hexagonos.filter((h) => mejores.has(h.h)), [datos, mejores])

  const capas = useMemo(
    () => [
      new H3HexagonLayer<H>({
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
        // Con menos movimiento, el cambio de métrica no se anima.
        transitions: quieto ? {} : { getElevation: 500, getFillColor: 400 },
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
      new ScatterplotLayer<{ lon: number; lat: number }>({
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
      new H3HexagonLayer<H>({
        id: "mejores",
        data: destacados,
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
    ],
    [datos, vias, metrica, seleccion, onSeleccion, interactivo, maximo, destacados, quieto]
  )

  useEffect(() => {
    deck.current?.setProps({
      layers: capas,
      controller: interactivo ? { scrollZoom: { smooth: true }, dragRotate: true } : false,
      // En el celular, deslizar en vertical mueve la página; en horizontal o con dos dedos, el mapa.
      touchAction: interactivo ? "pan-y" : "manipulation",
      getCursor: ({ isHovering }) => (isHovering ? "pointer" : "grab"),
    })
  }, [capas, interactivo])

  return (
    <div
      ref={caja}
      className={className}
      data-testid={testId}
      data-girando={girando ? "1" : "0"}
      onPointerDown={() => setTocado(true)}
    >
      <div ref={lienzo} style={{ position: "relative", width: "100%", height: "100%" }} />
    </div>
  )
}
