"""Dibuja las portadas de artículos sobre colores (muestras propias, con nombres genéricos y sin marcas).

Uso: python3 scripts/portadas-colores.py   (requiere Pillow, numpy y la letra Inter)
     python3 scripts/portadas-colores.py muestras   (solo las muestras sueltas de las visitas)
Cada muestra: nombre del tono, tipo de acabado y tres tonos (oscuro, medio, claro).
Son tonos aproximados y así se rotulan en el sitio.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parent.parent / "public" / "sitio"
FONT = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
W, H, GAP, LABEL = 1400, 1050, 16, 92

COVERS = {
    "colores-por-ambiente": (4, [
        ("Blanco", "liso", "#e4e4e2", "#e6e6e4", "#e9e9e7"), ("Beige claro", "liso", "#d1c6bf", "#d3c8c1", "#d5cac3"),
        ("Roble claro", "veta", "#b19c7f", "#c1ab8d", "#cfb999"), ("Verde suave", "liso", "#a1ba9d", "#a3bc9f", "#a5bea1"),
        ("Madera blanca", "veta", "#d3d0c4", "#e0dcd1", "#e8e5dc"), ("Arena", "veta", "#b19878", "#bca687", "#c7b696"),
        ("Roble tostado", "veta", "#98826d", "#ac957e", "#bda48d"), ("Café oscuro", "veta", "#5a4734", "#6b5440", "#7a614b"),
        ("Travertino", "piedra", "#c4b8ad", "#cec6bf", "#dad5cf"), ("Gris cemento", "piedra", "#acafaa", "#b8bab5", "#c5c6c1"),
        ("Gris topo", "liso", "#908a85", "#928c87", "#948e89"), ("Piedra oscura", "marmol", "#40464b", "#494f53", "#a4aaae"),
    ]),
}


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def noise(rng, h, w, cy, cx):
    """Ruido suave: cy × cx celdas, de 0 a 1."""
    g = Image.fromarray(rng.random((max(2, cy), max(2, cx))).astype("float32"))
    return np.asarray(g.resize((w, h), Image.BICUBIC)).clip(0, 1)


def veins(w, h, rng):
    """Vetas de mármol: líneas quebradas que se adelgazan y se ramifican."""
    layer = Image.new("L", (w * 2, h * 2), 0)
    draw = ImageDraw.Draw(layer)

    def crack(px, py, angle, width, length, depth):
        heading = angle
        for step in range(length):
            heading = angle + (heading - angle) * .7 + rng.normal(0, .38)
            nx, ny = px + np.cos(heading) * 16, py + np.sin(heading) * 16
            thick = max(1, width * (1 - step / length) * rng.uniform(.5, 1.2))
            draw.line((px, py, nx, ny), fill=int(rng.uniform(110, 235) * (1 if depth == 0 else .6)), width=round(thick))
            px, py = nx, ny
            if depth < 2 and rng.random() < .07:
                crack(px, py, angle + rng.choice([-1, 1]) * rng.uniform(.5, 1.1), width * .55, length // 2, depth + 1)

    for k in range(5):
        crack(rng.uniform(-60, w * .9), rng.uniform(0, h * 2), rng.uniform(-.9, .9), 6 if k < 3 else 3, 70, 0)
    return layer.filter(ImageFilter.GaussianBlur(1.1)).resize((w, h), Image.LANCZOS)


def swatch(kind, tones, w, h, rng):
    lo, mid, hi = map(rgb, tones)
    y, x = np.mgrid[0:h, 0:w].astype(float)
    warp = noise(rng, h, w, 3, 4) * 12 + noise(rng, h, w, 7, 5) * 4
    if kind == "veta":
        line = np.interp((x + warp).ravel(), np.arange(w + 80), rng.normal(0, 1, w + 80)).reshape(h, w)
        broad = np.interp((x + warp * 1.6).ravel(), np.linspace(0, w + 120, 26), rng.normal(0, 1, 26)).reshape(h, w)
        t = .5 + line * .13 + broad * .2 + (noise(rng, h, w, h // 26, w) - .5) * .28
    elif kind == "metal":
        t = .42 + np.repeat(rng.normal(0, .13, (1, w)), h, 0) + (noise(rng, h, w, 6, w) - .5) * .2 + .28 * np.exp(-((x / w - .35 - y / h * .15) / .22) ** 2)
    elif kind == "cuero":
        cell = np.sin((x + warp * .8) / 8) * np.sin((y + warp * .8) / 8)
        t = .5 + cell * .22 + (noise(rng, h, w, h // 9, w // 9) - .5) * .7
    elif kind == "piedra":
        t = noise(rng, h, w, 5, 4) * .5 + noise(rng, h, w, 18, 12) * .3 + noise(rng, h, w, h // 5, w // 5) * .2
    elif kind == "marmol":
        t = noise(rng, h, w, 6, 5) * .5
    else:
        t = .5 + rng.normal(0, .12, (h, w))
    t = np.clip(t, 0, 1)[..., None]
    img = np.where(t < .5, lo + (mid - lo) * t * 2, mid + (hi - mid) * (t - .5) * 2)
    if kind == "marmol":
        img = lo + (mid - lo) * t * 2
        vein = np.asarray(veins(w, h, rng), float) / 255
        img = img + (hi - img) * vein[..., None]
    return Image.fromarray(img.clip(0, 255).astype("uint8"))


def build(name, cols, items):
    rng = np.random.default_rng(7)
    rows = -(-len(items) // cols)
    canvas = Image.new("RGB", (W, H), "#dfe6ee")
    draw, font = ImageDraw.Draw(canvas), ImageFont.truetype(FONT, 40)
    tw, th = (W - GAP * (cols + 1)) / cols, (H - GAP * (rows + 1)) / rows
    for i, (label, kind, *tones) in enumerate(items):
        x0, y0 = round(GAP + (i % cols) * (tw + GAP)), round(GAP + (i // cols) * (th + GAP))
        w, h = round(tw), round(th)
        draw.rectangle((x0, y0, x0 + w - 1, y0 + h - 1), fill="white")
        canvas.paste(swatch(kind, tones, w, h - LABEL, rng), (x0, y0))
        draw.text((x0 + 20, y0 + h - LABEL / 2), label, font=font, fill="#0b1b33", anchor="lm")
    canvas.save(OUT / f"{name}-1400.webp", quality=82)
    canvas.resize((700, 525), Image.LANCZOS).save(OUT / f"{name}-700.webp", quality=82)


def samples(folder="muestras", side=360):
    """Una muestra por color, para enseñarla en las visitas (src/lib/visits/ideas.ts)."""
    (OUT / folder).mkdir(exist_ok=True)
    rng = np.random.default_rng(7)
    for label, kind, *tones in COVERS["colores-por-ambiente"][1]:
        plain = label.lower().replace(" ", "-").replace("é", "e")
        swatch(kind, tones, side, side, rng).save(OUT / folder / f"{plain}.webp", quality=80)


if len(sys.argv) < 2 or "muestras" in sys.argv[1:]:
    samples()
for key, (cols, items) in COVERS.items():
    if len(sys.argv) < 2 or key in sys.argv[1:]:
        build(key, cols, items)
