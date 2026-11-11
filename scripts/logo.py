#!/usr/bin/env python3
"""Erzeugt das DBG-Robots-Logo als SVG. Aufruf: logo.py <ausgabeordner>"""
import math, sys, os

S = 22          # Strichstärke der Buchstaben
H = 120         # Versalhöhe
JR = 15         # Radius Gelenk / Lötauge
HOLE = 5.5      # Bohrung


def f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


def pts(p):
    return " ".join(f"{f(x)},{f(y)}" for x, y in p)


class Layer:
    def __init__(self):
        self.ink, self.acc, self.holes = [], [], []


class G:
    """Ein Buchstabe aus Ebenen: Formen, Akzentformen und Löcher (echte Transparenz per Maske)."""
    n = 0

    def __init__(self):
        self.layers = [Layer()]

    ink = property(lambda s: s.layers[0].ink)
    acc = property(lambda s: s.layers[0].acc)
    holes = property(lambda s: s.layers[0].holes)

    def layer(self):
        self.layers.append(Layer())
        return self.layers[-1]

    def svg(self, dx, ink, accent):
        out = [f'<g transform="translate({f(dx)} 0)">']
        for L in self.layers:
            if L.holes:
                G.n += 1
                mid = f"m{G.n}"
                out.append(f'<mask id="{mid}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="200" height="180">'
                           f'<rect x="-20" y="-20" width="200" height="180" fill="#fff"/>'
                           f'<g fill="#000" stroke="#000">{"".join(L.holes)}</g></mask>')
                out.append(f'<g mask="url(#{mid})">')
            if L.ink:
                out.append(f'<g class="ink" fill="{ink}" stroke="{ink}">{"".join(L.ink)}</g>')
            if L.acc:
                out.append(f'<g class="acc" fill="{accent}" stroke="{accent}">{"".join(L.acc)}</g>')
            if L.holes:
                out.append('</g>')
        out.append('</g>')
        return "".join(out)


def line(p, w=S, cap="round", join="round"):
    return (f'<polyline points="{pts(p)}" fill="none" stroke-width="{f(w)}" '
            f'stroke-linecap="{cap}" stroke-linejoin="{join}"/>')


def circ(x, y, r):
    return f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" stroke="none"/>'


def rect(x, y, w, h):
    return f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" stroke="none"/>'


def poly(p):
    return f'<polygon points="{pts(p)}" stroke="none"/>'


# ---------- D: Roboterarm ----------
# Varianten: Gelenkpunkte J (vom Sockel aus) und Spitze des Greifers. Vergleich: scripts/logo-varianten.py
D_VARIANTS = {
    # Standard seit 11.11.2026 (Entwurf „H“, vom Team gewählt): wie "alt", aber Oberarm flacher und rechte Seite
    # steiler, damit es als D lesbar ist; Greifer greift schräg nach unten zum Boden
    "a": ([(JR, H - JR), (JR, JR), (78, 30), (86, 82)], (44, 112)),
    # bis 11.11.2026: schräges Dach, Greifer flacher
    "alt": ([(JR, H - JR), (JR, JR), (86, 42), (80, 92)], (38, 106)),
    # verworfen: Bauch aus zwei Gliedern, Greifer zeigt waagerecht zum Sockel (wirkte überstreckt)
    "lang": ([(JR, H - JR), (JR, JR), (66, 17), (88, 62), (80, 100)], (34, 104)),
    # drei Gelenke, Dreiecksform
    "b": ([(JR, H - JR), (JR, JR), (88, 62)], (40, 105)),
    # wie erster Entwurf: nur der Bogen
    "c": ([(JR, H - JR), (84, 66), (44, JR)], (4, 40)),
}


