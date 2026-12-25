"""Engraved and printed marks: a single-line letter set of our own (as cut by an engraving machine), symbols, codes. Everything is drawn into a grey
picture 0..1 with a known size in millimetres; paint.py presses or prints it on the surface. No maker names, no real proof marks."""
import math, random
import numpy as np
from PIL import Image, ImageDraw
PX = 24  # pixels per mm of a mark picture (reduced for large ones)
# glyphs on a 4 x 6 grid, y up; each stroke is a list of points
_G = {'A': ['00 26 40', '.7,2 3.3,2'], 'B': ['00 06 26 3.6,5.3 3.6,4 2.6,3.2 0,3.2', '2.6,3.2 4,2 4,1 30 00'], 'C': ['45 36 16 05 01 10 30 41'], 'D': ['00 06 26 44 42 20 00'], 'E': ['46 06 00 40', '03 33'], 'F': ['46 06 00', '03 33'], 'G': ['45 36 16 05 01 10 30 41 43 23'], 'H': ['00 06', '40 46', '03 43'], 'I': ['20 26'], 'J': ['46 41 30 10 01'], 'K': ['00 06', '46 02', '1.3,3.3 40'], 'L': ['06 00 40'], 'M': ['00 06 23 46 40'], 'N': ['00 06 40 46'], 'O': ['16 36 45 41 30 10 01 05 16'], 'P': ['00 06 36 45 44 33 03'], 'Q': ['16 36 45 41 30 10 01 05 16', '2.4,1.8 4.2,-.3'], 'R': ['00 06 36 45 44 33 03', '23 40'], 'S': ['45 36 16 05 04 13 33 42 41 30 10 01'], 'T': ['06 46', '26 20'], 'U': ['06 01 10 30 41 46'], 'V': ['06 20 46'], 'W': ['06 10 23 30 46'], 'X': ['00 46', '06 40'], 'Y': ['06 23 46', '23 20'], 'Z': ['06 46 00 40'],
      '0': ['16 36 45 41 30 10 01 05 16', '1.2,1.6 2.8,4.4'], '1': ['.6,4.8 26 20'], '2': ['05 16 36 45 44 00 40'], '3': ['06 46 2.2,3.5 3.2,3.5 4,2.5 41 30 10 01'], '4': ['30 36 02 42'], '5': ['46 06 0,3.4 3.2,3.4 4,2.5 41 30 10 01'], '6': ['36 03 01 10 30 41 4,2.5 3.2,3.4 .2,3.4'], '7': ['06 46 10'], '8': ['1,3.3 0,4.2 05 16 36 45 4,4.2 3,3.3 1,3.3 0,2.4 01 10 30 41 4,2.4 3,3.3'], '9': ['10 43 45 36 16 05 0,3.5 .8,2.6 3.8,2.6'], '-': ['13 33'], '.': ['1.9,0 2.1,0'], '/': ['00 46'], ':': ['1.9,1.5 2.1,1.5', '1.9,4 2.1,4'], 'x': ['.4,1 3.6,4.2', '.4,4.2 3.6,1'], '+': ['03 43', '21 25'], '*': ['2,1.6 2,4.4', '.8,2.3 3.2,3.7', '.8,3.7 3.2,2.3'], '(': ['36 14 12 30'], ')': ['16 34 32 10'], ' ': []}
def _pt(s): return tuple(float(v) for v in s.split(',')) if ',' in s else (float(s[0]), float(s[1]))
def strokes(text, h=3, gap=0.42):
    """Lines of a text in mm, starting at (0, 0); returns (strokes, width)."""
    k = h / 6; x = 0; out = []
    for ch in ''.join(c if c == 'x' else c.upper() for c in text):
        g = _G.get(ch, []); w = 2 if ch in '.:I' else 4; dx = 1 if ch in '.:I' else 0
        for s in g: out.append([((_pt(p)[0] - dx) * k + x, _pt(p)[1] * k) for p in s.split()])
        x += (w + gap * 4) * k
    return out, max(0.1, x - gap * 4 * k)
class Mark:
    """img: float array (rows from top), w x h in mm."""
    def __init__(s, img, w, h): s.img, s.w, s.h = np.asarray(img, 'f'), w, h
def _draw(w, h, fn, soft=0.03):
    q = min(PX, 3000 / max(w, h)); s = 3; W, H = max(2, round(w * q)), max(2, round(h * q)); im = Image.new('L', (W * s, H * s), 0); d = ImageDraw.Draw(im); fn(d, lambda x, y: (x * q * s, (h - y) * q * s), q * s); im = im.resize((W, H), Image.LANCZOS)
    from scipy.ndimage import gaussian_filter
    return Mark(gaussian_filter(np.asarray(im, 'f') / 255, soft * q), w, h)
def _line(d, P, pts, r, q):
    p = [P(*a) for a in pts]; d.line(p, fill=255, width=max(1, round(2 * r * q)), joint='curve')
    for a in p: d.ellipse([a[0] - r * q, a[1] - r * q, a[0] + r * q, a[1] + r * q], fill=255)
def text(s, h=3, weight=0.11, gap=0.42, lines=1.6):
    """One or more lines ('\\n'). h = letter height in mm, weight = half stroke width relative to it."""
    L = [strokes(t, h, gap) for t in s.split('\n')]; r = h * weight; m = r + 0.3; w = max(a[1] for a in L) + 2 * m; H = h * (1 + lines * (len(L) - 1)) + 2 * m
    def go(d, P, q):
        for i, (st, tw) in enumerate(L):
            for ln in st: _line(d, P, [(x + m, y + H - m - h - i * lines * h) for x, y in ln], r, q)
    return _draw(w, H, go)
