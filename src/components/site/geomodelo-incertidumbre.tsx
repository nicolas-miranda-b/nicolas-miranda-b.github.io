"use client"

import { useState } from "react"

import { COLOR, Clave, Punta, TablaDatos, anclaX, escala, marcas, useAncho } from "@/components/site/graficas"
import { dec, eje, num } from "@/lib/site/format"
import type { Incertidumbre, Replicas, Verdad } from "@/lib/site/types"

const bs = (valor: number) => `${valor < 0 ? "−" : ""}Bs ${num(Math.abs(valor))}`
const pct = (fraccion: number) => `${num(fraccion * 100)} %`
/** 1,2 M · 800 mil · 0, para los ejes en Bs al mes. */
const ejeBs = (valor: number) =>
  valor === 0 ? "0" : valor >= 1e6 ? `${eje(valor / 1e6)} M` : `${num(valor / 1000)} mil`

/**
 * El ranking con su incertidumbre: el margen de cada sitio en las simulaciones (del 5 al 95 % y
 * la caja del 25 al 75 %), la estimación del modelo y, donde el JSON la trae, la verdad de la
 * simulación (el sitio 1 y el mejor de verdad).
 */
export function GeomodeloIncertidumbre({
  incertidumbre,
  verdad,
  zonas,
  onVer,
}: {
  incertidumbre: Incertidumbre
  verdad: Verdad
  zonas: Record<string, string>
  onVer: (h: string) => void
}) {
  const [indice, setIndice] = useState(0)
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const sitios = incertidumbre.sitios
  const verdades = new Map<string, number>([
    [verdad.sitio_1.h, verdad.sitio_1.margen_verdad],
    [verdad.oraculo.h, verdad.oraculo.margen_verdad],
  ])
  const valores = [...sitios.flatMap((s) => [s.cuantiles[0], s.cuantiles[s.cuantiles.length - 1], s.margen]), ...verdades.values()]
  const ticks = marcas(Math.min(...valores), Math.max(...valores), ancho < 520 ? 3 : 6)
  const m = { izquierda: 62, derecha: 16, arriba: 8 }
  const x = escala([ticks[0], ticks[ticks.length - 1]], [m.izquierda, Math.max(m.izquierda + 1, ancho - m.derecha)])
  const fila = 30
  const alto = m.arriba + sitios.length * fila + 26
  const activo = sitios[indice]
  const verdadActivo = verdades.get(activo.h)
  const q = activo.cuantiles
  const nivel = Math.round(incertidumbre.nivel * 100)

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="geomodelo-incertidumbre">
      <p className="font-display text-2xl">
        El sitio 1 es el favorito, con {pct(sitios[0].p_mejor)} de ser el mejor
        {verdad.sitio_1.h === sitios[0].h && verdad.sitio_1.margen_verdad < sitios[0].cuantiles[0]
          ? ", pero la verdad de la simulación queda por debajo de todo su rango"
          : ""}
        {verdad.oraculo.puesto_ranking ? `; el mejor de verdad es el sitio ${verdad.oraculo.puesto_ranking}` : ""}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Margen al mes de los 10 sitios del ranking en {num(incertidumbre.simulaciones)} simulaciones del error del modelo: la
        línea va del 5 al 95 % de las simulaciones, la caja del 25 al 75 %, y el punto es la estimación del modelo. El rombo es
        lo que dejaría de verdad según la simulación; el JSON lo trae solo para el sitio 1 y para el mejor de verdad (en un
        proyecto real no se ve hasta abrir).
      </p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
        <Clave forma="barra" color={COLOR.petroleo}>Del 25 al 75 % de las simulaciones</Clave>
        <Clave forma="punto" color={COLOR.turquesa}>Estimación del modelo</Clave>
        <Clave forma="rombo" color={COLOR.ambar}>Verdad de la simulación</Clave>
      </div>
      <div className="mt-2 grid gap-4 lg:grid-cols-[1fr_18rem]">
        <div ref={ref} className="relative" style={{ height: alto }}>
          {ancho > 0 && (
            <svg width={ancho} height={alto} role="group" aria-label="Margen de los sitios del ranking con su incertidumbre" data-grafica>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={x(t)} x2={x(t)} y1={m.arriba} y2={alto - 22} stroke={COLOR.linea} />
                  <text x={x(t)} y={alto - 6} textAnchor={anclaX(x(t), ejeBs(t), ancho)} fontSize={11} fill={COLOR.niebla}>
                    {ejeBs(t)}
                  </text>
                </g>
              ))}
              {sitios.map((s, i) => {
                const cy = m.arriba + i * fila + fila / 2
                const real = verdades.get(s.h)
                const elegido = i === indice
                return (
                  <g
                    key={s.h}
                    tabIndex={0}
                    role="button"
                    aria-pressed={elegido}
                    aria-label={`Elegir el sitio ${i + 1}: margen estimado ${bs(s.margen)} al mes, ${pct(s.p_mejor)} de ser el mejor`}
                    className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-niebla"
                    onClick={() => setIndice(i)}
                    onMouseEnter={() => setIndice(i)}
                    onFocus={() => setIndice(i)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault()
                        const siguiente = (i + (e.key === "ArrowDown" ? 1 : sitios.length - 1)) % sitios.length
                        setIndice(siguiente)
                        const hermano = e.currentTarget.parentElement?.children[ticks.length + siguiente]
                        if (hermano instanceof SVGGElement) hermano.focus()
                      }
                    }}
                  >
                    <rect x={0} y={cy - fila / 2} width={ancho} height={fila} rx={4} fill={elegido ? "#151c26" : "transparent"} stroke="transparent" />
                    <text x={4} y={cy} dy="0.32em" fontSize={11.5} fill={elegido ? COLOR.papel : COLOR.niebla} fontWeight={elegido ? 600 : 400}>
                      Sitio {i + 1}
                    </text>
                    <line x1={x(s.cuantiles[0])} x2={x(s.cuantiles[s.cuantiles.length - 1])} y1={cy} y2={cy} stroke={COLOR.niebla} strokeWidth={1.5} />
                    <rect x={x(s.cuantiles[1])} y={cy - 5} width={Math.max(1, x(s.cuantiles[3]) - x(s.cuantiles[1]))} height={10} rx={2} fill={COLOR.petroleo} />
                    <line x1={x(s.cuantiles[2])} x2={x(s.cuantiles[2])} y1={cy - 5} y2={cy + 5} stroke={COLOR.papel} strokeWidth={1.5} />
                    <circle cx={x(s.margen)} cy={cy} r={4.5} fill={COLOR.turquesa} stroke={COLOR.fondo} strokeWidth={2} />
                    {real !== undefined && (
                      <rect
                        x={x(real) - 5}
                        y={cy - 5}
                        width={10}
                        height={10}
                        transform={`rotate(45 ${x(real)} ${cy})`}
                        fill={COLOR.ambar}
                        stroke={COLOR.fondo}
                        strokeWidth={2}
                      />
                    )}
                  </g>
                )
              })}
            </svg>
          )}
        </div>
        <div className="space-y-2 text-sm" aria-live="polite" data-testid="geomodelo-sitio">
          <p className="font-medium">
            Sitio {indice + 1} · {zonas[activo.h] ?? ""}
          </p>
          <p className="text-niebla">
            Margen estimado {bs(activo.margen)} al mes. El 90 % de las simulaciones queda entre {bs(q[0])} y {bs(q[q.length - 1])}
            ; el intervalo jackknife+ de {nivel} %, entre {bs(activo.margen_bajo)} y {bs(activo.margen_alto)}.
          </p>
          <p>
            {pct(activo.p_mejor)} de ser el mejor de los 10 · {pct(activo.p_top3)} de quedar entre los 3 primeros
          </p>
          <p className="text-niebla">
            {verdadActivo === undefined
              ? "La verdad de la simulación de este sitio no viene en el JSON."
              : activo.h === verdad.oraculo.h
                ? `Es el mejor de verdad: deja ${bs(verdadActivo)} al mes según la simulación.`
                : `Contra la verdad de la simulación deja ${bs(verdadActivo)} al mes y queda ${num(verdad.sitio_1.puesto_verdad)}.º entre los hexágonos libres${verdad.sitio_1.margen_en_intervalo === false ? ", fuera de su intervalo" : ""}.`}
          </p>
          <button type="button" onClick={() => onVer(activo.h)} className="text-xs text-ambar underline underline-offset-2 hover:text-papel">
            Ver el sitio {indice + 1} en el mapa
          </button>
        </div>
      </div>
      <TablaDatos>
        <table className="w-full min-w-[560px]">
          <thead>
            <tr className="text-left text-niebla">
              <th className="py-1 font-normal">Sitio</th>
              <th className="py-1 text-right font-normal">Estimado</th>
              <th className="py-1 text-right font-normal">5 % a 95 %</th>
              <th className="py-1 text-right font-normal">Mejor</th>
              <th className="py-1 text-right font-normal">Entre 3</th>
              <th className="py-1 text-right font-normal">Verdad</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {sitios.map((s, i) => (
              <tr key={s.h} className="border-t border-linea">
                <td className="py-1 font-sans">Sitio {i + 1}</td>
                <td className="py-1 text-right">{bs(s.margen)}</td>
                <td className="py-1 text-right">
                  {ejeBs(s.cuantiles[0])} a {ejeBs(s.cuantiles[s.cuantiles.length - 1])}
                </td>
                <td className="py-1 text-right">{pct(s.p_mejor)}</td>
                <td className="py-1 text-right">{pct(s.p_top3)}</td>
                <td className="py-1 text-right">{verdades.has(s.h) ? bs(verdades.get(s.h)!) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaDatos>
    </div>
  )
}

const mediana = (valores: number[]) => {
  const orden = [...valores].sort((a, b) => a - b)
  const medio = Math.floor(orden.length / 2)
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2
}

/**
 * Lo que se deja de ganar en cada una de las ciudades simuladas, por método: un punto por ciudad y
 * la mediana marcada. Incluye la lista corta (abrir el mejor de los 10 del ranking).
 */
export function GeomodeloReplicas({ replicas }: { replicas: Replicas }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [punta, setPunta] = useState<{ x: number; y: number; texto: string } | null>(null)
  const modelo = replicas.metodos.find((mt) => mt.id === "modelo")
  const regla = replicas.metodos.find((mt) => mt.id === "regla")
  const gasto = replicas.metodos.find((mt) => mt.id === "regla_gasto")
  const lista = replicas.lista_corta
  const filas = [
    ...(lista
      ? [{ id: "lista", nombre: `Lista corta: el mejor de los ${lista.sitios} del ranking`, valores: lista.valores, mediana: mediana(lista.valores) }]
      : []),
    ...replicas.metodos.map((mt) => ({ id: mt.id, nombre: mt.nombre, valores: mt.valores, mediana: mt.mediana })),
  ]
  // La regla simple llega a más del triple que los demás: el eje se corta y lo que pasa se marca al borde.
  const sinRegla = filas.filter((f) => f.id !== "regla").flatMap((f) => f.valores)
  const tope = marcas(0, Math.max(...sinRegla, regla ? regla.mediana : 0) * 1.05, 4)
  const limite = tope[tope.length - 1]
  const m = { izquierda: 8, derecha: 12 }
  const x = escala([0, limite], [m.izquierda, Math.max(m.izquierda + 1, ancho - m.derecha)])
  const fila = 50
  const alto = filas.length * fila + 24
  const corto: Record<string, string> = {
    lista: "Lista corta",
    modelo: "Modelo elegido",
    huff: "Solo gravedad",
    ridge: "Huff + Ridge",
    gbm: "Gradient boosting",
    conservador: "Conservador",
    regla: "Regla simple",
    regla_gasto: "Gasto por tienda",
  }
  const nombre = (f: { id: string; nombre: string }) => (ancho < 640 ? (corto[f.id] ?? f.nombre) : f.nombre)
  const pasan = filas.flatMap((f) => f.valores.filter((v) => v > limite))
  const color = (id: string) => (id === "lista" ? COLOR.turquesa : id === "modelo" ? COLOR.ambar : id.startsWith("regla") ? COLOR.coral : COLOR.gris)

  return (
    <div className="rounded-2xl border border-linea bg-panel p-5" data-testid="geomodelo-replicas">
      <p className="font-display text-2xl">
        {modelo && regla
          ? `En ${replicas.ciudades} ciudades simuladas, decidir con el modelo deja de ganar una mediana de ${bs(modelo.mediana)} al mes; con la regla simple, ${bs(regla.mediana)}${gasto ? `, y con la de gasto por tienda, ${bs(gasto.mediana)}` : ""}`
          : `Lo que se deja de ganar en ${replicas.ciudades} ciudades simuladas`}
      </p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        Cada punto es una ciudad simulada: el margen al mes que se deja de ganar frente al mejor sitio de verdad, decidiendo con
        cada método. La raya es la mediana.
        {lista
          ? ` Usar el ranking como lista corta y verificar en campo (el mejor de los ${lista.sitios}) deja de ganar una mediana de ${bs(mediana(lista.valores))}: el mejor de verdad estaba entre los ${lista.sitios} en ${lista.mejor_dentro} de ${replicas.ciudades} ciudades.`
          : ""}
        {pasan.length
          ? ` El eje se corta en ${bs(limite)}: ${pasan.length} ciudades pasan de ahí (hasta ${bs(Math.max(...pasan))}) y se marcan con un triángulo en el borde.`
          : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-niebla">
        <Clave forma="punto" color={COLOR.turquesa}>Lista corta y verificación en campo</Clave>
        <Clave forma="punto" color={COLOR.ambar}>Modelo elegido</Clave>
        <Clave forma="punto" color={COLOR.gris}>Otros modelos</Clave>
        <Clave forma="punto" color={COLOR.coral}>{gasto ? "Reglas simples" : "Regla simple"}</Clave>
      </div>
      <div ref={ref} className="relative mt-2" style={{ height: alto }} onMouseLeave={() => setPunta(null)}>
        {ancho > 0 && (
          <svg width={ancho} height={alto} role="img" aria-label="Lo que se deja de ganar por ciudad y por método" data-grafica>
            {tope.map((t) => (
              <g key={t}>
                <line x1={x(t)} x2={x(t)} y1={0} y2={alto - 22} stroke={t === 0 ? COLOR.eje : COLOR.linea} />
                <text x={x(t)} y={alto - 6} textAnchor={anclaX(x(t), ejeBs(t), ancho)} fontSize={11} fill={COLOR.niebla}>
                  {ejeBs(t)}
                </text>
              </g>
            ))}
            {filas.map((f, i) => {
              const cy = i * fila + 32
              const destacada = f.id === "lista" || f.id === "modelo"
              return (
                <g key={f.id}>
                  <text x={m.izquierda} y={cy - 16} fontSize={11.5} fill={destacada ? COLOR.papel : COLOR.niebla} fontWeight={destacada ? 600 : 400}>
                    {nombre(f)} · mediana {bs(f.mediana)}
                  </text>
                  {f.valores.map((v, j) => {
                    const cx = x(Math.min(v, limite))
                    const dy = (((j * 7) % 9) - 4) * 1.6
                    return v > limite ? (
                      <path
                        key={j}
                        d={`M${cx - 4},${cy + dy - 4.5}L${cx + 4},${cy + dy}L${cx - 4},${cy + dy + 4.5}Z`}
                        fill={color(f.id)}
                        stroke={COLOR.fondo}
                        strokeWidth={1}
                        onMouseEnter={() => setPunta({ x: cx, y: cy + dy, texto: `${f.nombre}, ciudad ${j + 1}: ${bs(v)} al mes (fuera del eje)` })}
                      />
                    ) : (
                      <circle
                        key={j}
                        cx={cx}
                        cy={cy + dy}
                        r={3.5}
                        fill={color(f.id)}
                        fillOpacity={0.85}
                        stroke={COLOR.fondo}
                        strokeWidth={1}
                        onMouseEnter={() => setPunta({ x: cx, y: cy + dy, texto: `${f.nombre}, ciudad ${j + 1}: ${bs(v)} al mes` })}
                      />
                    )
                  })}
                  {f.mediana <= limite && (
                    <line x1={x(f.mediana)} x2={x(f.mediana)} y1={cy - 9} y2={cy + 9} stroke={COLOR.papel} strokeWidth={2} />
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {punta && (
          <Punta x={punta.x} y={punta.y} ancho={ancho}>
            <p className="text-papel">{punta.texto}</p>
          </Punta>
        )}
      </div>
      {replicas.otras_gravedades && replicas.otras_gravedades.length > 0 && <OtrasGravedades replicas={replicas} />}
    </div>
  )
}

/**
 * La ventaja del modelo: conoce la gravedad con que se simularon las ventas. Aquí las ventas salen de otra y
 * el modelo sigue con la suya.
 */
function OtrasGravedades({ replicas }: { replicas: Replicas }) {
  const otras = replicas.otras_gravedades ?? []
  const de = (metodos: { id: string; mediana: number; mejor: number }[], id: string) => metodos.find((mt) => mt.id === id)
  const cobertura = replicas.cobertura
  const filas = [
    {
      nombre: "La misma que usa el modelo",
      ciudades: replicas.ciudades,
      metodos: replicas.metodos,
      cubre: cobertura ? cobertura.valores.reduce((a, b) => a + b, 0) / cobertura.valores.length : null,
    },
    ...otras.map((o) => ({
      nombre: `Alcance de ${eje(o.alcance_km)} km, exponente ${dec(o.exponente)}`,
      ciudades: o.ciudades,
      metodos: o.metodos,
      cubre: o.cobertura as number | null,
    })),
  ]
  return (
    <div className="mt-5 border-t border-linea pt-4" data-testid="geomodelo-gravedades">
      <p className="font-medium">El modelo juega con ventaja: conoce la gravedad que generó las ventas</p>
      <p className="mt-1 max-w-3xl text-sm text-niebla">
        En un caso real nadie la conoce. Aquí las ventas salen de otra gravedad y el modelo sigue con la suya, en las mismas
        ciudades. Bs al mes que se dejan de ganar, en la mediana.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left align-bottom text-xs text-niebla">
              <th className="py-1 font-normal">Gravedad de las ventas</th>
              <th className="py-1 text-right font-normal">Modelo</th>
              <th className="py-1 text-right font-normal">Elige el mejor</th>
              <th className="py-1 text-right font-normal">Regla simple</th>
              <th className="py-1 text-right font-normal">Gasto por tienda</th>
              <th className="py-1 text-right font-normal">
                {cobertura ? `Cobertura del intervalo de ${pct(cobertura.nivel)}` : "Cobertura del intervalo"}
              </th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {filas.map((f) => {
              const modelo = de(f.metodos, "modelo")
              const monto = (id: string) => {
                const m = de(f.metodos, id)
                return m ? bs(m.mediana) : "—"
              }
              return (
                <tr key={f.nombre} className="border-t border-linea">
                  <td className="py-1.5 pr-3 font-sans">{f.nombre}</td>
                  <td className="py-1.5 text-right text-ambar">{monto("modelo")}</td>
                  <td className="py-1.5 text-right">{modelo ? `${modelo.mejor} de ${f.ciudades}` : "—"}</td>
                  <td className="py-1.5 text-right">{monto("regla")}</td>
                  <td className="py-1.5 text-right">{monto("regla_gasto")}</td>
                  <td className="py-1.5 text-right">{f.cubre === null ? "—" : pct(f.cubre)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
