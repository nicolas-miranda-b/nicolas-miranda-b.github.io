"use client"

import { useState } from "react"

import { COLOR, Clave, Punta, TablaDatos, anclaX, escala, marcas, useAncho } from "@/components/site/graficas"
import { Cifra } from "@/components/site/ui"
import { dec, eje, num } from "@/lib/site/format"

export type Titular = {
  decision: string
  costo_decision: number
  ahorro_simulado: number
  ahorro_ic95: [number, number]
  ahorro_montecarlo: number
  exceso_montecarlo: number
  montecarlo_en_ic: boolean
  frecuencia_mejor: number
  p_a_tiempo_montecarlo: number
  p_a_tiempo_simulado: number
  semana_fin_sin_decidir: number
  semana_fin: number
  semana_siguiente: { costo_hasta: number; costo: number | null; valor: number }
}

/** Lo que rinde el plan ya pagado si el proveedor adelanta la entrega menos de lo negociado (control-obra). */
export type PlanFijo = {
  negociadas: number
  costo: number
  alternativa: string
  /** Semanas de adelanto por debajo de las cuales el plan cuesta más que no hacer nada, y más que la alternativa. */
  quiebre: number | null
  quiebre_alternativa: number | null
  casos: { semanas: number; ahorro: number; ahorro_ic95: [number, number]; ventaja_alternativa: number }[]
}

export type OpcionVerificada = {
  id: string
  costo_decision: number
  costo_esperado_simulado: number
  ahorro_simulado: number
  ahorro_montecarlo: number
  ahorro_ic95: [number, number]
  p_a_tiempo_simulado: number
  p_a_tiempo_montecarlo: number
  p50_simulado: number
  p80_simulado: number
}

export type Verificacion = {
  futuros: number
  recomendada: string
  mejor_simulada: string
  gana: boolean
  frecuencia_mejor: number
  opciones: OpcionVerificada[]
}

export type PuntoFrontera = {
  curva: "acelerar" | "combinar"
  costo_decision: number
  fin_cpm: number
  semanas_esperadas: number
  p50: number
  p_a_tiempo: number
  costo_esperado: number
  eficiente: boolean
  recomendado: boolean
  costo_semana: number | null
  ahorro_simulado: number
  ahorro_simulado_error: number
}

export type Frontera = { valor_semana: number; puntos: PuntoFrontera[] }

export type Cambio = { id: string; nombre: string; como: string; antes: number; despues: number; costo: number }

const bs = (valor: number) => `${valor < 0 ? "−" : ""}Bs ${num(Math.abs(valor))}`
const pct = (fraccion: number) => `${dec(fraccion * 100)} %`
const semanas = (n: number) => `${eje(n)} ${Math.abs(n - 1) < 1e-9 ? "semana" : "semanas"}`
const miles = (valor: number) => (valor === 0 ? "0" : `${num(valor / 1000)} mil`)
const CURVA: Record<PuntoFrontera["curva"], string> = { acelerar: "solo acelerar", combinar: "renegociar el ascensor y acelerar" }

/** «renegociar «Ascensores: …» (A26) para que llegue 6 semanas antes, acelerar «Contrapisos y carpetas» (A19) 2 semanas y …» */
function queHacer(cambios: Cambio[]) {
  const partes = [...cambios]
    .sort((a, b) => (a.como === b.como ? 0 : a.como === "renegociar" ? -1 : 1))
    .map((c) =>
      c.como === "renegociar"
        ? `renegociar «${c.nombre}» (${c.id}) para que llegue ${semanas(c.antes - c.despues)} antes`
        : `acelerar «${c.nombre}» (${c.id}) ${semanas(c.antes - c.despues)}`
    )
  return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes.join("")
}

