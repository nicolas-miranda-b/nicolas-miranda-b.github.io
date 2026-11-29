"use client"

import { useEffect, useState } from "react"

/** Cómo va la carga de un JSON: los datos cuando llegan, o `fallo` si no van a llegar. */
export type Carga<T> = { datos: T | null; fallo: boolean }

/** Carga un JSON estático de `public/` y dice si falló (sin red, 404 o un archivo roto). */
export function useCarga<T>(url: string): Carga<T> {
  const [carga, setCarga] = useState<Carga<T>>({ datos: null, fallo: false })
  useEffect(() => {
    let alive = true
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`${response.status} ${url}`)
        return response.json() as Promise<T>
      })
      .then((json) => {
        if (alive) setCarga({ datos: json, fallo: false })
      })
      .catch(() => {
        if (alive) setCarga({ datos: null, fallo: true })
      })
    return () => {
      alive = false
    }
  }, [url])
  return carga
}

/** Carga un JSON estático de `public/`. Devuelve `null` mientras llega o si falla. */
export function useJson<T>(url: string): T | null {
  return useCarga<T>(url).datos
}
