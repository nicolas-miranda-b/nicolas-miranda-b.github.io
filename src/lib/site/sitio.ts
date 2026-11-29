/**
 * Dirección pública de la página. Se fija al compilar con SITE_URL (lo hace el workflow de Pages);
 * sin ella, la de GitHub Pages. La usan los metadatos al compartir, el sitemap y el robots.
 */
export const SITIO_URL = process.env.SITE_URL || "https://nicolas-miranda-b.github.io"
