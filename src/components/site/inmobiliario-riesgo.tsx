"use client"

import { useState } from "react"

import { COLOR, Clave, Selector, TablaDatos, anclaX, escala, marcas, useAncho } from "@/components/site/graficas"
import { eje, num } from "@/lib/site/format"

const ejeUsd = (valor: number) => (valor === 0 ? "0" : valor >= 1e6 ? `${eje(valor / 1e6)} M` : `${num(valor / 1000)} mil`)

export type Escalon = { clave: "equilibrio" | "pedido" | "confianza"; precio: number; prob: number; prob_asimetrica: number }
export type Veredicto = { conviene_caso_base: boolean; confianza_exigida: number; escalones: Escalon[] }
type Resumen = { prob_van_negativo: number; confianza: { confianza: number; precio: number }[] }
export type Riesgo = Resumen & {
  simulaciones: number
  /** 101 percentiles del precio máximo del terreno: P(VAN ≥ 0 | terreno a X) = fracción por encima de X. */
  percentiles_precio_maximo: number[]
  variantes: { sin_correlaciones: Resumen; asimetrica: Resumen }
}

type Variante = "principal" | "sin_correlaciones" | "asimetrica"
const VARIANTES: { valor: Variante; nombre: string; ayuda: string }[] = [
  { valor: "principal", nombre: "Principal", ayuda: "rangos triangulares con las correlaciones del caso" },
  { valor: "sin_correlaciones", nombre: "Sin correlaciones", ayuda: "los mismos rangos, cada variable por su lado" },
  { valor: "asimetrica", nombre: "Rangos asimétricos", ayuda: "rangos que caen más de lo que suben" },
]
const NOMBRE_ESCALON: Record<Escalon["clave"], string> = {
  equilibrio: "precio máximo del caso base",
  pedido: "precio pedido",
  confianza: "con la confianza exigida",
}
const CORTO_ESCALON: Record<Escalon["clave"], string> = { equilibrio: "equilibrio", pedido: "pedido", confianza: "80 %" }

const usd = (valor: number) => `${valor < 0 ? "−" : ""}USD ${num(Math.abs(valor))}`
const pct = (fraccion: number) => `${num(fraccion * 100)} %`

/** P(VAN ≥ 0) pagando `precio`, con los 101 percentiles del precio máximo (interpolando entre percentiles). */
export function probPrincipal(percentiles: number[], precio: number) {
  const n = percentiles.length - 1
  if (precio <= percentiles[0]) return 1
  if (precio >= percentiles[n]) return 0
  let k = 0
  while (k < n - 1 && percentiles[k + 1] <= precio) k += 1
  const tramo = percentiles[k + 1] - percentiles[k]
  return 1 - (k + (tramo > 0 ? (precio - percentiles[k]) / tramo : 0)) / n
}

/**
 * Los puntos que el JSON trae de una variante: los precios de `confianza`, el precio pedido (con
 * 1 − P(VAN < 0)) y, en la asimétrica, los tres escalones del veredicto. Ordenados por precio.
 */
function puntosVariante(variante: Exclude<Variante, "principal">, riesgo: Riesgo, veredicto: Veredicto) {
  const resumen = riesgo.variantes[variante]
  const pedido = veredicto.escalones.find((e) => e.clave === "pedido")
  const lista = resumen.confianza.map((c) => ({ precio: c.precio, prob: c.confianza }))
  if (pedido) lista.push({ precio: pedido.precio, prob: 1 - resumen.prob_van_negativo })
  if (variante === "asimetrica") for (const e of veredicto.escalones) lista.push({ precio: e.precio, prob: e.prob_asimetrica })
  const unicos = new Map<number, number>()
  for (const p of lista) unicos.set(p.precio, p.prob)
  return [...unicos.entries()].map(([precio, prob]) => ({ precio, prob })).sort((a, b) => a.precio - b.precio)
}

/** Entre qué probabilidades queda `precio` en una variante: la curva baja con el precio, así que los vecinos la acotan. */
function cotas(puntos: { precio: number; prob: number }[], precio: number) {
  const exacto = puntos.find((p) => p.precio === precio)
  if (exacto) return { desde: exacto.prob, hasta: exacto.prob }
  const antes = [...puntos].reverse().find((p) => p.precio < precio)
  const despues = puntos.find((p) => p.precio > precio)
  return { desde: despues ? despues.prob : 0, hasta: antes ? antes.prob : 1 }
}

/**
 * Cuánto pagar por el lote, con riesgo: la probabilidad de que el capital rinda la tasa exigida
 * según el precio, con un deslizador, las tres variantes del Monte Carlo y los tres escalones del
 * veredicto marcados.
 */
