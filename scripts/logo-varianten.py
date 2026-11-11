#!/usr/bin/env python3
"""Vergleichsblatt für Varianten des D (Roboterarm) im Logo.

Aufruf: python3 scripts/logo-varianten.py <ausgabeordner>
Schreibt pro Variante aus D_VARIANTS (scripts/logo.py) ein Signet als SVG und eine Datei vergleich.html,
die alle Varianten groß, in Header-Größe (48 px hoch) und auf dunklem Grund zeigt. Im Browser öffnen.

Neue Variante ausprobieren: in scripts/logo.py einen Eintrag in D_VARIANTS ergänzen
(Gelenkpunkte vom Sockel aus, dann die Spitze des Greifers), dieses Skript laufen lassen, vergleichen.
Übernehmen: Eintrag "a" ersetzen und scripts/logo.py assets/img/site/logo ausführen.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import logo

if len(sys.argv) < 2:
    sys.exit("Aufruf: python3 scripts/logo-varianten.py <ausgabeordner>  (z. B. /tmp/logo-varianten, nicht ins Repo)")
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
rows = []
for name in logo.D_VARIANTS:
    light = logo.build(logo.INK, logo.RED, word=False, d=name)
    dark = logo.build(logo.LIGHT, logo.RED, word=False, d=name)
    open(f"{out}/signet-{name}.svg", "w").write(light)
    open(f"{out}/signet-{name}-dunkel.svg", "w").write(dark)
    rows.append(f'<tr><th>{name}</th><td><img src="signet-{name}.svg" height="140" alt=""></td>'
                f'<td><img src="signet-{name}.svg" height="48" alt=""></td>'
                f'<td class="dark"><img src="signet-{name}-dunkel.svg" height="48" alt=""></td></tr>')

open(f"{out}/vergleich.html", "w").write(
    '<!doctype html><meta charset="utf-8"><title>Logo-Varianten</title>'
    '<style>body{font:16px system-ui,sans-serif;margin:24px}td,th{padding:12px 20px;text-align:left}'
    '.dark{background:#0F1419}</style>'
    '<h1>D-Varianten</h1><table><tr><th>Variante</th><th>groß</th><th>Header</th><th>dunkel</th></tr>'
    + "".join(rows) + "</table>\n")
print(f"{out}/vergleich.html")
