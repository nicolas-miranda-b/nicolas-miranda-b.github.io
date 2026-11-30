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

Los proyectos usan datos simulados o públicos y lo dicen: nada de datos ni cifras internas de un cliente.
Los clientes se nombran con su acuerdo.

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
