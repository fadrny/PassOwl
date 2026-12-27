"""Print plates for the visual identity: museum scans in, 1-bit artwork out.

    python -m venv .venv && .venv/Scripts/pip install pillow numpy
    python plates.py            # writes ../static/print/*.png

Every plate is a transparent PNG with a single opaque colour. The app uses it as a CSS mask, so the
ink comes from the theme. Scans are downloaded to ./scans, which Git ignores.
"""

from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).parent
SCANS = HERE / "scans"
OUT = HERE.parent / "static" / "print"

# All of them are CC0. Titles and museums are listed in README.md.
SOURCES = {
    "owl": "https://openaccess-cdn.clevelandart.org/1920.267.b/1920.267.b_print.jpg",
    "medusa": "https://images.metmuseum.org/CRDImages/es/original/DP-14050-001.jpg",
    "athena": "https://openaccess-cdn.clevelandart.org/1993.205.1/1993.205.1_print.jpg",
    "sky": "https://images.metmuseum.org/CRDImages/dp/original/DP820482.jpg",
}

# Traced by hand on the 2384 x 2280 scan of the coin
COIN = [
    (1190, 185), (1320, 200), (1400, 235), (1500, 310), (1600, 370), (1700, 410), (1820, 440),
    (1920, 510), (1985, 600), (2050, 700), (2120, 800), (2170, 900), (2195, 1000), (2210, 1130),
    (2195, 1260), (2165, 1370), (2110, 1480), (2060, 1600), (2000, 1710), (1930, 1800),
    (1840, 1880), (1750, 1960), (1640, 2020), (1500, 2060), (1320, 2085), (1180, 2070),
    (1040, 2025), (900, 1950), (770, 1870), (640, 1780), (560, 1720), (420, 1610), (340, 1490),
    (280, 1370), (245, 1200), (230, 960), (250, 860), (290, 740), (360, 600), (450, 490),
    (560, 400), (700, 300), (850, 230), (1000, 195),
]  # fmt: skip
# The bird itself. The field around it is printed darker, otherwise it drowns in the scratches.
BIRD = [
    (900, 700), (920, 600), (1000, 540), (1150, 520), (1300, 480), (1480, 470), (1600, 530),
    (1690, 600), (1730, 720), (1700, 850), (1650, 950), (1590, 1010), (1540, 1060), (1490, 1200),
    (1440, 1310), (1350, 1420), (1270, 1560), (1230, 1700), (1260, 1800), (1340, 1930),
    (1600, 1935), (1650, 1965), (1640, 2005), (1330, 2010), (1230, 1960), (1190, 1840),
    (1040, 1800), (1000, 1860), (1000, 1960), (900, 1930), (850, 1850), (780, 1760), (740, 1650),
    (600, 1700), (430, 1610), (470, 1530), (620, 1400), (660, 1350), (760, 1240), (850, 1180),
    (900, 1090), (965, 1010), (930, 900),
]  # fmt: skip
COIN_BOX = (220, 175, 2220, 2095)
EYES = [(1032, 652, 1268, 888), (1372, 622, 1592, 868)]
CRESCENT = [
    (905, 925), (850, 925), (795, 950), (762, 1000), (765, 1065), (800, 1115), (850, 1140),
    (822, 1085), (815, 1030), (835, 985), (870, 955),
]  # fmt: skip


def scan(name: str) -> Image.Image:
    path = SCANS / f"{name}.jpg"
    if not path.exists():
        SCANS.mkdir(exist_ok=True)
        request = Request(SOURCES[name], headers={"User-Agent": "print-plates/1.0"})
        path.write_bytes(urlopen(request, timeout=60).read())
    return Image.open(path).convert("L")


