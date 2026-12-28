import type { Metadata } from "next"

import { TiendaDemo } from "@/components/site/tienda"
import { CabeceraProyecto, CierreProyecto, Seccion } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "tienda")!

export const metadata: Metadata = { title: proyecto.titulo, description: proyecto.resumen }

export default function Page() {
  return (
    <>
      <CabeceraProyecto sector={proyecto.sector} titulo={proyecto.titulo} pregunta={proyecto.pregunta} />
      <Seccion>
        <TiendaDemo />
      </Seccion>
      <CierreProyecto texto="Con el plano de tu tienda y tus tickets de tres meses, en cuatro semanas ves qué metros venden, cuáles no y qué cambio de lugar conviene probar primero. Lo que da la simulación es una estimación: se confirma moviendo los muebles y midiendo la venta." />
    </>
  )
}
