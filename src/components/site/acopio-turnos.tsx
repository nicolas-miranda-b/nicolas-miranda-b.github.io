"use client"

import { useState } from "react"

import { diasCola } from "@/components/site/acopio-red"
import { COLOR, Clave, Punta, Selector, TablaDatos, anclaX, escala, marcas, useAncho } from "@/components/site/graficas"
import { bs, dec, decimales, num } from "@/lib/site/format"
import type { ColaHoraria, DecisionRevisada, FilaSensibilidadHoraria, RedAcopio } from "@/lib/site/types"

type CostoPorTurnos = NonNullable<RedAcopio["costo_por_turnos"]>

/** Bs en millones con dos decimales, para el eje: 15,06 */
const millones = (valor: number) => decimales(valor / 1e6, 2)
/** −70 mil · 0 · 136 mil, para el eje del ahorro. */
const milesEje = (valor: number) => (valor === 0 ? "0" : `${valor < 0 ? "−" : ""}${num(Math.abs(valor) / 1000)} mil`)
const conSigno = (valor: number) => `${valor < 0 ? "−" : "+"}${bs(Math.abs(valor))}`

/**
 * Cuántos turnos: la cuenta semanal (la mejor decisión entera con cada cantidad de turnos) contra
 * las cuatro reglas de cola tolerada revisadas con la fila hora por hora. Dentro de muestra, como
 * se eligió la regla.
 */
