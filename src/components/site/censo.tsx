"use client"

import { cellToLatLng } from "h3-js"
import dynamic from "next/dynamic"
import { useMemo, useState } from "react"

import { Cargando, Cifra, NotaDatos } from "@/components/site/ui"
import { AZULES, type CapaCenso, type Escala, MAS, MEDIO, MENOS, type RGB, SIN_DATO, escalaDe } from "@/lib/site/censo-escala"
import { decimales, num } from "@/lib/site/format"
import type { Censo, HexCenso, Via } from "@/lib/site/types"
import { useCarga, useJson } from "@/lib/site/use-json"
import { cn } from "@/lib/utils"

const CensoMap = dynamic(() => import("./censo-map").then((m) => m.CensoMap), { ssr: false })

const CAPAS: { id: CapaCenso; nombre: string; ayuda: string }[] = [
  { id: "dens", nombre: "Densidad", ayuda: "Habitantes por km² en cada hexágono." },
  {
    id: "nse",
    nombre: "Nivel socioeconómico",
    ayuda: "Quintil de un índice de cinco indicadores del censo. El 1 es la quinta parte de la gente que vive en los hexágonos de índice más bajo.",
  },
  {
    id: "dif",
    nombre: "Regla − censo",
    ayuda: "Cuánta gente pone de más o de menos la mejor regla de reparto sin censo, hexágono por hexágono.",
  },
  { id: "int", nombre: "Internet", ayuda: "Hogares con internet, en porcentaje." },
  {
    id: "auto",
    nombre: "Automedicación",
    ayuda: "Personas que, cuando se enferman, se automedican o van a la farmacia sin receta, en porcentaje.",
  },
]

const FUENTE: Record<HexCenso["f"], string> = {
  h: "Con su propia ficha del INE.",
  g: "Estimado: el INE no publica este hexágono solo, y su parte sale de la ficha de un grupo de hexágonos vecinos.",
  s: "Sin dato: el INE no lo publica, ni solo ni agrupado.",
}

/** Superficie aproximada de un hexágono de cada resolución H3, para decirlo en palabras. */
const TAMANO: Record<number, string> = { 8: "0,7 km²", 7: "5 km²", 6: "36 km²" }

const RUMBOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"]

const css = ([r, g, b]: RGB) => `rgb(${r} ${g} ${b})`
/** 27 %: un porcentaje sin decimales a partir de una fracción. */
const pct = (fraccion: number) => `${num(fraccion * 100)} %`
/** 62 %: un porcentaje que ya viene en puntos; raya si falta. */
const puntos = (valor: number | null) => (valor === null ? "—" : `${num(valor)} %`)
const conSigno = (valor: number) => `${valor < 0 ? "− " : "+ "}${num(Math.abs(valor))}`

/** "Sureste, a 8,2 km del centro": dónde queda un hexágono. `centro` viene como [lat, lon]. */
function zona(hexagono: string, centro: [number, number]) {
  const [lat, lon] = cellToLatLng(hexagono)
  const norte = (lat - centro[0]) * 110.57
  const este = (lon - centro[1]) * 111.32 * Math.cos((centro[0] * Math.PI) / 180)
  const distancia = Math.hypot(norte, este)
  if (distancia < 1) return "En el centro"
  const rumbo = RUMBOS[Math.round(((Math.atan2(este, norte) * 180) / Math.PI + 360) / 45) % 8]
  return `${rumbo[0].toUpperCase()}${rumbo.slice(1)}, a ${decimales(distancia, 1)} km del centro`
}

