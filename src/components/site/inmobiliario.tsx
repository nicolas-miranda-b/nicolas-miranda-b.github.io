"use client"

import { useMemo, useState } from "react"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { CAJA, EJE } from "@/components/site/graficas"
import { InmobiliarioRiesgo, type Riesgo, type Veredicto } from "@/components/site/inmobiliario-riesgo"
import { Cargando, Cifra, NotaDatos } from "@/components/site/ui"
import { dec, num } from "@/lib/site/format"
import { flujos, precioMaximoTerreno, type Parametros } from "@/lib/site/inmobiliario"
import { useCarga } from "@/lib/site/use-json"
import { cn } from "@/lib/utils"

type Datos = {
  aviso: string
  parametros: Parametros
  escenarios: {
    clave: string
    nombre: string
    van: number
    tir_capital: number | null
    precio_maximo: number
    conviene: boolean
  }[]
  quiebres: Quiebre[]
  linea_base: {
    regla: string
    precio_regla: number
    precio_modelo: number
    diferencia: number
    tir_capital_regla: number
    cadena: { clave: string; nombre: string; precio: number; cambio: number }[]
  }
  /** Cuánto bajan el precio máximo los imprevistos, la supervisión y los gastos de compra, uno por uno. */
  costos_agregados: { clave: string; nombre: string; precio: number; cambio: number }[]
  /** Monte Carlo al precio pedido (factibilidad-inmobiliaria). */
  riesgo?: Riesgo
  /** La recomendación en tres escalones: equilibrio, precio pedido y el precio con la confianza exigida. */
  veredicto?: Veredicto
}

type Quiebre = {
  variable: string
  nombre: string
  unidad: string
  entera: boolean
  base: number
  quiebre: number | null
  cambio: number | null
  cambio_relativo: number | null
  /** El cambio que hace convenir (`true`) o dejar de convenir (`false`) al precio pedido. */
  favorable: boolean
}

/** Un dato del quiebre en su unidad: tasas en %, meses enteros, USD por m². */
function enUnidad(q: Quiebre, valor: number) {
  if (q.unidad === "anual" || q.unidad.startsWith("fracción")) return `${dec(valor * 100)} %`
  if (q.unidad === "mes") return `mes ${num(valor)}`
  if (q.entera) return `${num(valor)} ${q.unidad}`
  if (q.unidad === "unidades por mes") return `${dec(valor)} por mes`
  return `${q.unidad.startsWith("USD") ? "USD " : ""}${num(valor)}${q.unidad.startsWith("USD") ? q.unidad.slice(3) : ` ${q.unidad}`}`
}

/** Cuánto se mueve: puntos para las tasas, meses para los plazos, % para lo demás. */
function cuanto(q: Quiebre) {
  if (q.cambio === null || q.cambio_relativo === null) return "—"
  const s = q.cambio > 0 ? "+" : "−"
  if (q.unidad === "anual" || q.unidad.startsWith("fracción")) return `${s}${dec(Math.abs(q.cambio) * 100)} pp`
  if (q.entera) return `${s}${num(Math.abs(q.cambio))} ${Math.abs(q.cambio) === 1 ? "mes" : "meses"}`
  return signo(q.cambio_relativo)
}

/** USD 597.775 · −USD 52.225 */
const usd = (valor: number) => `${valor < 0 ? "−" : ""}USD ${num(Math.abs(valor))}`
const usdCorto = (valor: number) =>
  Math.abs(valor) >= 1e6 ? `${valor < 0 ? "−" : ""}USD ${dec(Math.abs(valor) / 1e6)} M` : usd(valor)
const pct = (fraccion: number | null) => (fraccion === null ? "—" : `${dec(fraccion * 100)} %`)
const signo = (fraccion: number) => `${fraccion > 0 ? "+" : "−"}${dec(Math.abs(fraccion) * 100)} %`

type Control = {
  clave:
    | "precio_m2"
    | "absorcion"
    | "costo_obra_m2"
    | "tasa_credito"
    | "tasa_exigida"
    | "imprevistos_pct"
    | "supervision_pct"
    | "gastos_compra_pct"
  nombre: string
  min: number
  max: number
  paso: number
  formato: (v: number) => string
}

