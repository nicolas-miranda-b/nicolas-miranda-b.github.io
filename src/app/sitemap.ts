import type { MetadataRoute } from "next"

import { PROYECTOS } from "@/lib/site/content"
import { SITIO_URL } from "@/lib/site/sitio"

// La página es estática (`output: "export"`): el sitemap se escribe una vez, al compilar.
export const dynamic = "force-static"

/** Todas las páginas públicas; los proyectos salen de la lista, así un proyecto nuevo entra solo. */
export default function sitemap(): MetadataRoute.Sitemap {
  const rutas = ["/", "/proyectos/", ...PROYECTOS.map((p) => `/proyectos/${p.slug}/`), "/contacto/"]
  return rutas.map((ruta) => ({ url: new URL(ruta, SITIO_URL).toString() }))
}