export function CensoDemo() {
  const { datos, fallo } = useCarga<Censo>("/demos/censo.json")
  const vias = useJson<Via[]>("/demos/vias.json")
  const [capa, setCapa] = useState<CapaCenso>("dens")
  const [elegido, setElegido] = useState<HexCenso | null>(null)
  const [sobre, setSobre] = useState<HexCenso | null>(null)
  const escala = useMemo(() => (datos ? escalaDe(datos.hexagonos, capa) : null), [datos, capa])

  if (!datos || !escala) return <Cargando fallo={fallo} />
  const { resumen } = datos
  const activa = CAPAS.find((c) => c.id === capa)!
  const visto = sobre ?? elegido
  const base = resumen.linea_base
  const mejor = base.reglas.find((r) => r.clave === base.mejor_regla && r.resolucion === datos.resolucion)!
  const nombreMejor = datos.reglas.find((r) => r.clave === base.mejor_regla)?.nombre.toLowerCase() ?? base.mejor_regla
  const total = resumen.hexagonos.hexagono + resumen.hexagonos.grupo_r7 + resumen.hexagonos.sin_dato
  const municipios = Object.keys(resumen.municipios).length

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Cifra valor={num(resumen.poblacion_oficial)} texto={`personas en los ${municipios} municipios del área metropolitana`} />
        <Cifra valor={num(total)} texto={`hexágonos de 0,7 km²; ${num(resumen.hexagonos.hexagono)} con su propia ficha del INE`} />
        <Cifra
          valor={`${decimales((resumen.poblacion_tabla / resumen.poblacion_oficial) * 100, 2)} %`}
          texto="de esa gente está en la tabla; el resto no se publica a esta escala"
          tono="turquesa"
        />
        <Cifra
          valor={pct(mejor.mal_ubicada)}
          texto="de la gente queda en el hexágono equivocado con la mejor regla sin censo"
          tono="coral"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="relative overflow-hidden rounded-2xl border border-linea bg-panel">
          <CensoMap
            datos={datos}
            vias={vias}
            capa={capa}
            seleccion={elegido?.h3 ?? null}
            onSeleccion={setElegido}
            onSobre={setSobre}
            className="h-[62svh] min-h-[420px]"
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap gap-1.5">
            {CAPAS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCapa(c.id)}
                aria-pressed={c.id === capa}
                className={cn(
                  "pointer-events-auto rounded-full border px-3 py-1 text-xs transition-colors",
                  c.id === capa ? "border-ambar bg-ambar text-tinta" : "border-linea bg-tinta/80 text-niebla hover:text-papel"
                )}
              >
                {c.nombre}
              </button>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 text-xs text-niebla">
            <Leyenda capa={capa} escala={escala} />
            <span className="flex items-center gap-x-3 rounded-lg bg-tinta/80 px-2.5 py-1.5">
              <span className="flex items-center gap-1.5">
                <i className="size-2.5 rounded-full border border-tinta bg-white" /> Plaza 24 de Septiembre
              </span>
              <span className="hidden sm:inline">Arrastra para mover · rueda para acercar</span>
            </span>
          </div>
        </div>

        <aside className="rounded-2xl border border-linea bg-panel p-4">
          <p className="text-xs text-niebla">{activa.ayuda}</p>
          <ElegirHexagono datos={datos} elegido={elegido} onElegir={setElegido} />
          {visto ? (
            <div aria-live="polite" className="mt-3 space-y-3">
              <div>
                <p className="font-display text-2xl">{zona(visto.h3, datos.centro)}</p>
                <p className="text-xs text-niebla">{FUENTE[visto.f]}</p>
              </div>
              {visto.f !== "s" && (
                <dl className="space-y-2 text-sm">
                  <Fila nombre="Personas" valor={visto.pob === null ? "—" : num(visto.pob)} fuerte />
                  <Fila nombre="Habitantes por km²" valor={visto.dens === null ? "—" : num(visto.dens)} />
                  <Fila nombre="Nivel socioeconómico" valor={visto.nse === null ? "—" : `${num(visto.nse)} de 5`} fuerte />
                  <div className="my-2 border-t border-linea" />
                  <Fila nombre="Con educación superior" valor={puntos(visto.sup)} />
                  <Fila nombre="Con caja o seguro privado" valor={puntos(visto.seg)} />
                  <Fila nombre="Hogares con internet" valor={puntos(visto.int)} />
                  <Fila nombre="Se automedica" valor={puntos(visto.auto)} />
                  {visto.est !== null && visto.pob !== null && (
                    <>
                      <div className="my-2 border-t border-linea" />
                      <Fila nombre="La mejor regla pondría" valor={num(visto.est)} />
                      <Fila nombre="Diferencia con el censo" valor={conSigno(visto.est - visto.pob)} />
                    </>
                  )}
                </dl>
              )}
            </div>
          ) : (
            <p className="mt-3 text-sm">
              <span className="font-display text-2xl">Toca un hexágono</span>
              <br />
              <span className="text-niebla">
                o elígelo de la lista, y mira cuánta gente vive ahí, su nivel socioeconómico y cuánta habría puesto una
                regla sin el censo.
              </span>
            </p>
          )}
        </aside>
      </div>

      <Reglas datos={datos} />
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Quintiles datos={datos} />
        <CuantoCreerle datos={datos} />
      </div>

      <NotaDatos>
        {datos.aviso} La regla que se compara con el censo es «{nombreMejor}». Los hexágonos estimados, el nivel
        socioeconómico y las reglas de reparto son cálculos propios. Red vial: OpenStreetMap.
      </NotaDatos>
    </div>
  )
}