def tone(image: Image.Image, width: int, low=1, high=99, gamma=1.0, sharpen=1.6, contrast=1.1):
    """Greys from 0 (black) to 1, exaggerated the way a copier does it."""
    size = (width, round(image.height * width / image.width))
    grey = np.asarray(image.resize(size, Image.Resampling.LANCZOS), float)
    dark, light = np.percentile(grey, [low, high])
    grey = np.clip((grey - dark) / (light - dark), 0, 1) ** gamma
    soft = Image.fromarray((grey * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(2))
    grey = grey + sharpen * (grey - np.asarray(soft, float) / 255)
    return np.clip(0.5 + (grey - 0.5) * contrast, 0, 1)


def atkinson(grey: np.ndarray) -> np.ndarray:
    """Dithering of the first Macintosh. It drops a quarter of the error, hence the hard contrast."""
    height, width = grey.shape
    work = np.zeros((height + 2, width + 4))
    work[:height, 2 : width + 2] = grey
    light = np.zeros((height, width), bool)
    for y in range(height):
        for x in range(2, width + 2):
            light[y, x - 2] = work[y, x] > 0.5
            error = (work[y, x] - light[y, x - 2]) / 8
            work[y, x + 1 : x + 3] += error
            work[y + 1, x - 1 : x + 2] += error
            work[y + 2, x] += error
    return light


def halftone(grey: np.ndarray, cell: float, angle: float) -> np.ndarray:
    height, width = grey.shape
    y, x = np.mgrid[:height, :width]
    turn, wave = np.deg2rad(angle), 2 * np.pi / cell
    u = (x * np.cos(turn) + y * np.sin(turn)) * wave
    v = (y * np.cos(turn) - x * np.sin(turn)) * wave
    return grey > (np.cos(u) + np.cos(v)) / 4 + 0.5


def enlarge(dots: np.ndarray, times: int) -> np.ndarray:
    return dots.repeat(times, 0).repeat(times, 1)


def drawn(size, scale, offset, paint) -> np.ndarray:
    """Shape given in the coordinates of the scan, as a bitmap of the plate."""
    image = Image.new("1", size)
    paint(ImageDraw.Draw(image), lambda x, y: ((x - offset[0]) * scale, (y - offset[1]) * scale))
    return np.asarray(image)


def save(name: str, ink: np.ndarray) -> None:
    OUT.mkdir(exist_ok=True)
    image = Image.fromarray(ink.astype("uint8"), "P")
    image.putpalette([255, 255, 255, 0, 0, 0])
    path = OUT / f"{name}.png"
    image.save(path, bits=1, transparency=0, optimize=True)
    print(f"{path.name:18} {image.width} x {image.height}  {path.stat().st_size // 1024} kB")


def owl_sky(size=1360, dot=2) -> None:
    """The coin as a full moon in the middle of the southern sky."""
    radius, (cx, cy) = 1092 + 34, (1430, 1724)
    chart = scan("sky").crop((cx - radius, cy - radius, cx + radius, cy + radius))
    chart = np.asarray(chart.resize((size, size), Image.Resampling.LANCZOS), float)
    y, x = np.mgrid[:size, :size]
    distance = np.hypot(x - size / 2, y - size / 2)
    lines = (chart < 150) & (distance < size / 2 * 1092 / radius + 3)

    left, top, right, bottom = COIN_BOX
    width = round(size * 0.56 / dot)
    scale = width / (right - left)
    coin = scan("owl").crop(COIN_BOX)
    grey = tone(coin, width, gamma=0.95, sharpen=1.8, contrast=1.2)
    plate = (grey.shape[1], grey.shape[0])

    def outline(points):
        return drawn(plate, scale, (left, top), lambda d, at: d.polygon([at(*p) for p in points], 1))

    disc = outline(COIN)
    bird = Image.fromarray(outline(BIRD)).convert("L").filter(ImageFilter.GaussianBlur(3))
    grey = grey * (0.45 + 0.7 * np.asarray(bird, float) / 255)
    rim = np.asarray(tone(coin, width, gamma=0.95, sharpen=1.8, contrast=1.2)) > 0.72
    grey = np.where(rim & (np.asarray(bird) < 40), grey * 1.7, grey)

    def lit(d, at):
        for x0, y0, x1, y1 in EYES:
            d.ellipse([*at(x0, y0), *at(x1, y1)], fill=1)
        d.polygon([at(*p) for p in CRESCENT], fill=1)

    gold = drawn(plate, scale, (left, top), lit)
    light = atkinson(np.clip(np.where(gold, 0.25 + grey, grey), 0, 1))

    ox, oy = (size - plate[0] * dot) // 2, (size - plate[1] * dot) // 2
    area = np.s_[oy : oy + plate[1] * dot, ox : ox + plate[0] * dot]
    solid = np.zeros((size, size), bool)
    solid[area] = enlarge(disc, dot)
    halo = Image.fromarray(solid).convert("L").filter(ImageFilter.MaxFilter(25))
    sky = lines & ~(np.asarray(halo) > 0)
    for name, ink in (("owl", disc & ~light), ("owl-night", disc & light)):
        plate_ink = sky.copy()
        plate_ink[area] |= enlarge(ink, dot)
        save(name, plate_ink)
    spot = np.zeros((size, size), bool)
    spot[area] = enlarge(gold, dot)
    save("owl-gold", spot)


def medusa(width=440, dot=2) -> None:
    """Guards the locked vault. Always printed light on dark."""
    image = scan("medusa").crop((420, 0, 3620, 4000))
    save("medusa", enlarge(atkinson(tone(image, width, 4, 99.4, 1.25, 1.6, 1.15)), dot))


def athena(width=1240) -> None:
    """Welcomes new users, with her owl. The engraving needs no dithering."""
    box = (60, 75, 2270, 1690)
    image = scan("athena").crop(box)
    grey = tone(image, width, 2, 97, 1.1, 1.0, 1.1)
    light = grey > 0.5
    size, scale = (light.shape[1], light.shape[0]), width / image.width
    moon = drawn(size, scale, box[:2], lambda d, at: d.ellipse([*at(1800, 385), *at(2140, 725)], 1))
    save("athena", light & ~moon)
    save("athena-gold", light & moon)


if __name__ == "__main__":
    owl_sky()
    medusa()
    athena()