export function InmobiliarioRiesgo({ riesgo, veredicto, tasa }: { riesgo: Riesgo; veredicto: Veredicto; tasa: number }) {
  const pedido = veredicto.escalones.find((e) => e.clave === "pedido")
  const [precio, setPrecio] = useState(pedido?.precio ?? 650_000)
  const [variante, setVariante] = useState<Variante>("principal")
  const [ref, ancho] = useAncho<HTMLDivElement>()

  const escalonPedido = pedido ?? veredicto.escalones[0]
  const xMax = Math.ceil((Math.max(...veredicto.escalones.map((e) => e.precio)) * 1.45) / 100_000) * 100_000
  const alto = ancho < 520 ? 280 : 320
  const m = { arriba: 40, derecha: 14, abajo: 38, izquierda: 40 }
  const x = escala([0, xMax], [m.izquierda, ancho - m.derecha])
  const y = escala([0, 1], [alto - m.abajo, m.arriba])
  const ticksX = marcas(0, xMax, ancho < 520 ? 3 : 6).filter((t) => t <= xMax)
  const q = riesgo.percentiles_precio_maximo
  const curva = Array.from({ length: 121 }, (_, i) => (i / 120) * xMax)
  const camino = curva.map((p, i) => `${i ? "L" : "M"}${x(p).toFixed(1)},${y(probPrincipal(q, p)).toFixed(1)}`).join("")
  const puntos = {
    sin_correlaciones: puntosVariante("sin_correlaciones", riesgo, veredicto),
    asimetrica: puntosVariante("asimetrica", riesgo, veredicto),
  }
  const exacto = veredicto.escalones.find((e) => e.precio === precio)
  const prob = exacto ? exacto.prob : probPrincipal(q, precio)
  const rango = variante === "principal" ? null : cotas(puntos[variante], precio)
  const exactoVariante = variante === "asimetrica" && exacto ? exacto.prob_asimetrica : null

  const cifra =
    variante === "principal"
      ? pct(prob)
      : exactoVariante !== null
        ? pct(exactoVariante)
        : rango && rango.desde === rango.hasta
          ? pct(rango.desde)
          : rango
            ? `${num(rango.desde * 100)} a ${num(rango.hasta * 100)} %`
            : "—"
  const ayudaVariante = VARIANTES.find((v) => v.valor === variante)!.ayuda

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="inmobiliario-riesgo">
      <p className="font-display text-2xl">
        Al precio pedido, {pct(escalonPedido.prob)} de llegar al {num(tasa * 100)} % que exiges; con{" "}
        {pct(veredicto.confianza_exigida)} de confianza, no más de {usd(veredicto.escalones.find((e) => e.clave === "confianza")?.precio ?? 0)}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Probabilidad de que tu capital rinda al menos lo que exiges según lo que pagues por el lote, con los supuestos del caso
        base y {num(riesgo.simulaciones)} simulaciones de Monte Carlo de precio de venta, costo de obra, ritmo de ventas y tasas.
        La curva principal sale de los 101 percentiles del precio máximo; de las otras dos variantes el repo exporta solo{" "}
        {puntos.sin_correlaciones.length} y {puntos.asimetrica.length} puntos, así que para ellas se da el rango entre los dos
        puntos vecinos.
      </p>

      <Selector className="mt-4" etiqueta="Variante:" valor={variante} alCambiar={setVariante} opciones={VARIANTES} />
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_17rem]">
        <div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
            <Clave forma="linea" color={variante === "principal" ? COLOR.ambar : COLOR.gris}>
              Principal (101 percentiles)
            </Clave>
            <Clave forma="punto" color={variante === "sin_correlaciones" ? COLOR.ambar : COLOR.gris}>
              Sin correlaciones (puntos exportados)
            </Clave>
            <Clave forma="rombo" color={variante === "asimetrica" ? COLOR.ambar : COLOR.gris}>
              Asimétrica (puntos exportados)
            </Clave>
          </div>
          <div ref={ref} className="relative mt-2" style={{ height: alto }}>
            {ancho > 0 && (
              <svg width={ancho} height={alto} role="img" aria-label={`Probabilidad de llegar a la tasa exigida según el precio del lote; pagando ${usd(precio)}, ${cifra}`} data-grafica>
                {[0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => (
                  <g key={v}>
                    <line x1={m.izquierda} x2={ancho - m.derecha} y1={y(v)} y2={y(v)} stroke={COLOR.linea} />
                    <text x={m.izquierda - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={COLOR.niebla}>
                      {num(v * 100)} %
                    </text>
                  </g>
                ))}
                {ticksX.map((t) => (
                  <text key={t} x={x(t)} y={alto - m.abajo + 16} textAnchor={anclaX(x(t), ejeUsd(t), ancho)} fontSize={11} fill={COLOR.niebla}>
                    {ejeUsd(t)}
                  </text>
                ))}
                <text x={(m.izquierda + ancho - m.derecha) / 2} y={alto - 4} textAnchor="middle" fontSize={11} fill={COLOR.niebla}>
                  precio del lote (USD)
                </text>
                <line
                  x1={m.izquierda}
                  x2={ancho - m.derecha}
                  y1={y(veredicto.confianza_exigida)}
                  y2={y(veredicto.confianza_exigida)}
                  stroke={COLOR.niebla}
                  strokeDasharray="4 4"
                />
                {veredicto.escalones.map((e, i) => (
                  <g key={e.clave}>
                    <line x1={x(e.precio)} x2={x(e.precio)} y1={18 + (i % 2) * 12} y2={alto - m.abajo} stroke={COLOR.eje} />
                    <text
                      x={x(e.precio)}
                      y={13 + (i % 2) * 12}
                      textAnchor="middle"
                      fontSize={11}
                      fill={COLOR.papel}
                    >
                      {CORTO_ESCALON[e.clave]}
                    </text>
                  </g>
                ))}
                <path
                  d={camino}
                  fill="none"
                  stroke={variante === "principal" ? COLOR.ambar : COLOR.gris}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                {(["sin_correlaciones", "asimetrica"] as const).map((v) => {
                  const activa = v === variante
                  const color = activa ? COLOR.ambar : COLOR.gris
                  const lista = puntos[v].filter((p) => p.precio >= 0 && p.precio <= xMax)
                  return (
                    <g key={v} opacity={activa ? 1 : 0.55}>
                      {activa && (
                        <path
                          d={lista.map((p, i) => `${i ? "L" : "M"}${x(p.precio).toFixed(1)},${y(p.prob).toFixed(1)}`).join("")}
                          fill="none"
                          stroke={color}
                          strokeWidth={1}
                          strokeDasharray="2 4"
                        />
                      )}
                      {lista.map((p) =>
                        v === "asimetrica" ? (
                          <rect
                            key={p.precio}
                            x={x(p.precio) - 4.5}
                            y={y(p.prob) - 4.5}
                            width={9}
                            height={9}
                            transform={`rotate(45 ${x(p.precio)} ${y(p.prob)})`}
                            fill={color}
                            stroke={COLOR.fondo}
                            strokeWidth={2}
                          />
                        ) : (
                          <circle key={p.precio} cx={x(p.precio)} cy={y(p.prob)} r={4.5} fill={color} stroke={COLOR.fondo} strokeWidth={2} />
                        )
                      )}
                    </g>
                  )
                })}
                <line x1={x(precio)} x2={x(precio)} y1={m.arriba} y2={alto - m.abajo} stroke={COLOR.papel} strokeWidth={1.5} />
                <circle cx={x(precio)} cy={y(prob)} r={5} fill={COLOR.papel} stroke={COLOR.fondo} strokeWidth={2} />
              </svg>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-sm">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-niebla">Lo que pagas por el lote</span>
              <span className="font-mono tabular-nums" data-testid="inmobiliario-precio">
                {usd(precio)}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={xMax}
              step={5000}
              value={precio}
              onChange={(e) => setPrecio(Number(e.target.value))}
              className="mt-1 w-full"
              aria-label="Precio del lote"
            />
          </label>
          <div className="rounded-xl bg-panel-2 p-4">
            <p className="text-3xl font-medium" data-testid="inmobiliario-probabilidad" aria-live="polite">
              {cifra}
            </p>
            <p className="mt-1 text-sm text-niebla">
              de probabilidad de que tu capital rinda al menos el {num(tasa * 100)} % anual pagando {usd(precio)}, con la variante{" "}
              {VARIANTES.find((v) => v.valor === variante)!.nombre.toLowerCase()} ({ayudaVariante}).
              {variante !== "principal" && exactoVariante === null && rango && rango.desde !== rango.hasta
                ? " Entre dos puntos exportados: el valor exacto no está en el JSON."
                : ""}
            </p>
          </div>
          <div role="group" aria-label="Ir a un escalón del veredicto" className="flex flex-wrap gap-2">
            {veredicto.escalones.map((e) => (
              <button
                key={e.clave}
                type="button"
                onClick={() => setPrecio(e.precio)}
                aria-pressed={precio === e.precio}
                className="rounded-lg border border-linea px-3 py-1.5 text-left text-xs hover:border-niebla aria-pressed:border-ambar aria-pressed:text-ambar"
              >
                {NOMBRE_ESCALON[e.clave][0].toUpperCase() + NOMBRE_ESCALON[e.clave].slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <TablaDatos>
        <table className="w-full min-w-[420px]">
          <thead>
            <tr className="text-left text-niebla">
              <th className="py-1 font-normal">Escalón</th>
              <th className="py-1 text-right font-normal">Precio del lote</th>
              <th className="py-1 text-right font-normal">Principal</th>
              <th className="py-1 text-right font-normal">Rangos asimétricos</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {veredicto.escalones.map((e) => (
              <tr key={e.clave} className="border-t border-linea">
                <td className="py-1 font-sans">{NOMBRE_ESCALON[e.clave]}</td>
                <td className="py-1 text-right">{usd(e.precio)}</td>
                <td className="py-1 text-right">{pct(e.prob)}</td>
                <td className="py-1 text-right">{pct(e.prob_asimetrica)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaDatos>
    </div>
  )
}
