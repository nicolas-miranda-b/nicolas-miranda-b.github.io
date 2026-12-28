import type { Metadata } from "next"

import { ObraDemo } from "@/components/site/obra"
import { CabeceraProyecto, CierreProyecto, Seccion, Titulo } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "obra")!

export const metadata: Metadata = { title: proyecto.titulo, description: proyecto.resumen }

const METODO = [
  {
    titulo: "La ruta crítica",
    texto:
      "Cada partida con su duración y de qué depende. El cálculo dice qué partidas no pueden atrasarse sin atrasar la entrega y cuánta holgura tienen las demás, y se rehace con lo que pasó hasta hoy.",
  },
  {
    titulo: "Valor ganado",
    texto:
      "Lo que se planificó, lo que se avanzó y lo que se gastó, en bolivianos. De ahí salen el costo final y la fecha de término, con tres fórmulas comparadas contra obras simuladas hasta el final.",
  },
  {
    titulo: "Decidir con riesgo",
    texto:
      "Acelerar partidas o renegociar un suministro se comparan en costo total y fecha, con gastos generales y multa. Un Monte Carlo dice con qué probabilidad cada opción cumple el contrato.",
  },
]

export default function Page() {
  return (
    <>
      <CabeceraProyecto
        sector={proyecto.sector}
        titulo={proyecto.titulo}
        pregunta={proyecto.pregunta}
        repo={proyecto.repo}
      />
      <Seccion>
        <ObraDemo />
      </Seccion>
      <Seccion className="pt-16">
        <Titulo className="max-w-2xl">Cómo se llega a esa decisión</Titulo>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {METODO.map((paso, i) => (
            <div key={paso.titulo} className="rounded-2xl border border-linea bg-panel p-5">
              <p className="font-mono text-xs text-ambar">{String(i + 1).padStart(2, "0")}</p>
              <p className="mt-2 font-medium">{paso.titulo}</p>
              <p className="mt-2 text-sm text-niebla">{paso.texto}</p>
            </div>
          ))}
        </div>
      </Seccion>
      <CierreProyecto texto="Con tu presupuesto por partidas, el cronograma y las planillas de avance, cada semana tienes una proyección del costo final y de la fecha de término, con su margen de error, y las decisiones que todavía conviene comparar antes de que el atraso llegue a la multa." />
    </>
  )
}