def letter_D(v="a", am="j"):
    g = G()
    r = JR
    J, tip = D_VARIANTS[v]
    g.ink.append(line(J))
    W = J[-1]
    dx, dy = tip[0] - W[0], tip[1] - W[1]
    L = math.hypot(dx, dy)
    d = (dx / L, dy / L)
    n = (-d[1], d[0])
    P = (W[0] + d[0] * (L - 15), W[1] + d[1] * (L - 15))
    g.ink.append(line([W, P], cap="butt"))
    hw, fl, fw = 14, 17, 9
    a = (P[0] + n[0] * hw, P[1] + n[1] * hw)
    b = (P[0] - n[0] * hw, P[1] - n[1] * hw)
    (g.acc if am == "g" else g.ink).append(line([(a[0] + d[0] * fl, a[1] + d[1] * fl), a, b,
                       (b[0] + d[0] * fl, b[1] + d[1] * fl)], w=fw, cap="butt", join="miter"))
    for x, y in J:
        (g.ink if am == "g" else g.acc).append(circ(x, y, r))
        g.holes.append(circ(x, y, HOLE))
    return g, 103


# ---------- B: Zollstock (Gliedermaßstab) ----------
def ticks(p, q, side, step=6.2, w=1.7):
    """Skalenstriche entlang einer Kante des Glieds p-q, jeder fünfte länger."""
    dx, dy = q[0] - p[0], q[1] - p[1]
    L = math.hypot(dx, dy)
    d = (dx / L, dy / L)
    n = (-d[1] * side, d[0] * side)
    out, k, t = [], 0, 13
    while t < L - 13:
        ln = 9.5 if k % 5 == 0 else 5.5
        e = (p[0] + d[0] * t + n[0] * (S / 2 + 1), p[1] + d[1] * t + n[1] * (S / 2 + 1))
        i = (e[0] - n[0] * (ln + 1), e[1] - n[1] * (ln + 1))
        out.append(line([e, i], w=w, cap="butt"))
        t += step
        k += 1
    return out


def letter_B(v="a"):
    g = G()
    h = S / 2
    A, M, T = (h, H - h), (h, 60), (h, h)
    R1, M2, R2 = (64, 34), M, (78, 86)
    segs = [(A, M), (M, T), (T, R1), (R1, M2), (M2, R2), (R2, A)]
    side = [-1, -1, -1, -1, -1, -1]            # Skala immer an der Aussenkante
    lower, upper = g.layers[0], g.layer()
    for i, (p, q) in enumerate(segs):
        L = upper if i % 2 else lower
        L.ink.append(line([p, q]))
        L.holes += ticks(p, q, side[i])
        if i % 2:                            # oberes Glied: schmale Fuge ins untere schneiden
            lower.holes.append(line([p, q], w=S + 5))
    for x, y in (A, M, T, R1, R2):       # Nieten
        upper.acc.append(circ(x, y, 6.5))
        upper.holes.append(circ(x, y, 2.6))
    return g, 89


# ---------- G: 3D-Drucker ----------
def letter_G(v="a"):
    g = G()
    h = S / 2
    W = 100
    g.ink.append(line([(W, h), (h, h), (h, H - h), (W, H - h)], cap="butt", join="miter"))
    # kurze rechte Säule + Ausleger = Sporn und Querstrich des G, der Druckkopf hängt am Ausleger
    g.ink.append(rect(W - S, 50, S, H - 50))
    g.ink.append(rect(40, 50, W - 40, 12))
    g.ink.append(rect(43, 62, 18, 8))
    g.ink.append(poly([(45, 70), (59, 70), (52, 78)]))
    # gedrucktes Teil auf dem Bett, mit Schichtlinien
    g.acc.append(rect(40, 82, 24, H - S - 82))
    g.holes.append(rect(39, 89.6, 26, 1.6))
    return g, W


FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fonts", "archivo-latin-wdth-normal.woff2")


