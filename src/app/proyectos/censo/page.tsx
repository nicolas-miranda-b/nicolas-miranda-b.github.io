import type { Metadata } from "next"

import { CensoDemo } from "@/components/site/censo"
import { CabeceraProyecto, CierreProyecto, Seccion, Titulo } from "@/components/site/ui"
import { PROYECTOS } from "@/lib/site/content"

const proyecto = PROYECTOS.find((p) => p.slug === "censo")!

export const metadata: Metadata = { title: proyecto.titulo, description: proyecto.resumen }

const METODO = [
  {
    titulo: "Una ficha por hexágono",
    texto:
      "El geoportal del INE entrega una ficha de Excel por consulta. Se pide una por hexágono, con todos los manzanos cuyo centro cae dentro, de a una y con pausa, y cada respuesta queda guardada para no volver a pedirla.",
  },
  {
    titulo: "Sin deducir lo que el INE reserva",
    texto:
      "Cuando un hexágono tiene tan poca gente que el INE no lo publica, se pide la ficha de un grupo de hexágonos vecinos y se reparte entre ellos. Nunca se resta lo publicado para adivinar el dato reservado.",
  },
  {
    titulo: "Que la tabla cierre",
    texto:
      "La suma de los hexágonos se compara con el total oficial de cada municipio, y dentro de cada ficha las personas tienen que dar lo mismo contadas por edad, por nacimiento y por residencia.",
  },
  {
    titulo: "Medir la alternativa",
    texto:
      "Con la población real en la mano se mide cuánto se equivoca repartir el total de cada municipio con una regla: por partes iguales, por manzanos, por área o según la distancia al centro.",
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
        <CensoDemo />
      </Seccion>
      <Seccion className="pt-16">
        <Titulo className="max-w-2xl">Cómo se arma la tabla</Titulo>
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
          Esta tabla es la población que usa el geomodelo de expansión de esta página. Un modelo de ubicación reparte la
          demanda por hexágono, y la demanda empieza por cuánta gente vive en cada uno: si esa cifra sale de una regla, el
          error se arrastra a todo lo demás.
        </p>
      </Seccion>
      <CierreProyecto texto="Con tus locales o tus clientes sobre esta tabla se ve cuánta gente, y de qué nivel, tiene cada uno alrededor. El mismo método sirve para otras ciudades del censo; el uso comercial de los datos del INE necesita su autorización." />
    </>
  )
}
