import type { Metadata } from "next"

import { AtlasDemo } from "@/components/site/atlas"
import { CabeceraProyecto, CierreProyecto, Seccion, Titulo } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "atlas")!

export const metadata: Metadata = { title: proyecto.titulo, description: proyecto.resumen }

const LIMITES = [
  {
    titulo: "Precio pedido, no de cierre",
    texto:
      "Todo sale de avisos públicos: lo que el vendedor pide. Se pasa a dólares con el tipo de cambio oficial del BCB del día del aviso.",
  },
  {
    titulo: "Tres niveles de evidencia",
    texto:
      "Unidades anunciadas (avisos vistos alguna vez), disponibilidad verificada (vistos en la última corrida completa) y ventas confirmadas, que solo cuentan con una fuente pública citada. La salida de un aviso no es una venta.",
  },
  {
    titulo: "Proyectos y entregas",
    texto:
      "Los avisos se agrupan en proyectos por cercanía y por nombre; lo dudoso queda sin asignar. La entrega se muestra solo si un aviso o el desarrollador la anuncian: no se estima.",
  },
  {
    titulo: "Cobertura",
    texto:
      "Dos fuentes, Century 21 Bolivia y RE/MAX Bolivia: una unidad publicada en los dos portales se cuenta una vez. Lo que se ve se compara con los permisos de construcción del INE y el Censo de Obras de CADECOCRUZ como orden de magnitud, no como porcentaje de mercado. Mucha preventa se vende fuera de los portales; polígonos de corredor en borrador; con n menor que 5 una cifra no se muestra.",
  },
  {
    titulo: "El lote es un piloto",
    texto:
      "Dos zonas del Código de Urbanismo y Obras de Santa Cruz, con la cita de cada regla y las dudosas marcadas por verificar. La capacidad es un volumen simplificado, no un anteproyecto; el precio máximo sale del método residual y solo para los lotes de ejemplo. No reemplaza una consulta al municipio ni un estudio de suelo.",
  },
]

export default function Page() {
  const repo = proyecto.repo!
  return (
    <>
      <CabeceraProyecto sector={proyecto.sector} titulo={proyecto.titulo} pregunta={proyecto.pregunta} repo={repo}>
        <p className="mt-4 max-w-3xl text-sm text-niebla">
          Un radar de proyectos residenciales competidores armado con los avisos públicos de inmuebles, recolectados cada día:
          qué se ofrece en cada corredor, a qué precio pedido y cuándo entrega cada proyecto. El recorrido va del mercado a la
          comparación y a una ficha que se lleva impresa al comité.
        </p>
      </CabeceraProyecto>
      <Seccion>
        <AtlasDemo />
      </Seccion>
      <Seccion className="pt-16">
        <Titulo className="max-w-2xl">Método y límites</Titulo>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {LIMITES.map((paso, i) => (
            <div key={paso.titulo} className="rounded-2xl border border-linea bg-panel p-5">
              <p className="font-mono text-xs text-ambar">{String(i + 1).padStart(2, "0")}</p>
              <p className="mt-2 font-medium">{paso.titulo}</p>
              <p className="mt-2 text-sm text-niebla">{paso.texto}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-3xl text-sm text-niebla">
          El código de la captura, la normalización y la agrupación en proyectos está en{" "}
          <a className="text-papel underline underline-offset-4 hover:text-ambar" href={repo} rel="noopener">
            el repositorio
          </a>
          ; qué se toma de cada portal, qué no se guarda nunca y cómo pedir la baja de un aviso, en{" "}
          <a className="text-papel underline underline-offset-4 hover:text-ambar" href={`${repo}/blob/main/FUENTES.md`} rel="noopener">
            FUENTES.md
          </a>
          .
        </p>
      </Seccion>
      <CierreProyecto texto="Con tus corredores, tus tipologías y tu calendario de obra, la misma comparación sale para cada lote que estés evaluando, con la ficha lista para el comité." />
    </>
  )
}
