"use client"

import { useEffect, useState } from "react"

/** Carga un JSON estático de `public/`. Devuelve `null` mientras llega. */
export function useJson<T>(url: string): T | null {
  const [data, setData] = useState<T | null>(null)
  useEffect(() => {
    let alive = true
    fetch(url)
      .then((response) => (response.ok ? response.json() : null))
      .then((json) => {
        if (alive) setData(json as T | null)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [url])
  return data
}