const CONTROLES: Control[] = [
  { clave: "precio_m2", nombre: "Precio de venta", min: 1100, max: 1700, paso: 10, formato: (v) => `USD ${num(v)} por m²` },
  { clave: "absorcion", nombre: "Ritmo de ventas", min: 1, max: 3.5, paso: 0.1, formato: (v) => `${dec(v)} departamentos por mes` },
  { clave: "costo_obra_m2", nombre: "Costo de obra", min: 380, max: 640, paso: 5, formato: (v) => `USD ${num(v)} por m² construido` },
  { clave: "tasa_credito", nombre: "Tasa del crédito constructor", min: 0.06, max: 0.2, paso: 0.005, formato: (v) => `${dec(v * 100)} % anual` },
  { clave: "tasa_exigida", nombre: "Retorno que exiges a tu capital", min: 0.12, max: 0.32, paso: 0.01, formato: (v) => `${num(v * 100)} % anual` },
]

/** Los tres costos que muchos flujos olvidan. Sus valores de partida son supuestos de trabajo, no datos de mercado. */
const COSTOS_AGREGADOS: Control[] = [
  { clave: "imprevistos_pct", nombre: "Imprevistos", min: 0, max: 0.15, paso: 0.005, formato: (v) => `${dec(v * 100)} % de la obra` },
  { clave: "supervision_pct", nombre: "Supervisión", min: 0, max: 0.1, paso: 0.005, formato: (v) => `${dec(v * 100)} % de la obra` },
  { clave: "gastos_compra_pct", nombre: "Gastos de compra del lote", min: 0, max: 0.1, paso: 0.005, formato: (v) => `${dec(v * 100)} % de su precio` },
]