/** "Sur, a 10,1 km del centro · 11.430 personas": un hexágono en palabras, para elegirlo de una lista. */
const rotulo = (h: HexCenso, centro: [number, number]) => `${zona(h.h3, centro)} · ${num(h.pob ?? 0)} personas`

const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-ambar"

/**
 * Elegir un hexágono sin tocar el mapa: una lista con los que más interesan y dos botones para
 * recorrer todos, del más poblado al menos. Abre la misma ficha que el mapa, con teclado o lector
 * de pantalla.
 */
function ElegirHexagono({
  datos,
  elegido,
  onElegir,
}: {
  datos: Censo
  elegido: HexCenso | null
  onElegir: (hexagono: HexCenso | null) => void
}) {
  // Todos los hexágonos con gente, del más poblado al menos: es el orden en que se recorren.
  const orden = useMemo(
    () => datos.hexagonos.filter((h) => h.pob !== null && h.pob > 0).sort((a, b) => (b.pob ?? 0) - (a.pob ?? 0)),
    [datos]
  )
  const grupos = useMemo(() => {
    const conRegla = orden.filter((h) => h.est !== null)
    const falta = (h: HexCenso) => (h.est ?? 0) - (h.pob ?? 0)
    return [
      { nombre: "Los 20 más poblados", hexagonos: orden.slice(0, 20) },
      { nombre: "Nivel socioeconómico 5, con más gente", hexagonos: orden.filter((h) => h.nse === 5).slice(0, 5) },
      { nombre: "Nivel socioeconómico 1, con más gente", hexagonos: orden.filter((h) => h.nse === 1).slice(0, 5) },
      { nombre: "Donde la regla pone menos gente", hexagonos: [...conRegla].sort((a, b) => falta(a) - falta(b)).slice(0, 5) },
      { nombre: "Donde la regla pone gente de más", hexagonos: [...conRegla].sort((a, b) => falta(b) - falta(a)).slice(0, 5) },
    ]
  }, [orden])
  const porId = useMemo(() => new Map(orden.map((h) => [h.h3, h])), [orden])
  const posicion = elegido ? orden.findIndex((h) => h.h3 === elegido.h3) : -1
  const enLista = Boolean(elegido && grupos.some((g) => g.hexagonos.some((h) => h.h3 === elegido.h3)))
  const mover = (paso: number) => {
    const destino = posicion < 0 ? 0 : (posicion + paso + orden.length) % orden.length
    onElegir(orden[destino] ?? null)
  }

  return (
    <div className="mt-3 space-y-2 border-b border-linea pb-3">
      <label htmlFor="censo-hexagono" className="block text-xs font-medium text-papel">
        Elegir un hexágono de la lista
      </label>
      <select
        id="censo-hexagono"
        value={enLista && elegido ? elegido.h3 : ""}
        onChange={(evento) => onElegir(porId.get(evento.target.value) ?? null)}
        className={cn("w-full rounded-lg border border-linea bg-panel-2 px-2 py-1.5 text-sm text-papel", FOCO)}
      >
        <option value="">— sin elegir —</option>
        {grupos.map((grupo) => (
          <optgroup key={grupo.nombre} label={grupo.nombre}>
            {grupo.hexagonos.map((h) => (
              <option key={`${grupo.nombre}-${h.h3}`} value={h.h3}>
                {rotulo(h, datos.centro)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => mover(-1)}
          className={cn("rounded-full border border-linea px-3 py-1 hover:border-niebla", FOCO)}
        >
          ← Más poblado
        </button>
        <button
          type="button"
          onClick={() => mover(1)}
          className={cn("rounded-full border border-linea px-3 py-1 hover:border-niebla", FOCO)}
        >
          Menos poblado →
        </button>
        <span className="ml-auto text-right text-niebla">
          {posicion >= 0 ? `N.º ${num(posicion + 1)} de ${num(orden.length)}` : `${num(orden.length)} con gente`}
        </span>
      </div>
    </div>
  )
}

/** Qué significa cada color de la capa elegida. */
function Leyenda({ capa, escala }: { capa: CapaCenso; escala: Escala }) {
  const sinDato = (
    <span className="flex items-center gap-1.5">
      <i className="size-2.5 rounded-sm" style={{ background: css(SIN_DATO) }} /> Sin dato
    </span>
  )
  if (capa === "nse") {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-tinta/80 px-2.5 py-1.5">
        <span>Quintil</span>
        {AZULES.map((color, i) => (
          <span key={i} className="flex items-center gap-1">
            <i className="size-2.5 rounded-sm" style={{ background: css(color) }} /> {i + 1}
          </span>
        ))}
        {sinDato}
      </div>
    )
  }
  const divergente = capa === "dif"
  const colores = divergente ? [MENOS, MEDIO, MAS] : AZULES
  // La densidad se pinta con raíz cuadrada: la mitad de la barra es un cuarto del máximo.
  const rotulos = divergente
    ? [`− ${num(escala.max)} o menos`, "igual", `+ ${num(escala.max)} o más`]
    : capa === "dens"
      ? ["0", num(escala.max / 4), `${num(escala.max)} o más hab/km²`]
      : [`${num(escala.min)} %`, "", `${num(escala.max)} %`]
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-1 rounded-lg bg-tinta/80 px-2.5 py-1.5">
      <div className="w-52">
        <div className="h-2 rounded-full" style={{ background: `linear-gradient(to right, ${colores.map(css).join(", ")})` }} />
        <div className="mt-1 flex justify-between gap-2">
          {rotulos.map((rotulo, i) => (
            <span key={i}>{rotulo}</span>
          ))}
        </div>
        {divergente && <p className="mt-0.5">Personas que la regla pone de menos o de más</p>}
      </div>
      {sinDato}
    </div>
  )
}

/** Cuánta gente deja mal ubicada cada regla de reparto, a tres tamaños de hexágono. */
function Reglas({ datos }: { datos: Censo }) {
  const base = datos.resumen.linea_base
  const resoluciones = useMemo(
    () => Array.from(new Set(base.reglas.map((r) => r.resolucion))).sort((a, b) => b - a),
    [base]
  )
  const [resolucion, setResolucion] = useState(datos.resolucion)
  const maximo = Math.max(...base.reglas.map((r) => r.mal_ubicada), 0.01)
  const filas = datos.reglas.flatMap((regla) => {
    const medida = base.reglas.find((r) => r.clave === regla.clave && r.resolucion === resolucion)
    return medida ? [{ ...regla, medida }] : []
  })
  const deLaMejor = (r: number) => base.reglas.find((regla) => regla.clave === base.mejor_regla && regla.resolucion === r)
  const fina = deLaMejor(datos.resolucion)
  const gruesa = deLaMejor(resoluciones[resoluciones.length - 1])

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5">
      <p className="font-display text-2xl">¿Cuánto se equivoca cada regla sin el censo?</p>
      <p className="max-w-3xl text-sm text-niebla">
        El INE publica el total de cada municipio; la población por manzano hay que ir a buscarla. Lo habitual es saltearse
        ese paso y repartir el total con una regla. Aquí se mide qué parte de la gente queda en el hexágono equivocado con
        cada una, y cuántos de los {base.n_mas_poblados} hexágonos más poblados encuentra.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="mr-1 text-niebla">Tamaño del hexágono:</span>
        {resoluciones.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setResolucion(r)}
            aria-pressed={r === resolucion}
            className="rounded-full border border-linea px-3 py-1 font-mono tabular-nums hover:border-niebla aria-pressed:border-papel aria-pressed:bg-papel aria-pressed:text-tinta"
          >
            {TAMANO[r] ?? `resolución ${r}`}
          </button>
        ))}
      </div>
      <div className="mt-4 space-y-3">
        {filas.map((fila) => {
          const esMejor = fila.clave === base.mejor_regla
          return (
            <div key={fila.clave} className="grid items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto]">
              <span className={cn(esMejor ? "text-papel" : "text-niebla")}>
                {fila.nombre}
                {esMejor && <span className="ml-2 text-xs text-ambar">la mejor</span>}
              </span>
              <span className="h-2.5 rounded-full bg-panel-2">
                <span
                  className={cn("block h-full rounded-r-full", esMejor ? "bg-ambar" : "bg-niebla/50")}
                  style={{ width: `${(fila.medida.mal_ubicada / maximo) * 100}%` }}
                />
              </span>
              <span className="font-mono text-xs tabular-nums sm:text-right">
                <span className="text-sm text-papel">{pct(fila.medida.mal_ubicada)}</span>
                <span className="text-niebla">
                  {" "}
                  · acierta {fila.medida.acierto_top} de {base.n_mas_poblados}
                </span>
              </span>
            </div>
          )
        })}
      </div>
      {fina && gruesa && (
        <p className="mt-4 max-w-3xl text-sm">
          Con hexágonos de {TAMANO[fina.resolucion] ?? `resolución ${fina.resolucion}`}, la mejor regla deja al{" "}
          {pct(fina.mal_ubicada)} de la gente en el hexágono equivocado. Con hexágonos de{" "}
          {TAMANO[gruesa.resolucion] ?? `resolución ${gruesa.resolucion}`} baja a {pct(gruesa.mal_ubicada)}: una regla sirve
          para comparar distritos, no para elegir una esquina.
        </p>
      )}
    </div>
  )
}

