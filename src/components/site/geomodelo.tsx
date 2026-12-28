"use client"

import { cellToLatLng } from "h3-js"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

import { GeomodeloIncertidumbre, GeomodeloReplicas } from "@/components/site/geomodelo-incertidumbre"
import { Cargando, Cifra, NotaDatos } from "@/components/site/ui"
import { lecturaCenso } from "@/lib/site/cobertura"
import { bs, dec, num } from "@/lib/site/format"
import type { Geomodelo, Hexagono, LineaBase, Sensibilidad, Sitio, Validacion, Verdad, Via } from "@/lib/site/types"
import { useCarga, useJson } from "@/lib/site/use-json"
import { cn } from "@/lib/utils"

import type { Metrica } from "./hex-map"

const HexMap = dynamic(() => import("./hex-map").then((m) => m.HexMap<Hexagono>), { ssr: false })

const METRICAS: { id: Metrica; nombre: string; ayuda: string }[] = [
  {
    id: "margen",
    nombre: "Margen de un local nuevo",
    ayuda: "Venta neta por el margen bruto, menos el alquiler de la zona y los costos fijos, al mes.",
  },
  { id: "neta", nombre: "Venta neta", ayuda: "Lo que vendería, menos lo que le quita a tus tiendas." },
  { id: "dem", nombre: "Demanda", ayuda: "Gasto mensual de la zona en la categoría." },
  { id: "pob", nombre: "Población", ayuda: "Habitantes por hexágono, según el Censo 2024 del INE." },
  { id: "comp", nombre: "Competencia", ayuda: "Locales de la competencia a menos de 1 km." },
]

const RUMBOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"]

/** Bs 3.298.973: el monto exacto, para comparar sitios lado a lado. */
const bsExacto = (valor: number) => `${valor < 0 ? "− " : ""}Bs ${num(Math.abs(valor))}`
const km = (valor: number) => `${dec(valor)} km`
const pct = (fraccion: number) => `${dec(fraccion * 100)} %`

/** "Noreste, a 4,2 km del centro": dónde queda un hexágono, en palabras. */
function zona(hexagono: string, centro: [number, number]) {
  const [lat, lon] = cellToLatLng(hexagono)
  const norte = (lat - centro[1]) * 110.57
  const este = (lon - centro[0]) * 111.32 * Math.cos((centro[1] * Math.PI) / 180)
  const distancia = Math.hypot(norte, este)
  if (distancia < 1) return "En el centro"
  const rumbo = RUMBOS[Math.round(((Math.atan2(este, norte) * 180) / Math.PI + 360) / 45) % 8]
  return `${rumbo[0].toUpperCase()}${rumbo.slice(1)}, a ${distancia.toFixed(1).replace(".", ",")} km del centro`
}

