"""python -I bake_impacts.py <assets dir>   Bullet marks, blood and muzzle flames, made from noise and height fields, no outside source.
base_decals: 4 x 4 cells: concrete x4 | metal x2, wood x2 | glass x2, earth, plaster | blood x4.   muzzle: 4 x 4 cells: 8 seen from the front, 8 from the side (tip up)."""
import sys, json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
OUT = sys.argv[1]; N = 512
Y, X = np.mgrid[0:N, 0:N].astype(np.float32); X = (X + .5) / N * 2 - 1; Y = 1 - (Y + .5) / N * 2; R = np.hypot(X, Y); A = np.arctan2(Y, X)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(g, cells, oct=4, fall=.5, ax=1.):
    s = 0; w = 1; t = 0
    for _ in range(oct):
        a = g.random((int(cells) + 4, int(cells * ax) + 4)).astype(np.float32); s = s + w * nd.map_coordinates(a, [(Y + 1) / 2 * cells + 1, (X + 1) / 2 * cells * ax + 1], order=3, mode='nearest'); t += w; w *= fall; cells = cells * 2.03
    return s / t
def ring(g, n, sharp=0): # closed random curve over the angle, corners when sharp
    v = g.random(n); u = (A / 6.28318 + .5) * n; i = np.floor(u).astype(int) % n; f = u - np.floor(u); f = f if sharp else f * f * (3 - 2 * f); return (v[i] * (1 - f) + v[(i + 1) % n] * f).astype(np.float32)
def facets(g, count, spread=1., warp=0.):
    p = g.normal(0, .42 * spread, (count, 2)); d, i = cKDTree(p).query(np.stack([X + warp * (noise(g, 9, 4, .6) - .5), Y + warp * (noise(g, 9, 4, .6) - .5)], -1).reshape(-1, 2), k=2); v = g.random(count); n = g.normal(0, 1, (count, 2)); q = i[:, 0]; pl = n[q, 0] * (X.ravel() - p[q, 0]) + n[q, 1] * (Y.ravel() - p[q, 1])
    return (d[:, 1] - d[:, 0]).reshape(N, N).astype(np.float32), v[q].reshape(N, N).astype(np.float32), pl.reshape(N, N).astype(np.float32)
