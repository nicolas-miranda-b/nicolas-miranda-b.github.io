import type { Metadata } from "next"

import { InmobiliarioDemo } from "@/components/site/inmobiliario"
import { CabeceraProyecto, CierreProyecto, Seccion, Titulo } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "inmobiliario")!

export const metadata: Metadata = { title: proyecto.titulo, description: proyecto.resumen }

const METODO = [
  {
    titulo: "El flujo de caja, mes a mes",
    texto:
      "Terreno con sus gastos de compra, proyecto, obra según su avance con imprevistos y supervisión, preventa con anticipo y cuotas, escrituras, comisiones, impuestos y un crédito constructor que desembolsa con la obra y se repaga con cada escritura.",
  },
  {
    titulo: "El precio que no hay que pasar",
    texto:
      "El terreno se paga al principio, así que cada dólar de más baja el valor del proyecto casi uno a uno. Eso da el precio máximo para el retorno que exiges a tu capital, con los supuestos que cargues.",
  },
  {
    titulo: "Qué dato lo cambia",
    texto:
      "Cada variable se mueve sola hasta que la decisión cambia: así se sabe qué hay que confirmar antes de firmar. Una planilla con fórmulas de Excel recalcula todo por separado.",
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
        <InmobiliarioDemo />
      </Seccion>
      <Seccion className="pt-16">
        <Titulo className="max-w-2xl">Cómo se llega a ese número</Titulo>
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
      <CierreProyecto texto="Con el precio que piden por el lote, tu costo de obra y lo que se está vendiendo en la zona, armamos este mismo flujo para tu proyecto. Llegas a negociar con un precio máximo, la probabilidad de que rinda lo que exiges y la lista de supuestos que hay que confirmar antes de ofrecer." />
    </>
  )
}
