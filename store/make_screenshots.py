"""
Builds the App Store screenshots from raw simulator captures in store/raw/.
  python3 store/make_screenshots.py
Output: store/screenshots/iphone-6.9 (1320x2868), iphone-6.3 (1206x2622, the size App Store Connect asks for) and ipad-13 (2064x2752).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).parent
FONTS = ROOT.parent / "node_modules/@expo-google-fonts"
SERIF = FONTS / "instrument-serif/400Regular/InstrumentSerif_400Regular.ttf"
SERIF_I = FONTS / "instrument-serif/400Regular_Italic/InstrumentSerif_400Regular_Italic.ttf"
SANS = FONTS / "figtree/500Medium/Figtree_500Medium.ttf"
BOLD = FONTS / "figtree/800ExtraBold/Figtree_800ExtraBold.ttf"
INK, MUTED = (46, 26, 46), (122, 92, 118)

# (raw capture, headline with *italic* emphasis, line under it). The first three are what search results show.
SHOTS = [
    ("home", "Your future.\nRead to you.", ""),
    ("set", "One wish.\nFour stories.", ""),
    ("daily", "Daily\naffirmations.", ""),
    ("player", "Close your eyes.\nListen.", ""),
    ("voices", "Voices that\ncalm you.", ""),
    ("library", "Your favorites.\nOne tap.", ""),
]
TILTED = "home"  # the opening shot leans, the rest stand straight
SIZES = {"iphone-6.9": (1320, 2868, "iphone"), "iphone-6.3": (1206, 2622, "iphone"), "ipad-13": (2064, 2752, "ipad")}


def gradient(w, h):
    top, mid, bottom = (252, 238, 232), (246, 214, 226), (227, 161, 194)
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        a, b, u = (top, mid, t / 0.55) if t < 0.55 else (mid, bottom, (t - 0.55) / 0.45)
        row = tuple(round(a[i] + (b[i] - a[i]) * u) for i in range(3))
        for x in range(w):
            px[x, y] = row
    return img


def rounded(img, radius):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.width - 1, img.height - 1], radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def headline(draw, text, w, y, size):
    for line in text.split("\n"):
        font = ImageFont.truetype(str(BOLD), size)
        tw = draw.textlength(line, font=font)
        draw.text(((w - tw) / 2, y), line, font=font, fill=INK)
        y += int(size * 1.12)
    return y


def compose(raw: Path, title: str, sub: str, w: int, h: int, kind: str, tilt: float = 0) -> Image.Image:
    canvas = gradient(w, h)
    draw = ImageDraw.Draw(canvas)
    size = int(w * (0.108 if kind == "iphone" else 0.07))
    y = headline(draw, title, w, int(h * 0.055), size)
    font = ImageFont.truetype(str(SANS), int(size * 0.36))
    if sub:
        draw.text(((w - draw.textlength(sub, font=font)) / 2, y + int(size * 0.18)), sub, font=font, fill=MUTED)
    top = y + int(size * (1.05 if sub else 0.5))

    shot = Image.open(raw).convert("RGB")
    dw = int(w * (0.78 if kind == "iphone" else 0.74))
    dh = int(dw * shot.height / shot.width)
    shot = shot.resize((dw, dh), Image.LANCZOS)
    bezel = int(dw * 0.022)
    radius = int(dw * (0.135 if kind == "iphone" else 0.045))
    device = Image.new("RGBA", (dw + 2 * bezel, dh + 2 * bezel), (0, 0, 0, 0))
    ImageDraw.Draw(device).rounded_rectangle([0, 0, device.width - 1, device.height - 1], radius + bezel, fill=(38, 24, 38, 255))
    device.alpha_composite(rounded(shot, radius), (bezel, bezel))

    if tilt:
        device = device.rotate(tilt, resample=Image.BICUBIC, expand=True)
        top += int(dw * 0.06)
    x = (w - device.width) // 2 - (int(w * 0.12) if tilt else 0)
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    shadow.paste(Image.new("RGBA", device.size, (74, 35, 67, 90)), (x, top + int(dw * 0.03)), device)
    canvas = Image.alpha_composite(canvas.convert("RGBA"), shadow.filter(ImageFilter.GaussianBlur(int(dw * 0.05))))
    canvas.alpha_composite(device, (x, top))  # the device runs off the bottom edge on purpose
    return canvas.convert("RGB")


if __name__ == "__main__":
    for folder, (w, h, kind) in SIZES.items():
        out = ROOT / "screenshots" / folder
        out.mkdir(parents=True, exist_ok=True)
        n = 0
        for name, title, sub in SHOTS:
            raw = ROOT / "raw" / f"{kind}-{name}.png"
            if not raw.exists():
                continue
            n += 1
            compose(raw, title, sub, w, h, kind, -9 if name == TILTED else 0).save(out / f"{n:02d}-{name}.png", optimize=True)
        print(folder, n, "screenshots")
