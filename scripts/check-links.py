import re, pathlib, urllib.parse
root = pathlib.Path('.')
files = [root/'README.md', root/'DESIGN.md'] + sorted((root/'docs').glob('*.md'))
missing = []
for f in files:
    text = f.read_text(encoding='utf-8')
    for m in re.finditer(r'!?\[[^\]]*\]\(([^)]+)\)', text):
        link = m.group(1).strip()
        if link.startswith('http') or link.startswith('#') or link.startswith('mailto:'):
            continue
        target = (f.parent / urllib.parse.unquote(link.split('#')[0])).resolve()
        if not target.exists():
            missing.append((str(f), link))
print('checked files:', [str(f) for f in files])
print('missing:', missing if missing else 'none')
# check screenshot count
shots = sorted((root/'docs'/'screenshots').glob('*.png'))
print('screenshots:', len(shots))
