"use client"

import dynamic from "next/dynamic"
import { type ReactNode, useEffect } from "react"

import type { DatosHeroe, HexHeroe } from "@/lib/site/heroe"
import { VISTA_HEROE } from "@/lib/site/mapa-hex"
import { useJson } from "@/lib/site/use-json"
import { useConsulta } from "@/lib/site/use-menos-movimiento"

const cargarMapa = () => import("./hex-map")
const HexMap = dynamic(() => cargarMapa().then((m) => m.HexMap<HexHeroe>), { ssr: false })

/** Desde `md` (768 px) el mapa gira; más angosto, la portada muestra el mismo mapa quieto. */
const ESCRITORIO = "(min-width: 768px)"

/** El mapa que gira: baja el recorte de la portada y el código de deck.gl a la vez. */
function MapaQueGira() {
  const datos = useJson<DatosHeroe>("/portada/heroe.json")
  useEffect(() => {
    void cargarMapa()
  }, [])
  if (!datos) return null
  return (
    <HexMap
      datos={datos}
      vias={datos.vias}
      interactivo={false}
      girar
      vistaInicial={VISTA_HEROE}
      marca="heroe-primer-cuadro"
      testId="heroe-mapa"
      className="absolute inset-0"
    />
  )
}

/**
 * El geomodelo de fondo en la portada. En escritorio, girando despacio (no responde al cursor). En el
 * celular, donde va tenue detrás del texto, `fondo`: el mismo mapa quieto, un SVG en línea que dibuja
 * el build (`HeroeFondo`). Ni deck.gl ni los datos bajan al teléfono.
 */
export function HeroMap({ className, fondo }: { className?: string; fondo?: ReactNode }) {
  const escritorio = useConsulta(ESCRITORIO, false)
  return (
    <div className={className} data-testid="heroe">
      {fondo}
      {escritorio && <MapaQueGira />}
    </div>
  )
}
