import type { NextConfig } from "next"

/**
 * La página es un sitio estático: `npm run build` deja HTML, JS y los datos de los proyectos en
 * `out/`, que el servidor sirve tal cual. No hay servidor de Next ni base de datos.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
}

export default nextConfig
