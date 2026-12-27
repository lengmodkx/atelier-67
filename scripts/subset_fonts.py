"""Collect the glyphs used by the app and subset the bundled OFL fonts to woff2.

Run from the project root after UI copy changes:
    python scripts/subset_fonts.py
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
SRC_FONTS = ROOT / "scripts" / "fonts-src"
OUT = ROOT / "public" / "fonts"
OUT.mkdir(parents=True, exist_ok=True)

# Collect every character that appears in app source, data and index.html.
chars = set()
for path in list(SRC.rglob("*.ts")) + list(SRC.rglob("*.tsx")) + list(SRC.rglob("*.css")) + [ROOT / "index.html"]:
    try:
        chars.update(path.read_text(encoding="utf-8"))
    except Exception:
        pass

# ASCII + common Latin punctuation, CJK punctuation and symbols.
for cp in range(0x20, 0x7F):
    chars.add(chr(cp))
chars.update(
    "，。、；：？！“”‘’（）《》【】「」『』〈〉—…·～￥×÷°±©®™→←↑↓↗↙•–—‘’“”"
    "αβγδεζηθικλμνξοπρστυφχψωΑΒΓΔΘΛΞΠΣΦΨΩ"
    "①②③④⑤⑥⑦⑧⑨⑩"
)
# Keep only printable, non-control characters.
chars = {c for c in chars if c.isprintable() or c == " "}
text = "".join(sorted(chars))
text_file = ROOT / "scripts" / ".glyphs.txt"
text_file.write_text(text, encoding="utf-8")
print(f"Glyphs requested: {len(chars)} unique characters")

jobs = [
    ("InstrumentSerif-Regular.ttf", "InstrumentSerif-Regular.woff2", "latin"),
    ("InstrumentSerif-Italic.ttf", "InstrumentSerif-Italic.woff2", "latin"),
    ("InstrumentSans-Variable.ttf", "InstrumentSans-Variable.woff2", "latin"),
    ("DMMono-Regular.ttf", "DMMono-Regular.woff2", "latin"),
    ("DMMono-Medium.ttf", "DMMono-Medium.woff2", "latin"),
    ("NotoSerifSC-Variable.ttf", "NotoSerifSC-Variable.woff2", "cjk"),
    ("NotoSansSC-Variable.ttf", "NotoSansSC-Variable.woff2", "cjk"),
]


def make_latin_text() -> str:
    latin = set()
    for cp in range(0x20, 0x7F):
        latin.add(chr(cp))
    latin.update("—–‘’“”…·°×©®™→←↑↓↗↙•±")
    return "".join(sorted(latin))


latin_file = ROOT / "scripts" / ".glyphs-latin.txt"
latin_file.write_text(make_latin_text(), encoding="utf-8")

for src_name, out_name, mode in jobs:
    src = SRC_FONTS / src_name
    out = OUT / out_name
    if not src.exists():
        print(f"MISSING source font: {src}")
        continue
    glyph_file = latin_file if mode == "latin" else text_file
    cmd = [
        sys.executable, "-m", "fontTools.subset", str(src),
        f"--text-file={glyph_file}",
        "--flavor=woff2",
        "--layout-features=*",
        f"--output-file={out}",
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)
    print(f"{out_name}: {out.stat().st_size / 1024:.1f} KB")

# Ship the licences next to the fonts.
lic_dir = OUT / "licenses"
lic_dir.mkdir(exist_ok=True)
for lic in SRC_FONTS.glob("OFL-*.txt"):
    (lic_dir / lic.name).write_bytes(lic.read_bytes())

for tmp in (text_file, latin_file):
    try:
        tmp.unlink()
    except OSError:
        pass
print("Fonts ready in public/fonts/")
