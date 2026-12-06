# Página de Nicolás Miranda Bastos

Consultor en datos e inteligencia artificial en Santa Cruz de la Sierra, Bolivia. La página se publica en
**https://nicolas-miranda-b.github.io**. Tiene el inicio, los proyectos interactivos, las empresas con las que trabajé y el contacto.

Es un **sitio estático** hecho con Next.js: `npm run build` deja todo en `out/` (HTML, JS y los datos de los
proyectos) y GitHub Pages solo sirve archivos. No hay servidor, base de datos ni cuentas.

```bash
npm ci
npm run build          # out/
npm test               # recorre las páginas en escritorio y a 390 px contra out/
npm run dev            # para trabajar en local
```

## Proyectos con código abierto

Seis de los proyectos tienen su repositorio completo, con el modelo, las pruebas, los datos y cómo
reproducir cada cifra:

| Proyecto | Código | JSON de la página |
|---|---|---|
| Geomodelo de expansión | [geomodelo-retail](https://github.com/nicolas-miranda-b/geomodelo-retail) | `vias.json`, `geomodelo.json` |
| Censo 2024 por hexágono | [censo-h3-bolivia](https://github.com/nicolas-miranda-b/censo-h3-bolivia) | `censo.json` |
| Cuánto pagar por un terreno | [factibilidad-inmobiliaria](https://github.com/nicolas-miranda-b/factibilidad-inmobiliaria) | `inmobiliario.json` |
| Control de una obra | [control-obra](https://github.com/nicolas-miranda-b/control-obra) | `obra.json` |
| Pronóstico de acopio de soya | [acopio-soya](https://github.com/nicolas-miranda-b/acopio-soya) | `agro.json` |
| Ruteo de reparto y control de combustible | [ruteo-reparto](https://github.com/nicolas-miranda-b/ruteo-reparto) | `ruteo.json`, `combustible.json` |

Cada uno trae un comando `export-web` que escribe el JSON que usa su página: después de `make
reproducir` en el repositorio, se copia su `outputs/web/` a `public/demos/`. Las cifras que la página
calcula salen de esos JSON, así que son las mismas que las del README de cada repositorio; las pocas
escritas a mano en los textos (`src/lib/site/content.ts` y las páginas) hay que revisarlas al copiar.

## Qué hay aquí

| Dónde | Qué |
|---|---|
| `src/app/` | Las páginas: inicio, `proyectos/` (geomodelo, censo, ruteo, terreno, obra, operación minera, acopio, tienda en 3D), `contacto/` y el 404; `sitemap.ts`, `robots.ts` y el ícono |
| `src/lib/site/content.ts` | Todos los textos juntos: la presentación, los proyectos (con su repositorio), los sectores y los clientes |
| `src/components/site/` | Mapas (deck.gl), gráficos (Recharts) y la tienda en 3D |
| `public/demos/` | Los datos de cada proyecto: los de operación minera y tienda los genera `demos/build.py` (ver `demos/README.md`); los demás, el `export-web` de su repositorio |
| `public/clientes/` | Logos oficiales de clientes, si los hay (ver `docs/logos-de-clientes.md`) |
| `public/og.png` | La imagen que se ve al compartir un enlace; la dibuja `demos/og.py` |
| `tests/site.mjs` | La prueba en un navegador real |
| `tests/giro.mjs` | El giro del mapa de la portada: gira, se detiene fuera de la pantalla y con la pestaña oculta, y no gira con «menos movimiento» |
| `tests/peso.mjs` | Cuánto pesa y tarda la portada en un celular modesto emulado, contra su presupuesto (`tests/peso-presupuesto.json`) |
| `src/lib/site/heroe.ts` | Lo que la portada deriva al compilar: el recorte de datos del mapa (`/portada/heroe.json`) y el mapa quieto para el celular, un SVG que `heroe-fondo.tsx` pone en línea en el HTML |

Los proyectos usan datos simulados o públicos y lo dicen: nada de datos ni cifras internas de un cliente.
Los clientes se nombran con su acuerdo.

## Peso de la portada

La portada es la primera impresión y muchas veces se abre desde un celular. `tests/peso.mjs` la mide en
cada corrida del CI (paso «Peso de la portada», después de `npm test`) contra `out/` servido con gzip,
como GitHub Pages:

- **Celular modesto**: 390×844 a 2×, táctil, red «Slow 4G» (1,6 Mbps de bajada, 150 ms de latencia) y
  CPU 4 veces más lenta, por CDP. **Escritorio**: 1440×900 sin límites (sirve para los bytes).
- En frío (contexto nuevo, caché apagada), **3 veces**, y se queda con la **mediana**: bytes transferidos
  (total y por tipo), pedidos, FCP, LCP, primer cuadro del héroe (`performance.mark` del mapa; en el
  celular, el SVG en línea se pinta con el HTML y cuenta el FCP) y tiempo bloqueado (lo que pasa de 50 ms cada tarea larga, en los
  primeros 20 s).
- El resumen queda en la página de la corrida (*Summary*), con lo que baja el celular y los JS más
  pesados de `out/_next/static`; el detalle de cada corrida, en el artefacto `peso`.

En el celular la portada no monta el mapa: muestra el mismo mapa quieto, un SVG que `src/lib/site/heroe.ts`
dibuja al compilar con la cámara de deck.gl (lados de cada prisma en un tono, píxeles enteros) y que el
componente de servidor `heroe-fondo.tsx` pone **en línea** en el HTML, decorativo (`aria-hidden`). En línea
llega con el HTML, sin otro pedido, y no es candidato a LCP: el LCP es el título. Como imagen aparte
(`<img src="/portada/fondo.svg">`, la versión anterior) la imagen pasaba a ser el LCP y lo atrasaba a
~1,2 s. Lo que cuesta:

- El SVG viaja **dos veces** en el HTML: como marcado y dentro del payload de RSC (`self.__next_f`), que
  repite lo que dibujan los componentes de servidor (y así lo tiene una navegación dentro del sitio hacia
  `/`). El HTML de la portada pasa de unos 11 KB a unos 51 KB en gzip.
- El escritorio lo baja con el HTML aunque no lo pinta (`md:hidden`): desde `md` gira el mapa de verdad.

En escritorio el mapa gira con `/portada/heroe.json`, el recorte del geomodelo que de verdad dibuja (los
JSON de `public/demos/` no se tocan). El recorte y el SVG se generan en `npm run build` y no se versionan.

**Presupuesto.** `tests/peso-presupuesto.json` fija el máximo de las medianas del celular: `bytes`
(total transferido), `js`, `html` y `lcp_ms`. Si alguna se pasa, el paso falla. Se puso con +15 % sobre lo
medido para los bytes, el JS y el HTML (que no varían entre corridas) y unos +25 % sobre el LCP más lento
visto, porque el LCP sí cambia de un runner a otro (con los mismos bytes, de 800 a 1.064 ms). Para ajustarlo: mira
las medianas en el *Summary* de la última corrida, súbelo solo si el aumento se justifica (una sección
nueva, por ejemplo) y dilo en el pull request con el enlace a la corrida; si algo baja de peso, bájalo
también, con el mismo margen. Se corre a mano con `npm run build && node tests/peso.mjs`
(`PESO_VECES=1` para una sola vez).

El giro del mapa se prueba aparte, en `tests/giro.mjs` (parte de `npm test`): un contexto chico sin
«menos movimiento» que se cierra antes de seguir. Comprueba que gira, que se detiene fuera de la
pantalla y con la pestaña oculta y vuelve, que se detiene al tocarlo y que con «menos movimiento» no gira
nunca. El contenedor del mapa expone `data-girando` y `data-bearing` para eso.

## Publicación

`.github/workflows/pages.yml` compila, prueba y publica en GitHub Pages cada vez que cambia `main`
(o a mano desde *Actions → Publicar página*). En cada pull request contra `main` compila y prueba, sin
publicar. Para que funcione:

1. El repositorio tiene que ser público: *Settings → General → Change visibility*.
2. Pages tiene que publicar desde Actions: *Settings → Pages → Source: GitHub Actions*.
3. Recomendada: la variable `CONTACTO_CORREO` (*Settings → Secrets and variables → Actions → Variables*)
   muestra el botón «Escribir un correo» en Contacto. Sin ella ni `FORMULARIO_URL`, el único contacto es
   LinkedIn.
4. Opcional: la variable `FORMULARIO_URL`, con la dirección del `/contacto` del panel (consultoria-hub en
   Vercel, por ejemplo `https://consultoria-hub-xxxx.vercel.app/contacto`), muestra en Contacto el botón
   «Contarme por el formulario»: lo que se escribe ahí entra como lead al embudo. Este sitio no guarda nada.

Para usar un dominio propio, agrégalo en *Settings → Pages → Custom domain* y apúntalo a GitHub
(registros `A` de Pages o un `CNAME` a `nicolas-miranda-b.github.io`).

Licencia: el código es MIT ([LICENSE](LICENSE)). Los textos, los nombres de clientes y la marca personal
no se licencian para reutilizar. La red vial viene de OpenStreetMap (© colaboradores de OpenStreetMap,
ODbL) y la lluvia de NASA POWER.
