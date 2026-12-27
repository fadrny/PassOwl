"""Print plates for the visual identity: scans and generated originals in, 1-bit artwork out.

    python -m venv .venv && .venv/Scripts/pip install pillow numpy
    python plates.py            # everything, or name the parts: python plates.py argus objects

Every plate is a transparent PNG with a single opaque colour. The app uses it as a CSS mask, so the
ink comes from the theme. Moving pictures are small grey videos (they need ffmpeg), which the browser
turns into dots itself, with the same rules as here: src/lib/living.ts.

Museum scans are downloaded to ./scans, which Git ignores. Generated originals are in ./originals.
"""

import subprocess
import sys
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).parent
SCANS = HERE / "scans"
ORIGINALS = HERE / "originals"
OUT = HERE.parent / "static" / "print"

# All of them are CC0. Titles and museums are listed in README.md.
SOURCES = {
    "owl": "https://openaccess-cdn.clevelandart.org/1920.267.b/1920.267.b_print.jpg",
    "medusa": "https://images.metmuseum.org/CRDImages/es/original/DP-14050-001.jpg",
    "athena": "https://openaccess-cdn.clevelandart.org/1993.205.1/1993.205.1_print.jpg",
    "south": "https://images.metmuseum.org/CRDImages/dp/original/DP820482.jpg",
    "north": "https://images.metmuseum.org/CRDImages/dp/original/DP102235.jpg",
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


def sky(size=1360) -> None:
    """Dürer's two halves of the sky. They turn slowly behind the coin."""
    y, x = np.mgrid[:size, :size]
    distance = np.hypot(x - size / 2, y - size / 2)
    for name, (cx, cy), edge, margin, black in (
        ("south", (1430, 1724), 1092, 34, 150),
        ("north", (758, 980), 737, 0, 118),
    ):
        radius = edge + margin
        chart = scan(name).crop((cx - radius, cy - radius, cx + radius, cy + radius))
        chart = np.asarray(chart.resize((size, size), Image.Resampling.LANCZOS), float)
        lines = (chart < black) & (distance < size / 2 * edge / radius + 3)
        if not margin:
            # The figures of the zodiac reach over the ecliptic, so this map gets a rim of its own
            lines |= (distance < size / 2 - 1) & (distance > size / 2 - 6)
        save(f"sky-{name}", lines)


def owl(size=1360, dot=2) -> None:
    """The coin as a full moon in the middle of the sky."""
    left, top, right, bottom = COIN_BOX
    width = round(size * 0.56 / dot)
    scale = width / (right - left)
    coin = scan("owl").crop(COIN_BOX)
    grey = tone(coin, width, gamma=0.95, sharpen=1.8, contrast=1.2)
    plate = (grey.shape[1], grey.shape[0])

    def shape(paint):
        return drawn(plate, scale, (left, top), paint)

    disc = shape(lambda d, at: d.polygon([at(*p) for p in COIN], 1))
    bird = shape(lambda d, at: d.polygon([at(*p) for p in BIRD], 1))
    bird = np.asarray(Image.fromarray(bird).convert("L").filter(ImageFilter.GaussianBlur(3)), float)
    rim = (grey > 0.72) & (bird < 40)
    grey = grey * (0.45 + 0.7 * bird / 255)
    grey = np.where(rim, grey * 1.7, grey)

    eyes = shape(lambda d, at: [d.ellipse([*at(*e[:2]), *at(*e[2:])], fill=1) for e in EYES])
    moon = shape(lambda d, at: d.polygon([at(*p) for p in CRESCENT], fill=1))
    light = atkinson(np.clip(np.where(eyes | moon, 0.25 + grey, grey), 0, 1))

    ox, oy = (size - plate[0] * dot) // 2, (size - plate[1] * dot) // 2

    def whole(dots):
        full = np.zeros((size, size), bool)
        full[oy : oy + plate[1] * dot, ox : ox + plate[0] * dot] = enlarge(dots, dot)
        return full

    # Bare paper under the coin and a little around it
    halo = Image.fromarray(whole(disc)).convert("L").filter(ImageFilter.MaxFilter(25))
    save("owl-paper", np.asarray(halo) > 0)
    save("owl", whole(disc & ~light))
    save("owl-night", whole(disc & light))
    save("owl-gold", whole(moon))
    save("owl-eyes", whole(eyes))


# Living pictures ----------------------------------------------------------------------------------

FPS = 12


def footage(name: str, box, width: int) -> np.ndarray:
    """Frames of a generated scene as greys from 0 to 1. The box is a part of the 828 x 1108 frame."""
    x0, y0, x1, y1 = box
    height = round((y1 - y0) * width / (x1 - x0) / 2) * 2
    cut = f"scale=828:1108,crop={x1 - x0}:{y1 - y0}:{x0}:{y0},scale={width}:{height}:flags=lanczos"
    command = ["ffmpeg", "-v", "error", "-i", str(ORIGINALS / f"{name}.mp4")]
    command += ["-vf", f"fps={FPS},{cut},format=gray", "-f", "rawvideo", "-"]
    raw = subprocess.run(command, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, height, width) / 255


def looped(frames: np.ndarray, overlap=8) -> np.ndarray:
    """Dissolves the end into the beginning, so the scene can repeat without a jump."""
    mix = (np.arange(overlap) + 1)[:, None, None] / (overlap + 1)
    seam = frames[-overlap:] * (1 - mix) + frames[:overlap] * mix
    return np.concatenate([frames[overlap:-overlap], seam])


def swaying(image: Image.Image, width: int, parts, still=(), seconds=6) -> np.ndarray:
    """Moves parts of a photograph: (x, y, reach, dx, dy, phase) in the coordinates of the plate."""
    height = round(image.height * width / image.width / 2) * 2
    grey = np.asarray(image.resize((width, height), Image.Resampling.LANCZOS), float) / 255
    y, x = np.mgrid[:height, :width].astype(float)
    hold = np.ones_like(grey)
    for cx, cy, rx, ry in still:
        hold *= np.clip((np.hypot((x - cx) / rx, (y - cy) / ry) - 1) * 4, 0, 1)
    fields = [
        (np.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * (reach / 2) ** 2)) * hold, *move)
        for px, py, reach, *move in parts
    ]
    frames = []
    for time in np.arange(seconds * FPS) / (seconds * FPS) * 2 * np.pi:
        u, v = x.copy(), y.copy()
        for weight, dx, dy, phase in fields:
            u -= weight * dx * np.sin(time + phase)
            v -= weight * dy * np.sin(time + phase + 0.9)
        u, v = np.clip(u, 0, width - 1.001), np.clip(v, 0, height - 1.001)
        i, j = u.astype(int), v.astype(int)
        a, b = u - i, v - j
        upper = grey[j, i] * (1 - a) + grey[j, i + 1] * a
        lower = grey[j + 1, i] * (1 - a) + grey[j + 1, i + 1] * a
        frames.append(upper * (1 - b) + lower * b)
    return np.array(frames)