/** La cabecera de la decisión: lo que se hace, lo que cuesta, lo que ahorra en la obra simulada y lo que prometía el Monte Carlo. */
export function ObraTitular({
  titular,
  nombre,
  cambios,
  futuros,
  corte,
  plan,
}: {
  titular: Titular
  nombre: string
  cambios: Cambio[]
  futuros: number
  corte: number
  plan?: PlanFijo
}) {
  const [bajo, alto] = titular.ahorro_ic95
  return (
    <div className="rounded-2xl border border-ambar/50 bg-panel p-5" data-testid="obra-titular">
      <p className="text-sm md:text-base">
        <span className="font-medium">Decisión: {queHacer(cambios)}.</span>{" "}
        <span className="text-niebla">
          Cuesta {bs(titular.costo_decision)} y lleva el cronograma de la semana {titular.semana_fin_sin_decidir} a la{" "}
          {titular.semana_fin}. Aplicada a la obra simulada en {num(futuros)} futuros desde la semana {corte}, ahorra{" "}
          {bs(titular.ahorro_simulado)} frente a no hacer nada y es la más barata de las cuatro opciones en el{" "}
          {num(titular.frecuencia_mejor * 100)} % de ellos. No asegura el plazo: termina a tiempo en el{" "}
          {num(titular.p_a_tiempo_simulado * 100)} % de los futuros simulados ({pct(titular.p_a_tiempo_montecarlo)} según el
          Monte Carlo).
        </span>
        {plan?.quiebre != null && (
          <span data-testid="obra-depende">
            {" "}
            <span className="font-medium">Depende de que el proveedor cumpla:</span> si adelanta la entrega menos de {dec(plan.quiebre)}{" "}
            de las {eje(plan.negociadas)} semanas negociadas, el plan ya pagado cuesta más que no hacer nada.
          </span>
        )}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Cifra valor={bs(titular.ahorro_simulado)} texto={`de ahorro en la obra simulada (IC 95 %: ${bs(bajo)} a ${bs(alto)})`} tono="turquesa" />
        <Cifra
          valor={bs(titular.ahorro_montecarlo)}
          texto={`es lo que prometía el Monte Carlo PERT con que se eligió: ${num(titular.exceso_montecarlo * 100)} % más, ${titular.montecarlo_en_ic ? "dentro" : "fuera"} de ese intervalo`}
        />
        <Cifra valor={bs(titular.costo_decision)} texto={`cuesta la decisión (${nombre.toLowerCase()})`} tono="ambar" />
      </div>
    </div>
  )
}

