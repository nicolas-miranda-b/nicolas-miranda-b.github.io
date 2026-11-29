"use client"

import { useMemo, useState } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { Cifra, NotaDatos } from "@/components/site/ui"
import { dec, decimales, num } from "@/lib/site/format"
import type { Operacion } from "@/lib/site/types"
import { useJson } from "@/lib/site/use-json"

const EJE = { fill: "#93a0b1", fontSize: 11 }
const CAJA = { background: "#0f141b", border: "1px solid #232c38", borderRadius: 8, fontSize: 12 }
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
const fecha = (iso: string) => `${Number(iso.slice(8))} ${MESES[Number(iso.slice(5, 7)) - 1]}`

/** Promedio móvil de siete días: quita el ruido diario sin esconder los saltos. */
function suavizar<T extends Record<string, number | string>>(filas: T[], clave: keyof T) {
  return filas.map((fila, i) => {
    const ventana = filas.slice(Math.max(0, i - 6), i + 1)
    return ventana.reduce((suma, f) => suma + Number(f[clave]), 0) / ventana.length
  })
}

export function OperacionDemo() {
  const datos = useJson<Operacion>("/demos/operacion.json")
  const base = datos?.simulador
  const [ajuste, setAjuste] = useState<Partial<Operacion["simulador"]>>({})

  const serie = useMemo(() => {
    if (!datos) return []
    const lt = suavizar(datos.dias, "l_t")
    const planta = suavizar(datos.dias, "planta_tpd")
    const recuperacion = suavizar(datos.dias, "recuperacion")
    return datos.dias.map((dia, i) => ({
      fecha: fecha(dia.fecha),
      lt: Number(lt[i].toFixed(3)),
      costo: Number((lt[i] * dia.diesel_bs).toFixed(2)),
      diesel: dia.diesel_bs,
      planta: Math.round(planta[i]),
      recuperacion: Number(recuperacion[i].toFixed(1)),
    }))
  }, [datos])

  if (!datos || !base) return <div className="h-[70svh] animate-pulse rounded-2xl border border-linea bg-panel" />

  const p = { ...base, ...ajuste }
  const calcular = (x: Operacion["simulador"]) => {
    const dieselUsd = (x.toneladas_mes * x.litros_por_tonelada * x.diesel_bs) / x.tipo_cambio
    const factor = (x.recuperacion_pct / 100) * (x.pagable_pct / 100)
    const ingreso = (x.ley_zn_pct / 100) * factor * x.zinc_usd_t + (x.ley_ag_gpt / 31.1035) * factor * x.plata_usd_oz
    const costo = dieselUsd / x.planta_t_mes + x.otros_costos_usd_t
    return { dieselUsd, ingreso, costo, margen: ingreso - costo, margenMes: (ingreso - costo) * x.planta_t_mes }
  }
  const ahora = calcular(p)
  const antes = calcular(base)
  const primero = serie[6]
  const ultimo = serie[serie.length - 1]
  const mediana = [...datos.flota].sort((a, b) => a.l_t - b.l_t)[Math.floor(datos.flota.length / 2)].l_t
  const exceso = datos.flota.filter((e) => e.l_t > mediana * 1.08)
  const litrosDeMas = exceso.reduce((suma, e) => suma + (e.l_t - mediana) * e.toneladas, 0)

  const control = (
    clave: "diesel_bs" | "tipo_cambio" | "zinc_usd_t" | "plata_usd_oz" | "litros_por_tonelada",
    nombre: string,
    min: number,
    max: number,
    paso: number,
    unidad: string
  ) => (
    <label className="block text-sm">
      <span className="flex items-baseline justify-between">
        <span className="text-niebla">{nombre}</span>
        <span className="font-mono tabular-nums">
          {paso < 1 ? decimales(p[clave], 2) : num(p[clave])} {unidad}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={paso}
        value={p[clave]}
        onChange={(e) => setAjuste((a) => ({ ...a, [clave]: Number(e.target.value) }))}
        className="mt-1 w-full"
      />
    </label>
  )

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Cifra
          valor={`Bs ${dec(ultimo.costo)}`}
          texto={`de diésel por tonelada movida; en junio eran Bs ${dec(primero.costo)}`}
          tono="coral"
        />
        <Cifra valor={`${num(ultimo.lt * 1000)} l`} texto="por cada mil toneladas: el acarreo se alarga al profundizar el tajo" />
        <Cifra valor={`${exceso.length} equipos`} texto="gastan 8 % o más por encima de la mediana de la flota" tono="ambar" />
        <Cifra valor={`${num(litrosDeMas)} l`} texto="de más en seis meses solo en esos equipos" tono="turquesa" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Costo de diésel por tonelada movida (Bs)" nota="El escalón es el precio; la pendiente es la operación.">
          <AreaChart data={serie} margin={{ top: 8, right: 18, bottom: 0, left: -14 }}>
            <defs>
              <linearGradient id="costo" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff6b5a" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#ff6b5a" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#232c38" vertical={false} />
            <XAxis dataKey="fecha" tick={EJE} tickLine={false} axisLine={{ stroke: "#232c38" }} interval={29} />
            <YAxis tick={EJE} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={CAJA} formatter={(v, n) => [n === "costo" ? `Bs ${dec(Number(v))}` : `Bs ${v}`, n === "costo" ? "Por tonelada" : "Precio del litro"]} />
            <Area dataKey="costo" stroke="#ff6b5a" strokeWidth={1.8} fill="url(#costo)" isAnimationActive={false} />
            <Line dataKey="diesel" stroke="#93a0b1" strokeDasharray="4 4" dot={false} isAnimationActive={false} />
          </AreaChart>
        </Panel>

        <Panel titulo="Litros por tonelada, por equipo" nota="Seis meses. En ámbar, los que se salen de lo normal.">
          <BarChart data={datos.flota} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 8 }}>
            <CartesianGrid stroke="#232c38" horizontal={false} />
            <XAxis type="number" domain={[0.8, "dataMax"]} tick={EJE} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="equipo" tick={{ ...EJE, fontSize: 10 }} tickLine={false} axisLine={false} width={52} interval={0} />
            <Tooltip contentStyle={CAJA} cursor={{ fill: "#151c26" }} formatter={(v) => [`${decimales(Number(v), 3)} l/t`, "Consumo"]} />
            <Bar dataKey="l_t" radius={[0, 3, 3, 0]} isAnimationActive={false}>
              {datos.flota.map((equipo) => (
                <Cell key={equipo.equipo} fill={equipo.l_t > mediana * 1.08 ? "#f2b544" : "#2a6f73"} />
              ))}
            </Bar>
          </BarChart>
        </Panel>

        <Panel titulo="Planta: toneladas tratadas por día" nota="Promedio de siete días.">
          <LineChart data={serie} margin={{ top: 8, right: 18, bottom: 0, left: -6 }}>
            <CartesianGrid stroke="#232c38" vertical={false} />
            <XAxis dataKey="fecha" tick={EJE} tickLine={false} axisLine={{ stroke: "#232c38" }} interval={29} />
            <YAxis domain={["dataMin - 800", "dataMax + 800"]} tick={EJE} tickLine={false} axisLine={false} tickFormatter={(v) => num(Number(v))} />
            <Tooltip contentStyle={CAJA} formatter={(v) => [`${num(Number(v))} t`, "Tratado"]} />
            <Line dataKey="planta" stroke="#45d6c4" strokeWidth={1.8} dot={false} isAnimationActive={false} />
          </LineChart>
        </Panel>

        <Panel titulo="Planta: recuperación (%)" nota="Las caídas periódicas coinciden con los cambios de revestimiento.">
          <LineChart data={serie} margin={{ top: 8, right: 18, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="#232c38" vertical={false} />
            <XAxis dataKey="fecha" tick={EJE} tickLine={false} axisLine={{ stroke: "#232c38" }} interval={29} />
            <YAxis domain={["dataMin - 0.5", "dataMax + 0.5"]} tick={EJE} tickLine={false} axisLine={false} tickFormatter={(v) => decimales(Number(v), 1)} />
            <Tooltip contentStyle={CAJA} formatter={(v) => [`${dec(Number(v))} %`, "Recuperación"]} />
            <Line dataKey="recuperacion" stroke="#f2b544" strokeWidth={1.8} dot={false} isAnimationActive={false} />
          </LineChart>
        </Panel>
      </div>

      <div className="grid gap-4 rounded-2xl border border-linea bg-panel p-5 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <div>
            <p className="font-display text-2xl">¿Y si cambia el precio?</p>
            <p className="text-sm text-niebla">Mueve los controles. El margen se recalcula con la operación del último mes.</p>
          </div>
          {control("diesel_bs", "Diésel", 9, 26, 0.01, "Bs/l")}
          {control("tipo_cambio", "Tipo de cambio", 6.96, 14, 0.01, "Bs/USD")}
          {control("litros_por_tonelada", "Litros por tonelada movida", 0.8, 1.2, 0.01, "l/t")}
          {control("zinc_usd_t", "Zinc", 2000, 3800, 10, "USD/t")}
          {control("plata_usd_oz", "Plata", 20, 45, 0.5, "USD/oz")}
          <button onClick={() => setAjuste({})} className="text-xs text-niebla underline underline-offset-2 hover:text-papel">
            Volver a la situación actual
          </button>
        </div>
        <div className="grid content-start gap-3 sm:grid-cols-2">
          <Resultado nombre="Diésel al mes" valor={`USD ${dec(ahora.dieselUsd / 1e6)} M`} cambio={ahora.dieselUsd - antes.dieselUsd} malo formato={(v) => `USD ${dec(v / 1e6)} M`} />
          <Resultado nombre="Costo por tonelada tratada" valor={`USD ${dec(ahora.costo)}`} cambio={ahora.costo - antes.costo} malo formato={(v) => `USD ${dec(v)}`} />
          <Resultado nombre="Ingreso por tonelada tratada" valor={`USD ${dec(ahora.ingreso)}`} cambio={ahora.ingreso - antes.ingreso} formato={(v) => `USD ${dec(v)}`} />
          <Resultado nombre="Margen por tonelada" valor={`USD ${dec(ahora.margen)}`} cambio={ahora.margen - antes.margen} formato={(v) => `USD ${dec(v)}`} />
          <div className="rounded-xl border border-linea bg-tinta p-4 sm:col-span-2">
            <p className="text-xs text-niebla">Margen operativo del mes</p>
            <p className="font-mono text-3xl tabular-nums text-ambar">USD {dec(ahora.margenMes / 1e6)} M</p>
            <p className="mt-1 text-xs text-niebla">
              Antes de impuestos, regalías y tratamiento. Es un modelo simple a propósito: sirve para ver sensibilidades, no
              para cerrar un presupuesto.
            </p>
          </div>
        </div>
      </div>

      <NotaDatos>
        los precios del diésel son los que fijó Bolivia en 2026: Bs 9,80 por litro (DS 5516, de enero); Bs 18 para grandes
        consumidores, como una mina, desde mediados de agosto (DS 5676); Bs 17,95 para todos desde el 19 de septiembre (DS
        5716), y Bs 20,57 desde el 24 de noviembre, con la actualización de la ANH según ese decreto. En la serie, los cambios
        de agosto y septiembre empiezan el día 1 del mes. La mina, su flota y su planta son simuladas.
      </NotaDatos>
    </div>
  )
}

function Panel({ titulo, nota, children }: { titulo: string; nota: string; children: React.ReactElement }) {
  return (
    <div className="rounded-2xl border border-linea bg-panel p-4">
      <p className="text-sm font-medium">{titulo}</p>
      <p className="text-xs text-niebla">{nota}</p>
      <div className="mt-3 h-60">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function Resultado({
  nombre,
  valor,
  cambio,
  formato,
  malo = false,
}: {
  nombre: string
  valor: string
  cambio: number
  formato: (valor: number) => string
  malo?: boolean
}) {
  const quieto = Math.abs(cambio) < 0.005
  const bueno = malo ? cambio < 0 : cambio > 0
  return (
    <div className="rounded-xl border border-linea bg-tinta p-4">
      <p className="text-xs text-niebla">{nombre}</p>
      <p className="font-mono text-xl tabular-nums">{valor}</p>
      <p className={`mt-1 font-mono text-xs tabular-nums ${quieto ? "text-niebla" : bueno ? "text-turquesa" : "text-coral"}`}>
        {quieto ? "sin cambio" : `${cambio > 0 ? "+" : "−"} ${formato(Math.abs(cambio))}`}
      </p>
    </div>
  )
}
