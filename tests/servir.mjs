/**
 * Sirve la exportación estática (out/) como la sirve Caddy: `try_files {path} {path}/index.html` y
 * `file_server`, sin listar carpetas. Con `{ gzip: true }` comprime lo que es texto, como lo hace
 * GitHub Pages: así la medición del peso cuenta los bytes que de verdad viajan.
 */
import { existsSync, readFileSync, statSync } from "node:fs"
import { createServer } from "node:http"
import { extname, join, normalize } from "node:path"
import { gzipSync } from "node:zlib"

export const OUT = new URL("../out/", import.meta.url).pathname

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".xml": "application/xml",
}
const TEXTO = new Set([".html", ".js", ".css", ".json", ".svg", ".txt", ".md", ".xml"])

/** Levanta el servidor en un puerto libre de 127.0.0.1. Devuelve el servidor y su dirección base. */
export function servir({ gzip = false } = {}) {
  if (!existsSync(join(OUT, "index.html"))) {
    console.error("Falta la exportación: corre `npm run build` antes.")
    process.exit(1)
  }
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname))
    const candidates = [join(OUT, path), join(OUT, path, "index.html")]
    const file = candidates.find((candidate) => candidate.startsWith(OUT) && existsSync(candidate) && statSync(candidate).isFile())
    const status = file ? 200 : 404
    const ruta = file ?? join(OUT, "404.html")
    const ext = file ? extname(file) : ".html"
    let cuerpo = readFileSync(ruta)
    const headers = { "content-type": TYPES[ext] ?? "application/octet-stream" }
    if (gzip && TEXTO.has(ext) && /\bgzip\b/.test(request.headers["accept-encoding"] ?? "")) {
      cuerpo = gzipSync(cuerpo, { level: 6 })
      headers["content-encoding"] = "gzip"
      headers.vary = "accept-encoding"
    }
    headers["content-length"] = cuerpo.length
    response.writeHead(status, headers)
    response.end(cuerpo)
  })
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }))
  )
}
