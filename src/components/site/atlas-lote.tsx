"use client"

import { useMemo, useState } from "react"

import { COLOR } from "@/components/site/graficas"
import { Cifra } from "@/components/site/ui"
import type { Atlas } from "@/lib/site/atlas"
import {
  type Capacidad,
  type ConfiguracionLote,
  type LoteDatos,
  type LoteEjemplo,
  type Norma,
  type ReglaNormativa,
  type TipologiaLote,
  type ZonaNormativa,
  capacidad,
  comandoLote,
  normaDesdeZona,
  profundidad,
} from "@/lib/site/atlas-lote"
import { num } from "@/lib/site/format"
import { cn } from "@/lib/utils"

import { HojaImprimible } from "./atlas-ficha"

const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-ambar"
const CAMPO = cn("w-full rounded-lg border border-linea bg-panel-2 px-2 py-1.5 text-sm text-papel tabular-nums", FOCO)

const usd = (v: number) => `USD ${num(Math.round(v))}`
const usdM = (v: number) => (Math.abs(v) >= 1e6 ? `USD ${(v / 1e6).toLocaleString("es-BO", { maximumFractionDigits: 2 })} M` : `USD ${num(Math.round(v / 1000))} mil`)
const pct = (v: number, decimales = 0) => `${(v * 100).toLocaleString("es-BO", { maximumFractionDigits: decimales })} %`
const m2 = (v: number) => `${num(Math.round(v))} m²`
const DORM: Record<number, string> = { 0: "Monoamb.", 1: "1 dorm.", 2: "2 dorm.", 3: "3 dorm.", 4: "4 dorm." }
const LIMITE: Record<Capacidad["limitado_por"], string> = {
  indice: "llega al índice de aprovechamiento",
  retiros: "los retiros cortan la torre antes del índice",
  niveles_max: "se cortó en el tope de niveles del cálculo",
}
const FUENTE_PRECIO: Record<string, string> = {
  tipologia: "mediana del corredor para esa tipología",
  corredor: "mediana del corredor entero (n < 5 en la tipología)",
  manual: "precio dado a mano",
  sin_dato: "sin dato",
}
/** Para los lotes de ejemplo, el corredor se toca en el mapa: el JSON no trae coordenadas de los lotes. */
export const lotesDelCorredor = (datos: Atlas, corredor: string) => (datos.lotes_ejemplo ?? []).filter((l) => l.corredor === corredor)

/** Valor de una regla, en texto: número con su unidad, sí o no, o el texto de la norma. */
function valorRegla(r: ReglaNormativa) {
  if (r.valor === null) return "—"
  if (typeof r.valor === "boolean") return r.valor ? "sí" : "no"
  if (typeof r.valor === "number") return `${r.valor.toLocaleString("es-BO")}${r.unidad ? ` ${r.unidad}` : ""}`
  return r.valor
}

const NO_REEMPLAZA = "No reemplaza una consulta al municipio ni un estudio de suelo."
/** El aviso del JSON; si no lo dijera, la página lo agrega igual. */
const avisoLote = (aviso: string) => (aviso.includes(NO_REEMPLAZA) ? aviso : `${NO_REEMPLAZA} ${aviso}`)

const mismaMezcla = (a: TipologiaLote[], b: TipologiaLote[]) =>
  a.length === b.length && a.every((t, i) => t.d === b[i].d && t.m2 === b[i].m2 && Math.abs(t.p - b[i].p) < 1e-9)

/**
 * El panel de lote: elegir uno de los lotes hipotéticos del JSON (en la lista o tocando su corredor
 * en el mapa), ver la normativa de su zona, recalcular la capacidad en vivo y comparar las
 * configuraciones. El precio máximo es solo el precalculado del JSON.
 */
export function AtlasLote({
  datos,
  loteId,
  setLoteId,
}: {
  datos: Atlas
  loteId: string | null
  setLoteId: (id: string | null) => void
}) {
  const lotes = datos.lotes_ejemplo ?? []
  const lote = lotes.find((l) => l.id === loteId) ?? null
  if (!lotes.length || !datos.normativa?.length || !datos.lote_supuestos) {
    return (
      <p className="rounded-lg border border-linea bg-panel px-3 py-2 text-sm text-niebla">
        Este JSON no trae la normativa ni los lotes de ejemplo: el panel de lote no se puede mostrar.
      </p>
    )
  }
  return (
    <div className="space-y-3">
      <h2 id="atlas-lote" tabIndex={-1} className="scroll-mt-20 font-display text-2xl outline-none md:text-3xl">
        Evaluar un lote (piloto)
      </h2>
      <p className="max-w-3xl text-sm text-niebla">
        Cuánto se puede construir en un lote con la normativa de su zona y cuánto se podría pagar por él. Elige uno de los
        lotes hipotéticos en la lista o toca su corredor en el mapa.
      </p>
      <p role="note" className="rounded-xl border-2 border-coral/70 bg-coral/10 px-4 py-3 text-sm text-papel">
        <span className="font-medium">{avisoLote(datos.lote_supuestos.aviso)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="atlas-lote-elegir" className="text-sm">
          Lote de ejemplo
        </label>
        <select
          id="atlas-lote-elegir"
          value={loteId ?? ""}
          onChange={(e) => setLoteId(e.target.value || null)}
          className={cn("max-w-full rounded-lg border border-linea bg-panel-2 px-2 py-1.5 text-sm text-papel", FOCO)}
        >
          <option value="">— sin elegir —</option>
          {lotes.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nombre} · {datos.corredores.find((c) => c.id === l.corredor)?.nombre ?? l.corredor}
            </option>
          ))}
        </select>
      </div>
      {lote ? (
        <PanelLote key={lote.id} datos={datos} ejemplo={lote} />
      ) : (
        <p className="rounded-2xl border border-dashed border-linea p-6 text-sm text-niebla">
          Sin lote elegido. Hay {lotes.length} lotes hipotéticos en {new Set(lotes.map((l) => l.zona)).size} zonas con la normativa
          cargada.
        </p>
      )}
    </div>
  )
}

