import type { Metadata, Viewport } from "next"
import { Geist, Instrument_Serif } from "next/font/google"
import Link from "next/link"

import { PERSONA } from "@/lib/site/content"
import { SITIO_URL } from "@/lib/site/sitio"

import "./globals.css"

const sans = Geist({ variable: "--font-sans", subsets: ["latin"] })
const display = Instrument_Serif({ variable: "--font-display", subsets: ["latin"], weight: "400" })

export const metadata: Metadata = {
  title: { default: `${PERSONA.nombre} · Datos e IA para decidir`, template: `%s · ${PERSONA.nombre}` },
  description:
    "Consultoría en datos e inteligencia artificial en Bolivia: dónde abrir, cuánto se va a vender, qué ruta conviene y cuánto cuesta cada tonelada. Proyectos interactivos para ver cómo trabajo.",
  robots: { index: true, follow: true },
  // La dirección pública se fija al compilar (SITE_URL); con ella, los enlaces al compartir salen completos.
  metadataBase: new URL(SITIO_URL),
  // Lo que muestran LinkedIn, WhatsApp y otros al compartir un enlace. Sin título ni descripción propios:
  // cada página usa los suyos (`<title>` y `description`). La imagen la dibuja `demos/og.py`.
  openGraph: {
    type: "website",
    locale: "es_BO",
    siteName: PERSONA.nombre,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: `${PERSONA.nombre}: datos e IA para decidir` }],
  },
  twitter: { card: "summary_large_image" },
}

const NAV = [
  { href: "/proyectos", label: "Proyectos" },
  { href: "/#sectores", label: "Sectores" },
  { href: "/#como-trabajo", label: "Cómo trabajo" },
]

export const viewport: Viewport = { themeColor: "#090c11" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${sans.variable} ${display.variable}`}>
      <body className="sitio flex min-h-svh flex-col font-sans antialiased">
      <header className="sticky top-0 z-40 border-b border-linea/70 bg-tinta/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4 md:px-6">
          <Link href="/" className="flex items-baseline gap-2 font-medium tracking-tight whitespace-nowrap">
            <span className="size-2 translate-y-[-1px] rounded-full bg-ambar" aria-hidden />
            <span className="sm:hidden">{PERSONA.nombre.split(" ").slice(0, 2).join(" ")}</span>
            <span className="hidden sm:inline">{PERSONA.nombre}</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm text-niebla">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-2 py-1.5 transition-colors sm:px-3 hover:text-papel ${item.href === "/proyectos" ? "" : "hidden sm:block"}`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/contacto"
              className="ml-1 rounded-md bg-ambar px-3 py-1.5 font-medium text-tinta transition-opacity hover:opacity-90"
            >
              Conversemos
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-linea/70">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-niebla md:flex-row md:items-center md:justify-between md:px-6">
          <p>
            {PERSONA.nombre} · {PERSONA.ciudad}
          </p>
          <p>
            Los proyectos de esta página usan datos simulados o públicos. Red vial ©{" "}
            <a className="underline underline-offset-2 hover:text-papel" href="https://www.openstreetmap.org/copyright">
              colaboradores de OpenStreetMap
            </a>
            . Población: INE, Censo 2024 (elaboración propia, no oficial).
          </p>
        </div>
      </footer>
      </body>
    </html>
  )
}
