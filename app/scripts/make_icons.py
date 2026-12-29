"""Vẽ icon và splash vào app/assets (cần: pip install pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets"
OUT.mkdir(exist_ok=True)
S = 1024


def gradient(size, top=(139, 92, 246), bottom=(34, 211, 238)):
    small = Image.new("RGB", (2, 2))
    mid = tuple((a + b) // 2 for a, b in zip(top, bottom))
    small.putdata([top, mid, mid, bottom])
    return small.resize((size, size), Image.BICUBIC).convert("RGBA")


def mark():
    """Khối lập phương đẳng trắc (xây game) + ngôi sao bốn cánh (AI), nằm trong vùng an toàn."""
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    top, ur, lr, bot, ll, ul, c = (492, 312), (674, 417), (674, 627), (492, 732), (310, 627), (310, 417), (492, 522)
    d.polygon([top, ur, c, ul], fill=(255, 255, 255, 255))
    d.polygon([ul, c, bot, ll], fill=(255, 255, 255, 190))
    d.polygon([c, ur, lr, bot], fill=(255, 255, 255, 130))
    x, y, r, k = 700, 318, 92, 20
    d.polygon([(x, y - r), (x + k, y - k), (x + r, y), (x + k, y + k),
               (x, y + r), (x - k, y + k), (x - r, y), (x - k, y - k)], fill="white")
    return layer


bg, fg = gradient(S), mark()
bg.save(OUT / "icon-background.png")
fg.save(OUT / "icon-foreground.png")
Image.alpha_composite(bg, fg).save(OUT / "icon-only.png")

splash = Image.new("RGBA", (2732, 2732), (11, 10, 20, 255))
badge = Image.alpha_composite(bg, fg).resize((520, 520), Image.LANCZOS)
mask = Image.new("L", badge.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, 519, 519), radius=120, fill=255)
splash.paste(badge, (1106, 1106), mask)
splash.save(OUT / "splash.png")
splash.save(OUT / "splash-dark.png")
