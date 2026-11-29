import type { Metadata } from "next"

import { AgroDemo } from "@/components/site/agro"
import { CabeceraProyecto, CierreProyecto, Seccion } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "acopio")!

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
        <AgroDemo />
      </Seccion>
      <CierreProyecto texto="Con tus romaneos de recepción y los contratos de acopio de las últimas campañas, el modelo se ajusta a tus productores y a tu planta: sabes en enero cuánta soya esperar en abril y si hay que contratar silos o turnos." />
    </>
  )
}
