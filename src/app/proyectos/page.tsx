import type { Metadata } from "next"
import Link from "next/link"

import { Seccion, Sobretitulo } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

export const metadata: Metadata = {
  title: "Proyectos",
  description:
    "Proyectos interactivos de analítica: expansión con hexágonos, el Censo 2024 por hexágono, ruteo de reparto, cuánto pagar por un terreno, control de una obra, operación minera, acopio de soya y una tienda en 3D.",
}

export default function Page() {
  return (
    <Seccion className="py-14 md:py-20">
      <div className="max-w-3xl space-y-4">
        <Sobretitulo>Proyectos</Sobretitulo>
        <h1 className="font-display text-5xl leading-[1.04] text-balance md:text-6xl">Míralo funcionar antes de hablar.</h1>
        <p className="text-lg text-niebla">
          Cada proyecto corre aquí mismo. Son casos de muestra armados con los métodos que uso; los datos son simulados o
          públicos, y ninguno es de un cliente.
        </p>
      </div>
      <div className="mt-12 space-y-4">
        {PROYECTOS.map((proyecto, i) => (
          <Link
            key={proyecto.slug}
            href={`/proyectos/${proyecto.slug}`}
            className="group grid gap-6 rounded-2xl border border-linea bg-panel p-6 transition-colors hover:border-ambar/60 md:grid-cols-[auto_1.1fr_1fr] md:items-center md:p-8"
          >
            <p className="font-display text-5xl text-linea transition-colors group-hover:text-ambar md:text-6xl">
              {String(i + 1).padStart(2, "0")}
            </p>
            <div>
              <p className="font-mono text-xs tracking-wider text-ambar uppercase">{proyecto.sector}</p>
              <p className="mt-2 font-display text-3xl leading-tight md:text-4xl">{proyecto.titulo}</p>
              <p className="mt-2 text-niebla">{proyecto.pregunta}</p>
            </div>
            <div className="space-y-3 text-sm">
              <p>{proyecto.resumen}</p>
              <p className="text-xs text-niebla">{proyecto.datos}</p>
              {proyecto.repo ? <p className="text-xs text-ambar">Con el código completo en GitHub.</p> : null}
            </div>
          </Link>
        ))}
      </div>
    </Seccion>
  )
}
