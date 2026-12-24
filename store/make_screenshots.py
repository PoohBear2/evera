"""
Builds the App Store screenshots from captures of the app in store/raw/.
iPhone captures (1206x2622) come straight from the Simulator with its clock set for the occasion:
  xcrun simctl status_bar <device> override --time 9:41 --batteryState discharging --batteryLevel 100 --cellularBars 4 --wifiBars 3
  xcrun simctl io <device> screenshot --mask=ignored store/raw/iphone-home.png
The camera cutout is not part of a capture, so it is drawn here.
iPad captures come from the web build at iPad size, which has no status bar, so that is drawn here too.
  python3 store/make_screenshots.py
Output: store/screenshots/iphone-6.9 (1320x2868), iphone-6.3 (1206x2622, the size App Store Connect asks for) and ipad-13 (2064x2752).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).parent
FONTS = ROOT.parent / "node_modules/@expo-google-fonts"
BOLD = FONTS / "figtree/600SemiBold/Figtree_600SemiBold.ttf"
SERIF = FONTS / "newsreader/500Medium/Newsreader_500Medium.ttf"
SANS = FONTS / "figtree/500Medium/Figtree_500Medium.ttf"
INK, MUTED = (43, 20, 48), (122, 92, 118)

# (raw capture, headline, line under it). The first three are what search results show.
SHOTS = [
    ("home", "Your future.\nRead to you.", ""),
    ("set", "One wish.\nFour memories.", ""),
    ("daily", "A kind word,\nevery day.", ""),
    ("player", "Close your eyes.\nListen.", ""),
    ("voices", "Choose who\nreads to you.", ""),
    ("library", "Keep the ones\nyou love.", ""),
]
TILTED = "home"  # the opening shot leans, the rest stand straight
SIZES = {"iphone-6.9": (1320, 2868, "iphone"), "iphone-6.3": (1206, 2622, "iphone"), "ipad-13": (2064, 2752, "ipad")}


def gradient(w, h):
    top, mid, bottom = (253, 247, 241), (250, 228, 220), (238, 190, 202)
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
        font = ImageFont.truetype(str(SERIF), size)
        tw = draw.textlength(line, font=font)
        draw.text(((w - tw) / 2, y), line, font=font, fill=INK)
        y += int(size * 1.12)
    return y


def cutout(shot):
    """The black pill at the top of an iPhone."""
    w = shot.width
    ImageDraw.Draw(shot).rounded_rectangle([w // 2 - 188, 42, w // 2 + 188, 153], 56, fill=(0, 0, 0))


def ipad_bar(shot, light):
    d, w = ImageDraw.Draw(shot), shot.width
    ink = (255, 249, 242) if light else INK
    d.text((44, 14), "9:41 PM", font=ImageFont.truetype(str(BOLD), 25), fill=ink)
    x, y = w - 98, 19
    d.rounded_rectangle([x, y, x + 48, y + 22], 7, outline=ink, width=2)
    d.rounded_rectangle([x + 4, y + 4, x + 44, y + 18], 4, fill=ink)
    d.rounded_rectangle([x + 50, y + 8, x + 53, y + 14], 1.5, fill=ink)
    for i in range(4):
        bx = x - 52 + i * 9
        d.rounded_rectangle([bx, y + 15 - i * 4.5, bx + 6, y + 21], 1.5, fill=ink)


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
    if kind == "iphone":
        cutout(shot)
    else:
        ipad_bar(shot, light=raw.stem.endswith("player"))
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
