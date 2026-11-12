#!/usr/bin/env python3
"""Räumt Bilder unter assets/img auf (läuft automatisch per GitHub Action, siehe .github/workflows/bilder.yml).

- JPG/PNG werden zu WebP (höchstens 1600 px breit, Qualität 82), EXIF-Daten (z. B. GPS) fallen dabei weg.
- WebP, die breiter als 1600 px sind, werden verkleinert.
- Dateinamen werden bereinigt: Kleinbuchstaben, ä/ö/ü/ß ausgeschrieben, Leerzeichen und Sonderzeichen werden zu Bindestrichen.
- Alle Verweise auf umbenannte Dateien in content/, site-config.json, demos/demos.json, src/i18n/ und den HTML-Seiten werden angepasst.

Lokal: python3 scripts/bilder.py (braucht Pillow: pip install pillow). Mit --check wird nur angezeigt, was sich ändern würde.
SVG und andere Dateien bleiben unverändert.
"""
import re
import sys
from pathlib import Path
from urllib.parse import quote

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / 'assets' / 'img'
MAX_W = 1600
QUALITY = 82
RASTER = {'.jpg', '.jpeg', '.png', '.webp'}
UMLAUTE = {'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss', 'Ä': 'ae', 'Ö': 'oe', 'Ü': 'ue'}


def clean_name(stem: str) -> str:
    s = ''.join(UMLAUTE.get(c, c) for c in stem).lower()
    s = re.sub(r'[^a-z0-9.-]+', '-', s)
    return re.sub(r'-{2,}', '-', s).strip('-.') or 'bild'


def free_path(p: Path, taken: set) -> Path:
    cand, n = p, 2
    while (cand.exists() and cand not in taken) or cand in taken:
        cand = p.with_name(f'{p.stem}-{n}{p.suffix}')
        n += 1
    return cand


def ref_files():
    files = [ROOT / 'site-config.json', ROOT / 'demos' / 'demos.json']
    files += sorted((ROOT / 'content').rglob('*.json'))
    files += sorted((ROOT / 'src' / 'i18n').glob('*.json'))
    for html in ROOT.rglob('*.html'):
        rel = html.relative_to(ROOT).parts
        if rel[0] in {'node_modules', 'test-results', '.git'} or rel[:2] == ('admin', 'vendor'):
            continue
        files.append(html)
    return [f for f in files if f.exists()]


def main(check: bool) -> int:
    renames = {}  # alter öffentlicher Pfad -> neuer
    taken = set()
    for src in sorted(IMG.rglob('*')):
        if not src.is_file() or src.suffix.lower() not in RASTER:
            continue
        ext = src.suffix.lower()
        target = src.with_name(clean_name(src.stem) + '.webp')
        needs_convert = ext != '.webp'
        if not needs_convert:
            with Image.open(src) as im:
                needs_convert = im.width > MAX_W
        if target == src and not needs_convert:
            continue
        if target != src:
            target = free_path(target, taken)
        taken.add(target)
        old_pub = '/' + src.relative_to(ROOT).as_posix()
        new_pub = '/' + target.relative_to(ROOT).as_posix()
        print(f'{old_pub} -> {new_pub}' + (' (umgewandelt)' if needs_convert else ''))
        if check:
            renames[old_pub] = new_pub
            continue
        if needs_convert:
            with Image.open(src) as im:
                im = ImageOps.exif_transpose(im)
                has_alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
                im = im.convert('RGBA' if has_alpha else 'RGB')
                if im.width > MAX_W:
                    im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
                im.save(target, 'WEBP', quality=QUALITY, method=6)
            if target != src:
                src.unlink()
        else:
            src.rename(target)
        if old_pub != new_pub:
            renames[old_pub] = new_pub

    if renames and not check:
        for f in ref_files():
            text = f.read_text(encoding='utf-8')
            new = text
            for old, neu in renames.items():
                for variant in {old, quote(old)}:
                    new = new.replace(variant, neu)
            if new != text:
                f.write_text(new, encoding='utf-8')
                print(f'Verweise angepasst: {f.relative_to(ROOT)}')
    if not renames and not taken:
        print('Alle Bilder in Ordnung.')
    return 1 if check and taken else 0


if __name__ == '__main__':
    sys.exit(main('--check' in sys.argv))
