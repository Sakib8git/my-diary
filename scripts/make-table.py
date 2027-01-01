"""Draws the walnut table by slicing through an imaginary tree.

Each board is a flat cut through a trunk of growth rings, which is what gives real timber its long
arches. Usage: python scripts/make-table.py   (needs numpy and pillow)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "public" / "textures"
rng = np.random.default_rng(41)


def smooth_noise(h, w, cells_y, cells_x):
    """Smooth noise from -1 to 1, with its own scale in each direction."""
    grid = rng.uniform(-1, 1, (max(2, cells_y) + 3, max(2, cells_x) + 3)).astype(np.float32)
    big = Image.fromarray(grid).resize((w, h), Image.BICUBIC)
    return np.asarray(big)


def streaks(h, w, thickness, length):
    """Fine fibres: noise drawn out along the board."""
    raw = rng.normal(0, 1, (int(h / thickness) + 2, int(w / length) + 2)).astype(np.float32)
    return np.asarray(Image.fromarray(raw).resize((w, h), Image.BICUBIC))


def board(h, w, tone):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    fibre = 0.55 * streaks(h, w, 1.2, 130) + 0.5 * streaks(h, w, 2.4, 330) + 0.35 * streaks(h, w, 7, 620)
    # The heart of the tree runs under the board, drifting and tilting a little along its length.
    lean = (x / w - rng.uniform(0.1, 0.9)) * rng.choice([-1, 1])
    heart = h * rng.uniform(0.25, 0.75) + smooth_noise(h, w, 1, 2) * h * 0.09
    depth = 30 + lean * 330 + smooth_noise(h, w, 1, 3) * 22
    radius = np.sqrt((y - heart) ** 2 + depth**2)
    # Fibres fray the edge of every ring, so none of them reads as a drawn line.
    radius += smooth_noise(h, w, 4, 5) * 4 + smooth_noise(h, w, 14, 12) * 1.1 + fibre * 1.5
    # Rings crowd together and spread out with good and bad years.
    years = radius / 10.5 + 1.3 * np.sin(radius / 74) + 0.6 * np.sin(radius / 29)
    phase = years % 1
    late = np.clip(phase / 0.82, 0, 1) ** 2.4 * np.clip((1 - phase) / 0.18, 0, 1)
    # Some years leave a darker band than others.
    year = np.floor(years).astype(int) % 64
    late *= rng.uniform(0.35, 1.0, 64).astype(np.float32)[year]

    drift = smooth_noise(h, w, 3, 3)
    bands = np.sin(radius / 47 + 2 * smooth_noise(h, w, 2, 3))  # broad heartwood colour
    figure = smooth_noise(h, w, 3, 60) * (0.5 + 0.5 * smooth_noise(h, w, 2, 5))
    pores = streaks(h, w, 1.0, 20)
    pores = np.clip(pores - (1.45 - 0.55 * late), 0, 1.2)

    v = 0.5 + tone - 0.17 * late + 0.062 * fibre + 0.05 * drift + 0.045 * bands + 0.03 * figure - 0.17 * pores
    v = np.clip(v, 0, 1)[..., None]
    dark, mid, pale = (np.array(c, np.float32) for c in ([27, 16, 11], [84, 53, 35], [150, 104, 70]))
    rgb = np.where(v < 0.5, dark + (mid - dark) * v * 2, mid + (pale - mid) * (v - 0.5) * 2)
    # Walnut wanders between red and grey brown.
    rgb *= 1 + np.stack([0.035 * drift, 0 * drift, -0.05 * drift], -1)

    # Eased edges: a thin light above, a soft shade below.
    edge = np.minimum(y, h - 1 - y)
    rgb *= (1 - 0.5 * np.exp(-edge / 2.2))[..., None]
    rgb += (16 * np.exp(-(((y - 5) / 2.0) ** 2)))[..., None]
    return rgb


def table(w, h, boards, name, quality):
    sizes = np.full(boards, h / boards) * rng.uniform(0.88, 1.12, boards)
    cuts = np.round(np.cumsum(sizes) / sizes.sum() * h).astype(int)
    rows, top = [], 0
    for i, cut in enumerate(cuts):
        rows.append(board(cut - top, w, [0.0, 0.045, -0.035, 0.02][i % 4]))
        top = cut
    image = Image.fromarray(np.clip(np.concatenate(rows), 0, 255).astype(np.uint8))
    image = image.filter(ImageFilter.UnsharpMask(1.2, 45, 2))
    image.save(OUT / name, quality=quality, method=6)
    print(name, image.size, (OUT / name).stat().st_size // 1024, "KB")


table(2200, 1400, 3, "table.webp", 62)
table(1000, 1600, 4, "table-small.webp", 50)
