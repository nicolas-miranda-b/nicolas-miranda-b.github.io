"use client"

import { useState } from "react"

import { COLOR, Clave, Selector, TablaDatos, anclaX, escala, marcas, useAncho } from "@/components/site/graficas"
import { dec, decimales, num } from "@/lib/site/format"
import type { MetodosRuteo, PlanRecomendado, RobustezRuteo } from "@/lib/site/types"

const holguraTexto = (min: number) => (min === 0 ? "sin holgura" : `${min} min de holgura`)

/**
 * Cuántas entregas llegan tarde por día con cada holgura: el histograma de los días simulados,
 * en % de los días, con la misma escala para las tres holguras.
 */
export function RuteoHolgura({ robustez, recomendado }: { robustez: RobustezRuteo; recomendado: PlanRecomendado }) {
  const [holgura, setHolgura] = useState(recomendado.holgura_min)
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [foco, setFoco] = useState<number | null>(null)
  const plan = robustez.planes.find((p) => p.holgura_min === holgura) ?? robustez.planes[0]
  const sinHolgura = robustez.planes.find((p) => p.holgura_min === 0)
  const columnas = Math.max(...robustez.planes.map((p) => p.histograma_tardias.length))
  const total = plan.histograma_tardias.reduce((a, b) => a + b, 0)
  const datos = Array.from({ length: columnas }, (_, k) => {
    const dias = plan.histograma_tardias[k] ?? 0
    return { k, dias, parte: total ? dias / total : 0 }
  })
  const alto = ancho < 520 ? 240 : 270
  const m = { arriba: 22, derecha: 8, abajo: 40, izquierda: 40 }
  const y = escala([0, 1], [alto - m.abajo, m.arriba])
  const paso = (ancho - m.izquierda - m.derecha) / columnas
  const barra = Math.min(48, paso * 0.6)

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="ruteo-holgura">
      <p className="font-display text-2xl">
        Con {recomendado.holgura_min} minutos de holgura, alguna entrega llega tarde en el {dec(recomendado.p_alguna_tarde_pct)} %
        de los días{sinHolgura ? `; sin holgura, en el ${num(sinHolgura.p_alguna_tarde_pct)} %` : ""}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Los mismos 64 pedidos repartidos {num(robustez.dias_simulados)} veces con tráfico y tiempos de atención que varían como en
        un día real (supuestos). Cada barra es la parte de los días con esa cantidad de entregas fuera del horario del cliente.
        La holgura es cuántos minutos antes se cierra cada ventana al armar las rutas.
      </p>
      <Selector
        className="mt-4"
        etiqueta="Holgura al planificar:"
        valor={holgura}
        alCambiar={setHolgura}
        opciones={robustez.holguras_min.map((h) => ({
          valor: h,
          nombre: `${h} min${h === recomendado.holgura_min ? " (recomendada)" : h === 0 ? " (paso anterior)" : ""}`,
        }))}
      />
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_17rem]">
        <div ref={ref} className="relative" style={{ height: alto }} onMouseLeave={() => setFoco(null)}>
          {ancho > 0 && (
            <svg width={ancho} height={alto} role="group" aria-label={`Entregas tarde por día, ${holguraTexto(holgura)}`} data-grafica>
              {[0, 0.25, 0.5, 0.75, 1].map((v) => (
                <g key={v}>
                  <line x1={m.izquierda} x2={ancho - m.derecha} y1={y(v)} y2={y(v)} stroke={COLOR.linea} />
                  <text x={m.izquierda - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={COLOR.niebla}>
                    {num(v * 100)} %
                  </text>
                </g>
              ))}
              {datos.map((d) => {
                const cx = m.izquierda + paso * (d.k + 0.5)
                const tope = y(d.parte)
                const h = alto - m.abajo - tope
                return (
                  <g
                    key={d.k}
                    tabIndex={0}
                    aria-label={`${d.k} entregas tarde: ${num(d.dias)} días, ${dec(d.parte * 100)} %`}
                    className="outline-none"
                    onMouseEnter={() => setFoco(d.k)}
                    onFocus={() => setFoco(d.k)}
                    onBlur={() => setFoco(null)}
                  >
                    <rect x={cx - paso / 2} y={m.arriba} width={paso} height={alto - m.arriba - m.abajo} fill={foco === d.k ? "#151c26" : "transparent"} />
                    {h > 0 && (
                      <path
                        d={`M${cx - barra / 2},${alto - m.abajo}V${tope + Math.min(4, h)}Q${cx - barra / 2},${tope} ${cx - barra / 2 + Math.min(4, h)},${tope}H${cx + barra / 2 - Math.min(4, h)}Q${cx + barra / 2},${tope} ${cx + barra / 2},${tope + Math.min(4, h)}V${alto - m.abajo}Z`}
                        fill={d.k === 0 ? COLOR.turquesa : COLOR.coral}
                      />
                    )}
                    {(d.parte >= 0.005 || foco === d.k) && (
                      <text x={cx} y={tope - 6} textAnchor="middle" fontSize={11} fill={COLOR.papel}>
                        {d.parte >= 0.1 ? num(d.parte * 100) : dec(d.parte * 100)} %
                      </text>
                    )}
                    <text x={cx} y={alto - m.abajo + 16} textAnchor="middle" fontSize={11} fill={COLOR.niebla}>
                      {d.k}
                    </text>
                  </g>
                )
              })}
              <text x={(m.izquierda + ancho - m.derecha) / 2} y={alto - 4} textAnchor="middle" fontSize={11} fill={COLOR.niebla}>
                entregas tarde en el día
              </text>
            </svg>
          )}
        </div>
        <div className="space-y-2 text-sm" aria-live="polite" data-testid="ruteo-holgura-dato">
          <p className="text-3xl font-medium">{decimales(plan.tardias_media, 2)}</p>
          <p className="text-niebla">
            entregas tarde por día en promedio, {holguraTexto(plan.holgura_min)}; alguna en el {dec(plan.p_alguna_tarde_pct)} % de los
            días y{" "}
            {plan.tardias_p90 === 0 ? "ninguna en 9 de cada 10" : `${num(plan.tardias_p90)} o menos en 9 de cada 10`}.
          </p>
          <p className="text-niebla">
            {num(plan.camiones)} camiones, {dec(plan.km)} km y Bs {num(plan.costo_bs)} por día.
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
        <Clave forma="barra" color={COLOR.turquesa}>Días sin entregas tarde</Clave>
        <Clave forma="barra" color={COLOR.coral}>Días con alguna tarde</Clave>
      </div>
      <TablaDatos>
        <table className="w-full min-w-[420px]">
          <thead>
            <tr className="text-left text-niebla">
              <th className="py-1 font-normal">Holgura</th>
              {Array.from({ length: columnas }, (_, k) => (
                <th key={k} className="py-1 text-right font-normal">
                  {k} tarde
                </th>
              ))}
              <th className="py-1 text-right font-normal">Media</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {robustez.planes.map((p) => (
              <tr key={p.holgura_min} className="border-t border-linea">
                <td className="py-1 font-sans">{p.holgura_min} min</td>
                {Array.from({ length: columnas }, (_, k) => (
                  <td key={k} className="py-1 text-right">
                    {num(p.histograma_tardias[k] ?? 0)}
                  </td>
                ))}
                <td className="py-1 text-right">{decimales(p.tardias_media, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-niebla">Días de {num(robustez.dias_simulados)} con 0, 1, 2… entregas tarde.</p>
      </TablaDatos>
    </div>
  )
}

/**
 * Qué tan bueno es cada método: los minutos de manejo del día contra una cota inferior del óptimo.
 * El porcentaje sobre la cota es lo más que el plan puede estar por encima del óptimo.
 */
export function RuteoMetodos({ metodos, recomendado }: { metodos: MetodosRuteo; recomendado: PlanRecomendado }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const filas = [
    ...metodos.planes.map((p) => ({
      clave: p.clave,
      nombre: p.clave === "cvrptw" ? `${p.nombre}, sin holgura` : p.nombre,
      manejo: p.manejo_min,
      sobre: p.sobre_cota_pct,
      incumple: p.pedidos - p.a_tiempo,
      cajas: p.cajas_de_mas,
      recomendado: false,
    })),
    {
      clave: "recomendado",
      nombre: `El recomendado: con ventanas y ${recomendado.holgura_min} min de holgura`,
      manejo: recomendado.manejo_min,
      sobre: recomendado.sobre_cota_pct as number | null,
      incumple: recomendado.pedidos - recomendado.a_tiempo,
      cajas: 0,
      recomendado: true,
    },
  ]
  const ticks = marcas(0, Math.max(...filas.map((f) => f.manejo)), ancho < 520 ? 3 : 5)
  const m = { izquierda: 8, derecha: 104 }
  const x = escala([0, ticks[ticks.length - 1]], [m.izquierda, Math.max(m.izquierda + 1, ancho - m.derecha)])
  const fila = 44
  const alto = filas.length * fila + 26
  const masCerca = filas.filter((f) => !f.recomendado && f.sobre !== null && f.sobre < recomendado.sobre_cota_pct)
  const todosIncumplen = masCerca.length > 0 && masCerca.every((f) => f.incumple > 0)

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="ruteo-metodos">
      <p className="font-display text-2xl">
        El recomendado está como mucho {dec(recomendado.sobre_cota_pct)} % por encima del manejo óptimo
        {todosIncumplen ? "; los que quedan más cerca de la cota no cumplen los horarios" : ""}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Minutos de manejo del día normal con cada método, contra una cota inferior de {dec(metodos.cota_manejo_min)} minutos: ningún
        plan puede manejar menos. El porcentaje sobre la cota es lo más que cada plan puede estar por encima del óptimo («como
        mucho»), no la distancia exacta.
      </p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
        <Clave forma="barra" color={COLOR.ambar}>El recomendado</Clave>
        <Clave forma="barra" color={COLOR.turquesa}>Cumple capacidad y horarios</Clave>
        <Clave forma="barra" color={COLOR.gris}>Deja pedidos fuera de horario o pasa la capacidad</Clave>
        <Clave forma="linea" color={COLOR.papel}>Cota inferior</Clave>
      </div>
      <div ref={ref} className="relative mt-2" style={{ height: alto }}>
        {ancho > 0 && (
          <svg width={ancho} height={alto} role="img" aria-label="Minutos de manejo por método contra la cota inferior" data-grafica>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={0} y2={alto - 22} stroke={t === 0 ? COLOR.eje : COLOR.linea} />
                <text x={x(t)} y={alto - 6} textAnchor={anclaX(x(t), `${num(t)} min`, ancho)} fontSize={11} fill={COLOR.niebla}>
                  {num(t)} min
                </text>
              </g>
            ))}
            {filas.map((f, i) => {
              const y0 = i * fila + 20
              const cumple = f.incumple === 0 && f.cajas === 0
              const color = f.recomendado ? COLOR.ambar : cumple ? COLOR.turquesa : COLOR.gris
              const ancho_ = Math.max(0, x(f.manejo) - x(0))
              const nota = f.sobre === null ? "pasa la capacidad" : `como mucho +${dec(f.sobre)} %`
              return (
                <g key={f.clave}>
                  <path
                    d={`M${x(0)},${y0 + 2}H${x(0) + ancho_ - 4}Q${x(0) + ancho_},${y0 + 2} ${x(0) + ancho_},${y0 + 6}V${y0 + 14}Q${x(0) + ancho_},${y0 + 18} ${x(0) + ancho_ - 4},${y0 + 18}H${x(0)}Z`}
                    fill={color}
                  />
                  <text x={x(f.manejo) + 6} y={y0 + 10} dy="0.32em" fontSize={11} fill={f.recomendado ? COLOR.papel : COLOR.niebla}>
                    {nota}
                  </text>
                </g>
              )
            })}
            <line
              x1={x(metodos.cota_manejo_min)}
              x2={x(metodos.cota_manejo_min)}
              y1={8}
              y2={alto - 22}
              stroke={COLOR.papel}
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
            {/* Los rótulos van encima de la línea de la cota, con un borde del color del fondo para que se lean. */}
            {filas.map((f, i) => (
              <text
                key={f.clave}
                x={m.izquierda}
                y={i * fila + 16}
                fontSize={11}
                fill={f.recomendado ? COLOR.papel : COLOR.niebla}
                fontWeight={f.recomendado ? 600 : 400}
                stroke={COLOR.fondo}
                strokeWidth={3}
                paintOrder="stroke"
              >
                {f.nombre}
                {f.incumple > 0 ? ` · ${f.incumple} fuera de horario` : ""}
              </text>
            ))}
          </svg>
        )}
      </div>
      <TablaDatos>
        <table className="w-full min-w-[520px]">
          <thead>
            <tr className="text-left text-niebla">
              <th className="py-1 font-normal">Método</th>
              <th className="py-1 text-right font-normal">Manejo</th>
              <th className="py-1 text-right font-normal">Sobre la cota</th>
              <th className="py-1 text-right font-normal">Fuera de horario</th>
              <th className="py-1 text-right font-normal">Cajas de más</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {filas.map((f) => (
              <tr key={f.clave} className="border-t border-linea">
                <td className="py-1 font-sans">{f.nombre}</td>
                <td className="py-1 text-right">{dec(f.manejo)} min</td>
                <td className="py-1 text-right">{f.sobre === null ? "—" : `${dec(f.sobre)} %`}</td>
                <td className="py-1 text-right">{num(f.incumple)}</td>
                <td className="py-1 text-right">{num(f.cajas)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaDatos>
    </div>
  )
}
