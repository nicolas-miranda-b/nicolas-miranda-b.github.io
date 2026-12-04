"use client"

import { useState } from "react"

import { COLOR, Punta, anclaX, escala, marcas, useAncho } from "@/components/site/graficas"
import {
  type Atlas,
  type Caso,
  type Estadistica,
  NOMBRE_ETAPA,
  type ProyectoAtlas,
  enVentana,
  entregaTexto,
  etapaDe,
  indiceMes,
  mesTexto,
  nombreProyecto,
  rangoEntrega,
} from "@/lib/site/atlas"
import { num } from "@/lib/site/format"
import { cn } from "@/lib/utils"

import { COLOR_ETAPA, tintaSobre } from "./atlas-colores"

const mesDeFecha = (iso: string) => {
  const [anio, mes] = iso.split("-").map(Number)
  return indiceMes(anio, mes)
}

/**
 * Línea de tiempo del corredor del caso: cada proyecto con entrega anunciada es una fila, con una
 * barra desde que se lo vio por primera vez hasta su entrega; la banda es la ventana alrededor de la
 * entrega propia. Los proyectos sin fecha van en un carril aparte: no se estima ninguna fecha.
 */
export function LineaTiempo({ datos, caso }: { datos: Atlas; caso: Caso }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [sobre, setSobre] = useState<{ p: ProyectoAtlas; x: number; y: number } | null>(null)
  const delCorredor = datos.proyectos.filter((p) => p.corredor === caso.corredor)
  const fechados = delCorredor
    .filter((p) => p.entrega)
    .sort((a, b) => rangoEntrega(a.entrega)![0] - rangoEntrega(b.entrega)![0])
  const sinFecha = delCorredor.filter((p) => !p.entrega)
  const corte = mesDeFecha(datos.fecha_datos)
  const desde = Math.min(corte, caso.entrega - caso.ventana) - 2
  const hasta = Math.max(caso.entrega + caso.ventana, ...fechados.map((p) => rangoEntrega(p.entrega)![1])) + 3
  // En pantallas angostas el nombre va arriba de su barra y la gráfica usa todo el ancho.
  const angosta = ancho < 520
  const izquierda = angosta ? 8 : Math.min(210, Math.max(150, Math.round(ancho * 0.3)))
  const derecha = 14
  const fila = angosta ? 42 : 32
  const arriba = 40
  const columnas = Math.max(1, Math.floor((ancho - izquierda - derecha - 8) / 15))
  const filasPuntos = Math.max(1, Math.ceil(sinFecha.length / columnas))
  const finFilas = arriba + Math.max(1, fechados.length) * fila + 10
  const baseSinFecha = finFilas + (angosta ? 36 : 22)
  const alto = baseSinFecha + (filasPuntos - 1) * 15 + 30
  const x = escala([desde, hasta], [izquierda, Math.max(izquierda + 40, ancho - derecha)])
  const anios: number[] = []
  for (let a = Math.ceil(desde / 12); a * 12 <= hasta; a += 1) anios.push(a)
  const inicioVentana = caso.entrega - caso.ventana
  const finVentana = caso.entrega + caso.ventana + 1
  const etiqueta = (p: ProyectoAtlas) => {
    const nombre = nombreProyecto(p)
    const cabe = Math.floor(((angosta ? ancho : izquierda) - 14) / 6.2)
    return nombre.length > cabe ? `${nombre.slice(0, cabe - 1)}…` : nombre
  }
  const separacion = x(caso.entrega + 0.5) - x(corte + 0.5)
  const compiten = fechados.filter((p) => enVentana(p, caso))

  return (
    <div ref={ref} className="relative">
      {ancho > 0 && (
        <svg
          width={ancho}
          height={alto}
          role="img"
          aria-label={`Entregas anunciadas en el corredor: ${fechados.length} proyectos con fecha, ${compiten.length} dentro de tu ventana de ${mesTexto(inicioVentana)} a ${mesTexto(finVentana - 1)}; ${sinFecha.length} sin fecha anunciada.`}
          data-grafica="atlas-linea-tiempo"
          className="block"
        >
          {/* La ventana y la entrega propia. */}
          <rect x={x(inicioVentana)} y={arriba - 8} width={x(finVentana) - x(inicioVentana)} height={finFilas - arriba + 8} fill={COLOR.ambar} opacity={0.1} />
          {anios.map((a) => (
            <g key={a}>
              <line x1={x(a * 12)} x2={x(a * 12)} y1={arriba - 8} y2={finFilas} stroke={COLOR.linea} strokeWidth={1} />
              <text x={x(a * 12) + 3} y={arriba - 14} fill={COLOR.niebla} fontSize={11} className="tabular-nums">
                {a}
              </text>
            </g>
          ))}
          <line x1={x(corte + 0.5)} x2={x(corte + 0.5)} y1={arriba - 8} y2={finFilas} stroke={COLOR.niebla} strokeWidth={1} />
          <line x1={x(caso.entrega + 0.5)} x2={x(caso.entrega + 0.5)} y1={arriba - 8} y2={finFilas} stroke={COLOR.ambar} strokeWidth={2} />
          <text
            x={x(caso.entrega + 0.5)}
            y={12}
            fill={COLOR.papel}
            fontSize={11}
            textAnchor={anclaX(x(caso.entrega + 0.5), `Tu entrega · ${mesTexto(caso.entrega)}`, ancho)}
          >
            Tu entrega · {mesTexto(caso.entrega)}
          </text>
          {separacion > 150 && (
            <text x={x(corte + 0.5)} y={12} fill={COLOR.niebla} fontSize={11} textAnchor={anclaX(x(corte + 0.5), `Corte ${mesTexto(corte)}`, ancho)}>
              Corte {mesTexto(corte)}
            </text>
          )}

          {fechados.length === 0 && (
            <text x={izquierda} y={arriba + 18} fill={COLOR.niebla} fontSize={12}>
              Ningún proyecto del corredor anuncia su entrega.
            </text>
          )}
          {fechados.map((p, i) => {
            const [r0, r1] = rangoEntrega(p.entrega)!
            const y = arriba + i * fila + (angosta ? 28 : fila / 2)
            const dentro = enVentana(p, caso) === true
            const color = COLOR_ETAPA[etapaDe(p.etapa)]
            const inicio = Math.max(desde, mesDeFecha(p.primera_vez))
            const fin = x(r1 + 0.5)
            const mostrar = (evento: { currentTarget: SVGGElement }) => {
              const caja = evento.currentTarget.getBoundingClientRect()
              const marco = ref.current?.getBoundingClientRect()
              setSobre({ p, x: fin, y: marco ? caja.top - marco.top + caja.height / 2 : y })
            }
            return (
              <g
                key={p.id}
                tabIndex={0}
                role="button"
                aria-label={`${nombreProyecto(p)}: entrega ${entregaTexto(p.entrega)}, ${NOMBRE_ETAPA[etapaDe(p.etapa)]}${dentro ? ", dentro de tu ventana" : ""}`}
                opacity={dentro ? 1 : 0.42}
                onMouseEnter={mostrar}
                onFocus={mostrar}
                onMouseLeave={() => setSobre(null)}
                onBlur={() => setSobre(null)}
                className="outline-none focus-visible:[&>rect:first-child]:stroke-ambar"
              >
                <rect x={0} y={arriba + i * fila} width={ancho} height={fila} fill="transparent" stroke="transparent" />
                <text
                  x={angosta ? izquierda : izquierda - 8}
                  y={angosta ? y - 11 : y + 4}
                  textAnchor={angosta ? "start" : "end"}
                  fill={dentro ? COLOR.papel : COLOR.niebla}
                  fontSize={12}
                >
                  {etiqueta(p)}
                </text>
                <line x1={x(inicio)} x2={fin} y1={y} y2={y} stroke={color} strokeWidth={4} strokeLinecap="round" opacity={0.55} />
                {r1 > r0 && (
                  // Sin mes: la entrega puede caer en cualquier mes del año.
                  <rect x={x(r0)} y={y - 6} width={x(r1 + 1) - x(r0)} height={12} rx={4} fill={color} opacity={0.3} />
                )}
                <circle
                  cx={fin}
                  cy={y}
                  r={dentro ? 6 : 5}
                  fill={color}
                  stroke={dentro ? "#ffffff" : COLOR.fondo}
                  strokeWidth={2}
                />
              </g>
            )
          })}

          {/* Carril de los que no anuncian fecha. */}
          <line x1={0} x2={ancho} y1={finFilas} y2={finFilas} stroke={COLOR.linea} />
          <text
            x={angosta ? izquierda : izquierda - 8}
            y={angosta ? finFilas + 20 : baseSinFecha + 4}
            textAnchor={angosta ? "start" : "end"}
            fill={COLOR.papel}
            fontSize={12}
          >
            Sin fecha anunciada
          </text>
          {sinFecha.map((p, i) => {
            const cx = izquierda + 8 + (i % columnas) * 15
            const cy = baseSinFecha + Math.floor(i / columnas) * 15
            const color = COLOR_ETAPA[etapaDe(p.etapa)]
            return (
              <circle
                key={p.id}
                cx={cx}
                cy={cy}
                r={4.5}
                fill={p.etapa === null ? "none" : color}
                stroke={p.etapa === null ? COLOR.niebla : COLOR.fondo}
                strokeWidth={p.etapa === null ? 1.5 : 2}
              >
                <title>{`${nombreProyecto(p)} · ${NOMBRE_ETAPA[etapaDe(p.etapa)]}`}</title>
              </circle>
            )
          })}
          <text x={izquierda} y={baseSinFecha + (filasPuntos - 1) * 15 + 24} fill={COLOR.niebla} fontSize={11}>
            {sinFecha.length} {sinFecha.length === 1 ? "proyecto" : "proyectos"}; no se estima su entrega.
          </text>
        </svg>
      )}
      {sobre && (
        <Punta x={sobre.x} y={sobre.y} ancho={ancho}>
          <p className="font-medium text-papel">{nombreProyecto(sobre.p)}</p>
          <p className="text-niebla">
            {NOMBRE_ETAPA[etapaDe(sobre.p.etapa)]} · entrega {entregaTexto(sobre.p.entrega)}
            {sobre.p.entrega?.fuente ? ` (según ${sobre.p.entrega.fuente === "titulo" ? "el título del aviso" : `la ${sobre.p.entrega.fuente}`})` : ""}
          </p>
          <p className="text-niebla">
            {sobre.p.unidades_disponibles} disponibles de {sobre.p.unidades_anunciadas} anunciadas
          </p>
        </Punta>
      )}
    </div>
  )
}

