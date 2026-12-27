"""Generate Atelier 67 app icons, favicon and splash sources from the brand fonts."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import random

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "scripts" / "fonts-src"
OUT_ICONS = ROOT / "public" / "icons"
OUT_ICONS.mkdir(parents=True, exist_ok=True)
OUT_RES = ROOT / "resources"
OUT_RES.mkdir(parents=True, exist_ok=True)

INK = (23, 21, 18)
INK_DEEP = (12, 11, 10)
CREAM = (247, 242, 232)
VERMILION = (226, 74, 42)

SERIF_ITALIC = str(FONTS / "InstrumentSerif-Italic.ttf")
SERIF_REG = str(FONTS / "InstrumentSerif-Regular.ttf")
MONO_MED = str(FONTS / "DMMono-Medium.ttf")
MONO_REG = str(FONTS / "DMMono-Regular.ttf")


def make_bg(size: int) -> Image.Image:
    img = Image.new("RGB", (size, size), INK)
    px = img.load()
    for y in range(size):
        t = y / (size - 1)
        # deep ink vertical gradient
        r = int(INK[0] * (1 - t) + INK_DEEP[0] * t)
        g = int(INK[1] * (1 - t) + INK_DEEP[1] * t)
        b = int(INK[2] * (1 - t) + INK_DEEP[2] * t)
        for x in range(size):
            # warm glow in the upper right
            dx = (x - size * 0.74) / (size * 0.55)
            dy = (y - size * 0.22) / (size * 0.55)
            glow = max(0.0, 1.0 - (dx * dx + dy * dy)) ** 2
            rr = min(255, r + int(44 * glow))
            gg = min(255, g + int(18 * glow))
            bb = min(255, b + int(8 * glow))
            px[x, y] = (rr, gg, bb)
    # subtle noise
    rnd = random.Random(67)
    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    opx = overlay.load()
    for y in range(0, size, 2):
        for x in range(0, size, 2):
            a = rnd.randint(0, 10)
            c = 255 if rnd.random() > 0.5 else 0
            opx[x, y] = (c, c, c, a)
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    return img


def draw_spaced(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, center_x: int, y: int, fill, spacing: float):
    widths = [draw.textlength(ch, font=font) for ch in text]
    total = sum(widths) + spacing * (len(text) - 1)
    x = center_x - total / 2
    for ch, w in zip(text, widths):
        draw.text((x, y), ch, font=font, fill=fill)
        x += w + spacing


def draw_mark(img: Image.Image, scale: float = 1.0, safe: bool = False):
    """Draw the 67 mark onto a square ink image. safe=True keeps content inside maskable zone."""
    size = img.size[0]
    draw = ImageDraw.Draw(img, "RGBA")
    c = size / 2
    # in maskable mode, shrink content into the central 78%
    k = 0.78 if safe else 1.0
    # vermilion dot
    dot_x = c + 248 * k * (size / 1024)
    dot_y = c - 292 * k * (size / 1024)
    dot_r = 84 * k * (size / 1024)
    # soft glow under dot
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((dot_x - dot_r * 3.4, dot_y - dot_r * 3.4, dot_x + dot_r * 3.4, dot_y + dot_r * 3.4), fill=(226, 74, 42, 54))
    glow = glow.filter(ImageFilter.GaussianBlur(dot_r * 1.3))
    img.alpha_composite(glow) if img.mode == "RGBA" else None
    draw.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill=(230, 82, 49, 255))
    draw.ellipse((dot_x - dot_r * 0.82, dot_y - dot_r * 0.82, dot_x + dot_r * 0.82, dot_y + dot_r * 0.82), fill=(232, 88, 54, 255))
    # 67
    font_size = int(590 * k * (size / 1024))
    f67 = ImageFont.truetype(SERIF_ITALIC, font_size)
    draw.text((c - 8 * k * (size / 1024), c + 68 * k * (size / 1024)), "67", font=f67, fill=CREAM, anchor="mm")
    # rule + wordmark
    line_w = int(520 * k * (size / 1024))
    line_y = int(c + 268 * k * (size / 1024))
    draw.line((c - line_w / 2, line_y, c + line_w / 2, line_y), fill=(247, 242, 232, 74), width=max(2, int(4 * k * (size / 1024))))
    font_label = ImageFont.truetype(MONO_MED, int(40 * k * (size / 1024)))
    draw_spaced(draw, "ATELIER 67", font_label, int(c), int(c + 296 * k * (size / 1024)), (247, 242, 232, 168), spacing=10 * k * (size / 1024))
    return img


def rounded_icon(img: Image.Image, radius: int = 228) -> Image.Image:
    size = img.size[0]
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


# 1) master icons
base = make_bg(1024).convert("RGBA")
icon = draw_mark(base.copy())
icon.convert("RGB").save(OUT_ICONS / "icon-1024.png")
icon.convert("RGB").save(OUT_RES / "icon.png")
icon.convert("RGB").resize((512, 512), Image.LANCZOS).save(OUT_ICONS / "icon-512.png")
icon.convert("RGB").resize((192, 192), Image.LANCZOS).save(OUT_ICONS / "icon-192.png")
icon.convert("RGB").resize((180, 180), Image.LANCZOS).save(OUT_ICONS / "apple-touch-icon.png")
icon.convert("RGB").resize((32, 32), Image.LANCZOS).save(OUT_ICONS / "favicon-32.png")

# 2) maskable icon: full-bleed background + safe-zone content
mask_base = make_bg(1024).convert("RGBA")
maskable = draw_mark(mask_base.copy(), safe=True)
maskable.convert("RGB").resize((512, 512), Image.LANCZOS).save(OUT_ICONS / "icon-maskable-512.png")

# 3) Android foreground (transparent bg, content within safe zone)
fg = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
draw_mark(fg, safe=True)
fg.save(OUT_RES / "icon-foreground.png")
bg_only = make_bg(1024)
bg_only.save(OUT_RES / "icon-background.png")

# 4) splash source (2732x2732): dark paper with centred brand mark + tagline
S = 2732
splash = make_bg(S).convert("RGBA")
draw = ImageDraw.Draw(splash, "RGBA")
# warm vignette glow center
glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse((S * 0.16, S * 0.18, S * 0.84, S * 0.82), fill=(226, 74, 42, 26))
glow = glow.filter(ImageFilter.GaussianBlur(140))
splash = Image.alpha_composite(splash, glow)
draw = ImageDraw.Draw(splash, "RGBA")
cx = S / 2
f67 = ImageFont.truetype(SERIF_ITALIC, 560)
draw.text((cx - 18, S * 0.43), "67", font=f67, fill=CREAM, anchor="mm")
dot_x, dot_y, dot_r = cx + 186, S * 0.315, 62
draw.ellipse((dot_x - dot_r, dot_y - dot_r, dot_x + dot_r, dot_y + dot_r), fill=(230, 82, 49, 255))
fword = ImageFont.truetype(SERIF_REG, 150)
draw.text((cx, S * 0.605), "Atelier", font=fword, fill=CREAM, anchor="mm")
# the 67 in the wordmark is italic + vermilion; simple overlay after measuring
w_atelier = draw.textlength("Atelier ", font=fword)
fword_it = ImageFont.truetype(SERIF_ITALIC, 150)
x67 = cx - w_atelier / 2 + w_atelier
draw.text((x67, S * 0.605), "67", font=fword_it, fill=VERMILION, anchor="lm")
fsub = ImageFont.truetype(MONO_REG, 38)
draw_spaced(draw, "A PRIVATE DARKROOM FOR α6700", fsub, int(cx), int(S * 0.675), (247, 242, 232, 150), spacing=10)
splash.convert("RGB").save(OUT_RES / "splash.png")
splash.convert("RGB").resize((1366, 1366), Image.LANCZOS).save(OUT_RES / "splash-1366.png")

print("Generated icons in public/icons/ and resources/")