def normal(h, k): gx = nd.sobel(h, 1) / 8 * N / 2; gy = -nd.sobel(h, 0) / 8 * N / 2; n = np.stack([-gx * k, -gy * k, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
mix = lambda a, b, t: a + (b - a) * t[..., None]
def cell(col, al, h, rough, metal=0., k=1., ao=None): return np.dstack([np.clip(col, 0, 1), np.clip(al, 0, 1)]), normal(nd.gaussian_filter(h, .7), k), np.dstack([np.ones((N, N)) if ao is None else ao, np.clip(np.broadcast_to(rough, (N, N)), 0, 1), np.clip(np.broadcast_to(metal, (N, N)), 0, 1)])
edge = 1 - ss(.86, .98, np.maximum(abs(X), abs(Y)))
def stone(s, tone, wide, dark, dust):
    g = np.random.default_rng(s); o = wide * (.62 + .55 * ring(g, 9, 1) + .28 * ring(g, 23, 1)) * (1 + .10 * (noise(g, 26) - .5)); q = R / np.maximum(o, .02); gap, v, pl = facets(g, 34, wide * 1.7, .30); f = noise(g, 34, 4); inside = 1 - ss(.93, 1.0, q); hole = 1 - ss(.055, .085, R * (1 + .35 * (ring(g, 7) - .5)))
    h = -inside * (.10 * np.clip(1 - q, 0, 1) ** .55 + .02 * v * np.clip(1 - q * .8, 0, 1) + pl * .045 - .05 * noise(g, 18, 4, .6)) - hole * .25 + f * .014 * inside; cr = np.zeros((N, N), np.float32)
    for _ in range(5): # hairline cracks
        a = g.random() * 6.283; x, y = np.cos(a) * wide * .6, np.sin(a) * wide * .6
        for _ in range(int(40 * (.4 + g.random()))): a += g.normal() * .22; x += np.cos(a) * .011; y += np.sin(a) * .011; j, i = int((x + 1) / 2 * N), int((1 - y) / 2 * N); (0 <= i < N - 1 and 0 <= j < N - 1) and cr.__setitem__((slice(i, i + 2), slice(j, j + 1)), 1)
    cr = nd.gaussian_filter(cr, .6) * (1 - inside); t = np.array(tone); col = np.empty((N, N, 3)); col[:] = t; col *= (.86 + .13 * v + .55 * (f - .5) + .35 * (noise(g, 12, 4, .65) - .5))[..., None]
    col = mix(col, t * .52, np.clip(1 - q * 1.7, 0, 1) * .8); col = mix(col, np.array(dark), hole); halo = (1 - ss(.6, 2.2, q)) * (1 - ss(.55, .92, R)) * noise(g, 7) * dust; col = mix(np.broadcast_to(t * 1.06, col.shape), col, inside); col = mix(col, t * .22, cr)
    bits = ss(.70, .78, noise(g, 75, 1)) * (1 - ss(1.0, 1.7, q)) * (1 - ss(.5, .9, R)) * .45; al = np.maximum.reduce([inside, halo, cr * .9, bits * (1 - inside)]) * edge
    return cell(col, al, h, .93, 0, 1.15, 1 - .6 * hole)
def metal(s):
    g = np.random.default_rng(s); q = R * (1 + .28 * (ring(g, 9) - .5)); hole = 1 - ss(.235, .255, q); lip = np.exp(-((q - .30) / .055) ** 2); chip = .40 + .20 * ring(g, 13, 1) + .07 * ring(g, 31, 1); bare = 1 - ss(chip - .012, chip + .012, R); scr = noise(g, 5, 4, .7, 9.); soot = (1 - ss(.3, .95, R)) * (.4 + .6 * noise(g, 9)); f = noise(g, 40, 3)
    dent = -.16 * np.exp(-(R / .42) ** 2); h = dent + lip * .07 * (.5 + ring(g, 11)) - hole * .3 - (1 - bare) * 0 + f * .008; col = np.empty((N, N, 3)); col[:] = (.60, .585, .56); col *= (.62 + .5 * scr)[..., None]; col = mix(col, np.array((.30, .22, .17)), np.clip(ss(.40, .56, R) * noise(g, 14) * 1.2, 0, 1)); col = mix(col, np.array((.055, .05, .047)), np.clip(soot * (1 - lip) * .65, 0, 1)); col = mix(col, np.array((.008, .008, .009)), hole)
    al = np.maximum(bare * .98, soot * .45) * edge; return cell(col, al, h, .34 + .3 * f + .5 * hole, bare * (1 - hole) * .95, 1.2, 1 - .9 * hole)
def wood(s):
    g = np.random.default_rng(s); lane = noise(g, 3, 3, .6, 22.); col1 = g.random(64); u = (X + 1) * 32; i = np.clip(u.astype(int), 0, 63); f = u - i; top = np.where(Y > 0, col1[i], np.roll(col1, 17)[i]); long = .16 + .62 * top ** 2.2 * np.exp(-(X / .22) ** 2) + .12 * np.exp(-(X / .16) ** 2)
    e = abs(Y) / np.maximum(long, .02); torn = (1 - ss(.80, 1.0, e)) * (1 - ss(.17, .24, abs(X) * (1 + .5 * (noise(g, 12) - .5)))); hole = 1 - ss(.10, .135, np.hypot(X * 1.12, Y * .82) * (1 + .5 * (ring(g, 15, 1) - .5))); fib = noise(g, 4, 4, .75, 24.)
    h = -torn * .06 * (.4 + fib) - hole * .3 + torn * fib * .07 + torn * np.minimum(f, 1 - f) * .03; col = np.empty((N, N, 3)); col[:] = (.60, .47, .33); col *= (.50 + .80 * fib)[..., None]; col = mix(col, np.array((.15, .10, .065)), np.clip(np.exp(-(R / .24) ** 2) * .95, 0, 1)); col = mix(col, np.array((.012, .010, .008)), hole); rim = (1 - ss(.15, .55, R)) * .22 * noise(g, 9); col = mix(np.broadcast_to(np.array((.10, .08, .06)), col.shape), col, np.maximum(torn, hole))
    return cell(col, np.maximum.reduce([torn, hole, rim]) * edge, h, .88, 0, 1.5, 1 - .8 * hole)
def glass(s):
    g = np.random.default_rng(s); lines = np.zeros((N * 2, N * 2), np.float32); M = N * 2
    def path(x, y, a, l, bend, w):
        for _ in range(int(l / .004)):
            a += g.normal() * bend; x += np.cos(a) * .004; y += np.sin(a) * .004; j, i = int((x + 1) / 2 * M), int((1 - y) / 2 * M)
            if 1 < i < M - 3 and 1 < j < M - 3: lines[i:i + w, j:j + w] = np.maximum(lines[i:i + w, j:j + w], .55 + .45 * g.random())
    rays = np.sort((np.arange(17) + g.random(17) * .8) / 17 * 6.283)
    for a in rays: path(np.cos(a) * .07, np.sin(a) * .07, a, .25 + .62 * g.random() ** .8, .012, 2)
    for r0 in (.16, .27, .43, .62): # straight pieces between the rays
        for a, b in zip(rays, np.roll(rays, -1)):
            if g.random() < .72 - r0 * .55: b = b + 6.283 * (b < a); r1, r2 = r0 * (1 + g.normal() * .09), r0 * (1 + g.normal() * .09); x0, y0, x1, y1 = np.cos(a) * r1, np.sin(a) * r1, np.cos(b) * r2, np.sin(b) * r2; path(x0, y0, np.arctan2(y1 - y0, x1 - x0), np.hypot(x1 - x0, y1 - y0), 0, 2)
    li = np.asarray(Image.fromarray(nd.gaussian_filter(lines, .8)).resize((N, N), Image.BOX)); gap, v, pl = facets(g, 220, .32); crush = 1 - ss(.10, .19 + .10 * ring(g, 19, 1), R); hole = 1 - ss(.045, .062, R * (1 + .4 * (ring(g, 9, 1) - .5)))
    col = np.empty((N, N, 3)); col[:] = (.80, .86, .85); col *= (.6 + .45 * v)[..., None]; col = mix(col, np.array((.02, .025, .025)), hole); al = np.maximum.reduce([np.clip(li * 1.5, 0, .92), crush * (.55 + .4 * v), hole, (1 - ss(.2, .8, R)) * .05]) * edge; return cell(col, al, pl * .05 * crush + li * .02 - hole * .1, .22 + .3 * crush, 0, 1.2)
def earth(s):
    g = np.random.default_rng(s); o = .55 * (.75 + .5 * ring(g, 13)); q = R / o; f = noise(g, 16, 5, .62); gap, v, pl = facets(g, 260, .9); lump = np.clip(1 - gap * 0, 0, 1) * v; body = (1 - ss(.75, 1.35, q + (f - .5) * .9)) * (1 - ss(.7, .95, R)); h = -.16 * np.exp(-(q * 1.5) ** 2) + .05 * np.exp(-((q - .95) / .3) ** 2) + .05 * f + .02 * v * body
    col = np.empty((N, N, 3)); col[:] = (.30, .235, .175); col *= (.45 + .75 * f + .25 * (v - .5))[..., None]; col = mix(col, np.array((.055, .042, .032)), np.exp(-(q * 2.0) ** 2)); throw = ss(.62, .7, noise(g, 34, 2)) * (1 - ss(1., 1.6, q)) * (1 - ss(.6, .92, R)); return cell(col, np.maximum(body, throw * .8) * edge, h, .97, 0, 1.3)
def blood(s):
    g = np.random.default_rng(s); d = g.random() * 6.283; ux, uy = np.cos(d), np.sin(d); u = X * ux + Y * uy; v = -X * uy + Y * ux; a = np.zeros((N, N), np.float32); warp = noise(g, 10, 4) - .5; body = .15 * (.65 + .8 * ring(g, 11)) + warp * .10; a = 1 - ss(-.012, .012, R - body)
    for _ in range(170): # drops thrown along one direction: small, stretched, denser near the middle
        r = .12 + abs(g.normal()) * .30; w = d + g.normal() * (.55 if g.random() < .75 else 1.8); cx, cy = np.cos(w) * r, np.sin(w) * r; z = .003 + .017 * g.random() ** 3.5; l = 1 + 3.5 * g.random() * r; p = (X - cx) * np.cos(w) + (Y - cy) * np.sin(w); t = -(X - cx) * np.sin(w) + (Y - cy) * np.cos(w); e = np.hypot(p / (z * l), t / (z * (1 - .35 * np.clip(p / (z * l), -1, 1)))); a = np.maximum(a, 1 - ss(.75, 1.15, e))
    thick = nd.gaussian_filter(a, 7) * a; col = np.empty((N, N, 3)); col[:] = (.23, .018, .012); col = mix(col, np.array((.075, .006, .005)), np.clip(thick * 1.1 + (noise(g, 14) - .5) * .5, 0, 1)); return cell(col, a * (.72 + .28 * thick) * edge, nd.gaussian_filter(a, 3) * .035, .30 + .25 * (1 - thick), 0, 1.)
cells = [stone(11, (.60, .575, .54), .42, (.05, .047, .044), .30), stone(12, (.57, .55, .52), .34, (.05, .047, .044), .26), stone(13, (.62, .59, .55), .48, (.05, .047, .044), .30), stone(14, (.58, .56, .53), .38, (.05, .047, .044), .28), metal(21), metal(22), wood(31), wood(32), glass(41), glass(42), earth(51), stone(15, (.86, .845, .81), .52, (.16, .15, .14), .42), blood(61), blood(62), blood(63), blood(64)]
def sheet(i): return np.concatenate([np.concatenate([cells[r * 4 + c][i] for c in range(4)], 1) for r in range(4)], 0)
save = lambda a, f, **k: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{f}', method=6, exact=True, **k)
for i, (k, q) in enumerate((('color', 88), ('normal', 88), ('orm', 80))):
    a = sheet(i) * (.5 if i == 1 else 1) + (.5 if i == 1 else 0); save(a, f'base_decals.{k}.2k.webp', quality=q); save((a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4, f'base_decals.{k}.1k.webp', quality=q)
json.dump({'name': 'base_decals', 'kind': 'decal', 'cols': 4, 'rows': 4, 'frames': 16, 'variants': 1, 'files': {z: {k: f'base_decals.{k}.{z}.webp' for k in ('color', 'normal', 'orm')} for z in ('2k', '1k')},
  'kinds': {'bullet_concrete': [0, 1, 2, 3], 'bullet_metal': [4, 5], 'bullet_wood': [6, 7], 'bullet_glass': [8, 9], 'bullet_dirt': [10], 'bullet_salt': [11], 'bullet_fabric': [10], 'scorch': [10], 'blood': [12, 13, 14, 15]},
  'sizes': {'bullet_concrete': [.17, .28], 'bullet_metal': [.06, .085], 'bullet_wood': [.14, .20], 'bullet_glass': [.30, .46], 'bullet_dirt': [.16, .26], 'bullet_salt': [.20, .30], 'bullet_fabric': [.05, .07], 'scorch': [2.4, 3.2], 'blood': [.45, .9]}}, open(f'{OUT}/base_decals.json', 'w'), indent=1)

# Muzzle flames: burning gas is thin sheets and tongues, bright where it is dense, never a drawn star.
def flame(s, side):
    g = np.random.default_rng(s); wx, wy = (noise(g, 4, 4) - .5), (noise(g, 4, 4) - .5); k = .34; x, y = X + wx * k, Y + wy * k
    if side: t = (y + .92) / (1.35 + .4 * g.random()); w = .05 + .30 * np.clip(t, 0, 1) ** .6 * (1 - np.clip(t, 0, 1)) ** .5 * 1.7; d = np.exp(-(x / np.maximum(w, .02)) ** 2 * 1.4) * ss(-.02, .05, t) * (1 - ss(.45, 1.05, t)) * 1.35; near = np.exp(-((y + .72) / .30) ** 2 - (x / .10) ** 2)
    else:
        r, a = np.hypot(x, y), np.arctan2(y, x); d = .75 * np.exp(-(r / .24) ** 2)
        for i in range(g.integers(3, 6)): b = g.random() * 6.283; l = .30 + .45 * g.random(); c = np.cos(a - b); d = d + np.clip(c, 0, 1) ** (5 + 14 * g.random()) * np.exp(-(r / l) ** 2.4) * (.5 + .5 * g.random())
        near = np.exp(-(r / .15) ** 2)
    f = noise(g, 9, 5, .62); web = 1 - abs(noise(g, 7, 4, .6) * 2 - 1); e = np.clip(d * (.25 + 1.0 * f + .45 * web ** 3) - .16, 0, 1.6) + near * .55; e = e * (1 - ss(.72, .97, np.maximum(abs(X), abs(Y)))); b = np.clip(e, 0, 1.4)
    col = np.dstack([np.ones_like(b), .30 + .52 * ss(.05, .85, b), .06 + .62 * ss(.35, 1.15, b)]); return np.dstack([col, np.clip(b ** 1.25, 0, 1)])
m = [flame(100 + i, i > 7) for i in range(16)]; save(np.concatenate([np.concatenate([m[r * 4 + c] for c in range(4)], 1) for r in range(4)], 0)[::2, ::2], 'muzzle.color.1k.webp', quality=88)
json.dump({'name': 'muzzle', 'kind': 'color', 'cols': 4, 'rows': 4, 'frames': 16, 'variants': 16, 'files': {'1k': {'color': 'muzzle.color.1k.webp'}}}, open(f'{OUT}/muzzle.json', 'w'), indent=1)