export type FilaRango = { clave: string; etiqueta: string; est: Estadistica }

/**
 * Mediana (punto) y p10 a p90 (línea) por fila, con la escala que se le pase: dos paneles lado a lado
 * comparten el mismo dominio. Con n < 5 la fila dice «muestra insuficiente».
 */
export function RangoPorTipo({
  filas,
  dominio,
  formato,
  testId,
  etiquetaEje,
}: {
  filas: FilaRango[]
  dominio: [number, number]
  formato: (valor: number) => string
  testId?: string
  etiquetaEje: string
}) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const izquierda = 118
  const derecha = 16
  const fila = 34
  const alto = filas.length * fila + 34
  const x = escala(dominio, [izquierda, Math.max(izquierda + 40, ancho - derecha)])
  const ticks = marcas(dominio[0], dominio[1], ancho < 360 ? 3 : 4).filter((t) => t >= dominio[0] && t <= dominio[1])
  return (
    <div ref={ref} data-testid={testId}>
      {ancho > 0 && (
        <svg width={ancho} height={alto} role="img" aria-label={`${etiquetaEje}: mediana y rango de p10 a p90 por tipología`} data-grafica={testId} className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={4} y2={alto - 26} stroke={COLOR.linea} />
              <text x={x(t)} y={alto - 10} fill={COLOR.niebla} fontSize={11} textAnchor={anclaX(x(t), formato(t), ancho)} className="tabular-nums">
                {formato(t)}
              </text>
            </g>
          ))}
          {filas.map((f, i) => {
            const y = 6 + i * fila + fila / 2
            return (
              <g key={f.clave}>
                <text x={0} y={y - 2} fill={COLOR.papel} fontSize={12}>
                  {f.etiqueta}
                </text>
                <text x={0} y={y + 12} fill={COLOR.niebla} fontSize={10.5}>
                  n = {num(f.est.n)}
                </text>
                {f.est.q ? (
                  <>
                    <title>{`${f.etiqueta}: mediana ${formato(f.est.q.p50)}, p10 ${formato(f.est.q.p10)}, p90 ${formato(f.est.q.p90)}, n = ${f.est.n}`}</title>
                    <line x1={x(f.est.q.p10)} x2={x(f.est.q.p90)} y1={y} y2={y} stroke={COLOR.niebla} strokeWidth={2} strokeLinecap="round" />
                    <circle cx={x(f.est.q.p50)} cy={y} r={5} fill={COLOR.papel} stroke={COLOR.fondo} strokeWidth={2} />
                    <text
                      x={x(f.est.q.p50)}
                      y={y - 9}
                      fill={COLOR.papel}
                      fontSize={11}
                      textAnchor={anclaX(x(f.est.q.p50), formato(f.est.q.p50), ancho)}
                      className="tabular-nums"
                    >
                      {formato(f.est.q.p50)}
                    </text>
                  </>
                ) : (
                  <text x={izquierda} y={y + 4} fill={COLOR.niebla} fontSize={11.5}>
                    muestra insuficiente
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}

export type Parte = { clave: string; nombre: string; n: number; color: string }

/**
 * Un todo partido en partes (barra segmentada alta): cada parte con su porcentaje adentro si entra,
 * una separación de 2 px del color del fondo y la leyenda debajo, en el orden de la barra.
 */
export function BarraPartes({ partes, etiqueta }: { partes: Parte[]; etiqueta: string }) {
  const total = partes.reduce((s, p) => s + p.n, 0)
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)
  const descripcion = `${etiqueta}: ${partes.map((p) => `${p.nombre} ${pct(p.n)} % (${p.n})`).join(", ")}; n = ${total}`
  if (total === 0) return <p className="text-xs text-niebla">Sin departamentos en este rango.</p>
  return (
    <div>
      <div role="img" aria-label={descripcion} className="flex h-7 w-full gap-[2px]">
        {partes
          .filter((p) => p.n > 0)
          .map((p) => (
            <div
              key={p.clave}
              title={`${p.nombre}: ${pct(p.n)} % (${p.n})`}
              className="flex h-full min-w-[3px] items-center overflow-visible rounded-[4px] px-1.5 text-[11px] font-medium tabular-nums"
              style={{ width: `${(p.n / total) * 100}%`, background: p.color, color: tintaSobre(p.color) }}
            >
              {(p.n / total) * 100 >= 12 ? `${pct(p.n)} %` : ""}
            </div>
          ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-niebla">
        {partes.map((p) => (
          <span key={p.clave} className="inline-flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-3 rounded-sm" style={{ background: p.color }} aria-hidden />
            {p.nombre}
            {(p.n / total) * 100 < 12 && p.n > 0 ? ` ${pct(p.n)} %` : ""}
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * Mapa estático para la ficha impresa: los polígonos de los corredores y los proyectos, en SVG (el
 * mapa de deck.gl no se imprime bien). Colores para papel blanco.
 */
export function MiniMapa({ datos, caso, className }: { datos: Atlas; caso: Caso; className?: string }) {
  const puntos = datos.corredores.flatMap((c) => c.anillo)
  const lons = puntos.map((p) => p[0])
  const lats = puntos.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)]
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180)
  const ancho = 320
  const margen = 14
  const escalaXY = (ancho - 2 * margen) / ((x1 - x0) * k)
  const alto = (y1 - y0) * escalaXY + 2 * margen
  const px = (lon: number) => margen + (lon - x0) * k * escalaXY
  const py = (lat: number) => margen + (y1 - lat) * escalaXY
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className={cn("block h-auto w-full", className)} role="img" aria-label="Mapa de los corredores y sus proyectos">
      {datos.corredores.map((c) => {
        const elegido = c.id === caso.corredor
        const cx = c.anillo.reduce((s, p) => s + p[0], 0) / c.anillo.length
        const cy = Math.max(...c.anillo.map((p) => p[1]))
        return (
          <g key={c.id}>
            <polygon
              points={c.anillo.map(([lon, lat]) => `${px(lon)},${py(lat)}`).join(" ")}
              fill={elegido ? "#f6e2b8" : "#f1f2f4"}
              stroke={elegido ? "#9a6a12" : "#9aa3ad"}
              strokeWidth={elegido ? 1.5 : 1}
            />
            <text x={px(cx)} y={py(cy) - 3} fontSize={9} textAnchor="middle" fill="#333">
              {c.nombre}
            </text>
          </g>
        )
      })}
      {datos.proyectos
        .filter((p) => p.corredor)
        .map((p) => {
          const compite = p.corredor === caso.corredor && enVentana(p, caso) === true
          return (
            <circle
              key={p.id}
              cx={px(p.lon)}
              cy={py(p.lat)}
              r={1.6 + 0.55 * Math.sqrt(p.unidades_disponibles)}
              fill={p.etapa === null ? "none" : COLOR_ETAPA[etapaDe(p.etapa)]}
              stroke={compite ? "#000" : p.etapa === null ? "#666" : "#fff"}
              strokeWidth={compite ? 1.4 : 0.7}
              opacity={p.corredor === caso.corredor ? 1 : 0.45}
            />
          )
        })}
    </svg>
  )
}
