"use client"

import {
  type Atlas,
  type ComparacionConCifra,
  ESTADO_CIFRA,
  PORTAL_LARGO,
  comparacionesCobertura,
  fechaTexto,
} from "@/lib/site/atlas"
import { dec, num } from "@/lib/site/format"
import { cn } from "@/lib/utils"

/** «478.502 m²», o el valor con su unidad si la cifra no es de m². */
const valorCifra = ({ cifra }: ComparacionConCifra) =>
  cifra.valor === null ? "sin valor" : cifra.unidad === "m2" ? `${num(cifra.valor)} m²` : `${num(cifra.valor)} ${cifra.unidad}`

/** El nombre de la cifra sin «Superficie registrada en», para la hoja: «permisos de construcción, municipio…». */
const nombreCorto = (nombre: string) => nombre.replace(/^superficie (registrada|en construcción|construida) (en|del?) (el )?/i, "")

/** El dominio del documento, para la hoja impresa: ahí un enlace no se puede seguir. */
const dominio = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

/**
 * Las dos fuentes, la regla de los repetidos y los conteos de `calidad`. Solo si el JSON trae
 * `duplicados_entre_portales` (desde que se leen C21 y RE/MAX); si no, `null`. Si el aviso del JSON ya
 * nombra las fuentes y la regla, no se repiten: quedan los conteos.
 */
export function fuentesTexto(datos: Atlas, corto = false) {
  const { duplicados_entre_portales: repetidas, no_disponibles_excluidas: fuera } = datos.calidad
  if (repetidas === undefined) return null
  if (corto && datos.aviso.includes("se cuenta una vez"))
    return `Repetidas entre portales, descontadas: ${num(repetidas)}${fuera === undefined ? "" : `; marcadas vendidas o reservadas, fuera: ${num(fuera)}`}.`
  const regla = datos.aviso.includes("se cuenta una vez")
    ? ""
    : `Fuentes: ${PORTAL_LARGO.c21} y ${PORTAL_LARGO.remax}. Una unidad publicada en los dos portales se cuenta una vez. `
  return (
    `${regla}Unidades repetidas entre portales, descontadas: ${num(repetidas)} (se conserva el aviso de C21)` +
    (fuera === undefined ? "." : `; avisos que el portal marca vendidos, alquilados o reservados, fuera de la oferta: ${num(fuera)}.`)
  )
}

/** El estado de una cifra en texto (no solo color): «verificado el 5-dic-2026», «por verificar»; y «preliminar». */
function Estado({ par, papel = false }: { par: ComparacionConCifra; papel?: boolean }) {
  const { cifra } = par
  const verificado = cifra.estado === "verificado"
  if (papel) return <span>{ESTADO_CIFRA[cifra.estado]}{cifra.preliminar ? ", preliminar" : ""}</span>
  const base = papel ? "border border-[#999] px-1" : "rounded-md border px-1.5 py-0.5"
  return (
    <span className="inline-flex flex-wrap gap-1 align-baseline">
      <span
        className={cn(
          base,
          !papel && (verificado ? "border-turquesa/60 text-turquesa" : "border-ambar/60 text-ambar"),
          papel && !verificado && "border-dashed"
        )}
      >
        {verificado && cifra.verificado_el ? `verificado el ${fechaTexto(cifra.verificado_el)}` : ESTADO_CIFRA[cifra.estado]}
      </span>
      {cifra.preliminar && <span className={cn(base, !papel && "border-linea text-niebla")}>preliminar</span>}
    </span>
  )
}

/**
 * Qué parte del mercado ve el Atlas, en la página: lo que cuenta, la razón contra los permisos del INE
 * y contra el Censo de Obras con su etiqueta de orden de magnitud, la fuente de cada cifra y por qué no
 * es un porcentaje de mercado. Sin `cobertura` en el JSON, lo dice en una línea.
 */
