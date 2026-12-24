"""
Prepares Evera's photographs: python3 store/make_photos.py <folder of originals>   (needs Pillow)

Every picture is a real photograph from Unsplash, taken before AI pictures existed (credits in src/ui/photos.ts).
This gives them all one quiet, warm film tone, sizes them for the phone, and works out the dark tone behind the words.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageEnhance

SRC, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / 'assets' / 'photos'
OUT.mkdir(parents=True, exist_ok=True)


def curve(warm: float, shadow: float):
    """Lifted shadows and rolled highlights, like a print. `warm` tints the light, `shadow` the dark."""
    table = []
    for i in range(256):
        v = i / 255
        out = 0.032 + v * 0.945
        if out > 0.8:
            out = 0.8 + (out - 0.8) * 0.82
        out *= 1 + v * warm + (1 - v) * shadow
        table.append(round(max(0, min(1, out)) * 255))
    return table


FILM = curve(0.022, 0.012) + curve(0.004, -0.012) + curve(-0.03, 0.012)


def film(im: Image.Image) -> Image.Image:
    im = ImageEnhance.Color(im).enhance(0.86).point(FILM)
    grain = Image.effect_noise(im.size, 3.2)  # hides banding in the skies
    return ImageChops.add(im, Image.merge('RGB', (grain,) * 3), scale=1, offset=-128)


def deep(im: Image.Image) -> str:
    """The photograph's own shadow colour, dark enough for cream text."""
    r, g, b = im.crop((0, im.height // 2, im.width, im.height)).resize((1, 1), Image.BOX).getpixel((0, 0))
    mean = (r + g + b) / 3
    rgb = [mean + (c - mean) * 1.15 for c in (r, g, b)]
    lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
    tone = [max(0, min(90, c * 34 / max(lum, 1))) for c in rgb]
    # Leaning toward the app's own plum, so words, buttons and picture sit together.
    return '#%02X%02X%02X' % tuple(int(t * 0.6 + p * 0.4) for t, p in zip(tone, (42, 20, 38)))


tones = {}
for f in sorted(SRC.glob('*.jpg')):
    im = Image.open(f).convert('RGB')
    im = film(im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS))
    tones[f.stem] = deep(im)
    im.save(OUT / f.name, quality=80, optimize=True, progressive=True)
print(json.dumps(tones))
print(round(sum(p.stat().st_size for p in OUT.glob('*.jpg')) / 1e6, 1), 'MB')
