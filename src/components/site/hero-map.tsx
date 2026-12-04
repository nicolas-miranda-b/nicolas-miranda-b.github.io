"use client"

import dynamic from "next/dynamic"
import { useEffect } from "react"

import type { DatosHeroe, HexHeroe } from "@/lib/site/heroe"
import { VISTA_HEROE } from "@/lib/site/mapa-hex"
import { useJson } from "@/lib/site/use-json"

const cargarMapa = () => import("./hex-map")
const HexMap = dynamic(() => cargarMapa().then((m) => m.HexMap<HexHeroe>), { ssr: false })

/**
 * El geomodelo girando despacio, como imagen de portada. No responde al cursor. Baja a la vez el
 * recorte que genera el build (`/portada/heroe.json`) y el código de deck.gl.
 */
export function HeroMap({ className }: { className?: string }) {
  const datos = useJson<DatosHeroe>("/portada/heroe.json")
  useEffect(() => {
    void cargarMapa()
  }, [])
  if (!datos) return <div className={className} />
  return (
    <HexMap
      datos={datos}
      vias={datos.vias}
      interactivo={false}
      girar
      vistaInicial={VISTA_HEROE}
      marca="heroe-primer-cuadro"
      testId="heroe-mapa"
      className={className}
    />
  )
}
