"use client"

import dynamic from "next/dynamic"
import { useMemo, useRef, useState } from "react"

import { Cifra, Cargando } from "@/components/site/ui"
import { Clave, Selector, TablaDatos, marcas } from "@/components/site/graficas"
import {
  type Atlas,
  type Caso,
  ETAPAS,
  type EtapaClave,
  NOMBRE_CAMBIO,
  NOMBRE_ETAPA,
  NOMBRE_MES,
  NOMBRE_TIPO,
  TIPOLOGIAS,
  type Tipologia,
  enVentana,
  entregaTexto,
  etapaDe,
  fechaTexto,
  indexar,
  indiceMes,
  mesDe,
  mesTexto,
  nombreProyecto,
  porPortal,
  portalTexto,
  portalesDe,
  rangoEntrega,
  reparto,
  resumen,
  segmento,
  type Estadistica,
  type Segmento,
  type UnidadAtlas,
} from "@/lib/site/atlas"
import { num } from "@/lib/site/format"
import type { Via } from "@/lib/site/types"
import { useCarga, useJson } from "@/lib/site/use-json"
import { cn } from "@/lib/utils"

import { COLOR_DORMITORIOS, COLOR_ETAPA } from "./atlas-colores"
import { CoberturaMercado, fuentesTexto } from "./atlas-cobertura"
import { AtlasFicha } from "./atlas-ficha"
import { AtlasLote, lotesDelCorredor } from "./atlas-lote"
import { BarraPartes, LineaTiempo, RangoPorTipo } from "./atlas-graficas"

const AtlasMap = dynamic(() => import("./atlas-map").then((m) => m.AtlasMap), { ssr: false })

const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-ambar"
const CAMPO = cn("rounded-lg border border-linea bg-panel-2 px-2 py-1.5 text-sm text-papel", FOCO)

/** USD 1.558 */
export const usd = (valor: number) => `USD ${num(Math.round(valor))}`
/** USD 86 mil · USD 1,2 M */
export const usdTotal = (valor: number) =>
  valor >= 1e6 ? `USD ${(valor / 1e6).toLocaleString("es-BO", { maximumFractionDigits: 2 })} M` : `USD ${num(Math.round(valor / 1000))} mil`
/** 1.360–1.823 */
export const rangoTexto = (est: Estadistica, formato: (v: number) => string) =>
  est.q ? `${formato(est.q.p10)}–${formato(est.q.p90)}` : "—"

const CASO_INICIAL: Caso = {
  corredor: "equipetrol",
  entrega: indiceMes(2028, 6),
  ventana: 12,
  mezcla: { 0: 10, 1: 40, 2: 40, 3: 10 },
  m2: [35, 130],
  etapas: ["preventa", "en_obra", "a_estrenar", "sd"],
  sinFecha: true,
  total: 80,
  portal: null,
}

const VENTANAS = [6, 12, 18, 24]

