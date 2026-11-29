import { existsSync } from "node:fs"
import { join } from "node:path"

import { Seccion, Sobretitulo, Titulo } from "@/components/site/ui"
import { CLIENTES, type Cliente } from "@/lib/site/content"

const EXTENSIONES = ["svg", "png", "webp"]

/** Logo oficial del cliente, si alguien lo dejó en `public/clientes/`. Se mira al compilar. */
function logoOficial(slug: string): string | null {
  for (const extension of EXTENSIONES) {
    if (existsSync(join(process.cwd(), "public", "clientes", `${slug}.${extension}`))) {
      return `/clientes/${slug}.${extension}`
    }
  }
  return null
}

const FORMAS: Record<Exclude<Cliente["forma"], "campo">, React.ReactNode> = {
  circulo: <circle cx="32" cy="32" r="27" />,
  cuadro: <rect x="6" y="6" width="52" height="52" rx="13" />,
  hexagono: <path d="M32 4 56 18v28L32 60 8 46V18z" strokeLinejoin="round" />,
  pentagono: <path d="M32 5 58 24 48 56H16L6 24z" strokeLinejoin="round" />,
  rombo: <path d="M32 4 60 32 32 60 4 32z" strokeLinejoin="round" />,
  escudo: <path d="M32 5 55 13v18c0 14-9 23-23 28C18 54 9 45 9 31V13z" strokeLinejoin="round" />,
  arco: <path d="M8 58V30a24 24 0 0 1 48 0v28z" strokeLinejoin="round" />,
}

/**
 * Emblema de esta página para un cliente: sus iniciales dentro de una forma. Todos comparten trazo y
 * tono, para que la pared se lea como un conjunto y ninguno se confunda con la marca real.
 */
function Emblema({ cliente }: { cliente: Cliente }) {
  if (cliente.forma === "campo") {
    // Granja no tiene logo propio: este es el suyo. Sol, horizonte y surcos.
    return (
      <svg viewBox="0 0 64 64" className="size-14" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
        <circle cx="32" cy="32" r="27" />
        <path d="M21 27a11 11 0 0 1 22 0" strokeLinecap="round" />
        <path d="M9 31h46" strokeLinecap="round" />
        <path d="M32 31v27M32 31 18 54M32 31l14 23M32 31 10 44M32 31l22 13" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 64 64" className="size-14" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
      {FORMAS[cliente.forma]}
      <text
        x="32"
        y={cliente.forma === "arco" ? 46 : cliente.forma === "pentagono" ? 42 : 40}
        textAnchor="middle"
        fill="currentColor"
        stroke="none"
        fontSize={cliente.iniciales.length > 1 ? 21 : 27}
        fontWeight="600"
        fontFamily="var(--font-display), Georgia, serif"
      >
        {cliente.iniciales}
      </text>
    </svg>
  )
}

export function Clientes() {
  return (
    <Seccion id="clientes" className="border-t border-linea/70 py-20">
      <div className="max-w-2xl space-y-3">
        <Sobretitulo>Trayectoria</Sobretitulo>
        <Titulo>Empresas con las que trabajé</Titulo>
      </div>
      <ul className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-linea bg-linea sm:grid-cols-3 lg:grid-cols-5">
        {CLIENTES.map((cliente) => {
          const logo = logoOficial(cliente.slug)
          return (
            <li key={cliente.slug} className="flex flex-col items-center justify-center gap-3 bg-panel px-4 py-7 text-center text-papel">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- archivos chicos y de formato libre que sube el dueño
                <img src={logo} alt={`Logo de ${cliente.nombre}`} className="h-14 max-w-[9rem] rounded-md bg-papel object-contain p-1.5" />
              ) : (
                <Emblema cliente={cliente} />
              )}
              <span className="text-sm font-medium">{cliente.nombre}</span>
            </li>
          )
        })}
        {/* Celda de cierre: completa la grilla cuando la cantidad no llena la última fila. */}
        <li aria-hidden className="bg-panel sm:hidden lg:block" />
      </ul>
    </Seccion>
  )
}
