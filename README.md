# Página de Nicolás Miranda Bastos

Consultor en datos e inteligencia artificial en Santa Cruz de la Sierra, Bolivia. La página se publica en
**https://nicolas-miranda-b.github.io**. Tiene el inicio, cinco proyectos interactivos, los clientes y el contacto.

Es un **sitio estático** hecho con Next.js: `npm run build` deja todo en `out/` (HTML, JS y los datos de los
proyectos) y GitHub Pages solo sirve archivos. No hay servidor, base de datos ni cuentas.

```bash
npm ci
npm run build          # out/
npm test               # recorre las páginas en escritorio y a 390 px contra out/
npm run dev            # para trabajar en local
```

## Proyectos con código abierto

Tres de los proyectos tienen su repositorio completo, con el modelo, las pruebas, los datos y cómo
reproducir cada cifra:

| Proyecto | Código |
|---|---|
| Geomodelo de expansión | [proyecto-1](https://github.com/nicolas-miranda-b/proyecto-1) |
| Ruteo de reparto y control de combustible | [proyecto-5](https://github.com/nicolas-miranda-b/proyecto-5) |
| Pronóstico de acopio de soya | [proyecto-4](https://github.com/nicolas-miranda-b/proyecto-4) |

Cada uno trae un comando `export-web` que escribe el JSON que usa su página: después de `make
reproducir` en el repositorio, se copia su `outputs/web/` a `public/demos/` (`vias.json` y
`geomodelo.json` de proyecto-1, `ruteo.json` y `combustible.json` de proyecto-5, `agro.json` de
proyecto-4). Las cifras de la página son las mismas que las del README de cada repositorio.

## Qué hay aquí

| Dónde | Qué |
|---|---|
| `src/app/` | Las páginas: inicio, `proyectos/` (geomodelo, ruteo, operación minera, acopio, tienda en 3D), `contacto/` y el 404 |
| `src/lib/site/content.ts` | Todos los textos juntos: la presentación, los proyectos (con su repositorio), los sectores y los clientes |
| `src/components/site/` | Mapas (deck.gl), gráficos (Recharts) y la tienda en 3D |
| `public/demos/` | Los datos de cada proyecto: los de operación minera y tienda los genera `demos/build.py` (ver `demos/README.md`); los demás, el `export-web` de su repositorio |
| `public/clientes/` | Logos oficiales de clientes, si los hay (ver `docs/logos-de-clientes.md`) |
| `tests/site.mjs` | La prueba en un navegador real |

Los proyectos usan datos simulados o públicos y lo dicen: nada de datos ni cifras internas de un cliente.
Los clientes se nombran con su acuerdo.

## Publicación

`.github/workflows/pages.yml` compila, prueba y publica en GitHub Pages cada vez que cambia `main`
(o a mano desde *Actions → Publicar página*). Para que funcione:

1. El repositorio tiene que ser público: *Settings → General → Change visibility*.
2. Pages tiene que publicar desde Actions: *Settings → Pages → Source: GitHub Actions*.
3. Opcional: la variable `CONTACTO_CORREO` (*Settings → Secrets and variables → Actions → Variables*) muestra
   el botón «Escribir un correo» en Contacto.
4. Opcional: la variable `FORMULARIO_URL`, con la dirección del `/contacto` del panel (consultoria-hub en
   Vercel, por ejemplo `https://consultoria-hub-xxxx.vercel.app/contacto`), muestra en Contacto el botón
   «Contarme por el formulario»: lo que se escribe ahí entra como lead al embudo. Este sitio no guarda nada.

Para usar un dominio propio, agrégalo en *Settings → Pages → Custom domain* y apúntalo a GitHub
(registros `A` de Pages o un `CNAME` a `nicolas-miranda-b.github.io`).

Licencia: el código es MIT ([LICENSE](LICENSE)). Los textos, los nombres de clientes y la marca personal
no se licencian para reutilizar. La red vial viene de OpenStreetMap (© colaboradores de OpenStreetMap,
ODbL) y la lluvia de NASA POWER.
