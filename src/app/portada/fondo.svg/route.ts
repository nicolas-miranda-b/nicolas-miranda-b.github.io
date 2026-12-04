import { fondoDelHeroe } from "@/lib/site/heroe"

// Se genera al compilar (out/portada/fondo.svg): el mapa de la portada, quieto, para el celular.
export const dynamic = "force-static"

export function GET() {
  return new Response(fondoDelHeroe(), { headers: { "content-type": "image/svg+xml" } })
}
