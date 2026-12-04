"use client"

import dynamic from "next/dynamic"

import type { Geomodelo, Via } from "@/lib/site/types"
import { useJson } from "@/lib/site/use-json"

const HexMap = dynamic(() => import("./hex-map").then((m) => m.HexMap), { ssr: false })

/** El geomodelo girando despacio, como imagen de portada. No responde al cursor. */
export function HeroMap({ className }: { className?: string }) {
  const datos = useJson<Geomodelo>("/demos/geomodelo.json")
  const vias = useJson<Via[]>("/demos/vias.json")
  if (!datos) return <div className={className} />
  return (
    <HexMap
      datos={datos}
      vias={vias}
      interactivo={false}
      girar
      marca="heroe-primer-cuadro"
      testId="heroe-mapa"
      vistaInicial={{ zoom: 11.15, pitch: 56, latitude: -17.795 }}
      className={className}
    />
  )
}