export function AtlasDemo() {
  const { datos, fallo } = useCarga<Atlas>("/demos/atlas.json")
  const vias = useJson<Via[]>("/demos/vias.json")
  const [caso, setCaso] = useState<Caso>(CASO_INICIAL)
  const [ficha, setFicha] = useState(false)
  const [loteId, setLoteId] = useState<string | null>(null)
  const botonFicha = useRef<HTMLButtonElement>(null)
  const indice = useMemo(() => (datos ? indexar(datos) : null), [datos])
  const res = useMemo(() => (datos && indice ? resumen(datos, indice, caso) : null), [datos, indice, caso])

  if (!datos || !indice || !res) return <Cargando fallo={fallo} />
  const cambiar = (parcial: Partial<Caso>) => setCaso((c) => ({ ...c, ...parcial }))
  const corredor = indice.corredores.get(caso.corredor)!
  const corte = fechaTexto(datos.fecha_datos)
  // Tocar un corredor en el mapa abre su primer lote de ejemplo y lleva el foco al panel.
  const abrirLote = (id: string) => {
    const lote = lotesDelCorredor(datos, id)[0]
    if (!lote) return
    setLoteId(lote.id)
    requestAnimationFrame(() => {
      const titulo = document.getElementById("atlas-lote")
      const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      titulo?.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" })
      titulo?.focus({ preventScroll: true })
    })
  }

  return (
    <div className="space-y-6">
      {datos.ejemplo && (
        <p role="note" className="rounded-xl border-2 border-ambar bg-ambar/10 px-4 py-3 text-sm font-medium text-papel">
          Datos de ejemplo: la versión con datos reales se publica cuando los portales confirmen el uso.
          <span className="mt-1 block text-xs font-normal text-niebla">
            Los proyectos, los precios y los polígonos de esta página son inventados para mostrar cómo funciona.
          </span>
        </p>
      )}
      <p className="rounded-lg border border-linea bg-panel px-3 py-2 text-xs text-niebla">
        <span className="mr-1 font-medium text-papel">Sobre los datos:</span>
        {datos.aviso} Corte: {corte} (historial desde {fechaTexto(datos.primera_fecha)}). Tipo de cambio: Bs{" "}
        {datos.tc.valor.toLocaleString("es-BO")} por dólar ({datos.tc.fuente}, {fechaTexto(datos.tc.fecha)}).
        {fuentesTexto(datos) && <span className="mt-1 block" data-testid="atlas-fuentes">{fuentesTexto(datos)}</span>}
      </p>

      {/* El caso: una fila de controles para todo lo que sigue. */}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-2xl border border-linea bg-panel p-4">
        <Selector
          etiqueta="Corredor"
          opciones={datos.corredores.map((c) => ({ valor: c.id, nombre: c.nombre }))}
          valor={caso.corredor}
          alCambiar={(valor) => cambiar({ corredor: valor })}
        />
        <fieldset className="flex items-center gap-2">
          <legend className="sr-only">Entrega propia</legend>
          <span className="text-xs text-niebla" aria-hidden>
            Entrega propia
          </span>
          <label className="sr-only" htmlFor="atlas-mes">
            Mes de la entrega propia
          </label>
          <select
            id="atlas-mes"
            value={mesDe(caso.entrega).mes}
            onChange={(e) => cambiar({ entrega: indiceMes(mesDe(caso.entrega).anio, Number(e.target.value)) })}
            className={CAMPO}
          >
            {NOMBRE_MES.map((nombre, i) => (
              <option key={nombre} value={i + 1}>
                {nombre}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="atlas-anio">
            Año de la entrega propia
          </label>
          <select
            id="atlas-anio"
            value={mesDe(caso.entrega).anio}
            onChange={(e) => cambiar({ entrega: indiceMes(Number(e.target.value), mesDe(caso.entrega).mes) })}
            className={CAMPO}
          >
            {[2027, 2028, 2029, 2030, 2031].map((anio) => (
              <option key={anio} value={anio}>
                {anio}
              </option>
            ))}
          </select>
        </fieldset>
        <Selector
          etiqueta="Ventana"
          opciones={VENTANAS.map((v) => ({ valor: v, nombre: `± ${v} meses` }))}
          valor={caso.ventana}
          alCambiar={(valor) => cambiar({ ventana: valor })}
        />
      </div>

      <MercadoYTiempo datos={datos} vias={vias} caso={caso} competidores={res.competidores.length} onCorredor={abrirLote} />

      <Mezcla datos={datos} caso={caso} cambiar={cambiar} res={res} corte={corte} onFicha={() => setFicha(true)} botonFicha={botonFicha} />

      <DosCorredores datos={datos} caso={caso} />

      <AtlasLote datos={datos} loteId={loteId} setLoteId={setLoteId} />

      <Cambios datos={datos} />

      {ficha && (
        <AtlasFicha
          datos={datos}
          caso={caso}
          res={res}
          corredor={corredor}
          onCerrar={() => {
            setFicha(false)
            botonFicha.current?.focus()
          }}
        />
      )}
    </div>
  )
}

/** Leyenda común del mapa y de la línea de tiempo. */
function LeyendaEtapas() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-niebla">
      {(["preventa", "en_obra", "a_estrenar", "usado"] as EtapaClave[]).map((e) => (
        <Clave key={e} forma="punto" color={COLOR_ETAPA[e]}>
          {NOMBRE_ETAPA[e]}
        </Clave>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <i className="inline-block size-2.5 rounded-full border-[1.5px] border-niebla" aria-hidden /> Etapa sin dato
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="inline-block size-3 rounded-full border-2 border-white bg-niebla/40" aria-hidden /> Entrega en tu ventana
      </span>
      <span>Tamaño del punto: unidades disponibles</span>
    </div>
  )
}

function MercadoYTiempo({
  datos,
  vias,
  caso,
  competidores,
  onCorredor,
}: {
  datos: Atlas
  vias: Via[] | null
  caso: Caso
  competidores: number
  onCorredor: (corredor: string) => void
}) {
  const corredor = datos.corredores.find((c) => c.id === caso.corredor)!
  const delCorredor = datos.proyectos.filter((p) => p.corredor === caso.corredor)
  const conFecha = delCorredor.filter((p) => p.entrega).length
  const portalesProyecto = useMemo(() => {
    const porProyecto = new Map<string, UnidadAtlas[]>()
    for (const u of datos.unidades) if (u.p) porProyecto.set(u.p, [...(porProyecto.get(u.p) ?? []), u])
    return new Map([...porProyecto].map(([id, unidades]) => [id, portalesDe(unidades).map(portalTexto).join(" · ")]))
  }, [datos])
  const orden = useMemo(
    () =>
      [...datos.proyectos].sort(
        (a, b) =>
          (a.corredor ?? "").localeCompare(b.corredor ?? "") ||
          (rangoEntrega(a.entrega)?.[0] ?? 1e9) - (rangoEntrega(b.entrega)?.[0] ?? 1e9) ||
          a.id.localeCompare(b.id)
      ),
    [datos]
  )
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-2xl md:text-3xl">El mercado y las entregas</p>
        <p className="text-sm text-niebla" aria-live="polite">
          En {corredor.nombre}, {competidores} de {conFecha} proyectos con fecha anunciada entregan entre{" "}
          {mesTexto(caso.entrega - caso.ventana)} y {mesTexto(caso.entrega + caso.ventana)}; {delCorredor.length - conFecha} no
          anuncian fecha.
        </p>
      </div>
      <LeyendaEtapas />
      <div className="grid gap-4 lg:grid-cols-[1.05fr_1fr]">
        <div className="relative overflow-hidden rounded-2xl border border-linea bg-panel">
          <AtlasMap datos={datos} vias={vias} caso={caso} onCorredor={onCorredor} className="h-[380px] lg:h-[460px]" />
          <p className="pointer-events-none absolute top-2 left-2 max-w-[calc(100%-1rem)] rounded-lg bg-tinta/80 px-2.5 py-1 text-xs text-niebla">
            Cada punto, en el centro de su hexágono de ~0,1 km², no en la dirección exacta
          </p>
          {(datos.lotes_ejemplo?.length ?? 0) > 0 && (
            <p className="pointer-events-none absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-lg bg-tinta/80 px-2.5 py-1 text-xs text-niebla">
              Toca un corredor para abrir un lote de ejemplo
            </p>
          )}
        </div>
        <div className="min-w-0 rounded-2xl border border-linea bg-panel p-4">
          <p className="text-xs font-medium tracking-wide text-ambar uppercase">Entrega anunciada · {corredor.nombre}</p>
          <p className="mt-1 mb-3 text-xs text-niebla">
            La barra va desde que se vio el primer aviso hasta la entrega que anuncia. La banda es tu ventana.
          </p>
          <LineaTiempo datos={datos} caso={caso} />
        </div>
      </div>
      <TablaDatos>
        <table className="w-full min-w-[800px] text-left">
          <caption className="sr-only">Proyectos de los tres corredores, con su etapa, su entrega anunciada y sus portales</caption>
          <thead className="text-niebla">
            <tr>
              <th className="py-1 pr-2 font-normal">Proyecto</th>
              <th className="px-2 py-1 font-normal">Corredor</th>
              <th className="px-2 py-1 font-normal">Etapa</th>
              <th className="px-2 py-1 font-normal">Entrega anunciada</th>
              <th className="px-2 py-1 font-normal">En tu ventana</th>
              <th className="px-2 py-1 text-right font-normal">Disponibles</th>
              <th className="px-2 py-1 text-right font-normal">Anunciadas</th>
              <th className="px-2 py-1 text-right font-normal">USD/m² pedido, mediana</th>
              <th className="py-1 pl-2 font-normal">Portales</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {orden.map((p) => {
              const v = p.corredor === caso.corredor ? enVentana(p, caso) : undefined
              return (
                <tr key={p.id} className="border-t border-linea">
                  <td className="py-1 pr-2">{nombreProyecto(p)}</td>
                  <td className="px-2 py-1">{datos.corredores.find((c) => c.id === p.corredor)?.nombre ?? "—"}</td>
                  <td className="px-2 py-1">{NOMBRE_ETAPA[etapaDe(p.etapa)]}</td>
                  <td className="px-2 py-1">{entregaTexto(p.entrega)}</td>
                  <td className="px-2 py-1">{v === undefined ? "—" : v === null ? "sin fecha" : v ? "sí" : "no"}</td>
                  <td className="px-2 py-1 text-right">{p.unidades_disponibles}</td>
                  <td className="px-2 py-1 text-right">{p.unidades_anunciadas}</td>
                  <td className="px-2 py-1 text-right">{p.usd_m2_mediana === null ? "muestra insuficiente" : num(p.usd_m2_mediana)}</td>
                  <td className="py-1 pl-2">{portalesProyecto.get(p.id) || "sin dato"}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </TablaDatos>
      <CoberturaMercado datos={datos} />
    </div>
  )
}

function Deslizador({
  id,
  etiqueta,
  valor,
  min,
  max,
  paso,
  sufijo,
  alCambiar,
}: {
  id: string
  etiqueta: string
  valor: number
  min: number
  max: number
  paso: number
  sufijo: string
  alCambiar: (valor: number) => void
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <label htmlFor={id}>{etiqueta}</label>
        <span className="font-mono text-xs text-niebla tabular-nums">{sufijo}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={paso}
        value={valor}
        onChange={(e) => alCambiar(Number(e.target.value))}
        className={cn("mt-1 w-full", FOCO)}
      />
    </div>
  )
}

function Mezcla({
  datos,
  caso,
  cambiar,
  res,
  corte,
  onFicha,
  botonFicha,
}: {
  datos: Atlas
  caso: Caso
  cambiar: (parcial: Partial<Caso>) => void
  res: ReturnType<typeof resumen>
  corte: string
  onFicha: () => void
  botonFicha: React.RefObject<HTMLButtonElement | null>
}) {
  const propios = reparto(caso)
  const suma = TIPOLOGIAS.reduce<number>((s, t) => s + caso.mezcla[t], 0)
  const conFecha = datos.proyectos.filter((p) => p.corredor === caso.corredor && p.entrega).length
  const sinEtapa = res.unidades.filter((u) => u.e === null).length
  const portales = portalesDe(datos.unidades)
  const partesPortal = porPortal(res.unidades)
  return (
    <div className="space-y-3">
      <p className="font-display text-2xl md:text-3xl">Tu mezcla y sus comparables</p>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4 rounded-2xl border border-linea bg-panel p-4">
          <p className="text-xs text-niebla">
            Caso ilustrativo: un proyecto propio de {caso.total} departamentos. Mueve la mezcla y el rango de superficies.
          </p>
          {TIPOLOGIAS.map((t) => (
            <Deslizador
              key={t}
              id={`atlas-mezcla-${t}`}
              etiqueta={NOMBRE_TIPO[t]}
              valor={caso.mezcla[t]}
              min={0}
              max={100}
              paso={5}
              sufijo={`${caso.mezcla[t]} % · ${propios[t]} deptos`}
              alCambiar={(v) => cambiar({ mezcla: { ...caso.mezcla, [t]: v } as Record<Tipologia, number> })}
            />
          ))}
          <p className={cn("text-xs", suma === 100 ? "text-niebla" : "text-ambar")}>
            {suma === 0
              ? "Suma 0 %: elige al menos una tipología."
              : suma === 100
                ? "Suma 100 %."
                : `Suma ${suma} %: los ${caso.total} departamentos se reparten en proporción.`}
          </p>
          <div className="space-y-3 border-t border-linea pt-3">
            <Deslizador
              id="atlas-m2-min"
              etiqueta="Superficie mínima"
              valor={caso.m2[0]}
              min={20}
              max={240}
              paso={5}
              sufijo={`${caso.m2[0]} m²`}
              alCambiar={(v) => cambiar({ m2: [v, Math.max(v, caso.m2[1])] })}
            />
            <Deslizador
              id="atlas-m2-max"
              etiqueta="Superficie máxima"
              valor={caso.m2[1]}
              min={20}
              max={240}
              paso={5}
              sufijo={`${caso.m2[1]} m²`}
              alCambiar={(v) => cambiar({ m2: [Math.min(v, caso.m2[0]), v] })}
            />
          </div>
          <div className="space-y-2 border-t border-linea pt-3">
            <div role="group" aria-label="Etapas que cuentan como comparables" className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-niebla">Etapas</span>
              {ETAPAS.map((e) => {
                const activa = caso.etapas.includes(e)
                return (
                  <button
                    key={e}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => cambiar({ etapas: activa ? caso.etapas.filter((x) => x !== e) : [...caso.etapas, e] })}
                    className={cn("rounded-lg border border-linea px-2.5 py-1 text-xs hover:border-niebla aria-pressed:border-ambar aria-pressed:text-ambar", FOCO)}
                  >
                    {NOMBRE_ETAPA[e]}
                  </button>
                )
              })}
            </div>
            <label className="flex items-start gap-2 text-xs text-niebla">
              <input
                type="checkbox"
                checked={caso.sinFecha}
                onChange={(e) => cambiar({ sinFecha: e.target.checked })}
                className={cn("mt-0.5 accent-[#f2b544]", FOCO)}
              />
              Contar también los proyectos sin fecha anunciada y los avisos sin proyecto
            </label>
            {portales.length >= 2 && (
              <div role="group" aria-label="Portal de los comparables" className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs text-niebla">Portal</span>
                {[null, ...portales].map((f) => {
                  const activo = (caso.portal ?? null) === f
                  return (
                    <button
                      key={f ?? "todos"}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => cambiar({ portal: f })}
                      className={cn("rounded-lg border border-linea px-2.5 py-1 text-xs hover:border-niebla aria-pressed:border-ambar aria-pressed:text-ambar", FOCO)}
                    >
                      {f ? portalTexto(f) : "Todos"}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-3" aria-live="polite" data-testid="atlas-comparables">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Cifra
              valor={num(res.competidores.length)}
              texto={`proyectos entregan en tu ventana, de ${conFecha} con fecha anunciada en el corredor`}
            />
            <Cifra
              valor={num(res.unidades.length)}
              texto={`departamentos comparables disponibles (vistos el ${corte}), en ${res.proyectos.length} proyectos${res.sinProyecto ? ` y ${res.sinProyecto} sin proyecto` : ""}`}
              tono="turquesa"
            />
            <Cifra valor={num(res.anunciadas)} texto="unidades anunciadas por esos proyectos, en todas sus tipologías" />
            <Cifra
              valor={res.um2.q ? usd(res.um2.q.p50) : "Muestra insuficiente"}
              texto={
                res.um2.q
                  ? `USD/m² pedido, mediana; p10–p90: ${rangoTexto(res.um2, num)}; n = ${num(res.um2.n)}`
                  : `USD/m² pedido: n = ${res.um2.n}, hacen falta 5`
              }
              tono="ambar"
            />
          </div>
          <div className="min-w-0 rounded-2xl border border-linea bg-panel p-4">
            <p className="text-xs font-medium tracking-wide text-ambar uppercase">Comparables por tipología</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-left align-bottom text-xs text-niebla">
                    <th className="py-1 font-normal">Tipología</th>
                    <th className="px-2 py-1 text-right font-normal">Tus deptos</th>
                    <th className="px-2 py-1 text-right font-normal">n</th>
                    <th className="px-2 py-1 text-right font-normal">USD/m² mediana</th>
                    <th className="px-2 py-1 text-right font-normal">p10–p90</th>
                    <th className="px-2 py-1 text-right font-normal">Precio total mediana</th>
                    <th className="py-1 pl-2 text-right font-normal">p10–p90</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {res.porTipo.length === 0 && (
                    <tr className="border-t border-linea">
                      <td colSpan={7} className="py-2 text-niebla">
                        Elige al menos una tipología.
                      </td>
                    </tr>
                  )}
                  {res.porTipo.map((f) => (
                    <tr key={f.tipo} className="border-t border-linea">
                      <td className="py-1.5">{NOMBRE_TIPO[f.tipo]}</td>
                      <td className="px-2 py-1.5 text-right">{propios[f.tipo as Tipologia]}</td>
                      <td className="px-2 py-1.5 text-right">{f.n}</td>
                      {f.um2.q && f.usd.q ? (
                        <>
                          <td className="px-2 py-1.5 text-right">{num(f.um2.q.p50)}</td>
                          <td className="px-2 py-1.5 text-right text-niebla">{rangoTexto(f.um2, num)}</td>
                          <td className="px-2 py-1.5 text-right">{usdTotal(f.usd.q.p50)}</td>
                          <td className="py-1.5 pl-2 text-right text-niebla">{rangoTexto(f.usd, (v) => usdTotal(v).replace("USD ", ""))}</td>
                        </>
                      ) : (
                        <td colSpan={4} className="py-1.5 pl-2 text-right text-niebla">
                          muestra insuficiente
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-3 space-y-1 text-xs text-niebla">
              <li>
                <span className="text-papel">Ventas confirmadas: sin evidencia.</span> La salida de un aviso no se cuenta como
                venta.
              </li>
              <li>
                {res.deSinFecha} de {res.unidades.length} comparables son de proyectos sin fecha anunciada o sin proyecto
                {caso.sinFecha ? "" : " (excluidos con la casilla apagada)"}; {sinEtapa} no dicen su etapa.
              </li>
              <li data-testid="atlas-por-portal">
                Por portal:{" "}
                {partesPortal.length === 0 ? "sin comparables" : partesPortal.map((p) => `${p.nombre} ${num(p.n)}`).join(" · ")}
                {caso.portal ? ` (solo los de ${portalTexto(caso.portal)})` : ""}
                {portales.length === 0 && datos.ejemplo ? "; en el ejemplo las unidades son inventadas y no llevan portal" : ""}. Una
                unidad publicada en los dos portales se cuenta una vez.
              </li>
              <li>Precio pedido, no de cierre. Corte: {corte}. Con n menor que 5 no se muestra la cifra.</li>
            </ul>
            <UnidadesComparables datos={datos} unidades={res.unidades} />
          </div>
          <button
            ref={botonFicha}
            type="button"
            onClick={onFicha}
            className={cn("inline-flex h-11 items-center rounded-lg bg-ambar px-5 text-sm font-medium text-tinta hover:opacity-90", FOCO)}
          >
            Ficha para comité
          </button>
        </div>
      </div>
    </div>
  )
}

/** Los comparables uno por uno, con su portal en texto: «C21», «RE/MAX» o «sin dato». */
function UnidadesComparables({ datos, unidades }: { datos: Atlas; unidades: UnidadAtlas[] }) {
  const nombres = useMemo(() => new Map(datos.proyectos.map((p) => [p.id, nombreProyecto(p)])), [datos])
  const orden = useMemo(
    () => [...unidades].sort((a, b) => (a.um2 ?? Infinity) - (b.um2 ?? Infinity) || a.usd - b.usd),
    [unidades]
  )
  if (!unidades.length) return null
  return (
    <details className="mt-3 text-xs" data-testid="atlas-unidades">
      <summary className="cursor-pointer text-niebla hover:text-papel">
        Ver los {num(unidades.length)} comparables uno por uno, con su portal
      </summary>
      <div className="mt-2 max-h-[420px] overflow-auto">
        <table className="w-full min-w-[680px] text-left">
          <caption className="sr-only">Departamentos comparables, de menor a mayor USD por m² pedido, con el portal de cada aviso</caption>
          <thead className="sticky top-0 bg-panel text-niebla">
            <tr>
              <th className="py-1 pr-2 font-normal">Proyecto</th>
              <th className="px-2 py-1 font-normal">Tipología</th>
              <th className="px-2 py-1 text-right font-normal">m²</th>
              <th className="px-2 py-1 text-right font-normal">Precio pedido</th>
              <th className="px-2 py-1 text-right font-normal">USD/m²</th>
              <th className="px-2 py-1 font-normal">Etapa</th>
              <th className="px-2 py-1 font-normal">Publicado</th>
              <th className="py-1 pl-2 font-normal">Portal</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {orden.map((u, i) => (
              <tr key={i} className="border-t border-linea">
                <td className="py-1 pr-2">{u.p ? (nombres.get(u.p) ?? u.p) : "Sin proyecto"}</td>
                <td className="px-2 py-1">{u.d === null ? "Sin dato" : NOMBRE_TIPO[Math.min(u.d, 4)]}</td>
                <td className="px-2 py-1 text-right">{num(u.m2)}</td>
                <td className="px-2 py-1 text-right">{usd(u.usd)}</td>
                <td className="px-2 py-1 text-right">{u.um2 === null ? "—" : num(u.um2)}</td>
                <td className="px-2 py-1">{NOMBRE_ETAPA[etapaDe(u.e)]}</td>
                <td className="px-2 py-1">{u.fa ? fechaTexto(u.fa) : "—"}</td>
                <td className="py-1 pl-2">
                  <span className="rounded border border-linea px-1 font-mono" data-portal={u.f ?? "sd"}>
                    {portalTexto(u.f)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

/** Dos corredores con el mismo segmento: tipologías de la mezcla y rango de m², todas las etapas y entregas. */
function DosCorredores({ datos, caso }: { datos: Atlas; caso: Caso }) {
  const ids = datos.corredores.map((c) => c.id)
  const [par, setPar] = useState<[string, string]>([ids[0], ids[1] ?? ids[0]])
  const segmentos = par.map((id) => segmento(datos, caso, id))
  const dominio = (clave: "um2" | "usd"): [number, number] => {
    const valores = segmentos.flatMap((s) => s.porTipo.flatMap((f) => (f[clave].q ? [f[clave].q!.p10, f[clave].q!.p90] : [])))
    if (!valores.length) return [0, 1]
    const ticks = marcas(Math.min(...valores), Math.max(...valores), 4)
    return [ticks[0], ticks[ticks.length - 1]]
  }
  const dominioUm2 = dominio("um2")
  const dominioUsd = dominio("usd")
  return (
    <div className="space-y-3">
      <p className="font-display text-2xl md:text-3xl">Dos corredores lado a lado</p>
      <p className="max-w-3xl text-sm text-niebla">
        El mismo segmento en los dos: {segmentoTexto(caso)}, en todas las etapas y entregas. Las escalas son las mismas a los
        dos lados.
      </p>
      <div className="flex flex-wrap gap-4">
        {(["A", "B"] as const).map((lado, i) => (
          <label key={lado} className="flex items-center gap-2 text-xs text-niebla">
            Corredor {lado}
            <select
              value={par[i]}
              onChange={(e) => setPar((p) => (i === 0 ? [e.target.value, p[1]] : [p[0], e.target.value]))}
              className={CAMPO}
            >
              {datos.corredores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2" aria-live="polite">
        {segmentos.map((s, i) => (
          <PanelCorredor key={`${i}-${s.corredor}`} datos={datos} s={s} dominioUm2={dominioUm2} dominioUsd={dominioUsd} />
        ))}
      </div>
      <TablaDatos>
        <table className="w-full min-w-[620px] text-left">
          <thead className="text-niebla">
            <tr>
              <th className="py-1 pr-2 font-normal">Corredor</th>
              <th className="px-2 py-1 font-normal">Tipología</th>
              <th className="px-2 py-1 text-right font-normal">n</th>
              <th className="px-2 py-1 text-right font-normal">USD/m² mediana (p10–p90)</th>
              <th className="py-1 pl-2 text-right font-normal">Precio total mediana (p10–p90)</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {segmentos.flatMap((s, i) =>
              s.porTipo.map((f) => (
                <tr key={`${i}-${s.corredor}-${f.tipo}`} className="border-t border-linea">
                  <td className="py-1 pr-2">{datos.corredores.find((c) => c.id === s.corredor)?.nombre}</td>
                  <td className="px-2 py-1">{NOMBRE_TIPO[f.tipo]}</td>
                  <td className="px-2 py-1 text-right">{f.n}</td>
                  <td className="px-2 py-1 text-right">
                    {f.um2.q ? `${num(f.um2.q.p50)} (${rangoTexto(f.um2, num)})` : "muestra insuficiente"}
                  </td>
                  <td className="py-1 pl-2 text-right">
                    {f.usd.q ? `${usdTotal(f.usd.q.p50)} (${rangoTexto(f.usd, (v) => usdTotal(v).replace("USD ", ""))})` : "muestra insuficiente"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </TablaDatos>
    </div>
  )
}

const segmentoTexto = (caso: Caso) => {
  const tipos = TIPOLOGIAS.filter((t) => caso.mezcla[t] > 0).map((t) => NOMBRE_TIPO[t].toLowerCase())
  return `${tipos.length ? tipos.join(", ") : "ninguna tipología"} de ${caso.m2[0]} a ${caso.m2[1]} m²`
}

function PanelCorredor({
  datos,
  s,
  dominioUm2,
  dominioUsd,
}: {
  datos: Atlas
  s: Segmento
  dominioUm2: [number, number]
  dominioUsd: [number, number]
}) {
  const c = datos.corredores.find((x) => x.id === s.corredor)!
  return (
    <div className="min-w-0 space-y-4 rounded-2xl border border-linea bg-panel p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display text-2xl">{c.nombre}</p>
        <p className="text-xs text-niebla">
          {num(s.n)} departamentos del segmento en {s.proyectos} proyectos
          {c.estado === "borrador" ? " · polígono en borrador" : ""}
        </p>
      </div>
      <div>
        <p className="mb-1 text-xs text-niebla">USD/m² pedido · punto: mediana; línea: p10 a p90</p>
        <RangoPorTipo
          filas={s.porTipo.map((f) => ({ clave: String(f.tipo), etiqueta: NOMBRE_TIPO[f.tipo], est: f.um2 }))}
          dominio={dominioUm2}
          formato={num}
          etiquetaEje={`USD por m² en ${c.nombre}`}
          testId={`atlas-um2-${s.corredor}`}
        />
      </div>
      <div>
        <p className="mb-1 text-xs text-niebla">Precio total pedido, en miles de USD</p>
        <RangoPorTipo
          filas={s.porTipo.map((f) => ({ clave: String(f.tipo), etiqueta: NOMBRE_TIPO[f.tipo], est: f.usd }))}
          dominio={dominioUsd}
          formato={(v) => num(v / 1000)}
          etiquetaEje={`Precio total en ${c.nombre}`}
        />
      </div>
      <div>
        <p className="mb-1.5 text-xs text-niebla">
          Mezcla por dormitorios de toda la oferta del rango de m² (n = {num(s.nRango)})
        </p>
        <BarraPartes
          etiqueta={`Mezcla por dormitorios en ${c.nombre}`}
          partes={s.mezcla.map((m) => ({
            clave: m.clave,
            nombre: m.clave === "sd" ? "Sin dato" : NOMBRE_TIPO[Number(m.clave)],
            n: m.n,
            color: COLOR_DORMITORIOS[m.clave],
          }))}
        />
      </div>
      <div>
        <p className="mb-1.5 text-xs text-niebla">Oferta del segmento por etapa (n = {num(s.n)})</p>
        <BarraPartes
          etiqueta={`Oferta por etapa en ${c.nombre}`}
          partes={s.etapa.map((e) => ({ clave: e.clave, nombre: NOMBRE_ETAPA[e.clave], n: e.n, color: COLOR_ETAPA[e.clave] }))}
        />
      </div>
      {s.oferta && s.oferta.um2_p50 !== null && (
        <p className="border-t border-linea pt-3 text-xs text-niebla">
          Todo el corredor en {s.oferta.mes}: {num(s.oferta.n)} avisos de departamentos, USD/m² mediana{" "}
          {num(s.oferta.um2_p50)} (p10–p90: {num(s.oferta.um2_p10 ?? 0)}–{num(s.oferta.um2_p90 ?? 0)}).
        </p>
      )}
    </div>
  )
}

function Cambios({ datos }: { datos: Atlas }) {
  const porId = new Map(datos.proyectos.map((p) => [p.id, p]))
  return (
    <div className="space-y-3">
      <p className="font-display text-2xl md:text-3xl">Cambios recientes por corredor</p>
      <p className="text-sm text-niebla">
        Últimos 60 días. «Deja de verse» quiere decir que el aviso no apareció en 3 corridas completas seguidas, no que se
        vendió.
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {datos.corredores.map((c) => {
          const lista = datos.cambios.filter((x) => x.c === c.id).slice(0, 6)
          return (
            <div key={c.id} className="min-w-0 rounded-2xl border border-linea bg-panel p-4">
              <p className="font-medium">{c.nombre}</p>
              {lista.length === 0 ? (
                <p className="mt-2 text-sm text-niebla">Sin cambios en el período.</p>
              ) : (
                <ul className="mt-2 space-y-3 text-sm">
                  {lista.map((x, i) => {
                    const p = x.p ? porId.get(x.p) : undefined
                    return (
                      <li key={`${x.fecha}-${i}`} className="border-t border-linea pt-2 first:border-t-0 first:pt-0">
                        <p className="text-xs text-niebla">
                          <span className="font-mono tabular-nums">{fechaTexto(x.fecha)}</span> · {NOMBRE_CAMBIO[x.tipo]}
                        </p>
                        <p className="mt-0.5">{p ? nombreProyecto(p) : "Sin proyecto asignado"}</p>
                        <p className="text-xs text-niebla">{x.detalle}</p>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
