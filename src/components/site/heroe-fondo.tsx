import { fondoDelHeroe } from "@/lib/site/heroe"

/**
 * El fondo de la portada en el celular: el mapa quieto, como SVG en línea, dibujado al compilar con
 * `fondoDelHeroe`. En línea no es candidato a LCP (el título vuelve a serlo) y llega con el HTML, sin
 * otro pedido. Desde `md` no se pinta: ahí gira el mapa de verdad. Es decorativo.
 */
export function HeroeFondo() {
  return <div aria-hidden data-heroe-fondo className="h-full md:hidden" dangerouslySetInnerHTML={{ __html: fondoDelHeroe() }} />
}
