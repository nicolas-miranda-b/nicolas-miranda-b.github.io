/**
 * Qué dice el censo de un hexágono del geomodelo. Tener 0 habitantes en el modelo puede ser porque no
 * vive nadie o porque el INE no publica el dato a esa escala, y la ficha tiene que decir cuál de las dos.
 * Sin imports, para que la prueba de Node lo corra sin compilar.
 */

/** Estado de un hexágono en el censo (`cob` en `geomodelo.json`, de geomodelo-retail). */
export type Cobertura = "hexagono" | "grupo_r7" | "sin_dato" | "sin_manzanos"

export type LecturaCenso = {
  /** Habitantes que se pueden mostrar; `null` si hay gente pero no se sabe cuánta. */
  habitantes: number | null
  /** Si el índice de ingreso del hexágono sale del censo (si no, es un valor de relleno). */
  conIngreso: boolean
  /** Aclaración para la ficha, o `null` si el dato es el de la ficha propia del INE. */
  nota: string | null
}

export const NOTA_SIN_DATO = "El INE no publica este hexágono; el modelo lo toma sin habitantes."
export const NOTA_SIN_MANZANOS = "Sin manzanos: no vive nadie."
export const NOTA_GRUPO = "Población estimada a partir del grupo de hexágonos vecinos."
/** Para un `geomodelo.json` anterior, que no trae `cob`: no se puede saber por qué falta. */
export const NOTA_SIN_ESTADO = "Sin dato del censo."

export function lecturaCenso(hexagono: { pob: number; cob?: Cobertura }): LecturaCenso {
  switch (hexagono.cob) {
    case "sin_dato":
      return { habitantes: null, conIngreso: false, nota: NOTA_SIN_DATO }
    case "sin_manzanos":
      return { habitantes: 0, conIngreso: false, nota: NOTA_SIN_MANZANOS }
    case "grupo_r7":
      return { habitantes: hexagono.pob, conIngreso: true, nota: NOTA_GRUPO }
    case "hexagono":
      return { habitantes: hexagono.pob, conIngreso: true, nota: null }
    default:
      return hexagono.pob > 0
        ? { habitantes: hexagono.pob, conIngreso: true, nota: null }
        : { habitantes: null, conIngreso: false, nota: NOTA_SIN_ESTADO }
  }
}