function PanelLote({ datos, ejemplo }: { datos: Atlas; ejemplo: LoteEjemplo }) {
  const zona = datos.normativa!.find((z) => z.zona === ejemplo.zona) ?? null
  const norma = zona ? normaDesdeZona(zona) : null
  const original = ejemplo.lote
  const [superficie, setSuperficie] = useState(original.superficie)
  const [frente, setFrente] = useState(original.frente)
  const [esquina, setEsquina] = useState(original.esquina)
  const [aislada, setAislada] = useState(false)
  const inicial = Math.max(
    0,
    ejemplo.configuraciones.findIndex((c) => c.nombre.startsWith("Mixta"))
  )
  const [elegida, setElegida] = useState(inicial)
  const [mezclas, setMezclas] = useState<TipologiaLote[][]>(() => ejemplo.configuraciones.map((c) => c.mezcla.map((t) => ({ ...t }))))
  const [hoja, setHoja] = useState(false)

  const dimensionesIguales = superficie === original.superficie && frente === original.frente
  const loteActual: LoteDatos = { superficie, frente, fondo: dimensionesIguales ? original.fondo : null, esquina }
  const loteCambiado = !dimensionesIguales || esquina !== original.esquina || aislada
  const valido = superficie > 0 && frente > 0 && profundidad(loteActual) > 0 && mezclas[elegida].some((t) => t.p > 0 && t.m2 > 0)
  const cambiada = (i: number) => loteCambiado || !mismaMezcla(mezclas[i], ejemplo.configuraciones[i].mezcla)

  const caps = useMemo(
    () =>
      norma && valido
        ? ejemplo.configuraciones.map((c, i) => {
            const mezcla = mezclas[i].filter((t) => t.p > 0 && t.m2 > 0)
            return mezcla.length ? capacidad(loteActual, norma, mezcla, { ...c.supuestos, torre_aislada: aislada }, zona) : null
          })
        : null,
    [norma, valido, superficie, frente, esquina, aislada, mezclas, ejemplo, zona]
  )
  const cap = caps?.[elegida] ?? null
  const config = ejemplo.configuraciones[elegida]
  const restablecer = () => {
    setSuperficie(original.superficie)
    setFrente(original.frente)
    setEsquina(original.esquina)
    setAislada(false)
    setMezclas(ejemplo.configuraciones.map((c) => c.mezcla.map((t) => ({ ...t }))))
  }
  const cambiarTipologia = (j: number, parcial: Partial<TipologiaLote>) =>
    setMezclas((todas) => todas.map((m, i) => (i === elegida ? m.map((t, k) => (k === j ? { ...t, ...parcial } : t)) : m)))

  if (!zona || !norma) {
    return <p className="text-sm text-niebla">La zona {ejemplo.zona} no trae todas las reglas numéricas: no se puede calcular.</p>
  }
  const corredor = datos.corredores.find((c) => c.id === ejemplo.corredor)

  return (
    <div data-testid="atlas-lote-panel" className="space-y-4">
      <div className="rounded-2xl border border-linea bg-panel p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-display text-2xl">{ejemplo.nombre}</p>
          <p className="text-xs text-niebla">
            {ejemplo.hipotetico ? "Hipotético: no es un aviso ni un terreno real" : "Lote"} · {corredor?.nombre ?? ejemplo.corredor}
          </p>
        </div>
        <p className="mt-1 text-sm">
          Zona {zona.codigo}: {zona.nombre}.
        </p>
        <p className="mt-1 text-xs text-niebla">
          {zona.ubicacion} {zona.aplicacion}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4 rounded-2xl border border-linea bg-panel p-4">
          <p className="text-xs font-medium tracking-wide text-ambar uppercase">El lote</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              Superficie (m²)
              <input
                type="number"
                min={50}
                step={10}
                value={superficie}
                onChange={(e) => setSuperficie(Number(e.target.value))}
                className={cn(CAMPO, "mt-1")}
              />
            </label>
            <label className="text-sm">
              Frente (m)
              <input
                type="number"
                min={5}
                step={1}
                value={frente}
                onChange={(e) => setFrente(Number(e.target.value))}
                className={cn(CAMPO, "mt-1")}
              />
            </label>
          </div>
          <p className="text-xs text-niebla">
            Fondo: {valido ? `${num(Math.round(profundidad(loteActual) * 10) / 10)} m` : "—"}
            {dimensionesIguales ? "" : " (superficie / frente)"}
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={esquina} onChange={(e) => setEsquina(e.target.checked)} className={cn("accent-[#f2b544]", FOCO)} />
            Lote en esquina
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={aislada} onChange={(e) => setAislada(e.target.checked)} className={cn("mt-1 accent-[#f2b544]", FOCO)} />
            <span>
              Torre aislada, sin basamento
              <span className="block text-xs text-niebla">
                El índice sube de {num(norma.ia)} a {num(norma.ia_torre)}, pero el edificio no se apoya en los vecinos y el retiro
                frontal queda para accesos y jardines.
              </span>
            </span>
          </label>
          <div className="space-y-2 border-t border-linea pt-3">
            <label htmlFor="atlas-lote-config" className="block text-sm">
              Configuración
            </label>
            <select
              id="atlas-lote-config"
              value={elegida}
              onChange={(e) => setElegida(Number(e.target.value))}
              className={cn(CAMPO, "font-sans")}
            >
              {ejemplo.configuraciones.map((c, i) => (
                <option key={c.nombre} value={i}>
                  {c.nombre}
                </option>
              ))}
            </select>
            <table className="w-full text-sm">
              <caption className="pb-1 text-left text-xs text-niebla">Mezcla de la configuración</caption>
              <thead>
                <tr className="text-left text-xs text-niebla">
                  <th className="py-1 font-normal">Tipo</th>
                  <th className="py-1 font-normal">m²</th>
                  <th className="py-1 font-normal">% unidades</th>
                </tr>
              </thead>
              <tbody>
                {mezclas[elegida].map((t, j) => (
                  <tr key={`${t.d}-${j}`}>
                    <td className="py-1 pr-2 whitespace-nowrap">{DORM[t.d] ?? `${t.d} dorm.`}</td>
                    <td className="py-1 pr-2">
                      <input
                        type="number"
                        aria-label={`m² de ${DORM[t.d] ?? t.d}`}
                        min={20}
                        step={5}
                        value={t.m2}
                        onChange={(e) => cambiarTipologia(j, { m2: Number(e.target.value) })}
                        className={CAMPO}
                      />
                    </td>
                    <td className="py-1">
                      <input
                        type="number"
                        aria-label={`Porcentaje de unidades de ${DORM[t.d] ?? t.d}`}
                        min={0}
                        max={100}
                        step={5}
                        value={Math.round(t.p * 1000) / 10}
                        onChange={(e) => cambiarTipologia(j, { p: Number(e.target.value) / 100 })}
                        className={CAMPO}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-niebla">Los porcentajes se reparten en proporción si no suman 100.</p>
          </div>
          <button
            type="button"
            onClick={restablecer}
            disabled={!loteCambiado && mezclas.every((m, i) => mismaMezcla(m, ejemplo.configuraciones[i].mezcla))}
            className={cn("rounded-lg border border-linea px-3 py-1.5 text-xs hover:border-niebla disabled:opacity-40", FOCO)}
          >
            Volver al lote de ejemplo
          </button>
        </div>

        <div className="min-w-0 space-y-4" aria-live="polite" data-testid="atlas-lote-capacidad">
          {!cap ? (
            <p role="alert" className="rounded-2xl border border-coral/60 bg-panel p-4 text-sm">
              Revisa los datos: la superficie, el frente y el fondo tienen que ser positivos y la mezcla necesita al menos una tipología.
            </p>
          ) : (
            <>
              <p className="text-xs text-niebla">
                Capacidad recalculada en tu navegador con las fórmulas del repo (§22 de su método) · {config.nombre}
                {cambiada(elegida) ? " · con tus cambios" : " · el lote de ejemplo, sin cambios"}
              </p>
              <ResumenCapacidad cap={cap} />
              <div className="grid gap-4 xl:grid-cols-[1fr_260px]">
                <Avisos cap={cap} />
                <Corte cap={cap} norma={norma} />
              </div>
            </>
          )}
        </div>
      </div>

      {caps && <Configuraciones ejemplo={ejemplo} caps={caps} cambiada={cambiada} elegida={elegida} />}
      <PrecioMaximo config={config} cambiada={cambiada(elegida)} comando={comandoLote(ejemplo.zona, loteActual, mezclas[elegida], aislada)} />
      <Normativa zona={zona} />
      <Supuestos datos={datos} />
      <button
        type="button"
        onClick={() => setHoja(true)}
        disabled={!caps}
        className={cn("inline-flex h-11 items-center rounded-lg bg-ambar px-5 text-sm font-medium text-tinta hover:opacity-90 disabled:opacity-40", FOCO)}
      >
        Hoja del lote para imprimir
      </button>
      {hoja && caps && (
        <HojaLote
          datos={datos}
          ejemplo={ejemplo}
          zona={zona}
          lote={loteActual}
          caps={caps}
          cambiada={cambiada}
          elegida={elegida}
          comando={comandoLote(ejemplo.zona, loteActual, mezclas[elegida], aislada)}
          onCerrar={() => setHoja(false)}
        />
      )}
    </div>
  )
}

function ResumenCapacidad({ cap }: { cap: Capacidad }) {
  const huella = cap.plantas[0]?.m2 ?? 0
  const total = cap.unidades.reduce((s, u) => s + u.n, 0)
  const basamento = cap.plantas.filter((p) => p.parte === "basamento").length
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Cifra valor={m2(huella)} texto={`huella (planta baja), ${pct(huella / cap.lote.superficie)} del lote`} />
      <Cifra
        valor={m2(cap.m2_computables)}
        texto={`computables, de ${m2(cap.m2_computables_norma)} que permite el índice: ${LIMITE[cap.limitado_por]}`}
        tono="ambar"
      />
      <Cifra valor={m2(cap.m2_construidos)} texto={`construidos, con ${cap.estacionamientos.total} estacionamientos (${m2(cap.m2_estacionamiento)})`} />
      <Cifra valor={m2(cap.m2_vendibles_usados)} texto={`vendibles en departamentos, de ${m2(cap.m2_vendibles)} posibles`} tono="turquesa" />
      <Cifra
        valor={`${cap.plantas.length} pisos`}
        texto={`${basamento} de basamento y ${cap.plantas.length - basamento} de torre; ${num(Math.round(cap.plantas.length * cap.norma.altura_piso))} m de altura`}
      />
      <Cifra valor={`${total} deptos`} texto={cap.unidades.map((u) => `${u.n} de ${DORM[u.d] ?? u.d} (${num(u.m2)} m²)`).join(" · ")} />
      <Cifra
        valor={`${cap.estacionamientos.total} plazas`}
        texto={`${cap.estacionamientos.base} de la norma por tipología y ${cap.estacionamientos.visitas} de visitas`}
      />
      <Cifra
        valor={pct(cap.m2_construidos > 0 ? cap.m2_vendibles_usados / cap.m2_construidos : 0)}
        texto={`eficiencia: vendibles / construidos${cap.area_uso_colectivo_m2 > 0 ? `; ${m2(cap.area_uso_colectivo_m2)} de uso colectivo` : ""}`}
      />
    </div>
  )
}

function Avisos({ cap }: { cap: Capacidad }) {
  return (
    <div className="rounded-2xl border border-linea bg-panel p-4">
      <p className="text-xs font-medium tracking-wide text-ambar uppercase">Avisos del cálculo</p>
      {cap.avisos.length ? (
        <ul className="mt-2 space-y-1.5 text-sm">
          {cap.avisos.map((a) => (
            <li key={a} className="flex gap-2">
              <span aria-hidden className="text-ambar">
                ▲
              </span>
              <span>
                <span className="sr-only">Aviso: </span>
                {a}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-niebla">Sin avisos: el lote llega al índice y cumple los mínimos verificados.</p>
      )}
      <p className="mt-3 text-xs text-niebla">
        Volumen simplificado: {cap.supuestos.torre_aislada ? "torre sin basamento," : "basamento con retiro frontal y apoyo parcial a las colindancias, y torre"} con retiros que crecen por
        nivel. No es un anteproyecto.
      </p>
    </div>
  )
}

/**
 * El edificio en corte: una barra por piso, de ancho proporcional a su planta sobre la superficie del
 * lote (la línea de abajo). Basamento y torre en dos tonos, con leyenda; la tabla tiene los números.
 */
function Corte({ cap, norma }: { cap: Capacidad; norma: Norma }) {
  const maximo = Math.max(cap.lote.superficie, ...cap.plantas.map((p) => p.m2))
  const alto = cap.plantas.length > 30 ? 4 : 6
  return (
    <figure className="rounded-2xl border border-linea bg-panel p-4">
      <figcaption className="text-xs text-niebla">
        Pisos en corte: ancho = planta de cada piso; la línea de abajo, el lote. Altura de piso {num(norma.altura_piso)} m.
      </figcaption>
      <div
        role="img"
        aria-label={`${cap.plantas.length} pisos: planta baja de ${m2(cap.plantas[0]?.m2 ?? 0)} y último piso de ${m2(cap.plantas.at(-1)?.m2 ?? 0)}`}
        className="mt-3 flex flex-col-reverse items-center gap-[2px]"
      >
        <div className="h-[2px] w-full rounded-full bg-niebla" />
        {cap.plantas.map((p) => (
          <div
            key={p.n}
            title={`Piso ${p.n} (${p.parte}): ${m2(p.m2)}; computa ${m2(p.computable)}`}
            className="rounded-[2px]"
            style={{ width: `${(p.m2 / maximo) * 100}%`, height: alto, background: p.parte === "basamento" ? "#00a888" : "#338ced" }}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-niebla">
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-3 rounded-sm bg-[#00a888]" aria-hidden /> Basamento
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-3 rounded-sm bg-[#338ced]" aria-hidden /> Torre
        </span>
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-niebla hover:text-papel">Ver los pisos en una tabla</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead className="text-niebla">
            <tr>
              <th className="text-left font-normal">Piso</th>
              <th className="text-left font-normal">Parte</th>
              <th className="text-right font-normal">Planta</th>
              <th className="text-right font-normal">Computa</th>
            </tr>
          </thead>
          <tbody>
            {cap.plantas.map((p) => (
              <tr key={p.n} className="border-t border-linea">
                <td>{p.n}</td>
                <td>{p.parte}</td>
                <td className="text-right">{num(p.m2)}</td>
                <td className="text-right">{num(p.computable)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

function Configuraciones({
  ejemplo,
  caps,
  cambiada,
  elegida,
}: {
  ejemplo: LoteEjemplo
  caps: (Capacidad | null)[]
  cambiada: (i: number) => boolean
  elegida: number
}) {
  const filas: [string, (c: Capacidad, config: ConfiguracionLote, i: number) => string][] = [
    ["Mezcla", (c) => c.unidades.map((u) => `${DORM[u.d] ?? u.d} ${num(u.m2)} m²`).join(" · ")],
    ["Pisos", (c) => String(c.plantas.length)],
    ["Computables", (c) => m2(c.m2_computables)],
    ["Construidos", (c) => m2(c.m2_construidos)],
    ["Vendibles usados", (c) => m2(c.m2_vendibles_usados)],
    ["Departamentos", (c) => String(c.unidades.reduce((s, u) => s + u.n, 0))],
    ["Estacionamientos", (c) => String(c.estacionamientos.total)],
    [
      "Precio máximo del lote",
      (_, config, i) =>
        cambiada(i) ? "recalcular con atlas lote" : config.precio_maximo === null ? "sin precio del corredor" : usd(config.precio_maximo),
    ],
    [
      "Incidencia del lote",
      (_, config, i) => (cambiada(i) || config.incidencia === null ? "—" : pct(config.incidencia, 1)),
    ],
  ]
  return (
    <div className="min-w-0 rounded-2xl border border-linea bg-panel p-4" data-testid="atlas-lote-configuraciones">
      <p className="text-xs font-medium tracking-wide text-ambar uppercase">Las configuraciones lado a lado</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead>
            <tr className="text-left align-bottom text-xs text-niebla">
              <th className="py-1 font-normal" />
              {ejemplo.configuraciones.map((c, i) => (
                <th key={c.nombre} className={cn("px-2 py-1 text-right font-normal", i === elegida && "text-papel")}>
                  {c.nombre}
                  {cambiada(i) ? " *" : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {filas.map(([nombre, valor]) => (
              <tr key={nombre} className="border-t border-linea">
                <td className="py-1.5 pr-2 text-niebla">{nombre}</td>
                {ejemplo.configuraciones.map((config, i) => {
                  const c = caps[i]
                  return (
                    <td key={config.nombre} className="px-2 py-1.5 text-right">
                      {c ? valor(c, config, i) : "—"}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-niebla">
        La capacidad se recalcula con el lote de arriba. El precio máximo es el que trae el JSON para el lote de ejemplo; con
        un asterisco, la configuración cambió y hay que recalcularlo con <code className="font-mono">atlas lote</code>.
      </p>
    </div>
  )
}

/** Precio máximo y sensibilidad: solo los valores precalculados del JSON para el lote sin cambios. */
function PrecioMaximo({ config, cambiada, comando }: { config: ConfiguracionLote; cambiada: boolean; comando: string }) {
  if (cambiada) {
    return (
      <div className="rounded-2xl border border-linea bg-panel p-4" data-testid="atlas-lote-precio">
        <p className="text-xs font-medium tracking-wide text-ambar uppercase">Precio máximo · {config.nombre}</p>
        <p className="mt-2 text-sm">
          Cambiaste el lote, el tipo de edificio o la mezcla: el precio máximo se recalcula con <code className="font-mono">atlas lote</code>. Aquí no se
          estima.
        </p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-tinta px-3 py-2 font-mono text-xs text-papel">{comando}</pre>
      </div>
    )
  }
  if (config.precio_maximo === null) {
    return (
      <div className="rounded-2xl border border-linea bg-panel p-4" data-testid="atlas-lote-precio">
        <p className="text-xs font-medium tracking-wide text-ambar uppercase">Precio máximo · {config.nombre}</p>
        <p className="mt-2 text-sm text-niebla">Sin precio de venta del corredor para alguna tipología (n &lt; 5): no hay precio máximo.</p>
      </div>
    )
  }
  const base = config.precio_maximo
  const escenarios = [{ clave: "base", nombre: "Caso base", precio_maximo: base, delta: 0, delta_pct: 0 }, ...config.sensibilidad]
  const maximo = Math.max(...escenarios.map((e) => e.precio_maximo), 1)
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]" data-testid="atlas-lote-precio">
      <div className="rounded-2xl border border-linea bg-panel p-4">
        <p className="text-xs font-medium tracking-wide text-ambar uppercase">Precio máximo del lote · {config.nombre}</p>
        <p className="mt-2 font-mono text-3xl text-ambar">{usd(base)}</p>
        <p className="text-sm text-niebla">
          {config.precio_maximo_m2_lote !== null ? `${usd(config.precio_maximo_m2_lote)} por m² de lote · ` : ""}
          {config.incidencia !== null ? `${pct(config.incidencia, 1)} de las ventas` : ""}
        </p>
        <p className="mt-2 text-xs text-niebla">
          Precalculado con <code className="font-mono">atlas lote</code> (método residual de factibilidad-inmobiliaria: el VAN del
          capital propio en cero a la tasa exigida). Ventas {config.ventas_usd !== null ? usdM(config.ventas_usd) : "—"} a{" "}
          {config.precio_m2 !== null ? usd(config.precio_m2) : "—"} por m² vendible en promedio; absorción{" "}
          {config.absorcion !== null ? num(Math.round(config.absorcion * 10) / 10) : "—"} unidades por mes.
        </p>
        <table className="mt-3 w-full text-xs tabular-nums">
          <caption className="pb-1 text-left text-niebla">Precio de venta por tipología (pedido, no de cierre)</caption>
          <tbody>
            {config.precios.map((p) => (
              <tr key={p.d} className="border-t border-linea">
                <td className="py-1">{DORM[p.d] ?? p.d}</td>
                <td className="py-1 text-right">{p.um2 === null ? "—" : `${usd(p.um2)}/m²`}</td>
                <td className="py-1 pl-2 text-right text-niebla">{p.n === null ? "" : `n = ${p.n}`}</td>
                <td className="py-1 pl-2 text-niebla">{FUENTE_PRECIO[p.fuente] ?? p.fuente}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-2xl border border-linea bg-panel p-4">
        <p className="text-xs font-medium tracking-wide text-ambar uppercase">Sensibilidad del precio máximo</p>
        <p className="mt-1 text-xs text-niebla">Cuánto se podría pagar si suben los costos, baja el precio de venta o se atrasa la obra.</p>
        <div className="mt-3 space-y-2" role="list">
          {escenarios.map((e) => (
            <div key={e.clave} role="listitem" className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-x-3 text-sm sm:grid-cols-[11rem_1fr]">
              <span className={e.clave === "base" ? "text-papel" : "text-niebla"}>{e.nombre}</span>
              <span className="flex items-center gap-2">
                <span
                  className="block h-3 rounded-r-[4px]"
                  style={{ width: `${(Math.max(0, e.precio_maximo) / maximo) * 70}%`, background: e.clave === "base" ? COLOR.ambar : COLOR.niebla }}
                />
                <span className="font-mono text-xs whitespace-nowrap tabular-nums">
                  {usdM(e.precio_maximo)}
                  {e.clave === "base" ? "" : ` (${e.delta_pct > 0 ? "+" : "−"}${pct(Math.abs(e.delta_pct))})`}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Normativa({ zona }: { zona: ZonaNormativa }) {
  const porVerificar = zona.reglas.filter((r) => r.estado === "por_verificar")
  return (
    <div className="min-w-0 space-y-3 rounded-2xl border border-linea bg-panel p-4" data-testid="atlas-lote-normativa">
      <p className="text-xs font-medium tracking-wide text-ambar uppercase">
        Normativa de la zona {zona.codigo} · {zona.reglas.length} reglas, {porVerificar.length} por verificar
      </p>
      <p className="text-xs text-niebla">{zona.aviso}</p>
      {porVerificar.length > 0 && (
        <ul className="space-y-2" data-testid="atlas-lote-por-verificar">
          {porVerificar.map((r) => (
            <li key={r.clave} className="rounded-lg border border-ambar/70 bg-ambar/10 px-3 py-2 text-sm">
              <p>
                <span className="mr-2 rounded border border-ambar px-1.5 py-0.5 text-[11px] font-medium text-ambar">▲ Por verificar</span>
                <span className="font-medium">{r.nombre}</span>
                <span className="text-niebla"> · {valorRegla(r)}</span>
              </p>
              {r.nota && <p className="mt-1 text-xs text-niebla">{r.nota}</p>}
              {r.cita && <p className="mt-0.5 text-xs text-niebla">{r.cita}</p>}
            </li>
          ))}
        </ul>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer text-niebla hover:text-papel">Ver las {zona.reglas.length} reglas con su cita</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[720px] text-xs">
            <thead className="text-left text-niebla">
              <tr>
                <th className="py-1 pr-2 font-normal">Regla</th>
                <th className="px-2 py-1 font-normal">Valor</th>
                <th className="px-2 py-1 font-normal">Estado</th>
                <th className="py-1 pl-2 font-normal">Cita</th>
              </tr>
            </thead>
            <tbody>
              {zona.reglas.map((r) => (
                <tr key={r.clave} className={cn("border-t border-linea align-top", r.estado === "por_verificar" && "bg-ambar/10")}>
                  <td className="py-1.5 pr-2" title={r.nota ?? undefined}>
                    {r.nombre}
                  </td>
                  <td className="max-w-[16rem] px-2 py-1.5">{valorRegla(r)}</td>
                  <td className="px-2 py-1.5 whitespace-nowrap">
                    {r.estado === "verificado" ? (
                      <span className="text-niebla">✓ Verificado{r.verificado_el ? ` ${r.verificado_el}` : ""}</span>
                    ) : (
                      <span className="font-medium text-ambar">▲ Por verificar</span>
                    )}
                  </td>
                  <td className="py-1.5 pl-2 text-niebla">
                    {r.url && r.cita ? (
                      <a href={r.url} rel="noopener" className="underline underline-offset-2 hover:text-papel">
                        {r.cita}
                      </a>
                    ) : (
                      (r.cita ?? "—")
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

function valorSupuesto(v: number | boolean | string, unidad: string | null) {
  if (typeof v === "boolean") return v ? "sí" : "no"
  if (typeof v === "number") return `${v.toLocaleString("es-BO", { maximumFractionDigits: 6 })}${unidad ? ` ${unidad}` : ""}`
  return v
}

function Supuestos({ datos }: { datos: Atlas }) {
  const s = datos.lote_supuestos!
  const lista = (titulo: string, items: typeof s.capacidad) => (
    <div className="min-w-0">
      <p className="text-xs font-medium text-papel">{titulo}</p>
      <ul className="mt-1 space-y-1.5 text-xs">
        {items.map((x) => (
          <li key={x.clave}>
            <span className="text-papel">{x.nombre}:</span> <span className="font-mono">{valorSupuesto(x.valor, x.unidad)}</span>
            <span className="block text-niebla">{x.fuente}</span>
          </li>
        ))}
      </ul>
    </div>
  )
  return (
    <div className="space-y-3 rounded-2xl border border-linea bg-panel p-4" data-testid="atlas-lote-supuestos">
      <p className="text-xs font-medium tracking-wide text-ambar uppercase">Supuestos</p>
      <div className="grid gap-4 md:grid-cols-2">
        {lista("De la capacidad", s.capacidad)}
        {lista("Del precio máximo", s.precio_maximo)}
      </div>
      <p className="text-xs text-niebla">
        Escenarios de la sensibilidad: {s.escenarios.map((e) => e.nombre.toLowerCase()).join(", ")}. Dependencias fijadas:{" "}
        {s.dependencias.map((d, i) => (
          <span key={d.nombre}>
            {i > 0 ? "; " : ""}
            <a href={`${d.repo}/tree/${d.commit}`} rel="noopener" className="underline underline-offset-2 hover:text-papel">
              {d.nombre}@{d.commit.slice(0, 7)}
            </a>{" "}
            ({d.uso})
          </span>
        ))}
        .
      </p>
    </div>
  )
}

/** La hoja del lote, aparte de la ficha para comité (no entra en la misma hoja A4). */
function HojaLote({
  datos,
  ejemplo,
  zona,
  lote,
  caps,
  cambiada,
  elegida,
  comando,
  onCerrar,
}: {
  datos: Atlas
  ejemplo: LoteEjemplo
  zona: ZonaNormativa
  lote: LoteDatos
  caps: (Capacidad | null)[]
  cambiada: (i: number) => boolean
  elegida: number
  comando: string
  onCerrar: () => void
}) {
  const s = datos.lote_supuestos!
  const esAislada = caps[elegida]?.supuestos.torre_aislada ?? false
  const config = ejemplo.configuraciones[elegida]
  const porVerificar = zona.reglas.filter((r) => r.estado === "por_verificar")
  const clavesPrecio = ["costo_obra_m2", "absorcion_fraccion_mes", "meses_obra", "tasa_exigida", "sobrecosto_atraso_mes"]
  const reglasUsadas = [
    esAislada ? "indice_aprovechamiento_torre_aislada" : "indice_aprovechamiento",
    "retiro_frontal_obligatorio",
    "linea_maxima_construccion",
    "niveles_basamento",
    "retiro_primera_categoria",
    "incremento_torre_primera",
    "estacionamiento_mayor_80",
    "estacionamiento_menor_80",
  ]
  const th = "py-0.5 text-right font-normal"
  return (
    <HojaImprimible
      testId="atlas-hoja-lote"
      titulo={ejemplo.nombre}
      subtitulo={`Atlas del Suelo · zona ${zona.codigo} · corte ${datos.fecha_datos}`}
      onCerrar={onCerrar}
    >
      <p className="mt-1.5 border border-[#b0402f] bg-[#fdecea] px-2 py-1 font-medium">
        {avisoLote(s.aviso)}
        {datos.ejemplo ? " En esta página, además, los precios de venta son de ejemplo, inventados." : ""}
      </p>
      <section className="mt-2">
        <h3 className="font-semibold tracking-wide text-[#555] uppercase">El lote y la zona</h3>
        <p className="mt-0.5">
          {num(lote.superficie)} m², frente {num(lote.frente)} m, fondo {num(Math.round(profundidad(lote) * 10) / 10)} m,{" "}
          {lote.esquina ? "en esquina" : "medianero"}{esAislada ? ", con torre aislada" : ""}. Zona {zona.codigo}: {zona.nombre}. {cambiada(elegida) ? "Con cambios sobre el lote de ejemplo." : ""}
        </p>
      </section>
      <section className="mt-2">
        <h3 className="font-semibold tracking-wide text-[#555] uppercase">Capacidad y precio máximo por configuración</h3>
        <table className="atlas-fija mt-0.5 w-full border-collapse tabular-nums">
          <thead>
            <tr className="border-b border-[#999] text-[#555]">
              <th className="w-[22%] py-0.5 text-left font-normal" />
              {ejemplo.configuraciones.map((c) => (
                <th key={c.nombre} className={th}>
                  {c.nombre}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Pisos (basamento + torre)", (c: Capacidad) => `${c.plantas.length} (${c.plantas.filter((p) => p.parte === "basamento").length} + ${c.plantas.filter((p) => p.parte === "torre").length})`],
                ["Huella", (c: Capacidad) => m2(c.plantas[0]?.m2 ?? 0)],
                ["Computables (índice)", (c: Capacidad) => `${m2(c.m2_computables)} de ${m2(c.m2_computables_norma)}`],
                ["Construidos", (c: Capacidad) => m2(c.m2_construidos)],
                ["Vendibles usados", (c: Capacidad) => m2(c.m2_vendibles_usados)],
                ["Departamentos", (c: Capacidad) => c.unidades.map((u) => `${u.n} × ${DORM[u.d] ?? u.d}`).join(", ")],
                ["Estacionamientos", (c: Capacidad) => `${c.estacionamientos.total} (${c.estacionamientos.visitas} de visitas)`],
              ] as [string, (c: Capacidad) => string][]
            ).map(([nombre, f]) => (
              <tr key={nombre} className="border-b border-[#ddd]">
                <td className="py-0.5">{nombre}</td>
                {caps.map((c, i) => (
                  <td key={i} className="py-0.5 text-right">
                    {c ? f(c) : "—"}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-b border-[#ddd]">
              <td className="py-0.5 font-medium">Precio máximo del lote</td>
              {ejemplo.configuraciones.map((c, i) => (
                <td key={c.nombre} className="py-0.5 text-right font-medium">
                  {cambiada(i) ? "recalcular con atlas lote" : c.precio_maximo === null ? "sin precio" : usd(c.precio_maximo)}
                </td>
              ))}
            </tr>
            <tr className="border-b border-[#ddd]">
              <td className="py-0.5">Incidencia sobre las ventas</td>
              {ejemplo.configuraciones.map((c, i) => (
                <td key={c.nombre} className="py-0.5 text-right">
                  {cambiada(i) || c.incidencia === null ? "—" : pct(c.incidencia, 1)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <p className="mt-0.5 text-[9.5px] text-[#555]">
          Capacidad recalculada con las fórmulas del §22 del método del repo; precio máximo precalculado con atlas lote (método residual de
          factibilidad-inmobiliaria), solo para el lote de ejemplo sin cambios.
        </p>
      </section>
      <section className="mt-2">
        <h3 className="font-semibold tracking-wide text-[#555] uppercase">Sensibilidad · {config.nombre}</h3>
        {cambiada(elegida) || config.precio_maximo === null ? (
          <p className="mt-0.5">
            {cambiada(elegida) ? `Recalcular con: ${comando}` : "Sin precio de venta del corredor: no hay sensibilidad."}
          </p>
        ) : (
          <table className="mt-0.5 w-full border-collapse tabular-nums">
            <tbody>
              {config.sensibilidad.map((e) => (
                <tr key={e.clave} className="border-b border-[#ddd]">
                  <td className="py-0.5">{e.nombre}</td>
                  <td className="py-0.5 text-right">{usd(e.precio_maximo)}</td>
                  <td className="py-0.5 text-right">
                    {e.delta < 0 ? "−" : "+"}
                    {usd(Math.abs(e.delta))} ({e.delta_pct < 0 ? "−" : "+"}
                    {pct(Math.abs(e.delta_pct), 1)})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <section>
          <h3 className="font-semibold tracking-wide text-[#555] uppercase">Normas usadas</h3>
          <ul className="mt-0.5 space-y-0.5">
            {reglasUsadas.map((clave) => {
              const r = zona.reglas.find((x) => x.clave === clave)
              return r ? (
                <li key={clave}>
                  {r.nombre}: {valorRegla(r)} <span className="text-[#555]">({r.cita?.split(";")[0]})</span>
                </li>
              ) : null
            })}
          </ul>
        </section>
        <section>
          <h3 className="font-semibold tracking-wide text-[#555] uppercase">Por verificar</h3>
          <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
            {porVerificar.map((r) => (
              <li key={r.clave}>
                {r.nombre}
                {r.valor !== null ? `: ${valorRegla(r)}` : ""}
              </li>
            ))}
          </ul>
          <h3 className="mt-1.5 font-semibold tracking-wide text-[#555] uppercase">Supuestos</h3>
          <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
            {[...s.capacidad.slice(0, 3), ...s.precio_maximo.filter((x) => clavesPrecio.includes(x.clave))].map((x) => (
              <li key={x.clave}>
                {x.nombre}: {valorSupuesto(x.valor, x.unidad)} <span className="text-[#555]">({x.fuente.split(";")[0].split(" (")[0]})</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <footer className="mt-2 border-t border-[#999] pt-1 text-[9px] text-[#555]">
        Normativa: Código de Urbanismo y Obras de Santa Cruz (GAMSCZ) con la Ley 1933/2026, con la cita de cada regla en la página. Dependencias:{" "}
        {s.dependencias.map((d) => `${d.nombre}@${d.commit.slice(0, 7)}`).join(", ")}. Atlas del Suelo · github.com/nicolas-miranda-b/atlas-del-suelo
      </footer>
    </HojaImprimible>
  )
}
