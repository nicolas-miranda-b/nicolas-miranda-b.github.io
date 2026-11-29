import type { Metadata } from "next"

import { Seccion, Sobretitulo } from "@/components/site/ui"
import { PERSONA } from "@/lib/site/content"

export const metadata: Metadata = {
  title: "Contacto",
  description: "Cuéntame qué decisión quieres tomar con datos.",
}

/**
 * El correo y el formulario se fijan al compilar y no viven en el código:
 * - NEXT_PUBLIC_CONTACT_EMAIL, de la variable CONTACTO_CORREO del repo;
 * - NEXT_PUBLIC_FORMULARIO_URL, de la variable FORMULARIO_URL: el /contacto del panel
 *   (consultoria-hub), cuyo formulario crea un lead en el embudo. Este sitio es estático y no
 *   guarda nada: sin esa variable se escribe por correo o por LinkedIn.
 */
const CORREO = process.env.NEXT_PUBLIC_CONTACT_EMAIL
const FORMULARIO = process.env.NEXT_PUBLIC_FORMULARIO_URL

const PREGUNTAS = [
  "Qué decisión quieres tomar mejor (en una o dos líneas).",
  "Qué datos tienes hoy: ventas, GPS, producción, clientes.",
  "Para cuándo lo necesitas.",
]

export default function Page() {
  return (
    <Seccion className="py-14 md:py-24">
      <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-5">
          <Sobretitulo>Contacto</Sobretitulo>
          <h1 className="font-display text-5xl leading-[1.04] text-balance md:text-6xl">
            Cuéntame la decisión, no la herramienta.
          </h1>
          <p className="max-w-xl text-lg text-niebla">
            Respondo en uno o dos días hábiles con una opinión honesta: si se puede contestar con lo que ya registras, cuánto
            tomaría y qué no se puede prometer.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            {FORMULARIO && (
              <a
                href={FORMULARIO}
                className="inline-flex h-11 items-center rounded-lg bg-ambar px-5 text-sm font-medium text-tinta hover:opacity-90"
              >
                Contarme por el formulario
              </a>
            )}
            {CORREO && (
              <a
                href={`mailto:${CORREO}?subject=Consulta%20desde%20la%20p%C3%A1gina`}
                className={
                  FORMULARIO
                    ? "inline-flex h-11 items-center rounded-lg border border-linea px-5 text-sm font-medium hover:border-niebla"
                    : "inline-flex h-11 items-center rounded-lg bg-ambar px-5 text-sm font-medium text-tinta hover:opacity-90"
                }
              >
                Escribir un correo
              </a>
            )}
            <a
              href={PERSONA.linkedin}
              className="inline-flex h-11 items-center rounded-lg border border-linea px-5 text-sm font-medium hover:border-niebla"
            >
              Escribir por LinkedIn
            </a>
          </div>
        </div>
        <div className="space-y-5">
          <div className="rounded-2xl border border-linea bg-panel p-6">
            <p className="font-medium">Para avanzar rápido, incluye:</p>
            <ol className="mt-4 space-y-3 text-sm text-niebla">
              {PREGUNTAS.map((pregunta, i) => (
                <li key={pregunta} className="flex gap-3">
                  <span className="font-mono text-ambar">{i + 1}</span>
                  {pregunta}
                </li>
              ))}
            </ol>
            <p className="mt-6 border-t border-linea pt-4 text-xs text-niebla">
              {PERSONA.nombre} · {PERSONA.ciudad}
            </p>
          </div>
        </div>
      </div>
    </Seccion>
  )
}
