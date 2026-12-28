/**
 * Textos de la página pública. Están aquí, juntos, para poder revisarlos de una pasada.
 * Las empresas con las que trabajó se nombran en `CLIENTES`, por decisión del dueño de la página.
 * Fuera de esa lista nada los nombra, y nada usa cifras internas de una empresa.
 */

export const PERSONA = {
  nombre: "Nicolás Miranda Bastos",
  rol: "Consultor en datos e inteligencia artificial",
  ciudad: "Santa Cruz de la Sierra, Bolivia",
  linkedin: "https://www.linkedin.com/in/nicolás-miranda-74273818b",
}

export type Proyecto = {
  slug: string
  titulo: string
  sector: string
  resumen: string
  pregunta: string
  resultado: string
  datos: string
  /** Repositorio público con el código completo del proyecto, si lo tiene. */
  repo?: string
}

/** Cuenta de GitHub donde viven la página y los proyectos con código. */
export const GITHUB = "https://github.com/nicolas-miranda-b"

export const PROYECTOS: Proyecto[] = [
  {
    slug: "geomodelo",
    repo: "https://github.com/nicolas-miranda-b/geomodelo-retail",
    titulo: "Geomodelo de expansión",
    sector: "Retail y bienes raíces",
    pregunta: "¿Dónde abro la próxima tienda y cuánto me va a dejar?",
    resumen:
      "Divide la ciudad en hexágonos, estima la demanda de cada uno y calcula cuánto vendería un local nuevo, cuánto le quitaría a los que ya tienes y cuánto margen deja después del alquiler.",
    resultado:
      "Elige cualquier punto de Santa Cruz y mira su venta, su canibalización y su margen; compara los tres mejores sitios y qué dato cambiaría la decisión.",
    datos: "Red vial real (OpenStreetMap) y población del Censo 2024 (INE). Tiendas, ventas y alquiler simulados.",
  },
  {
    slug: "censo",
    repo: "https://github.com/nicolas-miranda-b/censo-h3-bolivia",
    titulo: "Censo 2024 por hexágono",
    sector: "Datos públicos y geomarketing",
    pregunta: "¿Cuánta gente vive en cada barrio, y cuánto me equivoco si la estimo sin el censo?",
    resumen:
      "Arma la población, los hogares y el nivel socioeconómico del área metropolitana de Santa Cruz por hexágono, con las fichas del Censo 2024 del INE, y mide cuánto se equivoca repartir el total de cada municipio con una regla.",
    resultado:
      "Dos millones de personas en hexágonos de siete cuadras; sin el censo, la mejor regla deja a una de cada cinco en el hexágono equivocado.",
    datos: "Datos reales: Censo 2024 del INE por hexágono (elaboración propia, no oficial).",
  },
  {
    slug: "ruteo",
    repo: "https://github.com/nicolas-miranda-b/ruteo-reparto",
    titulo: "Ruteo de reparto y control de combustible",
    sector: "Logística y distribución",
    pregunta: "¿Cuántos kilómetros y cuánto diésel estoy pagando de más?",
    resumen:
      "Compara el reparto de un día planificado por zonas contra el mismo reparto optimizado, sobre las calles reales de la ciudad, prueba un día de demanda alta y detecta consumos de combustible fuera de lo normal.",
    resultado:
      "Un 22 % menos de kilómetros y un camión menos, con todas las entregas a tiempo; y el día que la flota no alcanza, qué salida lo recupera al menor costo.",
    datos: "Red vial real (OpenStreetMap). Clientes, cargas y consumos simulados.",
  },
  {
    slug: "inmobiliario",
    repo: "https://github.com/nicolas-miranda-b/factibilidad-inmobiliaria",
    titulo: "Cuánto pagar por un terreno",
    sector: "Bienes raíces",
    pregunta: "¿Hasta cuánto puedo pagar por este lote sin que deje de convenir?",
    resumen:
      "Arma el flujo de caja de un edificio de departamentos mes a mes, con preventa, obra y crédito, y calcula el precio máximo del terreno para el retorno que exiges, con qué probabilidad se cumple y qué dato cambiaría la decisión.",
    resultado: "Mueve el precio de venta, el ritmo de ventas, el costo de obra o las tasas y mira cuánto vale el lote.",
    datos: "Proyecto, precios, costos, crédito e impuestos simulados: supuestos a confirmar con el mercado.",
  },
  {
    slug: "obra",
    repo: "https://github.com/nicolas-miranda-b/control-obra",
    titulo: "Control de una obra",
    sector: "Construcción",
    pregunta: "¿Cuánto va a costar mi obra, cuándo termina y dónde intervengo?",
    resumen:
      "Mide el avance de una obra con valor ganado y la ruta crítica, proyecta el costo final y la fecha de término, y compara acelerar partidas o renegociar un suministro con su riesgo.",
    resultado: "Elige una decisión y mira en qué semana termina, cuánto cuesta y con qué probabilidad cumple el contrato.",
    datos: "Obra, avance, costos y atrasos simulados; presupuesto, plazos y multa son supuestos.",
  },
  {
    slug: "operacion-minera",
    titulo: "Tablero de operación minera",
    sector: "Minería",
    pregunta: "¿Cuánto me cuesta mover una tonelada ahora que subió el diésel?",
    resumen:
      "Litros por tonelada, equipos que gastan de más, planta y un simulador que muestra cómo cambian el costo y el margen con el diésel, el tipo de cambio y el precio del mineral.",
    resultado: "El costo de diésel por tonelada se duplicó en seis meses, casi todo por el precio: mira qué equipos gastan de más.",
    datos: "Precios del diésel publicados en 2026. Operación simulada.",
  },
  {
    slug: "acopio",
    repo: "https://github.com/nicolas-miranda-b/acopio-soya",
    titulo: "Pronóstico de acopio de soya",
    sector: "Agroindustria",
    pregunta: "¿Cuánta soya va a llegar, en qué semanas, y qué contrato para recibirla?",
    resumen:
      "Parte de la lluvia del verano en cada zona productora, estima el rendimiento y arma la llegada de camiones semana a semana contra la capacidad de recepción; después decide cuántos turnos o silos contratar antes de la cosecha.",
    resultado:
      "Elige una campaña seca, normal o lluviosa, mira cuántas semanas la planta no da abasto y qué conviene contratar para que no se pierda soya.",
    datos: "Lluvia real por zona (NASA POWER, 2001 a 2024). Superficies, rendimientos y planta simulados.",
  },
  {
    slug: "tienda",
    titulo: "La tienda en 3D",
    sector: "Retail",
    pregunta: "¿Qué metros de mi tienda venden y qué muevo para vender más?",
    resumen:
      "Reconstruye la tienda en tres dimensiones, muestra por dónde camina la gente y cuánto vende cada mueble, y prueba todos los intercambios de dos muebles antes de mover uno.",
    resultado: "En la tienda simulada, un solo intercambio de dos categorías sube la venta cerca de un 3 % sin agregar góndolas.",
    datos: "Tienda, categorías y compradores simulados.",
  },
  {
    slug: "atlas",
    repo: "https://github.com/nicolas-miranda-b/atlas-del-suelo",
    titulo: "Atlas del Suelo",
    sector: "Bienes raíces · en construcción",
    pregunta:
      "¿En qué corredor de Santa Cruz conviene lanzar nuestro próximo proyecto, con qué mezcla de departamentos y contra qué oferta competiremos al momento de la entrega?",
    resumen:
      "Recolecta cada día los avisos públicos de departamentos en venta, los agrupa en proyectos y arma un radar de la competencia por corredor: qué se ofrece, a qué precio pedido y cuándo entrega cada uno.",
    resultado:
      "Elige corredor, mezcla y fecha de entrega, mira los comparables y contra quién competirías, y lleva la ficha impresa al comité.",
    datos:
      "En construcción: por ahora, datos de ejemplo inventados. La versión con avisos públicos de Century 21 Bolivia se publica cuando los portales confirmen el uso.",
  },
]

