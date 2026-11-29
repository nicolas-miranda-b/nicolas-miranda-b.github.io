import type { Metadata } from "next"

import { OperacionDemo } from "@/components/site/operacion"
import { CabeceraProyecto, CierreProyecto, Seccion } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "operacion-minera")!

export const metadata: Metadata = { title: proyecto.titulo, description: proyecto.resumen }

export default function Page() {
  return (
    <>
      <CabeceraProyecto sector={proyecto.sector} titulo={proyecto.titulo} pregunta={proyecto.pregunta} />
      <Seccion>
        <OperacionDemo />
      </Seccion>
      <CierreProyecto texto="Con tus despachos de combustible, horómetros y toneladas por equipo, en cuatro a seis semanas tienes este tablero sobre tu operación, y una línea base contra la cual medir cada litro que se ahorra." />
    </>
  )
}
