"""python -I bake_base.py <out dir> [smoke|decals|all] - procedural base sheets, no external source.
Smoke: 16 puffs as 3D noise density, lit from six sides by summing density along each axis. Decals: height fields to colour, normal, ORM."""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = sys.argv[1]; WHAT = sys.argv[2] if len(sys.argv) > 2 else 'all'
def save(name, i, *ch): os.makedirs(OUT, exist_ok=True); Image.fromarray((np.clip(np.stack(ch, -1), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}_{i:04d}.png', compress_level=1)
def noise(rng, shape, cells):
    """Smooth noise 0..1: random lattice, cubic zoom."""
    grid = rng.random([max(2, int(round(c))) + 3 for c in cells]).astype(np.float32)
    co = np.meshgrid(*[np.linspace(1, c + 1, n, dtype=np.float32) for c, n in zip(cells, shape)], indexing='ij')
    return nd.map_coordinates(grid, co, order=1 if len(shape) == 3 and shape[0] > 200 else 2, mode='nearest')
def smoke(n=448, depth=112, count=16):
    y, x = np.mgrid[1:-1:n * 1j, -1:1:n * 1j].astype(np.float32); z = np.linspace(1, -1, depth, dtype=np.float32) # index 0 faces the viewer
    for i in range(count):
        rng = np.random.default_rng(100 + i); vol = np.empty((depth, n // 2, n // 2), np.float32); h = n // 2; yy, xx = y[::2, ::2], x[::2, ::2]
        zz = z[:, None, None]; warp = noise(rng, (depth, h, h), (4, 4, 4)) - .5; big = noise(rng, (depth, h, h), (3, 3, 3))
        # billows: folded noise gives round cauliflower lobes
        b = sum(a * np.abs(noise(rng, (depth, h, h), (f, f, f)) * 2 - 1) for a, f in ((.5, 6), (.27, 12), (.15, 25), (.09, 50)))
        s = 1 + .22 * (rng.random(3) - .5); r = np.sqrt((xx[None] * s[0]) ** 2 + (yy[None] * s[1]) ** 2 + (zz * s[2]) ** 2) + warp * .42
        vol = np.clip((.80 - r + (big - .5) * .5 - b * .62 + .12) * 5.5, 0, 1) * np.clip((.97 - np.sqrt(xx ** 2 + yy ** 2)) * 6, 0, 1)[None]
        k, dz, dx = 9., 2 / depth, 2 / h; T = np.exp(-k * dz * (np.cumsum(vol, 0) - vol)); w = T * (1 - np.exp(-k * dz * vol)); alpha = w.sum(0)
        def lit(cum, step): # Beer law with a second, softer term for light scattered many times
            o = k * step * cum; return (w * (.72 * np.exp(-o * .62) + .28 * np.exp(-o * .13))).sum(0) / np.maximum(alpha, 1e-3)
        cs = lambda ax, rev: (np.flip(np.cumsum(np.flip(vol, ax), ax), ax) if rev else np.cumsum(vol, ax)) - vol * .5
        six = [lit(cs(2, True), dx), lit(cs(1, False), dx), lit(cs(0, False), dz), lit(cs(2, False), dx), lit(cs(1, True), dx), lit(cs(0, True), dz)] # +X +Y(top) +Z(viewer) -X -Y -Z
        heat = (w * np.clip(vol * 1.6 - .25 + (big - .5) * 1.2 - b * .8, 0, 1)).sum(0) / np.maximum(alpha, 1e-3)
        up = lambda a: nd.zoom(a, 512 / h, order=3)
        save('sa', i, *[up(c) for c in six[:3]], up(alpha)); save('sb', i, *[up(c) for c in six[3:]], up(heat)); print('smoke', i, alpha.max(), flush=True)
    json.dump({'name': 'base_smoke', 'kind': 'sixway', 'cols': 4, 'rows': 4, 'frames': 16, 'variants': 16, 'quality': 90, 'channels': {'a': 'sa_%04d.png', 'b': 'sb_%04d.png'}}, open(f'{OUT}/smoke.spec.json', 'w'))
def decals(n=512):
    y, x = np.mgrid[1:-1:n * 1j, -1:1:n * 1j].astype(np.float32); r = np.hypot(x, y); ang = np.arctan2(y, x); S = (n, n)
    def fbm(rng, f, o=5): return sum(noise(rng, S, (f * 2 ** j,) * 2) * .5 ** (j + 1) for j in range(o)) / (1 - .5 ** o)
    def around(rng, f): t = np.linspace(0, 1, 513)[:-1]; v = nd.gaussian_filter1d(rng.random(512), 512 / f, mode='wrap'); v = (v - v.min()) / np.ptp(v); return np.interp((ang / (2 * np.pi)) % 1, t, v, period=1).astype(np.float32)
    def out(i, col, a, hgt, rough, metal, depth):
        gy, gx = np.gradient(hgt * depth * n / 2); nx, ny = -gx, gy; l = np.sqrt(nx ** 2 + ny ** 2 + 1); a = a * np.clip((.97 - np.maximum(abs(x), abs(y))) * 12, 0, 1)
        o = np.ones(S); save('c', i, *[col[..., k] for k in range(3)], a); save('n', i, nx / l * .5 + .5, ny / l * .5 + .5, .5 / l + .5, o); save('o', i, o, rough * o, metal * o, o)
    mix = lambda a, b, t: np.asarray(a, np.float32) * (1 - t[..., None]) + np.asarray(b, np.float32) * t[..., None]; step = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
    for i in range(16):
        rng = np.random.default_rng(500 + i); f = fbm(rng, 5); g = fbm(rng, 14, 4)
        if i < 4 or i in (14, 15): # chipped mineral: dark hole, pale broken crater, dust ring
            crater = r / (.34 + .3 * around(rng, 26) + .16 * (f - .5)); hole = step(.17, .09, r + (g - .5) * .06); c = step(1, .82, crater); depth = np.minimum(1, crater) ** .8 + (g - .5) * .25 * c - hole * .8
            pale, dark = ((.62, .59, .55), (.05, .047, .043)) if i < 4 else ((.93, .92, .9), (.42, .4, .37)) if i == 14 else ((.3, .23, .17), (.06, .045, .035))
            col = mix(np.array(pale) * (.72 + .5 * g[..., None]), dark, np.maximum(hole, .35 * step(.5, .1, r))); a = np.maximum(c, step(.95, .3, r + (f - .5) * .5) * .32); out(i, col, a, depth, .93, 0, .16)
        elif i < 6: # metal: punched hole, raised bright lip, scorched ring
            e = .21 + .05 * around(rng, 20); hole = step(e, e - .05, r); lip = np.exp(-((r - e - .05) / .05) ** 2); petals = lip * (.6 + .4 * np.sin(ang * rng.integers(5, 8) + 6 * f)); bare = step(.5, .3, r + (g - .5) * .22)
            col = mix(mix((.1, .09, .085), (.62, .61, .6), bare), (.008, .008, .008), hole); out(i, col, np.maximum(np.maximum(hole, bare), step(.9, .35, r + (f - .5) * .4) * .55), petals * .5 - hole, .32 + .5 * (1 - bare) + .3 * hole, bare * (1 - hole), .12)
        elif i == 6: # wood: fibres torn along the grain (Y)
            fib = noise(rng, S, (5, 90)); q = np.hypot(x * 1.5, y * .62) + (fib - .5) * .32; hole = step(.17, .1, np.hypot(x, y * .8) + (g - .5) * .05); tear = step(.42, .3, q); out(i, mix(np.array((.66, .47, .29)) * (.55 + .8 * fib[..., None]), (.03, .02, .014), hole), np.maximum(tear, hole), fib * .5 * tear - hole, .9, 0, .14)
        elif i == 7: # glass: hole, crushed rim, radial and ring cracks
            rad = np.abs(np.sin(ang * 6.5 + (f - .5) * 5 + around(rng, 9) * 7)); cr = step(.05, .0, rad * r) * step(.95, .5, r); ring = step(.018, .004, np.abs(r - .42 - .12 * around(rng, 8))) * step(.4, .6, f); rim = step(.27, .14, r + (g - .5) * .16); hole = step(.1, .07, r); out(i, mix((.82, .88, .88), (.02, .02, .02), hole), np.maximum(np.maximum(cr * .5, ring * .45), np.maximum(rim * .85, hole)), g * rim - hole, .35, 0, .08)
        elif i < 10: # scorch: soot with rays
            ray = around(rng, 60) * .5 + around(rng, 22) * .5; s = step(1.0, .12, r / (.55 + .42 * ray) + (f - .5) * .35); out(i, mix((.05, .045, .04), (.012, .011, .01), s) * (.7 + .6 * g[..., None]), s * .93, g * .3, .96, 0, .05)
        else: # splat: thresholded drops
            field = 1.15 - r * 2.1 + (f - .5) * 1.5
            for _ in range(60): t = rng.random() * 6.28; d = .3 + .6 * rng.random() ** .7; s = .012 + .05 * rng.random() ** 3; field = np.maximum(field, 1 - np.hypot(x - d * np.cos(t), y - d * np.sin(t)) / s * .8)
            m = step(.32, .42, field); out(i, mix((.17, .008, .006), (.07, .003, .003), step(.4, 1.1, field)), m * .94, step(.3, .7, field), .22, 0, .03)
        print('decal', i, flush=True)
    kinds = {'bullet_concrete': [0, 1, 2, 3], 'bullet_metal': [4, 5], 'bullet_wood': [6], 'bullet_glass': [7], 'bullet_salt': [14], 'bullet_dirt': [15], 'bullet_fabric': [6], 'scorch': [8, 9], 'blood': [10, 11, 12, 13]}
    json.dump({'name': 'base_decals', 'kind': 'decal', 'cols': 4, 'rows': 4, 'quality': 90, 'channels': {'color': 'c_%04d.png', 'normal': 'n_%04d.png', 'orm': 'o_%04d.png'}, 'kinds': kinds, 'sizes': {'bullet_concrete': [0.17, 0.26], 'bullet_metal': [0.07, 0.095], 'bullet_wood': [0.1, 0.14], 'bullet_glass': [0.28, 0.4], 'bullet_salt': [0.18, 0.28], 'bullet_dirt': [0.18, 0.28], 'bullet_fabric': [0.05, 0.07], 'scorch': [2.8, 3.8], 'blood': [0.3, 0.6]}}, open(f'{OUT}/decals.spec.json', 'w'))
if WHAT in ('smoke', 'all'): smoke()
if WHAT in ('decals', 'all'): decals()
