import { datosDelHeroe } from "@/lib/site/heroe"

// Se genera al compilar (out/portada/heroe.json): el recorte del geomodelo que dibuja la portada.
export const dynamic = "force-static"

export function GET() {
  return Response.json(datosDelHeroe())
}
