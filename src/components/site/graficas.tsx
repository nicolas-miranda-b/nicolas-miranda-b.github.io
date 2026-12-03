"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"

import { cn } from "@/lib/utils"

/**
 * Piezas comunes de las gráficas de los proyectos: el estilo de los ejes y de la caja de recharts,
 * los colores del sitio y lo necesario para dibujar gráficas propias en SVG al ancho real del
 * contenedor (para que el texto no se achique en un celular).
 */

/** Texto de los ejes de recharts. */
export const EJE = { fill: "#93a0b1", fontSize: 11 }
/** La caja del tooltip de recharts. */
export const CAJA = { background: "#0f141b", border: "1px solid #232c38", borderRadius: 8, fontSize: 12 }

/** Los colores del sitio (globals.css), para las marcas de las gráficas. El texto va siempre en papel o niebla. */
export const COLOR = {
  fondo: "#0f141b",
  linea: "#232c38",
  eje: "#3a4656",
  niebla: "#93a0b1",
  gris: "#5b6b80",
  papel: "#e9edf2",
  ambar: "#f2b544",
  turquesa: "#45d6c4",
  petroleo: "#2a6f73",
  coral: "#ff6b5a",
} as const

/** Ancho en píxeles de un elemento, al cargar y cada vez que cambia. 0 hasta que se mide. */
export function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [ancho, setAncho] = useState(0)
  useEffect(() => {
    const elemento = ref.current
    if (!elemento) return
    const medir = () => setAncho(Math.floor(elemento.getBoundingClientRect().width))
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])
  return [ref, ancho] as const
}

/** Escala lineal: lleva `dominio` a `rango`. */
export function escala(dominio: [number, number], rango: [number, number]) {
  const [d0, d1] = dominio
  const [r0, r1] = rango
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0)
  return (valor: number) => r0 + (valor - d0) * k
}

/**
 * Marcas «redondas» (1, 2, 2,5 o 5 por potencia de 10) que cubren de `min` a `max`: la primera es
 * menor o igual que `min` y la última, mayor o igual que `max`. Sirven de dominio del eje.
 */
export function marcas(min: number, max: number, cuantas = 5) {
  if (!(max > min)) return [min]
  const bruto = (max - min) / Math.max(1, cuantas)
  const potencia = 10 ** Math.floor(Math.log10(bruto))
  const r = bruto / potencia
  const paso = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * potencia
  const lista: number[] = []
  const ultimo = Math.ceil(max / paso - 1e-9) * paso
  for (let v = Math.floor(min / paso + 1e-9) * paso; v <= ultimo + paso * 1e-9; v += paso) lista.push(Number(v.toFixed(10)))
  return lista
}

/**
 * Dónde anclar la etiqueta de una marca del eje X: al medio, salvo que se salga de la gráfica
 * por la izquierda (entonces desde su inicio) o por la derecha (entonces hasta su final).
 */
export function anclaX(x: number, texto: string, ancho: number, tamano = 11): "start" | "middle" | "end" {
  const mitad = texto.length * tamano * 0.3
  if (x - mitad < 0) return "start"
  if (x + mitad > ancho) return "end"
  return "middle"
}

/** El tooltip de una gráfica propia: se pone al lado del punto, del lado donde hay lugar. */
export function Punta({ x, y, ancho, children }: { x: number; y: number; ancho: number; children: ReactNode }) {
  const aLaIzquierda = x > ancho / 2
  return (
    <div
      className="pointer-events-none absolute z-10 w-max max-w-[15rem] rounded-lg border border-linea bg-panel px-3 py-2 text-xs shadow-lg shadow-black/40"
      style={{
        left: x,
        top: y,
        transform: `translate(${aLaIzquierda ? "calc(-100% - 14px)" : "14px"}, -50%)`,
      }}
    >
      {children}
    </div>
  )
}

/** Botones de una sola elección (con teclado: Tab y Enter o espacio). */
export function Selector<T extends string | number>({
  etiqueta,
  opciones,
  valor,
  alCambiar,
  className,
}: {
  etiqueta: string
  opciones: { valor: T; nombre: string }[]
  valor: T
  alCambiar: (valor: T) => void
  className?: string
}) {
  return (
    <div role="group" aria-label={etiqueta} className={cn("flex flex-wrap items-center gap-2", className)}>
      <span className="text-xs text-niebla">{etiqueta}</span>
      {opciones.map((opcion) => (
        <button
          key={String(opcion.valor)}
          type="button"
          onClick={() => alCambiar(opcion.valor)}
          aria-pressed={opcion.valor === valor}
          className="rounded-lg border border-linea px-3 py-1.5 text-xs hover:border-niebla aria-pressed:border-ambar aria-pressed:text-ambar"
        >
          {opcion.nombre}
        </button>
      ))}
    </div>
  )
}

/** Clave de una serie en la leyenda: un trazo, un punto o una barra del color de la marca. */
export function Clave({ forma, color, children }: { forma: "linea" | "punto" | "barra" | "rombo"; color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {forma === "linea" && <i className="inline-block h-0.5 w-4 rounded-full" style={{ background: color }} aria-hidden />}
      {forma === "punto" && <i className="inline-block size-2.5 rounded-full" style={{ background: color }} aria-hidden />}
      {forma === "barra" && <i className="inline-block h-2.5 w-3 rounded-sm" style={{ background: color }} aria-hidden />}
      {forma === "rombo" && <i className="inline-block size-2.5 rotate-45" style={{ background: color }} aria-hidden />}
      {children}
    </span>
  )
}

/** Los mismos datos de una gráfica, en una tabla plegada: para quien no ve la gráfica o quiere el número. */
export function TablaDatos({ children }: { children: ReactNode }) {
  return (
    <details className="mt-3 text-xs">
      <summary className="cursor-pointer text-niebla hover:text-papel">Ver los datos en una tabla</summary>
      <div className="mt-2 overflow-x-auto">{children}</div>
    </details>
  )
}