export function InmobiliarioDemo() {
  const { datos, fallo } = useCarga<Datos>("/demos/inmobiliario.json")
  const [cambios, setCambios] = useState<Partial<Parametros>>({})

  const parametros = useMemo(() => (datos ? { ...datos.parametros, ...cambios } : null), [datos, cambios])
  const calculo = useMemo(() => {
    if (!parametros) return null
    const resultado = flujos(parametros)
    const maximo = precioMaximoTerreno(parametros)
    let acumulado = 0
    const serie = resultado.meses.map((mes) => {
      acumulado += resultado.flujo_capital[mes]
      return { mes, caja: Math.round(acumulado), deuda: Math.round(resultado.saldo_deuda[mes]) }
    })
    return { resultado, maximo, serie }
  }, [parametros])

  if (!datos || !parametros || !calculo) {
    return <Cargando fallo={fallo} />
  }
  const { resultado, maximo, serie } = calculo
  const pedido = parametros.precio_terreno
  const holgura = maximo.precio - pedido
  const conviene = holgura >= 0
  const tocado = Object.keys(cambios).length > 0
  const veredicto = datos.veredicto
  const escalon = (clave: "equilibrio" | "pedido" | "confianza") => veredicto?.escalones.find((e) => e.clave === clave)
  const equilibrio = escalon("equilibrio")
  const alPedido = escalon("pedido")
  const conConfianza = escalon("confianza")
  const sinCostos = datos.costos_agregados[0]
  const conCostos = datos.costos_agregados[datos.costos_agregados.length - 1]
  // Con el caso publicado los quiebres dicen qué lo haría convenir o qué lo haría rechazar: lo dice el signo de la holgura.
  const favorables = datos.quiebres.length > 0 && datos.quiebres.every((q) => q.favorable)
  const deslizador = (control: Control) => {
    const valor = parametros[control.clave]
    return (
      <label key={control.clave} className="block text-sm">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-niebla">{control.nombre}</span>
          <span className="text-right font-mono tabular-nums">{control.formato(valor)}</span>
        </span>
        <input
          type="range"
          min={control.min}
          max={control.max}
          step={control.paso}
          value={valor}
          onChange={(e) => setCambios((c) => ({ ...c, [control.clave]: Number(e.target.value) }))}
          className="mt-1 w-full"
          aria-label={control.nombre}
        />
      </label>
    )
  }
  const textoMaximo = tocado
    ? "precio máximo con estos supuestos: pagándolo, tu capital rinde justo lo que exiges"
    : `precio máximo del caso base: pagándolo, tu capital rinde justo lo que exiges${equilibrio ? `, con ${num(equilibrio.prob * 100)} % de probabilidad` : ""}`
  const textoPedido = !conviene
    ? "a ese precio no conviene"
    : tocado
      ? "con estos supuestos conviene, sin decir con qué probabilidad"
      : alPedido && veredicto && alPedido.prob < veredicto.confianza_exigida
        ? `conviene en el caso base, con ${num(alPedido.prob * 100)} % de probabilidad`
        : "conviene en el caso base"

  return (
    <div className="space-y-4">
      {veredicto && equilibrio && alPedido && conConfianza && datos.riesgo && (
        <div className="rounded-2xl border border-ambar/50 bg-panel p-5 text-sm md:text-base" data-testid="inmobiliario-veredicto">
          <p>
            <span className="font-medium">
              Veredicto: al precio pedido {veredicto.conviene_caso_base ? "conviene en el caso base" : "no conviene ni en el caso base"}
              {veredicto.conviene_caso_base && alPedido.prob < veredicto.confianza_exigida ? `, no con ${num(veredicto.confianza_exigida * 100)} % de confianza` : ""}.
            </span>{" "}
            <span className="text-niebla">
              Pagando el precio máximo del caso base ({usd(equilibrio.precio)}), la probabilidad de que tu capital rinda lo que exiges es{" "}
              {num(equilibrio.prob * 100)} %; al precio pedido ({usd(alPedido.precio)}), {num(alPedido.prob * 100)} % (
              {num(alPedido.prob_asimetrica * 100)} % con rangos asimétricos); para llegar a {num(conConfianza.prob * 100)} % habría que
              pagar {usd(conConfianza.precio)}. Son {num(datos.riesgo.simulaciones)} simulaciones con todos los supuestos del caso.
            </span>
          </p>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-4">
        <Cifra valor={usd(maximo.precio)} texto={textoMaximo} tono={conviene ? "ambar" : "coral"} />
        <Cifra
          valor={`${holgura >= 0 ? "+" : "−"}${usd(Math.abs(holgura))}`}
          texto={`frente a los ${usd(pedido)} que pide el vendedor: ${textoPedido}`}
          tono={conviene ? "turquesa" : "coral"}
        />
        <Cifra valor={pct(resultado.tir_capital)} texto={`de retorno de tu capital al precio pedido (exiges ${num(parametros.tasa_exigida * 100)} %)`} />
        <Cifra valor={usdCorto(resultado.van)} texto="de valor actual de tu capital al precio pedido" tono={resultado.van >= 0 ? "papel" : "coral"} />
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-linea bg-panel p-5 lg:grid-cols-[1fr_1.5fr]">
        <div className="space-y-4">
          <div>
            <p className="font-display text-2xl">Mueve el mercado</p>
            <p className="text-sm text-niebla">
              El flujo de caja, mes a mes, se recalcula aquí mismo con el modelo del repo: compra del lote, obra, preventa,
              ventas, comisiones, impuestos y crédito.
            </p>
          </div>
          {CONTROLES.map(deslizador)}
          <div className="space-y-4 border-t border-linea pt-4" data-testid="inmobiliario-costos">
            <p className="text-xs text-niebla">
              Tres costos fáciles de olvidar. Sus porcentajes son supuestos de trabajo, no datos de mercado: sin ellos el precio
              máximo del caso base sería {usd(sinCostos.precio)} y con ellos es {usd(conCostos.precio)}.
            </p>
            {COSTOS_AGREGADOS.map(deslizador)}
          </div>
          <button
            type="button"
            onClick={() => setCambios({})}
            disabled={!tocado}
            className="rounded-lg border border-linea px-3 py-1.5 text-xs hover:border-niebla disabled:opacity-40"
          >
            Volver al caso base
          </button>
        </div>

        <div>
          <p className="text-sm font-medium">Tu caja mes a mes, al precio pedido (USD)</p>
          <p className="text-xs text-niebla">
            La línea es lo que llevas puesto o sacado del proyecto; el área, lo que debes al banco. Lo peor llega antes de
            escriturar.
          </p>
          <div className="mt-3 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#232c38" vertical={false} />
                <XAxis dataKey="mes" tick={EJE} tickLine={false} axisLine={{ stroke: "#232c38" }} tickFormatter={(m) => `mes ${m}`} interval={5} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} tickFormatter={(v) => `${dec(Number(v) / 1e6)} M`} width={48} />
                <Tooltip
                  contentStyle={CAJA}
                  labelFormatter={(m) => `Mes ${m}`}
                  formatter={(v, nombre) => [usd(Number(v)), String(nombre)]}
                />
                <Legend wrapperStyle={{ fontSize: 11, color: "#93a0b1" }} />
                <ReferenceLine y={0} stroke="#3a4656" />
                <Area dataKey="deuda" name="Deuda con el banco" fill="#2a6f73" stroke="#45d6c4" fillOpacity={0.35} isAnimationActive={false} />
                <Line dataKey="caja" name="Caja acumulada de tu capital" stroke="#f2b544" strokeWidth={2} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-niebla">
            Cierra en el mes {resultado.mes_cierre}. Deuda máxima {usd(resultado.deuda_maxima)}; las ventas firmadas que faltan
            cobrar cubren la deuda {resultado.cobertura_minima === null ? "siempre" : `${dec(resultado.cobertura_minima)} veces en el peor mes`}.
          </p>
        </div>
      </div>

      {datos.riesgo && veredicto && (
        <InmobiliarioRiesgo riesgo={datos.riesgo} veredicto={veredicto} tasa={datos.parametros.tasa_exigida} />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-linea bg-panel p-5">
          <p className="font-display text-2xl">{favorables ? "¿Qué haría convenir el proyecto?" : "¿Qué haría rechazar el proyecto?"}</p>
          <p className="text-sm text-niebla">
            Cuánto tiene que moverse cada dato, solo, para que al precio pedido {favorables ? "empiece a convenir" : "deje de convenir"}.
            Del más cercano al más lejano.
          </p>
          <ol className="mt-3 space-y-2 text-sm">
            {datos.quiebres.map((q, i) => (
              <li key={q.variable} className="grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-2 border-t border-linea pt-2">
                <span className="font-mono text-xs text-ambar">{i + 1}</span>
                <span>
                  {q.nombre}
                  <span className="block text-xs text-niebla">
                    {q.quiebre === null ? "no cruza en un rango razonable" : `de ${enUnidad(q, q.base)} a ${enUnidad(q, q.quiebre)}`}
                  </span>
                </span>
                <span className={cn("font-mono tabular-nums", i === 0 && (favorables ? "text-turquesa" : "text-coral"))}>{cuanto(q)}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <div className="overflow-x-auto rounded-2xl border border-linea bg-panel p-5">
            <p className="font-display text-2xl">Escenarios adversos</p>
            <table className="mt-3 w-full min-w-[420px] text-sm">
              <thead>
                <tr className="text-left text-xs text-niebla">
                  <th className="py-1 font-normal">Escenario</th>
                  <th className="py-1 text-right font-normal">VAN</th>
                  <th className="py-1 text-right font-normal">TIR capital</th>
                  <th className="py-1 text-right font-normal">Precio máximo</th>
                </tr>
              </thead>
              <tbody className="font-mono whitespace-nowrap tabular-nums">
                {datos.escenarios.map((e) => (
                  <tr key={e.clave} className={cn("border-t border-linea", !e.conviene && "text-coral")}>
                    <td className="py-1.5 pr-3 font-sans whitespace-normal">{e.nombre}</td>
                    <td className="py-1.5 text-right">{usdCorto(e.van)}</td>
                    <td className="py-1.5 pl-3 text-right">{pct(e.tir_capital)}</td>
                    <td className="py-1.5 pl-3 text-right">{usdCorto(e.precio_maximo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-2xl border border-linea bg-panel p-5">
            <p className="text-xs font-medium tracking-wide text-ambar uppercase">Contra la regla del mercado</p>
            <p className="mt-2 text-sm">
              «{datos.linea_base.regla[0].toUpperCase()}
              {datos.linea_base.regla.slice(1)}» paga {usd(datos.linea_base.precio_regla)}:{" "}
              {usd(datos.linea_base.diferencia)} más que el máximo del modelo, y deja a tu capital en{" "}
              {pct(datos.linea_base.tir_capital_regla)}. La regla no ve cuándo entra la plata:
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              {datos.linea_base.cadena.map((paso) => (
                <li key={paso.clave} className="flex justify-between gap-3 border-t border-linea pt-1">
                  <span className="text-niebla">{paso.nombre}</span>
                  <span className="font-mono tabular-nums">
                    {paso.cambio ? `${paso.cambio > 0 ? "+" : "−"}${usdCorto(Math.abs(paso.cambio))}` : usdCorto(paso.precio)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <NotaDatos>{datos.aviso.replace(/^Caso simulado: /, "es un caso simulado: ")}</NotaDatos>
    </div>
  )
}