def wordmark(width, cap=23, text="ROBOTS"):
    """ROBOTS in Archivo (breit, fett) als Pfade, auf die Breite des Signets gesperrt."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    font = instantiateVariableFont(TTFont(FONT), {"wght": 700, "wdth": 125})
    gs, cmap = font.getGlyphSet(), font.getBestCmap()
    sc = cap / font["OS/2"].sCapHeight
    boxes = []
    for ch in text:
        bp = BoundsPen(gs)
        gs[cmap[ord(ch)]].draw(bp)
        boxes.append(bp.bounds)
    total = sum((b[2] - b[0]) * sc for b in boxes)
    sp = (width - total) / (len(text) - 1)
    x, d = 0, []
    for ch, b in zip(text, boxes):
        pen = SVGPathPen(gs, ntos=lambda v: f(v))
        gs[cmap[ord(ch)]].draw(TransformPen(pen, (sc, 0, 0, -sc, x - b[0] * sc, cap)))
        d.append(pen.getCommands())
        x += (b[2] - b[0]) * sc + sp
    return "".join(d), cap


def build(ink="#101316", accent="#E3241B", bg=None, pad=14, gap=26, word=True, only=None, d="a"):
    G.n = 0
    x, parts = 0, []
    letters = [(letter_D, (d, "j")), (letter_B, ("a",)), (letter_G, ("a",))]
    if only is not None:
        letters = [letters[only]]
    for fn, args in letters:
        g, w = fn(*args)
        parts.append(g.svg(x, ink, accent))
        x += w + gap
    Wd, Ht = x - gap, H
    if word and only is None:
        d, cap = wordmark(Wd)
        parts.append(f'<path class="ink" transform="translate(0 {H + 22})" fill="{ink}" d="{d}"/>')
        Ht = H + 22 + cap
    if only is not None:      # Icon: quadratisch
        side = max(Wd, Ht) + 2 * pad
        vb = f"{f((Wd - side) / 2)} {f((Ht - side) / 2)} {f(side)} {f(side)}"
    else:
        vb = f"{-pad} {-pad} {f(Wd + 2 * pad)} {f(Ht + 2 * pad)}"
    x0, y0, w0, h0 = vb.split()
    bgr = f'<rect x="{x0}" y="{y0}" width="{w0}" height="{h0}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="DBG-Robots">'
            f'<title>DBG-Robots</title>{bgr}{"".join(parts)}</svg>\n')


# Akzent = Standard-Primärfarbe der Seite (Cyan). Auf der Seite überschreibt site-config/Admin die Farbe
# (Klassen .ink / .acc, siehe src/css/base.css); als Einzeldatei gilt dieser Wert.
INK, LIGHT, RED = "#101316", "#F2F4F5", "#14C8E0"

if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    w = lambda n, s: open(f"{out}/{n}.svg", "w").write(s)
    w("dbg-robots-logo", build(INK, RED))                       # auf hellem Grund
    w("dbg-robots-logo-dunkel", build(LIGHT, RED))              # auf dunklem Grund
    w("dbg-robots-logo-einfarbig", build("currentColor", "currentColor"))
    w("dbg-robots-signet", build(INK, RED, word=False))
    w("dbg-robots-signet-dunkel", build(LIGHT, RED, word=False))
    w("dbg-robots-signet-einfarbig", build("currentColor", "currentColor", word=False))
    w("dbg-robots-icon", build(INK, RED, only=0, pad=6))
    w("dbg-robots-icon-dunkel", build(LIGHT, RED, only=0, pad=6))
    w("dbg-robots-icon-einfarbig", build("currentColor", "currentColor", only=0, pad=6))
    # Favicon: Tinte folgt dem Farbschema des Browsers, Akzent wird auf der Seite durch die Primärfarbe ersetzt
    fav = build(INK, RED, only=0, pad=6).replace("<title>", '<style>@media (prefers-color-scheme: dark){.ink{fill:%s;stroke:%s}}</style><title>' % (LIGHT, LIGHT))
    w("dbg-robots-favicon", fav)
