"use client"

import { useCallback, useSyncExternalStore } from "react"

/**
 * Si una media query se cumple, leída de forma sincrónica desde el primer render del navegador (sin
 * un cuadro de diferencia). En el servidor, y al hidratar, vale `enServidor`.
 */
export function useConsulta(consulta: string, enServidor: boolean) {
  const suscribir = useCallback(
    (avisar: () => void) => {
      const lista = window.matchMedia(consulta)
      lista.addEventListener("change", avisar)
      return () => lista.removeEventListener("change", avisar)
    },
    [consulta]
  )
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(consulta).matches,
    () => enServidor
  )
}

/**
 * `true` si el sistema pide menos movimiento (`prefers-reduced-motion`): entonces nada gira solo. Se
 * lee antes del primer cuadro; en el servidor vale `true`, así que nada empieza a moverse antes de saber.
 */
export function useMenosMovimiento() {
  return useConsulta("(prefers-reduced-motion: reduce)", true)
}