export function AcopioTurnos({ costo, cola, revisada }: { costo: CostoPorTurnos; cola: ColaHoraria; revisada: DecisionRevisada }) {
  const [regla, setRegla] = useState(cola.dias_cola_elegida)
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [punta, setPunta] = useState<{ x: number; y: number; texto: React.ReactNode } | null>(null)
  const elegida = cola.reglas.find((r) => r.dias_cola === cola.dias_cola_elegida)
  const activa = cola.reglas.find((r) => r.dias_cola === regla) ?? cola.reglas[0]
  const semanal = cola.reglas.find((r) => r.dias_cola === cola.dias_cola_caso)

  const alto = ancho < 520 ? 300 : 340
  const m = { arriba: 18, derecha: 16, abajo: 38, izquierda: 46 }
  const xMax = Math.max(costo.turnos[costo.turnos.length - 1], ...cola.reglas.map((r) => r.turnos_total))
  const valores = [...costo.costo_bs, ...cola.reglas.map((r) => r.costo_revisado_bs)]
  const yMin = Math.min(...valores)
  const yMax = Math.max(...valores)
  const holgura = (yMax - yMin) * 0.04
  const ticksY = marcas(yMin - holgura, yMax + holgura, 5)
  const x = escala([0, xMax], [m.izquierda, ancho - m.derecha])
  const y = escala([ticksY[0], ticksY[ticksY.length - 1]], [alto - m.abajo, m.arriba])
  const ticksX = marcas(0, xMax, ancho < 520 ? 4 : 8).filter((t) => t <= xMax)
  const camino = costo.turnos.map((t, i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(costo.costo_bs[i]).toFixed(1)}`).join("")
  const iMin = costo.turnos.indexOf(costo.minimo)

  const sobreLinea = (evento: React.MouseEvent<SVGRectElement>) => {
    const caja = evento.currentTarget.getBoundingClientRect()
    const t = Math.round(((evento.clientX - caja.left) / caja.width) * xMax)
    const i = costo.turnos.indexOf(Math.max(0, Math.min(xMax, t)))
    if (i < 0) return setPunta(null)
    setPunta({
      x: x(costo.turnos[i]),
      y: y(costo.costo_bs[i]),
      texto: (
        <>
          <p className="font-mono text-sm text-papel tabular-nums">{bs(costo.costo_bs[i])}</p>
          <p className="text-niebla">
            {costo.turnos[i]} turnos, cuenta semanal{costo.turnos[i] === costo.minimo ? " (su mínimo)" : ""}
          </p>
        </>
      ),
    })
  }
  const textoRegla = (r: ColaHoraria["reglas"][number]) => (
    <>
      <p className="font-mono text-sm text-papel tabular-nums">{bs(r.costo_revisado_bs)}</p>
      <p className="text-niebla">
        Cola tolerada de {diasCola(r.dias_cola)}: {r.turnos_total} turnos{r.silo_t ? ` y ${num(r.silo_t)} t de silo` : ""}, revisada
        hora por hora
      </p>
    </>
  )

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="acopio-turnos">
      <p className="font-display text-2xl">
        La cuenta semanal pide {costo.minimo} turnos; cobrando la fila hora por hora, conviene reservar {revisada.turnos_total}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Costo medio por campaña en millones de Bs, con las {revisada.dentro_de_muestra.n_campanas} campañas y su cosecha
        pronosticada (dentro de muestra, como se eligió la regla). La línea es la mejor decisión entera con cada cantidad de
        turnos según la cuenta semanal, que no ve la fila; los puntos, el mismo programa con cada cola tolerada, pasado por la
        simulación de camiones, que cobra la soya que se va de la fila.
      </p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
        <Clave forma="linea" color={COLOR.niebla}>Cuenta semanal</Clave>
        <Clave forma="punto" color={COLOR.turquesa}>Revisada hora por hora</Clave>
        <Clave forma="punto" color={COLOR.ambar}>La regla elegida abajo</Clave>
      </div>
      <div ref={ref} className="relative mt-2" style={{ height: alto }} onMouseLeave={() => setPunta(null)}>
        {ancho > 0 && (
          <svg width={ancho} height={alto} role="group" aria-label="Costo por campaña según los turnos reservados" data-grafica>
            {ticksY.map((v) => (
              <g key={v}>
                <line x1={m.izquierda} x2={ancho - m.derecha} y1={y(v)} y2={y(v)} stroke={COLOR.linea} />
                <text x={m.izquierda - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={COLOR.niebla}>
                  {millones(v)}
                </text>
              </g>
            ))}
            {ticksX.map((t) => (
              <text key={t} x={x(t)} y={alto - m.abajo + 16} textAnchor={anclaX(x(t), num(t), ancho)} fontSize={11} fill={COLOR.niebla}>
                {num(t)}
              </text>
            ))}
            <text x={(m.izquierda + ancho - m.derecha) / 2} y={alto - 4} textAnchor="middle" fontSize={11} fill={COLOR.niebla}>
              turnos extra reservados
            </text>
            <path d={camino} fill="none" stroke={COLOR.niebla} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {iMin >= 0 && (
              <g>
                <circle cx={x(costo.minimo)} cy={y(costo.costo_bs[iMin])} r={4} fill={COLOR.niebla} stroke={COLOR.fondo} strokeWidth={2} />
                <text x={x(costo.minimo)} y={y(costo.costo_bs[iMin]) + 18} textAnchor="middle" fontSize={11} fill={COLOR.niebla}>
                  mínimo semanal: {costo.minimo}
                </text>
              </g>
            )}
            <rect
              x={m.izquierda}
              y={m.arriba}
              width={Math.max(0, ancho - m.izquierda - m.derecha)}
              height={alto - m.arriba - m.abajo}
              fill="transparent"
              onMouseMove={sobreLinea}
            />
            {punta && <line x1={punta.x} x2={punta.x} y1={m.arriba} y2={alto - m.abajo} stroke={COLOR.eje} pointerEvents="none" />}
            {cola.reglas.map((r) => {
              const cx = x(r.turnos_total)
              const cy = y(r.costo_revisado_bs)
              const activo = r.dias_cola === regla
              const esElegida = r.dias_cola === cola.dias_cola_elegida
              return (
                <g
                  key={r.dias_cola}
                  tabIndex={0}
                  role="button"
                  aria-pressed={activo}
                  aria-label={`Cola tolerada de ${diasCola(r.dias_cola)}: ${r.turnos_total} turnos, ${bs(r.costo_revisado_bs)} por campaña revisado hora por hora`}
                  className="cursor-pointer outline-none [&:focus-visible>circle:first-child]:stroke-papel"
                  onClick={() => setRegla(r.dias_cola)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      setRegla(r.dias_cola)
                    }
                  }}
                  onMouseEnter={() => setPunta({ x: cx, y: cy, texto: textoRegla(r) })}
                  onFocus={() => setPunta({ x: cx, y: cy, texto: textoRegla(r) })}
                  onBlur={() => setPunta(null)}
                >
                  <circle cx={cx} cy={cy} r={14} fill="transparent" stroke="transparent" strokeWidth={1.5} />
                  <circle cx={cx} cy={cy} r={activo ? 7 : 5.5} fill={activo ? COLOR.ambar : COLOR.turquesa} stroke={COLOR.fondo} strokeWidth={2} />
                  {esElegida && (
                    <text x={cx - 12} y={cy} dy="0.32em" textAnchor="end" fontSize={11} fill={COLOR.papel} fontWeight={600}>
                      la recomendada: {r.turnos_total}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {punta && (
          <Punta x={punta.x} y={punta.y} ancho={ancho}>
            {punta.texto}
          </Punta>
        )}
      </div>

      <Selector
        className="mt-3"
        etiqueta="Cola tolerada al cierre de la semana:"
        valor={regla}
        alCambiar={setRegla}
        opciones={cola.reglas.map((r) => ({
          valor: r.dias_cola,
          nombre: `${diasCola(r.dias_cola)}${r.dias_cola === cola.dias_cola_caso ? " (programa semanal)" : ""}${r.dias_cola === cola.dias_cola_elegida ? " (elegida)" : ""}`,
        }))}
      />
      <p className="mt-2 text-sm" aria-live="polite" data-testid="acopio-regla">
        <span className="font-medium">
          {activa.turnos_total} turnos{activa.silo_t ? ` y ${num(activa.silo_t)} t de silo bolsa` : ""}
        </span>
        <span className="text-niebla">
          {" "}
          con {diasCola(activa.dias_cola)} de cola tolerada: {bs(activa.costo_revisado_bs)} por campaña revisado hora por hora (
          {bs(activa.costo_semanal_bs)} en la cuenta semanal); se van {num(activa.sin_atender_t)} t de la fila por campaña, un camión
          espera {dec(activa.espera_media_h)} h en promedio y {activa.campanas_mas_de_500_t} de las{" "}
          {revisada.dentro_de_muestra.n_campanas} campañas pierden más de 500 t.
          {elegida && semanal && activa.dias_cola === elegida.dias_cola
            ? ` Frente a los ${semanal.turnos_total} turnos del programa semanal, ${bs(semanal.costo_revisado_bs - elegida.costo_revisado_bs)} menos por campaña.`
            : ""}
        </span>
      </p>
    </div>
  )
}

/**
 * La recomendada frente al programa semanal con cada supuesto de llegada cambiado de a uno: ahorro
 * por campaña fuera de muestra. A la derecha del cero ganan los turnos recomendados.
 */
export function AcopioSensibilidad({ revisada }: { revisada: DecisionRevisada }) {
  const sens = revisada.sensibilidad_horaria
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [activa, setActiva] = useState<string | null>(null)
  if (!sens) return null
  const filas = sens.filas
  const semanal = revisada.programa_semanal.turnos_total
  const pierden = filas.filter((f) => !f.gana)
  const ahorros = filas.map((f) => f.ahorro_frente_a_semanal_bs.fuera)
  const ticks = marcas(Math.min(0, ...ahorros), Math.max(0, ...ahorros), ancho < 520 ? 4 : 6)
  const m = { izquierda: 8, derecha: 16 }
  const x = escala([ticks[0], ticks[ticks.length - 1]], [m.izquierda, Math.max(m.izquierda + 1, ancho - m.derecha)])
  const fila = 46
  const titulo = (f: FilaSensibilidadHoraria) => (f.clave === "caso" ? "Supuestos del caso" : `${f.supuesto}: ${f.valor}`)
  // En el celular, el rótulo largo va en dos renglones (el supuesto y su valor) y la fila crece.
  const partido = (f: FilaSensibilidadHoraria) => f.clave !== "caso" && titulo(f).length * 6.4 > ancho - m.izquierda - 4
  const ys: number[] = []
  filas.forEach((f, i) => ys.push((i ? ys[i - 1] + fila : 30) + (partido(f) ? 14 : 0)))
  const alto = (ys[ys.length - 1] ?? 0) + 42
  const enfocada = filas.find((f) => f.clave === activa)

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="acopio-sensibilidad">
      <p className="font-display text-2xl">
        {pierden.length
          ? `${pierden.map((f) => f.frase.charAt(0).toUpperCase() + f.frase.slice(1)).join("; ")}, los ${revisada.turnos_total} turnos dejan de ganarle a los ${semanal}`
          : `Los ${revisada.turnos_total} turnos le ganan a los ${semanal} con todos los supuestos probados`}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Ahorro por campaña de reservar {revisada.turnos_total} turnos en vez de {semanal}, fuera de muestra, con cada supuesto de
        llegada a la balanza cambiado de a uno (los mismos planes, {sens.replicas} sorteos por campaña). A la derecha del cero
        ganan los {revisada.turnos_total}; a la izquierda, cuestan más.
      </p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
        <Clave forma="punto" color={COLOR.turquesa}>Ganan los {revisada.turnos_total}</Clave>
        <Clave forma="punto" color={COLOR.coral}>Cuestan más que los {semanal}</Clave>
      </div>
      <div ref={ref} className="relative mt-2" style={{ height: alto }} onMouseLeave={() => setActiva(null)}>
        {ancho > 0 && (
          <svg width={ancho} height={alto} role="group" aria-label="Ahorro de los turnos recomendados según el supuesto de llegada" data-grafica>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={0} y2={alto - 22} stroke={t === 0 ? COLOR.niebla : COLOR.linea} />
                <text x={x(t)} y={alto - 6} textAnchor={anclaX(x(t), milesEje(t), ancho)} fontSize={11} fill={COLOR.niebla}>
                  {milesEje(t)}
                </text>
              </g>
            ))}
            {filas.map((f, i) => {
              const cy = ys[i]
              const cx = x(f.ahorro_frente_a_semanal_bs.fuera)
              const valor = conSigno(f.ahorro_frente_a_semanal_bs.fuera)
              // El valor va del lado de afuera del punto; si no cabe, del otro lado del cero.
              const cabe = f.gana ? cx + 10 + valor.length * 6.2 <= ancho : cx - 10 - valor.length * 6.2 >= 0
              const xValor = cabe ? cx + (f.gana ? 10 : -10) : x(0) + (f.gana ? -10 : 10)
              const anclaValor = (f.gana ? cabe : !cabe) ? "start" : "end"
              const destacada = !f.gana || f.clave === "caso"
              const descripcion = `${titulo(f)}: ${f.gana ? "ahorran" : "cuestan"} ${bs(Math.abs(f.ahorro_frente_a_semanal_bs.fuera))} por campaña${f.gana ? "" : " más"}`
              return (
                <g
                  key={f.clave}
                  tabIndex={0}
                  aria-label={descripcion}
                  className="outline-none"
                  onMouseEnter={() => setActiva(f.clave)}
                  onFocus={() => setActiva(f.clave)}
                  onBlur={() => setActiva(null)}
                >
                  <rect
                    x={0}
                    y={cy - 26 - (partido(f) ? 14 : 0)}
                    width={ancho}
                    height={fila + (partido(f) ? 14 : 0)}
                    fill={activa === f.clave ? "#151c26" : "transparent"}
                  />
                  {partido(f) ? (
                    <text x={m.izquierda} y={cy - 26} fontSize={11.5} fill={destacada ? COLOR.papel : COLOR.niebla} fontWeight={destacada ? 600 : 400}>
                      <tspan x={m.izquierda}>{f.supuesto}:</tspan>
                      <tspan x={m.izquierda} dy={14}>
                        {f.valor}
                      </tspan>
                    </text>
                  ) : (
                    <text x={m.izquierda} y={cy - 12} fontSize={11.5} fill={destacada ? COLOR.papel : COLOR.niebla} fontWeight={destacada ? 600 : 400}>
                      {titulo(f)}
                    </text>
                  )}
                  <line x1={x(0)} x2={cx} y1={cy} y2={cy} stroke={f.gana ? COLOR.petroleo : COLOR.coral} strokeWidth={2} />
                  <circle cx={cx} cy={cy} r={destacada ? 6 : 5} fill={f.gana ? COLOR.turquesa : COLOR.coral} stroke={COLOR.fondo} strokeWidth={2} />
                  {destacada && (
                    <text x={xValor} y={cy} dy="0.32em" textAnchor={anclaValor} fontSize={11} fill={COLOR.papel}>
                      {valor}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {enfocada && (
          <Punta
            x={x(enfocada.ahorro_frente_a_semanal_bs.fuera)}
            y={ys[filas.indexOf(enfocada)]}
            ancho={ancho}
          >
            <p className="font-mono text-sm text-papel tabular-nums">{conSigno(enfocada.ahorro_frente_a_semanal_bs.fuera)} por campaña</p>
            <p className="text-niebla">
              {enfocada.frase.charAt(0).toUpperCase() + enfocada.frase.slice(1)}. Se van {num(enfocada.sin_atender_t.revisada)} t con{" "}
              {revisada.turnos_total} turnos y {num(enfocada.sin_atender_t.semanal)} t con {semanal}. Con este supuesto, la simulación
              elegiría {enfocada.turnos_elegidos} turnos.
            </p>
          </Punta>
        )}
      </div>
      <TablaDatos>
        <table className="w-full min-w-[520px]">
          <thead>
            <tr className="text-left text-niebla">
              <th className="py-1 font-normal">Supuesto</th>
              <th className="py-1 text-right font-normal">Ahorro fuera de muestra</th>
              <th className="py-1 text-right font-normal">Dentro de muestra</th>
              <th className="py-1 text-right font-normal">
                Se van ({revisada.turnos_total} / {semanal} turnos)
              </th>
              <th className="py-1 text-right font-normal">Elegiría</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {filas.map((f) => (
              <tr key={f.clave} className="border-t border-linea">
                <td className="py-1 font-sans">{titulo(f)}</td>
                <td className="py-1 text-right">{conSigno(f.ahorro_frente_a_semanal_bs.fuera)}</td>
                <td className="py-1 text-right">{conSigno(f.ahorro_frente_a_semanal_bs.dentro)}</td>
                <td className="py-1 text-right">
                  {num(f.sin_atender_t.revisada)} t / {num(f.sin_atender_t.semanal)} t
                </td>
                <td className="py-1 text-right">{f.turnos_elegidos} turnos</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaDatos>
    </div>
  )
}