export function CoberturaMercado({ datos }: { datos: Atlas }) {
  const cobertura = datos.cobertura
  const pares = comparacionesCobertura(cobertura)
  if (!cobertura) {
    return (
      <p data-testid="atlas-cobertura" className="rounded-lg border border-linea bg-panel px-3 py-2 text-xs text-niebla">
        <span className="mr-1 font-medium text-papel">Cobertura frente a los permisos de construcción:</span>
        sin dato en estos datos.
      </p>
    )
  }
  const { atlas } = cobertura
  return (
    <section data-testid="atlas-cobertura" aria-labelledby="atlas-cobertura-titulo" className="rounded-2xl border border-linea bg-panel p-4">
      <h3 id="atlas-cobertura-titulo" className="text-xs font-medium tracking-wide text-ambar uppercase">
        Cuánto del mercado ve el Atlas · orden de magnitud, no porcentaje
      </h3>
      <p className="mt-1 max-w-4xl text-sm text-niebla">
        El Atlas ve <span className="text-papel">{num(atlas.m2)} m²</span> de departamentos nuevos anunciados el{" "}
        {fechaTexto(cobertura.fecha_datos)}: {num(atlas.unidades)} avisos en preventa, en obra o a estrenar ({cobertura.ambito}). Se
        compara con lo que publican el INE y CADECOCRUZ:
      </p>
      {pares.length === 0 ? (
        <p className="mt-3 text-sm">{cobertura.sin_comparable ?? "No hay una cifra oficial comparable: no se da una razón."}</p>
      ) : (
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {pares.map((par) => (
            <li key={par.comparacion.cifra} data-cifra={par.comparacion.cifra} className="min-w-0 rounded-xl border border-linea bg-panel-2 p-3">
              <p className="font-mono text-3xl text-papel tabular-nums">{par.comparacion.orden ?? "sin dato"}</p>
              <p className="mt-1 text-sm">
                de los {valorCifra(par)} de {par.cifra.nombre.charAt(0).toLowerCase() + par.cifra.nombre.slice(1)}
                {par.comparacion.meses !== null ? ` (lo visto equivale a unos ${dec(par.comparacion.meses)} meses de permisos)` : ""}.
              </p>
              <p className="mt-2 text-xs">
                <Estado par={par} />
              </p>
              <p className="mt-2 text-xs text-niebla">
                Fuente:{" "}
                <a className="text-papel underline underline-offset-4 [overflow-wrap:anywhere] hover:text-ambar" href={par.cifra.url} rel="noopener">
                  {par.cifra.fuente}
                </a>
                ; {par.cifra.ubicacion}. Período {par.cifra.periodo}; consultado el {fechaTexto(par.cifra.consultado_el)}.
              </p>
              {par.cifra.nota && <p className="mt-1 text-xs text-niebla">{par.cifra.nota}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 max-w-4xl text-xs text-niebla">{cobertura.aviso}</p>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-niebla hover:text-papel">Por qué no es un porcentaje de mercado</summary>
        <div className="mt-2 max-w-4xl space-y-2 text-niebla">
          {pares.map((par) => (
            <p key={par.comparacion.cifra}>{par.comparacion.explicacion}</p>
          ))}
          <ul className="list-disc space-y-1 pl-4">
            {cobertura.limites.map((limite) => (
              <li key={limite}>{limite}</li>
            ))}
          </ul>
          <p>
            Qué cubre cada cifra: {pares.map((par) => `${par.cifra.nombre}: ${par.cifra.cubre}`).join(" · ")}
          </p>
        </div>
      </details>
    </section>
  )
}

/** La cobertura en la ficha para comité: una línea por cifra y la advertencia, en el tamaño de la hoja. */
export function CoberturaFicha({ datos }: { datos: Atlas }) {
  const cobertura = datos.cobertura
  const pares = comparacionesCobertura(cobertura)
  return (
    <section className="mt-2" data-testid="atlas-ficha-cobertura">
      <h3 className="font-semibold uppercase tracking-wide text-[#555]">Cobertura · orden de magnitud, no porcentaje de mercado</h3>
      {!cobertura ? (
        <p className="mt-0.5">Sin dato: estos datos no traen la comparación con los permisos de construcción.</p>
      ) : (
        <>
          <p className="mt-0.5">
            Los {num(cobertura.atlas.m2)} m² de departamentos nuevos que el Atlas ve anunciados ({num(cobertura.atlas.unidades)} avisos,{" "}
            {fechaTexto(cobertura.fecha_datos)}) son
            {pares.length ? ":" : `… ${cobertura.sin_comparable ?? "No hay una cifra oficial comparable."}`}
          </p>
          {pares.length > 0 && (
            <ul className="space-y-0">
              {pares.map((par) => (
                <li key={par.comparacion.cifra}>
                  <span className="font-semibold tabular-nums">{par.comparacion.orden ?? "sin dato"}</span> de {valorCifra(par)},{" "}
                  {nombreCorto(par.cifra.nombre)}
                  {par.comparacion.meses !== null ? ` (≈ ${dec(par.comparacion.meses)} meses)` : ""} · <Estado par={par} papel /> ·{" "}
                  {dominio(par.cifra.url)}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[9.5px] text-[#555]">
            Lo anunciado hoy contra lo aprobado en un año o en obra, de todo uso: tamaño de lo visto, no parte del mercado.
            {datos.ejemplo ? " Oferta de ejemplo; cifras oficiales reales." : ""}
          </p>
        </>
      )}
    </section>
  )
}
