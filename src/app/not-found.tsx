import Link from "next/link"

import { Seccion, Sobretitulo } from "@/components/site/ui"

export const metadata = { title: "Página no encontrada" }

export default function NotFound() {
  return (
    <Seccion className="py-20 md:py-28">
      <div className="max-w-2xl space-y-4">
        <Sobretitulo>Error 404</Sobretitulo>
        <h1 className="font-display text-5xl leading-[1.04] text-balance md:text-6xl">Esta página no existe.</h1>
        <p className="text-lg text-niebla">
          Puede que el enlace esté mal escrito o que la página se haya movido. Los proyectos están en{" "}
          <Link href="/proyectos" className="text-papel underline underline-offset-4">
            Proyectos
          </Link>
          .
        </p>
      </div>
    </Seccion>
  )
}