export function GeomodeloDemo() {
  const { datos, fallo } = useCarga<Geomodelo>("/demos/geomodelo.json")
  const vias = useJson<Via[]>("/demos/vias.json")
  const [metrica, setMetrica] = useState<Metrica | null>(null)
  const [elegido, setElegido] = useState<Hexagono | null>(null)

  const porId = useMemo(() => new Map(datos?.hexagonos.map((h) => [h.h, h]) ?? []), [datos])
  const conMargen = Boolean(datos?.comparacion)
  const ranking = useMemo(() => {
    if (!datos) return []
    const ids = datos.comparacion?.ranking ?? datos.mejores
    return ids.map((id) => porId.get(id)).filter((h): h is Hexagono => Boolean(h))
  }, [datos, porId])

  // `#hex=<id>` en la dirección abre la ficha de ese hexágono: sirve para compartir un sitio.
  useEffect(() => {
    const leer = () => {
      const pedido = new URLSearchParams(window.location.hash.slice(1)).get("hex")
      const hexagono = pedido ? porId.get(pedido) : undefined
      if (hexagono) setElegido(hexagono)
    }
    leer()
    window.addEventListener("hashchange", leer)
    return () => window.removeEventListener("hashchange", leer)
  }, [porId])

  if (!datos) return <Cargando fallo={fallo} />
  const censo = elegido ? lecturaCenso(elegido) : null
  const cota = datos.cobertura?.cota
  const sinDato = datos.cobertura?.hexagonos.sin_dato ?? 0
  const metricas = METRICAS.filter((m) => m.id !== "margen" || conMargen)
  const activaId = metrica ?? metricas[0].id
  const activa = metricas.find((m) => m.id === activaId)!
  const criterio: Metrica = conMargen ? "margen" : "neta"
  const elegir = (id: string) => {
    setMetrica(criterio)
    setElegido(porId.get(id) ?? null)
  }

  const verdad = datos.verdad

  return (
    <div className="space-y-4">
      {verdad && (
        <div className="rounded-2xl border border-ambar/50 bg-panel p-5" data-testid="geomodelo-verdad">
          {verdad.recomendacion && <p className="text-sm md:text-base">{verdad.recomendacion}</p>}
          <p className="mt-2 text-xs text-niebla">{verdad.aviso}</p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-4">
        <Cifra valor={num(datos.resumen.hexagonos)} texto="hexágonos de 0,7 km² cubren la ciudad" />
        <Cifra valor={num(datos.resumen.poblacion)} texto="habitantes en esos hexágonos, según el Censo 2024" />
        <Cifra valor={bs(datos.resumen.demanda)} texto="de gasto mensual en la categoría" tono="turquesa" />
        <Cifra valor={`${datos.propias.length} tiendas`} texto={`propias venden ${bs(datos.resumen.venta_red)} al mes`} tono="ambar" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="relative overflow-hidden rounded-2xl border border-linea bg-panel">
          <HexMap
            datos={datos}
            vias={vias}
            metrica={activaId}
            seleccion={elegido?.h ?? null}
            onSeleccion={setElegido}
            className="h-[62svh] min-h-[420px]"
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap gap-1.5">
            {metricas.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetrica(m.id)}
                aria-pressed={m.id === activaId}
                className={cn(
                  "pointer-events-auto rounded-full border px-3 py-1 text-xs transition-colors",
                  m.id === activaId
                    ? "border-ambar bg-ambar text-tinta"
                    : "border-linea bg-tinta/80 text-niebla hover:text-papel"
                )}
              >
                {m.nombre}
              </button>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-niebla">
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-full border border-tinta bg-white" /> Tus tiendas
            </span>
            <span className="flex items-center gap-1.5">
              <i className="size-2 rounded-full bg-coral" /> Competencia
            </span>
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-sm border border-white" /> 10 mejores sitios
            </span>
            <span className="ml-auto hidden sm:inline">Arrastra para mover · Ctrl + arrastrar para girar</span>
          </div>
        </div>

        <aside className="flex flex-col gap-3">
          <div className="rounded-2xl border border-linea bg-panel p-4">
            <p className="text-xs text-niebla">{activa.ayuda}</p>
            {elegido ? (
              <div className="mt-3 space-y-3">
                <div>
                  <p className="font-display text-2xl">Si abres aquí</p>
                  <p className="text-xs text-niebla">{zona(elegido.h, datos.centro)}</p>
                </div>
                <dl className="space-y-2 text-sm">
                  <Fila nombre="Venta estimada" valor={`${bs(elegido.venta)} al mes`} fuerte />
                  <Fila nombre="Le quita a tus tiendas" valor={`− ${bs(elegido.canibal)}`} tono="text-coral" />
                  <Fila nombre="Venta neta para la red" valor={`${bs(elegido.neta)} al mes`} fuerte />
                  {elegido.alquiler !== undefined && (
                    <Fila nombre="Alquiler de la zona" valor={`Bs ${num(elegido.alquiler)} por m²`} />
                  )}
                  {elegido.margen !== undefined && (
                    <Fila
                      nombre="Margen que deja"
                      valor={`${elegido.margen < 0 ? "− " : ""}${bs(Math.abs(elegido.margen))} al mes`}
                      tono={elegido.margen < 0 ? "text-coral" : "text-ambar"}
                      fuerte
                    />
                  )}
                  <div className="my-2 border-t border-linea" />
                  <Fila
                    nombre="Habitantes en el hexágono"
                    valor={censo && censo.habitantes !== null ? num(censo.habitantes) : "sin dato"}
                  />
                  <Fila nombre="Índice de ingreso (1 a 5)" valor={censo?.conIngreso ? dec(elegido.ing) : "—"} />
                  <Fila nombre="Competidores a 1 km" valor={String(elegido.comp)} />
                </dl>
                {censo?.nota && <p className="text-xs text-niebla">{censo.nota}</p>}
                {elegido.afecta.length > 0 && (
                  <p className="text-xs text-niebla">
                    Tiendas que más sienten la apertura:{" "}
                    {elegido.afecta.map(([tienda, perdida]) => `n.º ${tienda + 1} (− ${bs(perdida)})`).join(", ")}.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm">
                <span className="font-display text-2xl">Toca un hexágono</span>
                <br />
                <span className="text-niebla">
                  y mira cuánto vendería un local ahí, a qué tiendas tuyas les quitaría venta y cuánto te dejaría.
                </span>
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-linea bg-panel p-4">
            <p className="text-sm font-medium">
              Los 10 mejores sitios libres{conMargen ? ", por margen" : ""}
            </p>
            <p className="text-xs text-niebla">Rumbo y distancia al centro.</p>
            <ol className="mt-2 space-y-1 text-sm">
              {ranking.map((h, i) => (
                <li key={h.h}>
                  <button
                    type="button"
                    onClick={() => elegir(h.h)}
                    aria-pressed={elegido?.h === h.h}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-2 py-1 text-left transition-colors hover:bg-panel-2",
                      elegido?.h === h.h && "bg-panel-2"
                    )}
                  >
                    <span className="text-niebla">
                      <span className="mr-2 font-mono text-xs">{String(i + 1).padStart(2, "0")}</span>
                      {zona(h.h, datos.centro).replace(" del centro", "")}
                    </span>
                    <span className="shrink-0 font-mono whitespace-nowrap tabular-nums text-ambar">{bs(h.margen ?? h.neta)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      {datos.incertidumbre && verdad && (
        <GeomodeloIncertidumbre
          incertidumbre={datos.incertidumbre}
          verdad={verdad}
          zonas={Object.fromEntries(datos.incertidumbre.sitios.map((s) => [s.h, zona(s.h, datos.centro)]))}
          onVer={elegir}
        />
      )}
      {datos.comparacion && (
        <ComparaTres
          sitios={datos.comparacion.sitios}
          porQue={datos.comparacion.por_que}
          datoCampo={verdad?.dato_campo ?? datos.comparacion.dato_campo}
          onVer={elegir}
        />
      )}
      {datos.sensibilidad && datos.comparacion && (
        <QueLaCambia sensibilidad={datos.sensibilidad} sitios={datos.comparacion.sitios} />
      )}
      {datos.replicas && <GeomodeloReplicas replicas={datos.replicas} />}
      <div className="grid gap-4 md:grid-cols-2">
        {datos.linea_base && <ReglaSimple base={datos.linea_base} onVer={elegir} />}
        {datos.validacion && <CuantoCreerle validacion={datos.validacion} verdad={verdad} />}
      </div>

      <NotaDatos>
        la red vial es la real de Santa Cruz de la Sierra (OpenStreetMap). La población de cada hexágono es la del Censo
        2024 del INE y el índice de ingreso sale de su nivel socioeconómico (elaboración propia, no oficial; ver{" "}
        <Link href="/proyectos/censo" className="underline underline-offset-2 hover:text-papel">
          el proyecto del censo
        </Link>
        ). Las tiendas, las ventas, el alquiler y el gasto por persona son simulados para mostrar el método
        {datos.comparacion
          ? `; el local de ${num(datos.comparacion.supuestos.local_m2)} m², el margen bruto de ${pct(datos.comparacion.supuestos.margen_bruto)} y los ${bs(datos.comparacion.supuestos.costo_fijo)} de personal y servicios al mes son supuestos`
          : ""}
        .
        {cota && sinDato > 0
          ? ` El INE no publica la población de ${num(sinDato)} de los ${num(datos.resumen.hexagonos)} hexágonos, y el modelo los toma sin habitantes: aunque cada uno tuviera a las ${num(cota.por_hexagono)} personas que el censo no ubica en toda el área, que es el máximo posible, ${cota.mismos_sitios ? "los tres mejores sitios serían los mismos" : "los tres mejores sitios cambiarían"}.`
          : ""}{" "}
        No son datos de ningún cliente.
      </NotaDatos>
    </div>
  )
}

/** Los tres mejores sitios por margen, lado a lado, con por qué gana el primero. */
function ComparaTres({
  sitios,
  porQue,
  datoCampo,
  onVer,
}: {
  sitios: Sitio[]
  porQue: string
  datoCampo: string
  onVer: (h: string) => void
}) {
  const filas: { nombre: string; valor: (s: Sitio) => string; fuerte?: boolean; tono?: string }[] = [
    { nombre: "Venta nueva", valor: (s) => bsExacto(s.venta) },
    { nombre: "Le quita a tus tiendas", valor: (s) => bsExacto(-s.canibal), tono: "text-coral" },
    { nombre: "Venta neta", valor: (s) => bsExacto(s.neta) },
    { nombre: "Alquiler por m²", valor: (s) => `Bs ${num(s.alquiler)}` },
    { nombre: "Alquiler del local", valor: (s) => bsExacto(s.alquiler_mes) },
    { nombre: "Margen que deja", valor: (s) => bsExacto(s.margen), fuerte: true, tono: "text-ambar" },
    { nombre: "Competidores a 1 km", valor: (s) => String(s.comp) },
    { nombre: "Tienda propia más cercana", valor: (s) => km(s.propia_km) },
    { nombre: "Vía troncal a 1 km o menos", valor: (s) => km(s.troncal_km) },
  ]
  return (
    <div className="rounded-2xl border border-linea bg-panel p-5">
      <p className="font-display text-2xl">Compara los tres mejores sitios</p>
      <p className="text-sm text-niebla">Montos en bolivianos al mes, con el local ya maduro.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left align-bottom text-xs text-niebla">
              <th className="py-1 font-normal" />
              {sitios.map((s, i) => (
                <th key={s.h} className="px-2 py-1 text-right font-normal">
                  <button onClick={() => onVer(s.h)} className="text-right hover:text-papel">
                    <span className="block font-medium text-papel">Sitio {i + 1}</span>
                    {s.zona}
                    <span className="block text-ambar underline underline-offset-2">ver en el mapa</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {filas.map((fila) => (
              <tr key={fila.nombre} className="border-t border-linea">
                <td className="py-1.5 font-sans text-niebla">{fila.nombre}</td>
                {sitios.map((s) => (
                  <td key={s.h} className={cn("px-2 py-1.5 text-right", fila.fuerte && "font-medium", fila.tono)}>
                    {fila.valor(s)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-linea p-4">
          <p className="text-xs font-medium tracking-wide text-ambar uppercase">Por qué gana el sitio 1</p>
          <p className="mt-1 text-sm">{porQue}</p>
        </div>
        <div className="rounded-xl border border-linea p-4">
          <p className="text-xs font-medium tracking-wide text-ambar uppercase">Qué dato de campo cambiaría la decisión</p>
          <p className="mt-1 text-sm">{datoCampo}</p>
        </div>
      </div>
    </div>
  )
}

/** Mueve un supuesto y mira si cambia el ganador. */
function QueLaCambia({ sensibilidad, sitios }: { sensibilidad: Sensibilidad; sitios: Sitio[] }) {
  const [factorId, setFactorId] = useState(sensibilidad.factores[0].id)
  const factor = sensibilidad.factores.find((f) => f.id === factorId)!
  const base = factor.valores.findIndex((v) => v.mult === 1)
  const [indice, setIndice] = useState(base)
  const elegido = factor.valores[indice] ?? factor.valores[base]
  const etiqueta = (v: { mult: number; valor: number }) =>
    factor.id === "exponente"
      ? `${dec(v.valor).replace(/,0$/, "")}${v.mult === 1 ? " (hoy)" : ""}`
      : v.mult === 1
        ? "hoy"
        : `${v.mult > 1 ? "+" : "−"}${num(Math.abs(v.mult - 1) * 100)} %`
  const ganador = sitios.findIndex((s) => s.h === elegido.ganador)
  const cambios = sensibilidad.factores.flatMap((f) => f.valores).filter((v) => v.cambia).length
  const total = sensibilidad.factores.reduce((suma, f) => suma + f.valores.length, 0)
  const maximo = Math.max(...elegido.sitios, 1)

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5">
      <p className="font-display text-2xl">¿Qué cambiaría la recomendación?</p>
      <p className="text-sm text-niebla">
        Mueve un supuesto por vez. El ganador cambia en {cambios} de {total} escenarios.
      </p>
      <div className="mt-4 flex flex-wrap gap-2" role="tablist">
        {sensibilidad.factores.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={f.id === factorId}
            onClick={() => {
              setFactorId(f.id)
              setIndice(f.valores.findIndex((v) => v.mult === 1))
            }}
            className="rounded-lg border border-linea px-3 py-1.5 text-xs hover:border-niebla aria-selected:border-ambar aria-selected:text-ambar"
          >
            {f.nombre}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {factor.valores.map((v, i) => (
          <button
            key={v.mult}
            onClick={() => setIndice(i)}
            aria-pressed={i === indice}
            className="rounded-full border border-linea px-3 py-1 font-mono text-xs tabular-nums hover:border-niebla aria-pressed:border-papel aria-pressed:bg-papel aria-pressed:text-tinta"
          >
            {etiqueta(v)}
          </button>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {sitios.map((s, i) => (
          <div key={s.h} className="grid grid-cols-[88px_1fr_120px] items-center gap-3 text-sm">
            <span className={cn(i === ganador ? "text-ambar" : "text-niebla")}>Sitio {i + 1}</span>
            <span className="h-2.5 rounded-full bg-panel-2">
              <span
                className={cn("block h-full rounded-full", i === ganador ? "bg-ambar" : "bg-niebla/50")}
                style={{ width: `${Math.max(0, elegido.sitios[i] / maximo) * 100}%` }}
              />
            </span>
            <span className="text-right font-mono tabular-nums">{bsExacto(elegido.sitios[i])}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm" aria-live="polite">
        {elegido.cambia ? (
          <span className="text-coral">Con este supuesto conviene otro sitio.</span>
        ) : (
          <span>
            Gana el sitio {ganador + 1}, con {bsExacto(elegido.margen)} de margen al mes.
          </span>
        )}
      </p>
    </div>
  )
}

/** La regla de siempre contra el modelo. */
function ReglaSimple({ base, onVer }: { base: LineaBase; onVer: (h: string) => void }) {
  const regla = base.regla_sitio
  return (
    <div className="rounded-2xl border border-linea bg-panel p-5">
      <p className="text-xs font-medium tracking-wide text-ambar uppercase">Contra la regla de siempre</p>
      <p className="mt-2 text-sm">
        La regla de siempre es abrir en {base.regla}. El sitio que elige ({regla.zona.toLowerCase()}) tiene{" "}
        {num(regla.pob_2km)} habitantes a 2 km, contra {num(base.modelo_sitio.pob_2km)} del sitio 1, pero{" "}
        {regla.comp === 0 ? "ningún competidor" : regla.comp === 1 ? "un competidor" : `${regla.comp} competidores`}{" "}
        a 1 km.
      </p>
      <p className="mt-2 text-sm">
        Deja <span className="font-mono">{bsExacto(regla.margen)}</span> al mes: se pierden{" "}
        <span className="font-mono text-coral">{bsExacto(base.perdida)}</span> frente al sitio 1, y en el ranking del modelo
        queda en el puesto {base.puesto} de {num(base.libres)}.
      </p>
      {base.regla_gasto && (
        <p className="mt-2 text-sm" data-testid="geomodelo-regla-gasto">
          Una segunda regla sí mira a la competencia: {base.regla_gasto.regla}. Elige otro sitio (
          {base.regla_gasto.sitio.zona.toLowerCase()}) y, según el modelo, deja {bsExacto(base.regla_gasto.sitio.margen)} al mes,{" "}
          <span className="font-mono">{bsExacto(base.regla_gasto.perdida)}</span> menos que el sitio 1. Contra la verdad de la
          simulación puede salir al revés: la recomendación, arriba, dice cuál de los dos acierta más en esta ciudad.
        </p>
      )}
      <button onClick={() => onVer(regla.h)} className="mt-3 text-xs text-ambar underline underline-offset-2">
        ver el sitio de la regla en el mapa
      </button>
    </div>
  )
}

/** Con qué error se estima la venta de un local que el modelo no vio. */
function CuantoCreerle({ validacion, verdad }: { validacion: Validacion; verdad?: Verdad }) {
  const elegido = validacion.modelos.find((m) => m.id === validacion.elegido)
  const sinTienda = verdad?.error?.find((e) => e.id === validacion.elegido)
  return (
    <div className="rounded-2xl border border-linea bg-panel p-5">
      <p className="text-xs font-medium tracking-wide text-ambar uppercase">Cuánto creerle a la venta</p>
      <p className="mt-2 text-sm">
        Cada modelo se probó con las {validacion.tiendas} tiendas propias, {validacion.metodo}: se entrena sin una y
        se mide cuánto se equivoca con ella. La venta de un local nuevo usa el de menor error.
      </p>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-niebla">
            <th className="py-1 font-normal">Modelo</th>
            <th className="py-1 text-right font-normal">Error medio</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {validacion.modelos.map((m) => (
            <tr key={m.id} className={cn("border-t border-linea", m.id === elegido?.id && "text-ambar")}>
              <td className="py-1.5 font-sans">{m.nombre}</td>
              <td className="py-1.5 text-right">{pct(m.mape)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sinTienda && (
        <p className="mt-3 text-sm text-niebla">
          Ese error se mide entre tiendas. Donde no hay tiendas, que es donde se abriría, el mismo modelo se equivoca un{" "}
          {pct(sinTienda.mape)} contra la verdad de la simulación (con sesgo de {sinTienda.sesgo > 0 ? "+" : "−"}
          {pct(Math.abs(sinTienda.sesgo))}).
        </p>
      )}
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
