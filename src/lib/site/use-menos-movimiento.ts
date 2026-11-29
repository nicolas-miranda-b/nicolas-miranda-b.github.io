"use client"

import { useEffect, useState } from "react"

/** `true` si el sistema pide menos movimiento (`prefers-reduced-motion`): entonces nada gira solo. */
export function useMenosMovimiento() {
  const [menos, setMenos] = useState(false)
  useEffect(() => {
    const consulta = window.matchMedia("(prefers-reduced-motion: reduce)")
    const actualizar = () => setMenos(consulta.matches)
    actualizar()
    consulta.addEventListener("change", actualizar)
    return () => consulta.removeEventListener("change", actualizar)
  }, [])
  return menos
}
