"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

import {
  type Atlas,
  type Caso,
  type Corredor,
  NOMBRE_ETAPA,
  NOMBRE_TIPO,
  type Resumen,
  TIPOLOGIAS,
  type Tipologia,
  comparacionesCobertura,
  entregaTexto,
  etapaDe,
  fechaTexto,
  mesTexto,
  nombreProyecto,
  porPortal,
  portalTexto,
  reparto,
} from "@/lib/site/atlas"
import { num } from "@/lib/site/format"

import { CoberturaFicha, fuentesTexto } from "./atlas-cobertura"
import { MiniMapa } from "./atlas-graficas"

/** De dónde sale la entrega, en una palabra, para la tabla de competidores. */
const FUENTE_CORTA: Record<string, string> = { titulo: "título", ficha: "ficha", registro: "registro", modelo: "lectura" }
const usd = (v: number) => `USD ${num(Math.round(v))}`
const miles = (v: number) => (v >= 1e6 ? `${(v / 1e6).toLocaleString("es-BO", { maximumFractionDigits: 2 })} M` : `${num(Math.round(v / 1000))} mil`)
const pct = (parte: number, total: number) => (total ? `${Math.round((parte / total) * 100)} %` : "—")

/**
 * Estilos de impresión: con la ficha abierta, el cuerpo de la página lleva la clase `atlas-imprime`
 * y al imprimir solo queda la ficha, en A4 vertical, en una página. Los márgenes van en el
 * papel y no en @page: así la vista de impresión de la pantalla y el PDF tienen el mismo borde.
 */
const IMPRESION = `
@media print {
  @page { size: A4 portrait; margin: 0; }
  body.atlas-imprime > *:not(.atlas-ficha) { display: none !important; }
  body.atlas-imprime { background: #fff !important; color: #111 !important; min-height: 0 !important; display: block !important; }
  body.atlas-imprime .atlas-ficha { position: static !important; inset: auto !important; background: #fff !important; padding: 0 !important; overflow: visible !important; }
  body.atlas-imprime .atlas-papel { box-shadow: none !important; width: 100% !important; max-width: none !important; margin: 0 !important; padding: 10mm 12mm !important; box-sizing: border-box !important; border: 0 !important; font-size: 10px !important; }
  body.atlas-imprime .atlas-papel table.atlas-fija { table-layout: fixed; }
}
`

/**
 * Una hoja A4 imprimible que se abre encima de la página: botones para imprimir y cerrar, Escape
 * cierra, el foco va al título y al imprimir solo queda la hoja. La usan la ficha para comité y la
 * hoja del lote.
 */
export function HojaImprimible({
  testId,
  titulo,
  subtitulo,
  onCerrar,
  children,
}: {
  testId: string
  titulo: string
  subtitulo: string
  onCerrar: () => void
  children: React.ReactNode
}) {
  const [montada, setMontada] = useState(false)
  const encabezado = useRef<HTMLHeadingElement>(null)
  const cerrar = useRef(onCerrar)
  cerrar.current = onCerrar
  useEffect(() => {
    setMontada(true)
    document.body.classList.add("atlas-imprime")
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar.current()
    }
    window.addEventListener("keydown", alTeclear)
    return () => {
      document.body.classList.remove("atlas-imprime")
      window.removeEventListener("keydown", alTeclear)
    }
  }, [])
  useEffect(() => {
    if (montada) encabezado.current?.focus()
  }, [montada])
  if (!montada) return null
  const idTitulo = `${testId}-titulo`
  return createPortal(
    <div className="atlas-ficha fixed inset-0 z-50 overflow-auto bg-black/75 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby={idTitulo}>
      <style>{IMPRESION}</style>
      <div className="mx-auto mb-3 flex max-w-[210mm] flex-wrap justify-end gap-2 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="h-10 rounded-lg bg-ambar px-4 text-sm font-medium text-tinta outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white"
        >
          Imprimir o guardar en PDF
        </button>
        <button
          type="button"
          onClick={onCerrar}
          className="h-10 rounded-lg border border-linea bg-panel px-4 text-sm text-papel outline-none hover:border-niebla focus-visible:ring-2 focus-visible:ring-ambar"
        >
          Cerrar
        </button>
      </div>
      <article
        data-testid={testId}
        className="atlas-papel mx-auto w-full max-w-[210mm] bg-white px-5 py-5 text-[10.5px] leading-snug text-[#111] shadow-2xl sm:px-[10mm] sm:py-[9mm]"
        style={{ colorScheme: "light" }}
      >
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#999] pb-1.5">
          <h2 id={idTitulo} ref={encabezado} tabIndex={-1} className="text-[17px] font-semibold outline-none">
            {titulo}
          </h2>
          <p className="text-[#555]">{subtitulo}</p>
        </header>
        {children}
      </article>
    </div>,
    document.body
  )
}

