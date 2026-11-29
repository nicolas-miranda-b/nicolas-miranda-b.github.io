import Link from "next/link"

import { cn } from "@/lib/utils"

/** Contenedor de sección con el ancho de la página. */
export function Seccion({
  id,
  className,
  children,
}: {
  id?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className={cn("mx-auto w-full max-w-6xl scroll-mt-20 px-4 md:px-6", className)}>
      {children}
    </section>
  )
}

/** Etiqueta pequeña sobre un título. */
export function Sobretitulo({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs tracking-[0.18em] text-ambar uppercase">{children}</p>
}

export function Titulo({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 className={cn("font-display text-3xl leading-[1.08] text-balance md:text-5xl", className)}>
      {children}
    </h2>
  )
}

/** Cifra grande con su explicación. */
export function Cifra({
  valor,
  texto,
  tono = "papel",
}: {
  valor: string
  texto: string
  tono?: "papel" | "ambar" | "turquesa" | "coral"
}) {
  const color = { papel: "text-papel", ambar: "text-ambar", turquesa: "text-turquesa", coral: "text-coral" }[tono]
  return (
    <div className="rounded-xl border border-linea bg-panel p-4">
      {/* Entre 640 y 1024 px van cuatro por fila y las tarjetas son angostas: la cifra baja un tamaño. */}
      <p className={cn("font-mono text-2xl tabular-nums [overflow-wrap:anywhere] sm:text-xl lg:text-3xl", color)}>{valor}</p>
      <p className="mt-1 text-sm text-niebla">{texto}</p>
    </div>
  )
}

/**
 * Lo que se ve mientras llegan los datos de un proyecto. Si no llegan, lo dice en vez de quedar
 * parpadeando para siempre.
 */
export function Cargando({ fallo, className = "h-[70svh]" }: { fallo: boolean; className?: string }) {
  if (fallo) {
    return (
      <div
        role="alert"
        className={cn(
          "flex items-center justify-center rounded-2xl border border-linea bg-panel p-6 text-center text-sm text-niebla",
          className
        )}
      >
        No se pudieron cargar los datos de este proyecto. Revisa la conexión y recarga la página.
      </div>
    )
  }
  return (
    <div role="status" aria-label="Cargando los datos" className={cn("animate-pulse rounded-2xl border border-linea bg-panel", className)} />
  )
}

/** Aviso de que los datos del proyecto no son de un cliente. */
export function NotaDatos({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-linea bg-panel px-3 py-2 text-xs text-niebla">
      <span className="mr-1 font-medium text-papel">Sobre los datos:</span>
      {children}
    </p>
  )
}

export function Boton({
  href,
  children,
  variante = "primario",
}: {
  href: string
  children: React.ReactNode
  variante?: "primario" | "borde"
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-11 items-center rounded-lg px-5 text-sm font-medium transition-opacity hover:opacity-90",
        variante === "primario" ? "bg-ambar text-tinta" : "border border-linea text-papel hover:border-niebla"
      )}
    >
      {children}
    </Link>
  )
}

/** Encabezado común de la página de un proyecto. */
export function CabeceraProyecto({
  sector,
  titulo,
  pregunta,
  repo,
  children,
}: {
  sector: string
  titulo: string
  pregunta: string
  /** Repositorio con el código completo: se muestra como «Ver el código en GitHub». */
  repo?: string
  children?: React.ReactNode
}) {
  return (
    <Seccion className="pt-10 pb-6 md:pt-14">
      <Link href="/proyectos" className="text-sm text-niebla hover:text-papel">
        ← Proyectos
      </Link>
      <div className="mt-5 max-w-3xl space-y-3">
        <Sobretitulo>{sector}</Sobretitulo>
        <h1 className="font-display text-4xl leading-[1.05] text-balance md:text-6xl">{titulo}</h1>
        <p className="text-lg text-niebla md:text-xl">{pregunta}</p>
        {repo ? (
          <a
            href={repo}
            className="inline-flex items-center gap-2 pt-1 text-sm text-papel underline underline-offset-4 hover:text-ambar"
            rel="noopener"
          >
            Ver el código en GitHub →
          </a>
        ) : null}
      </div>
      {children}
    </Seccion>
  )
}

/** Cierre de cada proyecto: cómo sería con los datos de quien lo mira. */
export function CierreProyecto({ texto }: { texto: string }) {
  return (
    <Seccion className="py-14">
      <div className="flex flex-col gap-4 rounded-2xl border border-linea bg-panel p-6 md:flex-row md:items-center md:justify-between md:p-8">
        <div className="max-w-2xl space-y-1">
          <p className="font-display text-2xl md:text-3xl">¿Y con tus datos?</p>
          <p className="text-niebla">{texto}</p>
        </div>
        <Boton href="/contacto">Conversemos</Boton>
      </div>
    </Seccion>
  )
}