def exposed(frames: np.ndarray, low, high, gamma=1.25, sharpen=1.6, contrast=1.15) -> np.ndarray:
    """The same as tone(), with levels measured once for the whole scene, otherwise it would pulse."""
    dark, light = np.percentile(frames[0], [low, high])
    done = []
    for frame in frames:
        grey = np.clip((frame - dark) / (light - dark), 0, 1) ** gamma
        soft = Image.fromarray((grey * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(2))
        grey = grey + sharpen * (grey - np.asarray(soft, float) / 255)
        done.append(np.clip(0.5 + (grey - 0.5) * contrast, 0, 1))
    return np.array(done)


def film(name: str, frames: np.ndarray, quality=26) -> None:
    count, height, width = frames.shape
    path = OUT / f"{name}.mp4"
    command = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray"]
    command += ["-s", f"{width}x{height}", "-r", str(FPS), "-i", "-", "-c:v", "libx264"]
    command += ["-crf", str(quality), "-preset", "veryslow", "-pix_fmt", "yuv420p"]
    command += ["-movflags", "+faststart", "-map_metadata", "-1", str(path)]
    subprocess.run(command, input=(frames * 255).round().astype("uint8").tobytes(), check=True)
    print(f"{path.name:18} {width} x {height}  {path.stat().st_size // 1024} kB  {count} frames")


def statue(name: str, frames: np.ndarray, eyes, dot=2, levels=(4, 99.4), quality=26) -> None:
    """Marble in dots, with golden eyes on a plate of their own. Eyes: (x, y, rx, ry, slant)."""
    frames = exposed(frames, *levels)
    film(name, frames, quality)
    light = atkinson(frames[0])
    save(name, enlarge(light, dot))
    y, x = np.mgrid[: light.shape[0], : light.shape[1]]
    gold = np.zeros_like(light)
    for cx, cy, rx, ry, slant in eyes:
        u, v = x - cx, y - cy - (x - cx) * slant
        # Two arcs meeting in the corners, not an ellipse
        gold |= (np.abs(u) < rx) & (np.abs(v) < ry * (1 - (u / rx) ** 2))
    save(f"{name}-gold", enlarge(gold, dot))


def engraving(name: str, frames: np.ndarray, moon, quality=36) -> None:
    """Drawn in lines already, so a threshold is enough. The moon is printed in gold."""
    frames = exposed(frames, 3, 96, 1.0, 1.4, 1.2)
    film(name, frames, quality)
    cx, cy, radius = moon
    y, x = np.mgrid[: frames.shape[1], : frames.shape[2]]
    inside = np.hypot(x - cx, y - cy) < radius
    light = frames[0] > 0.5
    gold = inside & (frames[0] > 0.9)
    save(name, light & ~gold)
    save(f"{name}-gold", gold)


def medusa(width=440) -> None:
    """Canova's marble. Only her snakes and wings are alive."""
    image = scan("medusa").crop((420, 0, 3620, 4000))
    snakes = [
        (48, 205, 40, 5, 4, 0.0), (80, 230, 34, -4, 3, 1.4), (78, 275, 40, 4, 4, 2.3),
        (84, 335, 40, -5, 4, 3.6), (116, 392, 26, 4, 4, 5.0), (136, 442, 22, 4, 2, 0.8),
        (284, 410, 24, -4, 4, 2.8), (264, 448, 26, 5, 3, 4.4), (350, 250, 42, 4, -4, 1.0),
        (340, 330, 42, -5, 3, 2.6), (322, 300, 30, 3, 3, 4.0), (110, 195, 30, 3, -3, 3.0),
        (320, 195, 32, 3, 3, 5.4), (80, 145, 44, 2, 5, 0.4), (395, 185, 60, -2, 6, 0.4),
    ]  # fmt: skip
    frames = swaying(image, width, snakes, still=[(208, 315, 84, 135)])
    statue("medusa", frames, [(165, 283, 24, 11, 0.02), (260, 293, 23, 10, 0.2)])


def argus() -> None:
    k = 440 / 896  # measured on the picture the scene was made from
    eyes = [(338, 502, 40, 24), (578, 500, 40, 24), (458, 321, 40, 24)]
    eyes += [(x, y, 26, 15) for x, y in ((332, 322), (586, 328), (363, 380), (547, 392))]
    eyes += [(x, y, 19, 11) for x, y in ((380, 272), (537, 274), (350, 602), (565, 600))]
    eyes += [(x, y, 17, 13) for x, y in ((245, 602), (664, 612), (263, 686), (648, 684))]
    frames = looped(footage("argus", (0, 26, 828, 1061), 440))
    statue("argus", frames, [(x * k, (y - 28) * k, a * k, b * k, 0) for x, y, a, b in eyes])


def janus() -> None:
    k = 440 / 896
    eyes = [(254, 549, 34, 18, 0.12), (686, 558, 31, 17, -0.08)]
    frames = looped(footage("janus", (0, 26, 828, 1061), 440))
    statue("janus", frames, [(x * k, (y - 28) * k, a * k, b * k, s) for x, y, a, b, s in eyes])


def sphinx() -> None:
    k = 440 / 896
    eyes = [(370, 473, 33, 14, 0.0), (533, 473, 34, 14, 0.0)]
    frames = looped(footage("sphinx", (0, 26, 828, 1061), 440))
    statue("sphinx", frames, [(x * k, (y - 28) * k, a * k, b * k, s) for x, y, a, b, s in eyes])


def cerberus() -> None:
    k = 440 / 828
    eyes = [(178, 460, 17, 14), (354, 425, 19, 15), (491, 425, 19, 15), (656, 464, 18, 14)]
    frames = looped(footage("cerberus", (0, 60, 828, 1095), 440))
    statue("cerberus", frames, [(x * k, (y - 60) * k, a * k, b * k, 0) for x, y, a, b in eyes])


def nyx() -> None:
    engraving("nyx", looped(footage("nyx", (26, 24, 802, 1084), 776), 10), (526, 354, 169))


def urania() -> None:
    engraving("urania", looped(footage("urania", (26, 24, 802, 1084), 776), 10), (509, 103, 90))


def athena(width=1240) -> None:
    """Welcomes new users, with her owl. Wind moves the plumes, her hair and the lines of the sky."""
    image = scan("athena").crop((60, 75, 2270, 1690))
    wind = [
        (60, 480, 150, 9, 5, 0.0), (180, 560, 150, 10, 5, 0.7), (300, 500, 130, 8, 5, 1.5),
        (420, 520, 100, 6, 4, 2.2), (150, 130, 190, 5, 7, 0.9), (90, 670, 150, 9, 6, 2.4),
        (230, 740, 140, 7, 6, 3.4), (200, 330, 170, 5, 6, 1.2), (1050, 120, 200, 6, 3, 4.0),
        (1130, 780, 180, 7, 4, 5.0), (950, 230, 150, 5, 3, 0.5),
    ]  # fmt: skip
    engraving("athena", swaying(image, width, wind), (1071, 270, 96))


# Objects ------------------------------------------------------------------------------------------

OBJECTS = {
    "objects": ("amphora", "key", "tablet", "lamp"),
    "objects2": ("padlock", "scroll", "column", "astrolabe"),
    "objects3": ("capsa", "rack", "hands", "masks"),
}

# Places seen through an object, in the coordinates of its plate
HOLES = {
    "amphora": [(159, 62), (62, 174)],
    "key": [(258, 43), (297, 72), (256, 111), (344, 121), (344, 43)],
    "padlock": [(149, 72), (154, 359), (244, 354), (72, 371)],
    "astrolabe": [(198, 29)],
    "lamp": [(349, 133)],
    "capsa": [(344, 308)],
}

FLAME = [
    (47, 143), (45, 158), (39, 180), (33, 198), (33, 212), (37, 224), (42, 232), (55, 232),
    (60, 222), (63, 210), (62, 196), (55, 178), (50, 160),
]  # fmt: skip


def fire(ink: np.ndarray, body: np.ndarray):
    """Takes the flame and its rays off the lamp and prints them in gold, so that they can flicker."""
    flame = Image.new("L", ink.shape[::-1])
    ImageDraw.Draw(flame).polygon(FLAME, fill=255)
    near = np.asarray(flame.filter(ImageFilter.MaxFilter(5))) > 0
    y, x = np.mgrid[: ink.shape[0], : ink.shape[1]]
    glow = (x < 90) & (y < 227) & ~((x > 64) & (y > 210))
    save("lamp-flame", np.asarray(flame) > 0)
    save("lamp-rays", ink & glow & ~near)
    return ink & ~(glow & ~near), body & ~glow & ~near


def objects(size=400) -> None:
    """Small engravings for empty places. Dark ink on paper, the bright body itself at night."""
    for sheet, names in OBJECTS.items():
        whole = Image.open(ORIGINALS / f"{sheet}.webp").convert("L")
        half = whole.width // 2
        for index, name in enumerate(names):
            x, y = index % 2 * half, index // 2 * half
            part = whole.crop((x, y, x + half, y + half))
            # The neighbour on the sheet may reach in
            part.paste(255, (0, 0, half // 25, half))
            box = Image.fromarray(np.asarray(part) < 200).getbbox()
            part = part.crop(box)
            scale = (size - 8) / max(part.size)
            part = part.resize((round(part.width * scale), round(part.height * scale)), 1)
            page = Image.new("L", (size, size), 255)
            page.paste(part, ((size - part.width) // 2, (size - part.height) // 2))
            soft = np.asarray(page.filter(ImageFilter.GaussianBlur(2)), float)
            grey = np.asarray(page, float)
            ink = grey + 0.8 * (grey - soft) < 135
            # Paper that can be reached from the corner is not a part of the object
            outside = Image.fromarray(((ink | (grey < 185)) * 255).astype("uint8")).copy()
            for seed in [(0, 0), *HOLES.get(name, [])]:
                if outside.getpixel(seed) == 0:
                    ImageDraw.floodfill(outside, seed, 128)
            # Without the soft edge of the scan, which would leave a rim of loose dots
            body = Image.fromarray(np.asarray(outside) != 128).convert("L")
            body = np.asarray(body.filter(ImageFilter.MinFilter(3))) > 0
            if name == "lamp":
                ink, body = fire(ink, body)
            save(name, ink)
            save(f"{name}-night", body & ~ink)


PARTS = [sky, owl, medusa, argus, janus, sphinx, cerberus, athena, urania, nyx, objects]

if __name__ == "__main__":
    for part in PARTS:
        if len(sys.argv) == 1 or part.__name__ in sys.argv[1:]:
            part()