type Quintil = { nse: number; personas: number; sup: number; seg: number; int: number; auto: number }

/** Los cuatro indicadores por quintil de nivel socioeconómico, ponderados por la población de cada hexágono. */
function porQuintil(hexagonos: HexCenso[]): Quintil[] {
  const claves = ["sup", "seg", "int", "auto"] as const
  return [1, 2, 3, 4, 5].map((nse) => {
    const grupo = hexagonos.filter((h) => h.nse === nse && h.pob)
    const personas = grupo.reduce((suma, h) => suma + (h.pob ?? 0), 0)
    const media = (clave: (typeof claves)[number]) =>
      grupo.reduce((suma, h) => suma + (h[clave] ?? 0) * (h.pob ?? 0), 0) / (personas || 1)
    return { nse, personas, sup: media("sup"), seg: media("seg"), int: media("int"), auto: media("auto") }
  })
}

function Quintiles({ datos }: { datos: Censo }) {
  const filas = useMemo(() => porQuintil(datos.hexagonos), [datos])
  const bajo = filas[0]
  const alto = filas[filas.length - 1]
  return (
    <div className="min-w-0 rounded-2xl border border-linea bg-panel p-5">
      <p className="text-xs font-medium tracking-wide text-ambar uppercase">Quién vive en cada nivel</p>
      <p className="mt-2 text-sm">
        Cada nivel reúne a una quinta parte de la gente. Entre el más bajo y el más alto, la educación superior pasa de{" "}
        {num(bajo.sup)} % a {num(alto.sup)} %, y la automedicación baja de {num(bajo.auto)} % a {num(alto.auto)} %.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[460px] text-sm">
          <thead>
            <tr className="text-left align-bottom text-xs text-niebla">
              <th className="py-1 font-normal">Nivel</th>
              <th className="px-2 py-1 text-right font-normal">Personas</th>
              <th className="px-2 py-1 text-right font-normal">Educación superior</th>
              <th className="px-2 py-1 text-right font-normal">Caja o seguro privado</th>
              <th className="px-2 py-1 text-right font-normal">Internet</th>
              <th className="py-1 pl-2 text-right font-normal">Se automedica</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {filas.map((fila) => (
              <tr key={fila.nse} className="border-t border-linea">
                <td className="py-1.5 font-sans">
                  <i className="mr-2 inline-block size-2.5 rounded-sm align-middle" style={{ background: css(AZULES[fila.nse - 1]) }} />
                  {fila.nse}
                </td>
                <td className="px-2 py-1.5 text-right whitespace-nowrap">{num(fila.personas / 1000)} mil</td>
                <td className="px-2 py-1.5 text-right">{num(fila.sup)} %</td>
                <td className="px-2 py-1.5 text-right">{num(fila.seg)} %</td>
                <td className="px-2 py-1.5 text-right">{num(fila.int)} %</td>
                <td className="py-1.5 pl-2 text-right">{num(fila.auto)} %</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-niebla">
        Promedio de los hexágonos de cada nivel, ponderado por su población. «Se automedica» incluye ir a la farmacia sin
        receta.
      </p>
    </div>
  )
}

/** Qué respalda la tabla: cuánto cubre, si cierra consigo misma y qué tan firme es el índice. */
function CuantoCreerle({ datos }: { datos: Censo }) {
  const r = datos.resumen
  return (
    <div className="min-w-0 rounded-2xl border border-linea bg-panel p-5">
      <p className="text-xs font-medium tracking-wide text-ambar uppercase">Cuánto creerle a la tabla</p>
      <ul className="mt-2 space-y-2 text-sm">
        <li>
          Suma <span className="font-mono">{num(r.poblacion_tabla)}</span> personas de las{" "}
          <span className="font-mono">{num(r.poblacion_oficial)}</span> del total oficial. Las{" "}
          {num(r.poblacion.sin_dato)} que faltan viven en {num(r.hexagonos.sin_dato)} hexágonos que el INE no publica a
          esta escala.
        </li>
        <li>
          En {num(r.coherencia.personas_coinciden)} de los {num(r.coherencia.hexagonos)} hexágonos con ficha propia, las
          personas suman lo mismo contadas por edad, por lugar de nacimiento y por residencia.
        </li>
        <li>
          {num(r.hexagonos.grupo_r7)} hexágonos se estiman a partir de la ficha de un grupo ({num(r.poblacion.grupo_r7)}{" "}
          personas). Nunca se resta lo publicado para deducir un dato que el INE reserva.
        </li>
        <li>
          El nivel socioeconómico combina {r.nse.componentes.length} indicadores (alfa de Cronbach{" "}
          {decimales(r.nse.alfa_cronbach, 2)}). Sacando cualquiera, el orden de los hexágonos casi no cambia (correlación de
          rangos de {decimales(r.nse.estabilidad_min, 2)} o más).
        </li>
      </ul>
    </div>
  )
}

function Fila({ nombre, valor, tono, fuerte }: { nombre: string; valor: string; tono?: string; fuerte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-niebla">{nombre}</dt>
      <dd className={cn("font-mono tabular-nums", fuerte && "text-base", tono)}>{valor}</dd>
    </div>
  )
}