/**
 * La ficha para comité: el caso, el mapa, los comparables, los competidores en la ventana, los
 * supuestos y la evidencia que falta. Se abre encima de la página y se imprime en una hoja.
 */
export function AtlasFicha({
  datos,
  caso,
  res,
  corredor,
  onCerrar,
}: {
  datos: Atlas
  caso: Caso
  res: Resumen
  corredor: Corredor
  onCerrar: () => void
}) {
  const propios = reparto(caso)
  const delCorredor = datos.proyectos.filter((p) => p.corredor === caso.corredor)
  const conFecha = delCorredor.filter((p) => p.entrega).length
  const sinEtapa = res.unidades.filter((u) => u.e === null).length
  const enRevision = delCorredor.filter((p) => p.revision).length
  const insuficientes = res.porTipo.filter((f) => !f.um2.q || !f.usd.q).map((f) => NOMBRE_TIPO[f.tipo].toLowerCase())
  const corte = fechaTexto(datos.fecha_datos)
  const mezcla = TIPOLOGIAS.filter((t) => caso.mezcla[t] > 0)
    .map((t) => `${NOMBRE_TIPO[t].toLowerCase()} ${propios[t as Tipologia]}`)
    .join(" · ")
  const etapas = caso.etapas.map((e) => NOMBRE_ETAPA[e].toLowerCase()).join(", ")
  const partesPortal = porPortal(res.unidades)
  const cifras = comparacionesCobertura(datos.cobertura)
  const porVerificar = cifras.filter((c) => c.cifra.estado === "por_verificar").length
  const fuentes = fuentesTexto(datos)

  const pendiente = [
    "Ventas confirmadas: sin evidencia. La salida de un aviso no se cuenta como venta.",
    `Entrega anunciada en ${conFecha} de ${delCorredor.length} proyectos del corredor (${datos.calidad.proyectos_con_entrega} de ${datos.proyectos.length} en los tres); al resto no se le estima fecha.`,
    `Etapa sin dato en ${pct(sinEtapa, res.unidades.length)} de los comparables (${sinEtapa} de ${res.unidades.length}).`,
    corredor.estado === "borrador" ? `Polígono de ${corredor.nombre} en borrador: falta revisarlo a mano.` : null,
    datos.cobertura
      ? `Cobertura: lo que se vende fuera de los portales no aparece${porVerificar ? `; ${porVerificar} de ${cifras.length} cifras de comparación por verificar (leídas en prensa)` : ""}.`
      : "Cobertura: sin comparar con los permisos del INE; lo que se vende fuera de los portales no aparece.",
    res.sinProyecto ? `${res.sinProyecto} comparables sin proyecto asignado.` : null,
    enRevision
      ? `${enRevision} ${enRevision === 1 ? "proyecto del corredor con marca" : "proyectos del corredor con marca"} de revisión (nombre repetido cerca u otra duda).`
      : null,
    insuficientes.length ? `Muestra insuficiente (n < 5) en: ${insuficientes.join(", ")}.` : null,
    datos.ejemplo ? "Datos de ejemplo: nada de esta ficha describe proyectos reales." : null,
  ].filter(Boolean) as string[]

  return (
    <HojaImprimible
      testId="atlas-ficha"
      titulo={`Ficha para comité · ${corredor.nombre}`}
      subtitulo={`Atlas del Suelo · corte ${corte}`}
      onCerrar={onCerrar}
    >
        {datos.ejemplo && (
          <p className="mt-1.5 border border-[#b07a10] bg-[#fdf3dc] px-2 py-1 font-medium">
            Datos de ejemplo: la versión con datos reales se publica cuando los portales confirmen el uso.
          </p>
        )}

        <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_62mm]">
          <div className="space-y-2">
            <section>
              <h3 className="font-semibold uppercase tracking-wide text-[#555]">El caso</h3>
              <dl className="mt-0.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                <dt className="text-[#555]">Corredor</dt>
                <dd>{corredor.nombre}</dd>
                <dt className="text-[#555]">Proyecto propio</dt>
                <dd>{caso.total} departamentos (hipotético)</dd>
                <dt className="text-[#555]">Mezcla</dt>
                <dd>{mezcla || "—"}</dd>
                <dt className="text-[#555]">Superficie</dt>
                <dd>
                  {caso.m2[0]} a {caso.m2[1]} m² construidos
                </dd>
                <dt className="text-[#555]">Entrega propia</dt>
                <dd>{mesTexto(caso.entrega)}</dd>
                <dt className="text-[#555]">Ventana</dt>
                <dd>
                  ± {caso.ventana} meses: {mesTexto(caso.entrega - caso.ventana)} a {mesTexto(caso.entrega + caso.ventana)}
                </dd>
                {caso.portal && (
                  <>
                    <dt className="text-[#555]">Portal</dt>
                    <dd>solo los avisos de {portalTexto(caso.portal)}</dd>
                  </>
                )}
              </dl>
            </section>
            <section>
              <h3 className="font-semibold uppercase tracking-wide text-[#555]">Tres niveles de evidencia</h3>
              <table className="mt-0.5 w-full border-collapse">
                <tbody>
                  <tr className="border-t border-[#ddd]">
                    <td className="py-0.5 pr-2 whitespace-nowrap">Unidades anunciadas</td>
                    <td className="py-0.5 text-right tabular-nums">{num(res.anunciadas)}</td>
                    <td className="py-0.5 pl-2 text-[#555]">avisos únicos vistos alguna vez en los {res.proyectos.length} proyectos con comparables</td>
                  </tr>
                  <tr className="border-t border-[#ddd]">
                    <td className="py-0.5 pr-2 whitespace-nowrap">Disponibilidad verificada</td>
                    <td className="py-0.5 text-right tabular-nums">{num(res.unidades.length)}</td>
                    <td className="py-0.5 pl-2 text-[#555]">comparables vistos en la corrida completa del {corte}</td>
                  </tr>
                  <tr className="border-t border-b border-[#ddd]">
                    <td className="py-0.5 pr-2 whitespace-nowrap">Ventas confirmadas</td>
                    <td className="py-0.5 text-right whitespace-nowrap">sin evidencia</td>
                    <td className="py-0.5 pl-2 text-[#555]">ninguna fuente pública citada</td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>
          <figure>
            <MiniMapa datos={datos} caso={caso} className="mx-auto max-w-[260px] sm:max-w-none" />
            <figcaption className="mt-0.5 text-[9px] text-[#555]">
              Azul: preventa; naranja: en obra; verde azulado: a estrenar; gris: usado; contorno sin relleno: etapa sin dato.
              Borde negro: entrega en la ventana. Tamaño: unidades disponibles.
            </figcaption>
          </figure>
        </div>

        <section className="mt-2">
          <h3 className="font-semibold uppercase tracking-wide text-[#555]">
            Comparables por tipología · precio pedido, n y percentiles
          </h3>
          <div className="overflow-x-auto">
          <table className="atlas-fija mt-0.5 w-full min-w-[600px] border-collapse tabular-nums">
            <thead>
              <tr className="border-b border-[#999] text-left text-[#555]">
                <th className="w-[15%] py-0.5 font-normal">Tipología</th>
                <th className="w-[10%] py-0.5 text-right font-normal">Tus deptos</th>
                <th className="w-[7%] py-0.5 text-right font-normal">n</th>
                <th className="py-0.5 text-right font-normal">USD/m² mediana</th>
                <th className="py-0.5 text-right font-normal">p10–p90</th>
                <th className="py-0.5 text-right font-normal">Precio total mediana</th>
                <th className="py-0.5 text-right font-normal">p10–p90</th>
                <th className="py-0.5 text-right font-normal">m² mediana</th>
              </tr>
            </thead>
            <tbody>
              {res.porTipo.map((f) => (
                <tr key={f.tipo} className="border-b border-[#ddd]">
                  <td className="py-0.5">{NOMBRE_TIPO[f.tipo]}</td>
                  <td className="py-0.5 text-right">{propios[f.tipo as Tipologia]}</td>
                  <td className="py-0.5 text-right">{f.n}</td>
                  {f.um2.q && f.usd.q && f.m2.q ? (
                    <>
                      <td className="py-0.5 text-right">{num(f.um2.q.p50)}</td>
                      <td className="py-0.5 text-right">
                        {num(f.um2.q.p10)}–{num(f.um2.q.p90)}
                      </td>
                      <td className="py-0.5 text-right">USD {miles(f.usd.q.p50)}</td>
                      <td className="py-0.5 text-right">
                        {miles(f.usd.q.p10)}–{miles(f.usd.q.p90)}
                      </td>
                      <td className="py-0.5 text-right">{num(f.m2.q.p50)}</td>
                    </>
                  ) : (
                    <td colSpan={5} className="py-0.5 text-right text-[#555]">
                      muestra insuficiente
                    </td>
                  )}
                </tr>
              ))}
              <tr>
                <td className="py-0.5 font-medium">Todas</td>
                <td className="py-0.5 text-right">{caso.total}</td>
                <td className="py-0.5 text-right">{res.unidades.length}</td>
                <td className="py-0.5 text-right">{res.um2.q ? num(res.um2.q.p50) : "—"}</td>
                <td className="py-0.5 text-right">{res.um2.q ? `${num(res.um2.q.p10)}–${num(res.um2.q.p90)}` : "muestra insuficiente"}</td>
                <td colSpan={3} />
              </tr>
            </tbody>
          </table>
          </div>
          <p className="mt-0.5 text-[9.5px] text-[#555]">
            Comparables: departamentos disponibles el {corte} en {corredor.nombre}, de las tipologías de la mezcla, de {caso.m2[0]} a{" "}
            {caso.m2[1]} m², en etapa {etapas}, de proyectos que entregan en la ventana
            {caso.sinFecha ? " o que no anuncian fecha (y avisos sin proyecto)" : ""}. {res.deSinFecha} de {res.unidades.length} vienen de proyectos sin
            fecha o sin proyecto. Por portal: {partesPortal.length ? partesPortal.map((p) => `${p.nombre} ${p.n}`).join(" · ") : "sin comparables"}.
          </p>
        </section>

        <section className="mt-2">
          <h3 className="font-semibold uppercase tracking-wide text-[#555]">
            Competidores con entrega en la ventana ({res.competidores.length} de {conFecha} con fecha anunciada)
          </h3>
          {res.competidores.length === 0 ? (
            <p className="mt-0.5">Ningún proyecto del corredor anuncia una entrega dentro de la ventana.</p>
          ) : (
            <div className="overflow-x-auto">
            <table className="atlas-fija mt-0.5 w-full min-w-[600px] border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-[#999] text-left text-[#555]">
                  <th className="w-[26%] py-0.5 font-normal">Proyecto</th>
                  <th className="py-0.5 font-normal">Etapa</th>
                  <th className="py-0.5 font-normal">Entrega anunciada</th>
                  <th className="py-0.5 text-right font-normal">Disponibles / anunciadas</th>
                  <th className="py-0.5 text-right font-normal">USD/m² mediana</th>
                  <th className="py-0.5 text-right font-normal">Visto desde</th>
                </tr>
              </thead>
              <tbody>
                {res.competidores.map((p) => (
                  <tr key={p.id} className="border-b border-[#ddd]">
                    <td className="py-0.5">{nombreProyecto(p)}</td>
                    <td className="py-0.5">{NOMBRE_ETAPA[etapaDe(p.etapa)]}</td>
                    <td className="py-0.5">
                      {entregaTexto(p.entrega)}
                      {p.entrega?.fuente ? ` (${FUENTE_CORTA[p.entrega.fuente] ?? p.entrega.fuente})` : ""}
                    </td>
                    <td className="py-0.5 text-right">
                      {p.unidades_disponibles} / {p.unidades_anunciadas}
                    </td>
                    <td className="py-0.5 text-right">{p.usd_m2_mediana === null ? "muestra insuficiente" : usd(p.usd_m2_mediana)}</td>
                    <td className="py-0.5 text-right">{fechaTexto(p.primera_vez)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
        </section>

        <CoberturaFicha datos={datos} />

        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <section>
            <h3 className="font-semibold uppercase tracking-wide text-[#555]">Supuestos</h3>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
              <li>El proyecto propio es hipotético: {caso.total} departamentos, mezcla y superficies como arriba.</li>
              <li>Compite quien anuncia su entrega dentro de ± {caso.ventana} meses de la propia; sin fecha anunciada no se estima.</li>
              <li>
                Precio pedido en los avisos, no de cierre. En dólares con el tipo de cambio del BCB del día (Bs{" "}
                {datos.tc.valor.toLocaleString("es-BO")} el {fechaTexto(datos.tc.fecha)}).
              </li>
              <li>Con n menor que 5 una cifra no se muestra. Percentiles con interpolación lineal.</li>
            </ul>
          </section>
          <section>
            <h3 className="font-semibold uppercase tracking-wide text-[#555]">Evidencia pendiente</h3>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
              {pendiente.map((texto) => (
                <li key={texto}>{texto}</li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="mt-2 border-t border-[#999] pt-1 text-[9px] text-[#555]">
          Fuente: {datos.aviso} {fuentes ? `${fuentes} ` : ""}Corte: {corte}; historial desde {fechaTexto(datos.primera_fecha)}. n de comparables ={" "}
          {res.unidades.length}; proyectos con comparables = {res.proyectos.length}; proyectos del corredor = {delCorredor.length}. Atlas del
          Suelo · github.com/nicolas-miranda-b/atlas-del-suelo
        </footer>
    </HojaImprimible>
  )
}
