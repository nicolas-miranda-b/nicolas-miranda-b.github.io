import Link from "next/link"

import { Clientes } from "@/components/site/clientes"
import { HeroMap } from "@/components/site/hero-map"
import { HeroeFondo } from "@/components/site/heroe-fondo"
import { Boton, Seccion, Sobretitulo, Titulo } from "@/components/site/ui"
import { PASOS, PERSONA, PROYECTOS, SECTORES, TRAYECTORIA } from "@/lib/site/content"

const CUANTOS = ["Cero", "Una", "Dos", "Tres", "Cuatro", "Cinco", "Seis", "Siete", "Ocho", "Nueve", "Diez"]

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-linea/70">
        <HeroMap
          className="absolute inset-y-0 right-0 w-full opacity-30 md:w-[58%] md:opacity-90 md:[mask-image:linear-gradient(to_right,transparent_0%,black_30%)]"
          fondo={<HeroeFondo />}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-tinta via-transparent to-transparent" />
        <Seccion className="relative flex min-h-[78svh] flex-col justify-center py-20">
          <div className="max-w-xl space-y-6">
            <Sobretitulo>{PERSONA.rol}</Sobretitulo>
            <h1 className="font-display text-5xl leading-[1.02] text-balance md:text-6xl lg:text-7xl">
              Dónde abrir, cuánto se va a vender, qué ruta conviene.
            </h1>
            <p className="max-w-xl text-lg text-niebla md:text-xl">
              Convierto los datos que tu empresa ya tiene en respuestas que se pueden usar el lunes: mapas, pronósticos y
              tableros hechos para decidir, no para mirar.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Boton href="/proyectos">Ver proyectos en vivo</Boton>
              <Boton href="/contacto" variante="borde">
                Conversemos
              </Boton>
            </div>
          </div>
          <p className="mt-10 max-w-md text-xs text-niebla md:absolute md:right-6 md:bottom-6 md:mt-0 md:text-right">
            Al fondo: demanda estimada por hexágono en Santa Cruz de la Sierra.{" "}
            <Link href="/proyectos/geomodelo" className="text-papel underline underline-offset-2">
              Pruébalo
            </Link>
          </p>
        </Seccion>
      </section>

      <Seccion className="py-20">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="space-y-3">
            <Sobretitulo>Proyectos</Sobretitulo>
            <Titulo>{CUANTOS[PROYECTOS.length] ?? PROYECTOS.length} maneras de verlo funcionar</Titulo>
          </div>
          <p className="max-w-sm text-sm text-niebla">
            No son capturas. Cada uno corre en tu navegador y se puede tocar. Son casos de muestra: los datos son simulados
            o públicos, no de un cliente.
          </p>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {PROYECTOS.map((proyecto, i) => (
            <Link
              key={proyecto.slug}
              href={`/proyectos/${proyecto.slug}`}
              className="group flex flex-col rounded-2xl border border-linea bg-panel p-6 transition-colors hover:border-ambar/60"
            >
              <p className="font-mono text-xs text-niebla">
                {String(i + 1).padStart(2, "0")} · {proyecto.sector}
              </p>
              <p className="mt-4 font-display text-3xl leading-tight">{proyecto.titulo}</p>
              <p className="mt-3 text-sm text-niebla">{proyecto.pregunta}</p>
              <p className="mt-6 border-t border-linea pt-4 text-sm">{proyecto.resultado}</p>
              <p className="mt-3 text-xs text-niebla">{proyecto.datos}</p>
              <p className="mt-auto pt-6 text-sm text-ambar">
                Abrir <span className="inline-block transition-transform group-hover:translate-x-1">→</span>
              </p>
            </Link>
          ))}
        </div>
      </Seccion>

      <Clientes />

      <Seccion id="sectores" className="border-t border-linea/70 py-20">
        <div className="max-w-2xl space-y-3">
          <Sobretitulo>Sectores</Sobretitulo>
          <Titulo>Las preguntas cambian por rubro. El método no.</Titulo>
        </div>
        <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-linea bg-linea sm:grid-cols-2 lg:grid-cols-5">
          {SECTORES.map((sector) => (
            <div key={sector.nombre} className="bg-panel p-5">
              <p className="font-medium">{sector.nombre}</p>
              <ul className="mt-3 space-y-2 text-sm text-niebla">
                {sector.preguntas.map((pregunta) => (
                  <li key={pregunta} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-turquesa" aria-hidden />
                    {pregunta}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Seccion>

      <Seccion id="como-trabajo" className="border-t border-linea/70 py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-4">
            <Sobretitulo>Cómo trabajo</Sobretitulo>
            <Titulo>Primero una respuesta. Después el sistema.</Titulo>
            <p className="text-niebla">
              Un proyecto de datos que tarda un año en mostrar algo casi nunca llega. Empiezo por una pregunta concreta del
              negocio y la contesto con tus datos en semanas.
            </p>
          </div>
          <ol className="space-y-3">
            {PASOS.map((paso, i) => (
              <li key={paso.titulo} className="flex gap-5 rounded-2xl border border-linea bg-panel p-5">
                <span className="font-display text-4xl text-ambar">{i + 1}</span>
                <div>
                  <p className="font-medium">{paso.titulo}</p>
                  <p className="mt-1 text-sm text-niebla">{paso.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Seccion>

      <Seccion className="border-t border-linea/70 py-20">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div className="space-y-4">
            <Sobretitulo>Quién soy</Sobretitulo>
            <Titulo>{PERSONA.nombre}</Titulo>
            <p className="max-w-xl text-niebla">
              Economista y científico de datos. He construido modelos que deciden dónde abre una cadena de tiendas, pronósticos
              de venta que corren solos para cientos de empresas, y sistemas comerciales con agentes de inteligencia artificial
              para ventas inmobiliarias. Trabajo desde {PERSONA.ciudad}.
            </p>
            <a
              href={PERSONA.linkedin}
              className="inline-block text-sm text-papel underline underline-offset-4 hover:text-ambar"
            >
              Ver trayectoria en LinkedIn
            </a>
          </div>
          <dl className="grid gap-3">
            {TRAYECTORIA.map((item) => (
              <div key={item.cifra} className="flex items-baseline gap-4 rounded-2xl border border-linea bg-panel p-5">
                <dt className="w-32 shrink-0 font-display text-3xl text-ambar">{item.cifra}</dt>
                <dd className="text-sm text-niebla">{item.texto}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Seccion>

      <Seccion className="pb-24">
        <div className="rounded-3xl border border-linea bg-panel px-6 py-12 text-center md:px-12 md:py-16">
          <p className="mx-auto max-w-2xl font-display text-4xl leading-tight text-balance md:text-5xl">
            ¿Qué decisión estás tomando hoy sin datos?
          </p>
          <p className="mx-auto mt-4 max-w-xl text-niebla">
            Cuéntamela en dos líneas. Te respondo si se puede contestar con lo que tu empresa ya registra, y cómo.
          </p>
          <div className="mt-8 flex justify-center">
            <Boton href="/contacto">Escríbeme</Boton>
          </div>
        </div>
      </Seccion>
    </>
  )
}
