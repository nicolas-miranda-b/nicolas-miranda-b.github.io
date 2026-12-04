"use client"

import dynamic from "next/dynamic"
import { useEffect } from "react"

import type { DatosHeroe, HexHeroe } from "@/lib/site/heroe"
import { VISTA_HEROE } from "@/lib/site/mapa-hex"
import { useJson } from "@/lib/site/use-json"
import { useConsulta } from "@/lib/site/use-menos-movimiento"

const cargarMapa = () => import("./hex-map")
const HexMap = dynamic(() => cargarMapa().then((m) => m.HexMap<HexHeroe>), { ssr: false })

// Element Timing: el navegador anota cuándo se pintó la imagen (tests/peso.mjs lo lee).
declare module "react" {
  interface ImgHTMLAttributes<T> {
    elementtiming?: string
  }
}

/** Desde `md` (768 px) el mapa gira; más angosto, la portada muestra el mismo mapa quieto. */
const ESCRITORIO = "(min-width: 768px)"
/** Un GIF transparente de 1×1: en escritorio, el `<picture>` elige esto y no baja el fondo. */
const NADA = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"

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
 * celular, donde va tenue detrás del texto, una imagen del mismo mapa generada al compilar
 * (`/portada/fondo.svg`): ni deck.gl ni los datos bajan al teléfono.
 */
export function HeroMap({ className }: { className?: string }) {
  const escritorio = useConsulta(ESCRITORIO, false)
  return (
    <div className={className} data-testid="heroe">
      <picture className="block h-full md:hidden">
        <source media={ESCRITORIO} srcSet={NADA} />
        <img
          src="/portada/fondo.svg"
          alt=""
          aria-hidden
          decoding="async"
          // Es lo más grande de la pantalla del celular (su LCP): que se pida junto con el CSS, no después.
          fetchPriority="high"
          className="h-full w-full object-cover"
          elementtiming="heroe-primer-cuadro"
        />
      </picture>
      {escritorio && <MapaQueGira />}
    </div>
  )
}
