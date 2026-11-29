"""Dibuja `public/og.png`: la imagen de 1200 × 630 que muestran LinkedIn, WhatsApp y otros al compartir la página.

Usa solo matplotlib y sus fuentes DejaVu, así sale igual en cualquier máquina:

    python demos/og.py

El fondo es una grilla de hexágonos con una «ciudad» inventada (no son datos), en la paleta de la página.
"""

from pathlib import Path

import numpy as np
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.figure import Figure
from matplotlib.patches import RegularPolygon

# Paleta de src/app/globals.css
TINTA = "#090c11"
PANEL = "#0f141b"
LINEA = "#232c38"
NIEBLA = "#93a0b1"
PAPEL = "#e9edf2"
AMBAR = "#f2b544"
TURQUESA = "#45d6c4"

ANCHO, ALTO, DPI = 1200, 630, 100
SALIDA = Path(__file__).resolve().parent.parent / "public" / "og.png"


def densidad(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Tres centros que se mezclan: algo que se parece a una ciudad vista desde arriba."""
    centros = [(980, 340, 120, 0.95), (1110, 500, 80, 0.6), (870, 150, 75, 0.5)]
    total = np.zeros_like(x, dtype=float)
    for cx, cy, radio, peso in centros:
        total += peso * np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * radio**2))
    return total


def main() -> None:
    rng = np.random.default_rng(29)
    fig = Figure(figsize=(ANCHO / DPI, ALTO / DPI), dpi=DPI)
    ax = fig.add_axes((0, 0, 1, 1))
    ax.set_xlim(0, ANCHO)
    ax.set_ylim(0, ALTO)
    ax.set_axis_off()
    fig.patch.set_facecolor(TINTA)

    rampa = LinearSegmentedColormap.from_list("ambar", [PANEL, "#2a2418", "#7a5a22", AMBAR])
    radio = 22.0
    paso_x = radio * np.sqrt(3)
    paso_y = radio * 1.5
    filas = int(ALTO / paso_y) + 2
    columnas = int(ANCHO / paso_x) + 2
    for fila in range(filas):
        for columna in range(columnas):
            x = columna * paso_x + (paso_x / 2 if fila % 2 else 0)
            y = fila * paso_y
            if x < 700:  # el texto va a la izquierda, sobre fondo liso
                continue
            valor = float(densidad(np.array(x), np.array(y))) * rng.uniform(0.75, 1.1)
            if valor < 0.04:
                continue
            # Se desvanece hacia la izquierda, como en el inicio de la página.
            alfa = min(1.0, (x - 700) / 220)
            ax.add_patch(
                RegularPolygon(
                    (x, y),
                    numVertices=6,
                    radius=radio - 1.6,
                    orientation=0,
                    facecolor=rampa(min(valor, 1.0)),
                    edgecolor=TINTA,
                    linewidth=1.2,
                    alpha=alfa,
                )
            )
    # Tres sitios marcados, como los mejores del geomodelo, en el centro de un hexágono de la grilla.
    for fila, columna in [(7, 24), (10, 28), (13, 26)]:
        x = columna * paso_x + (paso_x / 2 if fila % 2 else 0)
        y = fila * paso_y
        ax.add_patch(RegularPolygon((x, y), 6, radius=radio - 1.6, facecolor="none", edgecolor=TURQUESA, linewidth=2.4))

    ax.text(
        64,
        520,
        "CONSULTOR EN DATOS E INTELIGENCIA ARTIFICIAL",
        color=AMBAR,
        fontsize=15,
        family="DejaVu Sans Mono",
        va="center",
    )
    ax.text(
        64,
        330,
        "Dónde abrir,\ncuánto se va a vender,\nqué ruta conviene.",
        color=PAPEL,
        fontsize=44,
        family="DejaVu Serif",
        va="center",
        linespacing=1.15,
    )
    ax.plot([64, 520], [128, 128], color=LINEA, linewidth=1.5)
    ax.text(64, 92, "Nicolás Miranda Bastos", color=PAPEL, fontsize=21, family="DejaVu Sans", va="center")
    ax.text(
        64,
        56,
        "nicolas-miranda-b.github.io · Santa Cruz de la Sierra, Bolivia",
        color=NIEBLA,
        fontsize=14,
        family="DejaVu Sans",
        va="center",
    )

    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(SALIDA, dpi=DPI, facecolor=TINTA, metadata={"Software": None})
    print(f"Escrito {SALIDA}")


if __name__ == "__main__":
    main()
