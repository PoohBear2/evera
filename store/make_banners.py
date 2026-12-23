"""
Builds the App Store product page header and search results images.
  python3 store/make_banners.py
Output: store/banners/header.png (3840x1646) and store/banners/search-results.png (3840x2560).
Key content stays inside the middle of the canvas so it survives cropping on other orientations.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from make_screenshots import BOLD, INK, MUTED, ROOT, SANS, SERIF, SERIF_I, rounded

ICON = ROOT.parent / "assets/images/icon.png"


def gradient(w, h):
    """Soft diagonal blush, lighter at the top left, matching the app."""
    a, b, c = (253, 240, 234), (246, 214, 226), (229, 168, 198)
    small = Image.new("RGB", (64, 64))
    px = small.load()
    for y in range(64):
        for x in range(64):
            t = (x * 0.45 + y * 0.55) / 63
            p, q, u = (a, b, t / 0.5) if t < 0.5 else (b, c, (t - 0.5) / 0.5)
            px[x, y] = tuple(round(p[i] + (q[i] - p[i]) * u) for i in range(3))
    return small.resize((w, h), Image.BICUBIC)


def phone(name, width):
    shot = Image.open(ROOT / "raw" / f"iphone-{name}.png").convert("RGB")
    height = int(width * shot.height / shot.width)
    shot = shot.resize((width, height), Image.LANCZOS)
    bezel, radius = int(width * 0.022), int(width * 0.135)
    device = Image.new("RGBA", (width + 2 * bezel, height + 2 * bezel), (0, 0, 0, 0))
    ImageDraw.Draw(device).rounded_rectangle([0, 0, device.width - 1, device.height - 1], radius + bezel, fill=(38, 24, 38, 255))
    device.alpha_composite(rounded(shot, radius), (bezel, bezel))
    return device


def place(canvas, device, x, y, angle=0):
    if angle:
        device = device.rotate(angle, resample=Image.BICUBIC, expand=True)
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    tint = Image.new("RGBA", device.size, (74, 35, 67, 110))
    shadow.paste(tint, (x, y + device.height // 40), device)
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(device.width // 14)))
    canvas.alpha_composite(device, (x, y))


def banner(w, h, phone_w, text_x, text_top, size, phones_x):
    canvas = gradient(w, h).convert("RGBA")
    # Three phones on the right, the middle one in front. They run off the bottom edge on purpose.
    gap = int(phone_w * 0.80)
    top = int(h * 0.16)
    place(canvas, phone("set", int(phone_w * 0.9)), phones_x, top + int(h * 0.10), 6)
    place(canvas, phone("player", int(phone_w * 0.9)), phones_x + 2 * gap, top + int(h * 0.10), -6)
    place(canvas, phone("home", phone_w), phones_x + gap - int(phone_w * 0.02), top)

    draw = ImageDraw.Draw(canvas)
    icon_size = int(size * 1.15)
    icon = rounded(Image.open(ICON).convert("RGB").resize((icon_size, icon_size), Image.LANCZOS), int(icon_size * 0.225))
    canvas.alpha_composite(icon, (text_x, text_top))
    word = ImageFont.truetype(str(SERIF), int(size * 0.95))
    draw.text((text_x + icon_size + int(size * 0.3), text_top + int(size * 0.02)), "Evera", font=word, fill=INK)

    y = text_top + icon_size + int(size * 0.55)
    for line, font in (("Your future.", BOLD), ("Read to you.", BOLD)):
        draw.text((text_x, y), line, font=ImageFont.truetype(str(font), size), fill=INK)
        y += int(size * 1.1)
    sub = ImageFont.truetype(str(SANS), int(size * 0.34))
    draw.text((text_x, y + int(size * 0.25)), "A new story, every day.", font=sub, fill=MUTED)
    return canvas.convert("RGB")


if __name__ == "__main__":
    out = ROOT / "banners"
    out.mkdir(exist_ok=True)
    banner(3840, 1646, phone_w=520, text_x=420, text_top=440, size=180, phones_x=2080).save(out / "header.png", optimize=True)
    banner(3840, 2560, phone_w=680, text_x=330, text_top=860, size=180, phones_x=1890).save(out / "search-results.png", optimize=True)
    print("banners written to", out)
