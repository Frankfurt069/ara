"""Walnut of the Brecher 12: the kit's scanned veneer plus the slow figure of a solid block (growth layers cut at an angle, fibres along the gun), the same through grip, stock and fore-end."""
import numpy as np
from kit.tex import tile
def figure(look, p):
    """0 light sapwood .. 1 dark streak, for points p (n, 3) in mm."""
    x, y, z = p.T; v = z * .9 + x * .55; s, f = tile('soft')[0], tile('fine')[0]
    n = look(s, y / 1500 + .13, v / 210 + .4, None)[:, 0]; m = look(s, y / 620 + .6, v / 150 + .1, None)[:, 0]; a = look(f, y / 900 + .2, v / 46, None)[:, 0]; b = look(f, y / 420, v / 19 + .3, None)[:, 0]
    d = np.hypot(x + 41, (z - 190) * .55) + .035 * y + 16 * (n - .5) + 5 * (m - .5); g = .5 + .5 * np.sin(2 * np.pi * d / 5.2); w = .5 + .5 * np.sin(2 * np.pi * d / 17 + 2.5 * m)
    return np.clip(.30 * g ** 2 + .52 * w ** 2.5 + .50 * (a - .38) + .34 * (b - .45), 0, 1)
def walnut(old):
    def go(t, D, col, rough):
        old(t, D, col, rough); k = figure(t._look, t.p); t.col *= ((1.34 - .92 * k)[:, None] * np.array([1, .96, .90], 'f4') ** (2 * k)[:, None]).astype('f4'); t.rough += (.07 * k).astype('f4')
    return go
