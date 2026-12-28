import type { Metadata } from "next"

import { GeomodeloDemo } from "@/components/site/geomodelo"
import { CabeceraProyecto, CierreProyecto, Seccion, Titulo } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "geomodelo")!

export const metadata: Metadata = { title: proyecto.titulo, description: proyecto.resumen }

const METODO = [
  {
    titulo: "La ciudad en hexágonos",
    texto:
      "Cada hexágono mide unas siete cuadras de lado a lado. A cada uno se le asigna la población del Censo 2024 y un índice de ingreso que sale de su nivel socioeconómico; cuánto gasta en la categoría es un supuesto. En un proyecto real se suman tus ventas y la competencia relevada.",
  },
  {
    titulo: "La gente compra cerca, pero no solo cerca",
    texto:
      "Un modelo de gravedad reparte el gasto de cada hexágono entre los locales a su alcance: pesa más el que está cerca y el que atrae más. Así se estima la venta de cada tienda, existente o nueva.",
  },
  {
    titulo: "Venta nueva menos venta que se muda",
    texto:
      "Abrir cerca de una tienda propia le quita clientes. El modelo resta esa canibalización: el número que importa es cuánto crece la red, no cuánto vende el local nuevo.",
  },
  {
    titulo: "Del margen a la decisión",
    texto:
      "A la venta neta se le aplica el margen bruto y se le restan el alquiler de la zona y los costos fijos. La recomendación se compara con dos reglas simples y se prueba moviendo alquiler, gasto y distancia, para saber qué dato de campo la cambiaría.",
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
        <GeomodeloDemo />
      </Seccion>
      <Seccion className="pt-16">
        <Titulo className="max-w-2xl">Cómo se llega a ese número</Titulo>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {METODO.map((paso, i) => (
            <div key={paso.titulo} className="rounded-2xl border border-linea bg-panel p-5">
              <p className="font-mono text-xs text-ambar">{String(i + 1).padStart(2, "0")}</p>
              <p className="mt-2 font-medium">{paso.titulo}</p>
              <p className="mt-2 text-sm text-niebla">{paso.texto}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-3xl text-sm text-niebla">
          El modelo de gravedad es solo la base. La venta de cada local nuevo la corrige un modelo de aprendizaje automático
          entrenado con las ventas de la red y validado dejando una tienda fuera cada vez, que es lo que permite decir con
          qué error se está estimando. Con las ventas reales de tus tiendas, ese error es lo primero que se mide.
        </p>
      </Seccion>
      <CierreProyecto texto="Con tus ventas por local y la ubicación de tu competencia, este mismo mapa da una lista corta de sitios donde abrir, con la venta que se espera en cada uno y cuánto puede equivocarse esa estimación. Antes de firmar, cada finalista se verifica en campo." />
    </>
  )
}