export const SECTORES = [
  {
    nombre: "Retail y expansión",
    preguntas: ["Dónde abrir y dónde no", "Cuánto podría vender cada local", "Qué tiendas mover o cerrar"],
  },
  {
    nombre: "Bienes raíces",
    preguntas: ["Qué zona absorbe un proyecto nuevo", "A qué precio y a qué ritmo se vende", "Qué leads valen la llamada"],
  },
  {
    nombre: "Minería",
    preguntas: ["Litros por tonelada por equipo", "Rendimiento y recuperación de planta", "Costo y margen ante cada precio"],
  },
  {
    nombre: "Agroindustria",
    preguntas: ["Cuánto se va a cosechar y cuándo", "Margen por tonelada y por acopio", "A qué productor darle crédito"],
  },
  {
    nombre: "Logística",
    preguntas: ["Costo real por viaje y por km", "Rutas del día en minutos", "Combustible que no cuadra"],
  },
]

export const PASOS = [
  {
    titulo: "Diagnóstico de dos semanas",
    texto: "Precio fijo. Reviso los datos que ya tienes, te digo qué se puede responder con ellos y qué no, y lo dejo escrito.",
  },
  {
    titulo: "Un tablero con tus datos",
    texto: "En cuatro a seis semanas tienes la primera respuesta funcionando sobre tu operación real, no una maqueta.",
  },
  {
    titulo: "Modelo y traspaso",
    texto: "Pronósticos, optimización o detección según el caso. Queda documentado y tu equipo lo opera sin depender de mí.",
  },
]

export const TRAYECTORIA = [
  { cifra: "6 años", texto: "en datos: modelos y tableros que se usan para decidir" },
  { cifra: "5 sectores", texto: "retail, bienes raíces, agro, software y entretenimiento" },
  { cifra: "Maestría", texto: "en ciencia de datos; economista de formación" },
]

export type Cliente = {
  /** Nombre del archivo en `public/clientes/` (sin extensión) si existe el logo oficial. */
  slug: string
  nombre: string
  iniciales: string
  forma: "circulo" | "cuadro" | "hexagono" | "pentagono" | "rombo" | "escudo" | "arco" | "campo"
}

/**
 * Clientes. Cada uno se muestra con un emblema propio de esta página (iniciales dentro de una forma),
 * no con una imitación de su marca. Si en `public/clientes/` hay un archivo `<slug>.svg`, `.png` o
 * `.webp`, se muestra ese logo oficial en lugar del emblema.
 */
export const CLIENTES: Cliente[] = [
  { slug: "farmacorp", nombre: "Farmacorp", iniciales: "F", forma: "cuadro" },
  { slug: "amarket", nombre: "Amarket", iniciales: "A", forma: "circulo" },
  { slug: "dr-osvaldo-brands", nombre: "Dr. Osvaldo Brands", iniciales: "OB", forma: "escudo" },
  { slug: "andes-films", nombre: "Andes Films", iniciales: "AF", forma: "arco" },
  { slug: "pentagono", nombre: "Pentágono", iniciales: "P", forma: "pentagono" },
  { slug: "tugerente", nombre: "tuGerente", iniciales: "tG", forma: "rombo" },
  { slug: "aq-estudios", nombre: "AQ Estudios", iniciales: "AQ", forma: "hexagono" },
  { slug: "bendita", nombre: "Bendita S.A.", iniciales: "B", forma: "circulo" },
  { slug: "granja", nombre: "Granja", iniciales: "", forma: "campo" },
]
