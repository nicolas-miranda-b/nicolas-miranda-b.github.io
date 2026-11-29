import type { Metadata } from "next"

import { CombustibleDemo, RuteoDemo } from "@/components/site/ruteo"
import { CabeceraProyecto, CierreProyecto, Seccion, Sobretitulo, Titulo } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "ruteo")!

export const metadata: Metadata = { title: proyecto.titulo, description: proyecto.resumen }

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
        <RuteoDemo />
      </Seccion>
      <Seccion className="pt-16">
        <div className="max-w-3xl space-y-3">
          <Sobretitulo>Segunda parte</Sobretitulo>
          <Titulo>El diésel que no cuadra</Titulo>
          <p className="text-niebla">
            Con el diésel a más del doble que hace un año, una carga que rinde menos de lo normal ya no es un detalle. Aquí hay 14
            camiones durante 90 días, con faltantes de combustible y una quincena de motor en ralentí escondidos entre los
            datos. El sistema los busca sin saber dónde están.
          </p>
        </div>
        <div className="mt-8">
          <CombustibleDemo />
        </div>
      </Seccion>
      <CierreProyecto texto="Con la exportación de tu GPS y tus tickets de combustible se arma lo mismo sobre tu flota: costo real por viaje, rutas del día y alertas de consumo." />
    </>
  )
}