def lines(paths, w, h, weight=0.25):
    """Own drawing: list of point lists in mm inside a w x h field."""
    return _draw(w, h, lambda d, P, q: [_line(d, P, p, weight, q) for p in paths])
def crystal(size=8, weight=0.035):
    """ARA's own sign: a salt crystal, cube seen over its corner, inside a broken ring."""
    s = size / 2; a = [(s + s * 0.56 * math.cos(math.radians(30 + 60 * i)), s + s * 0.56 * math.sin(math.radians(30 + 60 * i))) for i in range(6)]; c = (s, s); arcs = [[(s + s * 0.92 * math.cos(math.radians(t)), s + s * 0.92 * math.sin(math.radians(t))) for t in range(a0, a0 + 97, 4)] for a0 in (42, 162, 282)]
    return lines([a + [a[0]], [c, a[0]], [c, a[2]], [c, a[4]]] + arcs, size, size, size * weight)
def symbol(kind, size=4):
    """Selector signs: safe, one, burst, auto; plus arrow, lock, unlock, sun, plus, minus, up, dot, warn."""
    s = size; shot = lambda x, y, k=1.0: [(x - 0.09 * s * k, y - 0.32 * s * k), (x - 0.09 * s * k, y + 0.08 * s * k), (x - 0.05 * s * k, y + 0.24 * s * k), (x, y + 0.32 * s * k), (x + 0.05 * s * k, y + 0.24 * s * k), (x + 0.09 * s * k, y + 0.08 * s * k), (x + 0.09 * s * k, y - 0.32 * s * k), (x - 0.09 * s * k, y - 0.32 * s * k)]; c = s / 2; ring = lambda r, a0=0, a1=360: [(c + r * s * math.cos(math.radians(t)), c + r * s * math.sin(math.radians(t))) for t in range(a0, a1 + 1, 10)]
    K = {'one': [shot(c, c)], 'safe': [shot(c, c), [(0.12 * s, 0.12 * s), (0.88 * s, 0.88 * s)], [(0.12 * s, 0.88 * s), (0.88 * s, 0.12 * s)]], 'burst': [shot(c + (i - 1) * 0.3 * s, c) for i in range(3)], 'auto': [shot(c + (i - 1.5) * 0.24 * s, c, 0.9) for i in range(4)], 'arrow': [[(0.1 * s, c), (0.9 * s, c)], [(0.6 * s, 0.75 * s), (0.9 * s, c), (0.6 * s, 0.25 * s)]], 'up': [[(c, 0.1 * s), (c, 0.9 * s)], [(0.25 * s, 0.6 * s), (c, 0.9 * s), (0.75 * s, 0.6 * s)]], 'plus': [[(0.15 * s, c), (0.85 * s, c)], [(c, 0.15 * s), (c, 0.85 * s)]], 'minus': [[(0.15 * s, c), (0.85 * s, c)]], 'dot': [ring(0.12)], 'sun': [ring(0.18)] + [[(c + 0.3 * s * math.cos(a), c + 0.3 * s * math.sin(a)), (c + 0.44 * s * math.cos(a), c + 0.44 * s * math.sin(a))] for a in [i * math.pi / 4 for i in range(8)]], 'lock': [[(0.22 * s, 0.1 * s), (0.78 * s, 0.1 * s), (0.78 * s, 0.52 * s), (0.22 * s, 0.52 * s), (0.22 * s, 0.1 * s)], [(0.34 * s, 0.52 * s), (0.34 * s, 0.72 * s), (c, 0.88 * s), (0.66 * s, 0.72 * s), (0.66 * s, 0.52 * s)]], 'unlock': [[(0.22 * s, 0.1 * s), (0.78 * s, 0.1 * s), (0.78 * s, 0.52 * s), (0.22 * s, 0.52 * s), (0.22 * s, 0.1 * s)], [(0.34 * s, 0.52 * s), (0.34 * s, 0.74 * s), (c, 0.9 * s), (0.66 * s, 0.78 * s)]], 'warn': [[(0.08 * s, 0.14 * s), (0.92 * s, 0.14 * s), (c, 0.88 * s), (0.08 * s, 0.14 * s)], [(c, 0.36 * s), (c, 0.62 * s)]]}
    return lines(K[kind], s, s, s * 0.045)
def code(size=6, n=16, seed=1):
    """Square part code with a solid L border, random content."""
    r = random.Random(seed); g = np.array([[r.random() < 0.5 for _ in range(n)] for _ in range(n)], 'f'); g[:, 0] = 1; g[-1] = 1; g[0] = [i % 2 == 0 for i in range(n)]; g[:, -1] = [i % 2 == 1 for i in range(n)]; k = max(1, round(size * PX / n)); return Mark(np.pad(np.kron(g, np.ones((k, k))), 2), size, size)
def stripe(w, h, r=0.2):
    """Filled bar or dot (r = half of the size): colour marks, index lines, witness paint."""
    return _draw(w + 0.4, h + 0.4, lambda d, P, q: d.rounded_rectangle([*P(0.2, h + 0.2), *P(w + 0.2, 0.2)], r * q, fill=255))
def ticks(n, pitch, long=2.4, short=1.4, every=5, weight=0.1):
    """Scale: n lines along u. For drums use Model.mark(..., wrap=radius)."""
    return lines([[(0.5 + i * pitch, 0.3), (0.5 + i * pitch, 0.3 + (long if i % every == 0 else short))] for i in range(n)], n * pitch + 1, long + 0.6, weight)