/** El plan ya pagado contra lo que de verdad adelanta el proveedor: cuánto ahorra, o cuesta, semana por semana. */
export function ObraPlanFijo({ plan, nombreAlternativa, futuros }: { plan: PlanFijo; nombreAlternativa: string; futuros: number }) {
  const maximo = Math.max(...plan.casos.map((c) => Math.abs(c.ahorro)), 1)
  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="obra-plan-fijo">
      <p className="font-display text-2xl">
        {plan.quiebre === null
          ? "¿Y si el proveedor no cumple?"
          : `Si el proveedor adelanta menos de ${dec(plan.quiebre)} semanas, el plan cuesta más que no hacer nada`}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        El plan se paga entero ({bs(plan.costo)}) antes de saber si la entrega se adelanta las {eje(plan.negociadas)} semanas
        negociadas. Esto es lo que ahorra frente a no hacer nada según lo que se adelante de verdad, en {num(futuros)} futuros de la
        obra simulada y sin suponer devolución ni multa al proveedor.
        {plan.quiebre_alternativa !== null
          ? ` Con menos de ${dec(plan.quiebre_alternativa)} semanas habría convenido «${nombreAlternativa.toLowerCase()}».`
          : ""}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-left text-xs text-niebla">
              <th className="py-1 pr-4 font-normal whitespace-nowrap">Semanas que adelanta</th>
              <th className="w-full py-1 font-normal" aria-hidden />
              <th className="py-1 pl-4 text-right font-normal whitespace-nowrap">Ahorro contra no hacer nada</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {plan.casos.map((c) => (
              <tr key={c.semanas} className="border-t border-linea">
                <td className="py-1.5 whitespace-nowrap">
                  {eje(c.semanas)}
                  {c.semanas === plan.negociadas && <span className="ml-2 font-sans text-xs text-ambar">lo negociado</span>}
                </td>
                <td className="py-1.5" aria-hidden>
                  <span className="grid grid-cols-2">
                    <span className="flex h-2.5 justify-end border-r border-niebla/50">
                      {c.ahorro < 0 && <span className="h-full rounded-l-sm bg-coral" style={{ width: `${(-c.ahorro / maximo) * 100}%` }} />}
                    </span>
                    <span className="flex h-2.5">
                      {c.ahorro > 0 && <span className="h-full rounded-r-sm bg-turquesa" style={{ width: `${(c.ahorro / maximo) * 100}%` }} />}
                    </span>
                  </span>
                </td>
                <td className={`py-1.5 text-right whitespace-nowrap ${c.ahorro < 0 ? "text-coral" : ""}`}>{bs(c.ahorro)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/**
 * La frontera costo-plazo: lo que cuesta cada decisión contra las semanas esperadas de término.
 * Un deslizador recorre los puntos eficientes y dice cuánto cuesta cada semana que se gana.
 */
export function ObraFrontera({ frontera, titular }: { frontera: Frontera; titular: Titular }) {
  const eficientes = frontera.puntos.filter((p) => p.eficiente).sort((a, b) => a.costo_decision - b.costo_decision)
  const iRecomendado = Math.max(0, eficientes.findIndex((p) => p.recomendado))
  const [indice, setIndice] = useState(iRecomendado)
  const [hover, setHover] = useState<PuntoFrontera | null>(null)
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const activo = eficientes[Math.min(indice, eficientes.length - 1)]
  const sig = titular.semana_siguiente

  const alto = ancho < 520 ? 300 : 340
  const m = { arriba: 30, derecha: 16, abajo: 40, izquierda: 52 }
  const xs = frontera.puntos.map((p) => p.semanas_esperadas)
  const ys = frontera.puntos.map((p) => p.costo_decision)
  const ticksX = marcas(Math.floor(Math.min(...xs)), Math.ceil(Math.max(...xs)), ancho < 520 ? 4 : 8)
  const ticksY = marcas(0, Math.max(...ys), 4)
  const x = escala([ticksX[0], ticksX[ticksX.length - 1]], [m.izquierda, ancho - m.derecha])
  const y = escala([0, ticksY[ticksY.length - 1]], [alto - m.abajo, m.arriba])
  const camino = eficientes.map((p, i) => `${i ? "L" : "M"}${x(p.semanas_esperadas).toFixed(1)},${y(p.costo_decision).toFixed(1)}`).join("")
  const texto = (p: PuntoFrontera) => (
    <>
      <p className="font-mono text-sm text-papel tabular-nums">{bs(p.costo_decision)}</p>
      <p className="text-niebla">
        {CURVA[p.curva]}: termina en promedio la semana {dec(p.semanas_esperadas)}
        {p.costo_semana !== null ? `; cada semana ganada desde el punto anterior, ${bs(p.costo_semana)}` : ""}
        {p.eficiente ? "" : " (no está en la frontera: hay otra decisión más barata y más corta)"}
      </p>
    </>
  )

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="obra-frontera">
      <p className="font-display text-2xl">
        Hasta la recomendada, cada semana que se gana cuesta como mucho {bs(sig.costo_hasta)}
        {sig.costo !== null ? `; la siguiente costaría ${bs(sig.costo)}, más que los ${bs(sig.valor)} que vale una semana de atraso` : ""}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Cada punto es una decisión posible: lo que cuesta (renegociar, acelerar o las dos) contra la semana en que termina la
        obra en promedio en el Monte Carlo. La línea une las eficientes: ninguna otra termina antes por menos. Una semana de
        atraso vale como máximo {bs(frontera.valor_semana)} (gastos generales y multa): mientras ganar una semana cueste menos
        que eso, conviene seguir.
      </p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
        <Clave forma="linea" color={COLOR.turquesa}>Frontera eficiente</Clave>
        <Clave forma="punto" color={COLOR.ambar}>La recomendada</Clave>
        <Clave forma="punto" color={COLOR.gris}>Fuera de la frontera</Clave>
      </div>
      <div ref={ref} className="relative mt-2" style={{ height: alto }} onMouseLeave={() => setHover(null)}>
        {ancho > 0 && (
          <svg width={ancho} height={alto} role="group" aria-label="Frontera costo-plazo de las decisiones" data-grafica>
            {ticksY.map((v) => (
              <g key={v}>
                <line x1={m.izquierda} x2={ancho - m.derecha} y1={y(v)} y2={y(v)} stroke={COLOR.linea} />
                <text x={m.izquierda - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={COLOR.niebla}>
                  {miles(v)}
                </text>
              </g>
            ))}
            {ticksX.map((t) => (
              <text key={t} x={x(t)} y={alto - m.abajo + 16} textAnchor={anclaX(x(t), num(t), ancho)} fontSize={11} fill={COLOR.niebla}>
                {num(t)}
              </text>
            ))}
            <text x={(m.izquierda + ancho - m.derecha) / 2} y={alto - 4} textAnchor="middle" fontSize={11} fill={COLOR.niebla}>
              semana esperada de término
            </text>
            <text x={4} y={12} fontSize={11} fill={COLOR.niebla}>
              Bs
            </text>
            <path d={camino} fill="none" stroke={COLOR.turquesa} strokeWidth={2} strokeLinejoin="round" />
            {frontera.puntos.map((p, i) => {
              const cx = x(p.semanas_esperadas)
              const cy = y(p.costo_decision)
              const esActivo = p === activo
              const color = p.recomendado ? COLOR.ambar : p.eficiente ? COLOR.turquesa : COLOR.gris
              return (
                <g
                  key={i}
                  onMouseEnter={() => setHover(p)}
                  onClick={() => {
                    const j = eficientes.indexOf(p)
                    if (j >= 0) setIndice(j)
                  }}
                  className={p.eficiente ? "cursor-pointer" : undefined}
                >
                  <circle cx={cx} cy={cy} r={12} fill="transparent" />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={p.recomendado ? 7 : esActivo ? 6 : 4.5}
                    fill={p.eficiente ? color : COLOR.fondo}
                    stroke={p.eficiente ? COLOR.fondo : color}
                    strokeWidth={2}
                  />
                  {esActivo && !p.recomendado && <circle cx={cx} cy={cy} r={9} fill="none" stroke={COLOR.papel} strokeWidth={1.5} />}
                  {p.recomendado && (
                    <text x={cx - 10} y={cy + 16} dy="0.32em" textAnchor="end" fontSize={11} fill={COLOR.papel} fontWeight={600}>
                      recomendada
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {hover && (
          <Punta x={x(hover.semanas_esperadas)} y={y(hover.costo_decision)} ancho={ancho}>
            {texto(hover)}
          </Punta>
        )}
      </div>
      <label className="mt-3 block text-sm">
        <span className="text-niebla">Recorre la frontera, de no hacer nada a lo más caro</span>
        <input
          type="range"
          min={0}
          max={eficientes.length - 1}
          step={1}
          value={indice}
          onChange={(e) => setIndice(Number(e.target.value))}
          className="mt-1 w-full"
          aria-label="Punto de la frontera"
          aria-valuetext={`${bs(activo.costo_decision)}, semana ${dec(activo.semanas_esperadas)}`}
        />
      </label>
      <p className="mt-1 text-sm" aria-live="polite" data-testid="obra-frontera-punto">
        <span className="font-medium">
          Gastar {bs(activo.costo_decision)}
          {activo.costo_decision > 0 ? ` (${CURVA[activo.curva]})` : " (no hacer nada)"}
        </span>
        <span className="text-niebla">
          : termina en promedio la semana {dec(activo.semanas_esperadas)} y a tiempo en el {pct(activo.p_a_tiempo)} de los futuros del
          Monte Carlo.
          {activo.costo_semana !== null
            ? ` Cada semana ganada desde el punto anterior cuesta ${bs(activo.costo_semana)}: ${activo.costo_semana <= frontera.valor_semana ? "menos" : "más"} de lo que vale una semana de atraso.`
            : ""}
          {activo.ahorro_simulado
            ? ` En la obra simulada ahorra ${bs(activo.ahorro_simulado)} frente a no hacer nada (error estándar ${bs(activo.ahorro_simulado_error)}).`
            : ""}
          {activo.recomendado ? " Es la recomendada." : ""}
        </span>
      </p>
    </div>
  )
}

/**
 * Lo que prometía el Monte Carlo con que se eligió contra lo que ahorra cada decisión aplicada a
 * la obra simulada en otros futuros, con su intervalo de 95 %.
 */
export function ObraVerificacion({
  verificacion,
  nombres,
}: {
  verificacion: Verificacion
  nombres: Record<string, string>
}) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [hover, setHover] = useState<string | null>(null)
  const opciones = verificacion.opciones.filter((o) => o.id !== "nada")
  const recomendada = opciones.find((o) => o.id === verificacion.recomendada)
  const maximo = Math.max(...opciones.flatMap((o) => [o.ahorro_montecarlo, o.ahorro_ic95[1]]))
  const ticks = marcas(0, maximo, ancho < 520 ? 3 : 5)
  const m = { izquierda: 8, derecha: 70 }
  const x = escala([0, ticks[ticks.length - 1]], [m.izquierda, Math.max(m.izquierda + 1, ancho - m.derecha)])
  const fila = 74
  const alto = opciones.length * fila + 24
  const barra = 14

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="obra-verificacion">
      <p className="font-display text-2xl">
        {recomendada
          ? `El Monte Carlo prometía ${bs(recomendada.ahorro_montecarlo)}; en la obra simulada, la recomendada ahorra ${bs(recomendada.ahorro_simulado)}`
          : "Lo que prometía el Monte Carlo y lo que ahorra cada opción en la obra simulada"}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Ahorro frente a no hacer nada, en Bs. La barra gris es lo que prometía el Monte Carlo PERT con que se elige; la de color,
        lo que ahorra la misma decisión aplicada a la obra simulada en {num(verificacion.futuros)} futuros, con su intervalo de
        95 %. {verificacion.gana ? `La recomendada sigue siendo la más barata (en el ${num(verificacion.frecuencia_mejor * 100)} % de los futuros).` : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
        <Clave forma="barra" color={COLOR.gris}>Prometía el Monte Carlo</Clave>
        <Clave forma="barra" color={COLOR.turquesa}>Obra simulada (con IC 95 %)</Clave>
        <Clave forma="barra" color={COLOR.ambar}>La recomendada, simulada</Clave>
      </div>
      <div ref={ref} className="relative mt-2" style={{ height: alto }} onMouseLeave={() => setHover(null)}>
        {ancho > 0 && (
          <svg width={ancho} height={alto} role="group" aria-label="Ahorro prometido y ahorro simulado por opción" data-grafica>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={0} y2={alto - 20} stroke={t === 0 ? COLOR.eje : COLOR.linea} />
                <text x={x(t)} y={alto - 4} textAnchor={anclaX(x(t), miles(t), ancho)} fontSize={11} fill={COLOR.niebla}>
                  {miles(t)}
                </text>
              </g>
            ))}
            {opciones.map((o, i) => {
              const y0 = i * fila + 20
              const esRecomendada = o.id === verificacion.recomendada
              return (
                <g
                  key={o.id}
                  tabIndex={0}
                  className="outline-none"
                  aria-label={`${nombres[o.id] ?? o.id}: prometía ${bs(o.ahorro_montecarlo)}; simulado ${bs(o.ahorro_simulado)}, IC 95 % ${bs(o.ahorro_ic95[0])} a ${bs(o.ahorro_ic95[1])}`}
                  onMouseEnter={() => setHover(o.id)}
                  onFocus={() => setHover(o.id)}
                  onBlur={() => setHover(null)}
                >
                  <rect x={0} y={y0 - 18} width={ancho} height={fila} fill={hover === o.id ? "#151c26" : "transparent"} />
                  <text x={m.izquierda} y={y0 - 4} fontSize={11.5} fill={COLOR.papel} fontWeight={esRecomendada ? 600 : 400}>
                    {nombres[o.id] ?? o.id}
                    {esRecomendada ? " · recomendada" : ""}
                  </text>
                  <rect x={x(0)} y={y0 + 2} width={Math.max(0, x(o.ahorro_montecarlo) - x(0))} height={barra} rx={3} fill={COLOR.gris} />
                  <text x={x(o.ahorro_montecarlo) + 6} y={y0 + 2 + barra / 2} dy="0.32em" fontSize={11} fill={COLOR.niebla}>
                    {miles(o.ahorro_montecarlo)}
                  </text>
                  <rect
                    x={x(0)}
                    y={y0 + 4 + barra}
                    width={Math.max(0, x(o.ahorro_simulado) - x(0))}
                    height={barra}
                    rx={3}
                    fill={esRecomendada ? COLOR.ambar : COLOR.turquesa}
                  />
                  <line
                    x1={x(o.ahorro_ic95[0])}
                    x2={x(o.ahorro_ic95[1])}
                    y1={y0 + 4 + barra * 1.5}
                    y2={y0 + 4 + barra * 1.5}
                    stroke={COLOR.papel}
                    strokeWidth={1.5}
                  />
                  {o.ahorro_ic95.map((v) => (
                    <line key={v} x1={x(v)} x2={x(v)} y1={y0 + 8 + barra} y2={y0 + barra * 2} stroke={COLOR.papel} strokeWidth={1.5} />
                  ))}
                  <text x={Math.max(x(o.ahorro_simulado), x(o.ahorro_ic95[1])) + 6} y={y0 + 4 + barra * 1.5} dy="0.32em" fontSize={11} fill={COLOR.papel}>
                    {miles(o.ahorro_simulado)}
                  </text>
                </g>
              )
            })}
          </svg>
        )}
      </div>
      <TablaDatos>
        <table className="w-full min-w-[520px]">
          <thead>
            <tr className="text-left text-niebla">
              <th className="py-1 font-normal">Opción</th>
              <th className="py-1 text-right font-normal">Cuesta</th>
              <th className="py-1 text-right font-normal">Prometía</th>
              <th className="py-1 text-right font-normal">Simulado (IC 95 %)</th>
              <th className="py-1 text-right font-normal">A tiempo, simulado</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {opciones.map((o) => (
              <tr key={o.id} className="border-t border-linea">
                <td className="py-1 font-sans">{nombres[o.id] ?? o.id}</td>
                <td className="py-1 text-right">{bs(o.costo_decision)}</td>
                <td className="py-1 text-right">{bs(o.ahorro_montecarlo)}</td>
                <td className="py-1 text-right">
                  {bs(o.ahorro_simulado)} ({miles(o.ahorro_ic95[0])} a {miles(o.ahorro_ic95[1])})
                </td>
                <td className="py-1 text-right">{pct(o.p_a_tiempo_simulado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaDatos>
    </div>
  )
}
