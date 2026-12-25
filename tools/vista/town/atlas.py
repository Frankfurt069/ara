"""Builds the texture layers of the harbour town: python3 -I tools/vista/town/atlas.py <polyhaven textures dir> <outDir>
Writes <out>/color_NN.png (RGB albedo, A = share that takes the wall colour, or the cut-out of rails and leaves)
and <out>/aux_NN.png (normal x, normal y, roughness, share that takes the shutter colour). One layer is 3 x 3 m unless town.js says otherwise.
Scans: Poly Haven (CC0). Openings, rails, doors and leaves are drawn here as height fields over those scans."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
N, M = 512, 3.0            # output pixels, metres
S = N * 2; PX = S / M      # working size, pixels per metre
rng = np.random.default_rng(11)

def lin(c): c = np.asarray(c, float); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def hexc(h): return lin([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def load(name, size, metres):
    """A scan of `size` metres, resampled so the layer holds whole repeats and stays tileable."""
    k = max(1, round(metres / size)); n = S // k
    def im(f, mode):
        a = np.asarray(Image.open(f'{SRC}/{name}/{f}.jpg').convert(mode).resize((n, n), Image.LANCZOS), float) / 255
        a = np.tile(a, (k, k, 1) if a.ndim == 3 else (k, k)); return np.pad(a, [(0, S - a.shape[0]), (0, S - a.shape[1])] + [(0, 0)] * (a.ndim - 2), 'wrap')
    arm = im('arm', 'RGB'); return dict(c=lin(im('color', 'RGB')), n=im('normal', 'RGB') * 2 - 1, r=arm[..., 1], ao=arm[..., 0])
def blur(a, px):
    k = int(px * 3) + 1; x = np.exp(-.5 * (np.arange(-k, k + 1) / px) ** 2); x /= x.sum(); F = np.fft.rfft2(a)
    ker = np.zeros(S); np.add.at(ker, np.arange(-k, k + 1) % S, x); f = np.fft.fft(ker).real; return np.fft.irfft2(F * f[:, None] * f[None, :S // 2 + 1], s=(S, S))
def noise(scale, octaves=4):
    out = np.zeros((S, S)); amp = 1; fy, fx = np.meshgrid(np.fft.fftfreq(S) * S, np.fft.rfftfreq(S) * S, indexing='ij'); f = np.hypot(fx, fy)
    w = rng.normal(size=(S, S)); F = np.fft.rfft2(w); f0 = M / scale; F *= np.where(f < .5, 0, 1 / (1 + (f / f0) ** 2.2)); o = np.fft.irfft2(F, s=(S, S)); return o / o.std()
Y, X = np.mgrid[0:S, 0:S] / PX; X = X - M / 2; YU = M - Y   # x centred, YU up from the lower edge

class Layer:
    def __init__(s, base, tint=1.0):
        s.c, s.r = base['c'].copy(), base['r'].copy(); s.n = base['n'].copy(); s.h = np.zeros((S, S)); s.wall = np.full((S, S), float(tint)); s.shut = np.zeros((S, S)); s.flat = np.zeros((S, S))
    def put(s, mask, color=None, rough=None, wall=0., shut=0., h=None, keep=0.):
        m = np.clip(mask, 0, 1); k = m[..., None]
        if color is not None: s.c = s.c * (1 - k) + np.asarray(color) * k
        if rough is not None: s.r = s.r * (1 - m) + rough * m
        if h is not None: s.h = s.h * (1 - m) + h * m
        s.wall = s.wall * (1 - m) + wall * m; s.shut = s.shut * (1 - m) + shut * m; s.flat = s.flat * (1 - m) + (1 - keep) * m
    def save(s, i, alpha=None, bump=1.0, ao=1.0):
        # The height field gives the normals of everything drawn, plus the dirt and shade that collects in recesses.
        gy, gx = np.gradient(s.h * PX); lim = 1.6; nx, ny = -np.clip(gx, -lim, lim) * bump, np.clip(gy, -lim, lim) * bump
        nx = nx + s.n[..., 0] * (1 - s.flat); ny = ny + s.n[..., 1] * (1 - s.flat); l = np.sqrt(nx ** 2 + ny ** 2 + 1); nx, ny = nx / l, ny / l
        occ = np.zeros((S, S))
        for r, w in ((.03, .5), (.09, .6), (.25, .35)): occ += w * np.clip((blur(s.h, r * PX) - s.h) / r, 0, 1)
        shade = np.exp(-occ * 1.5 * ao); c = s.c * shade[..., None]
        a = s.wall if alpha is None else alpha
        rgba = np.dstack([c, a]); pre = np.dstack([c * np.clip(alpha, .02, 1)[..., None], a]) if alpha is not None else rgba
        half = lambda t: (t[0::2, 0::2] + t[1::2, 0::2] + t[0::2, 1::2] + t[1::2, 1::2]) / 4
        p = half(pre)
        if alpha is not None: p[..., :3] /= np.clip(half(np.clip(alpha, .02, 1)[..., None]), .02, 1)
        img = np.dstack([srgb(p[..., :3]), np.clip(p[..., 3], 0, 1)]); aux = half(np.dstack([nx * .5 + .5, ny * .5 + .5, np.clip(s.r, .04, 1), s.shut]))
        Image.fromarray((img * 255 + .5).astype('uint8'), 'RGBA').save(f'{OUT}/color_{i:02d}.png'); Image.fromarray((np.clip(aux, 0, 1) * 255 + .5).astype('uint8'), 'RGBA').save(f'{OUT}/aux_{i:02d}.png'); print(i, end=' ', flush=True)

def rect(x0, x1, y0, y1, soft=.006): f = lambda d: np.clip(d / soft + .5, 0, 1); return f(X - x0) * f(x1 - X) * f(YU - y0) * f(y1 - YU)
def arch(x0, x1, y0, y1, soft=.006):
    """Rectangle with a round head whose crown is at y1."""
    cx, r = (x0 + x1) / 2, (x1 - x0) / 2; d = np.where(YU < y1 - r, r - abs(X - cx), r - np.hypot(X - cx, YU - (y1 - r))); return np.clip(d / soft + .5, 0, 1) * np.clip((YU - y0) / soft + .5, 0, 1)

def even(base, target, sat=.25, contrast=1.):
    """Colour-neutral version of a scan: tint comes from the building."""
    c = base['c']; g = c.mean(-1, keepdims=True); c = g + (c - g) * sat; big = np.dstack([blur(c[..., i], .8 * PX) for i in range(3)]); c = (c / np.maximum(big, 1e-3)) ** contrast * target; return dict(base, c=np.clip(c, 0, 1))
grey = even(load('grey_plaster_03', 3, M), .62, .15); worn = load('damaged_plaster', 3, M); stone = load('old_stone_wall', 2, M); bricks = load('white_sandstone_bricks', 2, M); wood = load('wood_shutter', 1, M)
grey['c'] = np.clip(grey['c'], .62 * .88, .62 * 1.08)   # drops the bolts and holes of the scan, they would repeat at every window
stain = noise(1.2); fine = noise(.12); streak = blur(rng.normal(size=(S, S)), 1.5); streak = np.fft.irfft(np.fft.rfft(streak, axis=0) * np.exp(-(np.arange(S // 2 + 1) / 3.) ** 2)[:, None], n=S, axis=0); streak /= streak.std()
grey['c'] = grey['c'] * (1 + .05 * stain + .035 * fine + .05 * np.minimum(streak, 0))[..., None]
def plaster(): return Layer(grey)

plaster().save(0)
# Worn plaster: where the scan shows brick the wall colour is gone.
w = worn['c']; red = np.clip((w[..., 0] / (w[..., 2] + .02) - 1.9) / .8, 0, 1); red = np.clip(blur(red, 3) * 1.6 - .2, 0, 1); L = Layer(dict(worn, c=even(worn, .58, .2)['c'] * (1 - red[..., None]) + w * 1.35 * red[..., None])); L.wall = 1 - red; L.h = -red * .02; L.save(1)
L = Layer(dict(stone, c=even(stone, .25, .9, 1.1)['c'] * np.array([1.12, 1, .84])), 0); L.save(2)
L = Layer(dict(bricks, c=even(bricks, .40, .8, 1.)['c'] * np.array([1.08, 1, .87])), 0); L.save(3)
r1 = load('clay_roof_tiles_02', 2.5, M); g = r1['c'].mean(-1, keepdims=True); L = Layer(dict(r1, c=np.clip((g + (r1['c'] - g) * .84) * np.array([1.14, 1.16, 1.0]) * np.exp(.14 * noise(.5) - .05 * np.abs(noise(.2)))[..., None], 0, 1)), 1); lichen = np.clip(noise(.3) - 1.2, 0, 1)[..., None]; L.c = L.c * (1 - lichen * .55) + hexc('a39a7c') * lichen * .55; L.save(4)
r2 = load('clay_roof_tiles_03', 2.6, M); g = r2['c'].mean(-1, keepdims=True); L = Layer(dict(r2, c=np.clip((g + (r2['c'] - g) * .72) * np.array([1.26, 1.42, 1.18]) * np.exp(.12 * noise(.7))[..., None], 0, 1)), 1); lichen = np.clip(noise(.25) - 1.1, 0, 1)[..., None]; L.c = L.c * (1 - lichen * .6) + hexc('a8a48c') * lichen * .6; L.save(5)
# Terrace floor: square terracotta tiles.
L = Layer(grey, 0); cell = .3; fx, fy = np.abs(((X + 1.5) / cell) % 1 - .5), np.abs((YU / cell) % 1 - .5); joint = np.clip((np.maximum(fx, fy) - .475) / .01, 0, 1); ix, iy = ((X + 1.5) / cell).astype(int), (YU / cell).astype(int); var = rng.uniform(.8, 1.15, (12, 12))[iy.clip(0, 11), ix.clip(0, 11)]
L.put(np.ones((S, S)), hexc('b8785a')[None, None] * (var * (1 + .08 * stain + .06 * fine))[..., None], .7, h=0.); L.put(joint, hexc('8d8376'), .9, h=-.006); L.save(6)
cob = load('cobblestone_floor_08', 1.5, M); Layer(dict(cob, c=np.clip(even(cob, .19, .8)['c'] * np.array([1.08, 1, .9]), 0, 1)), 0).save(7)
# Painted boards.
wg = even(wood, .72, .1, .7); L = Layer(wg, 0); L.shut[:] = 1; L.save(8)

boards = np.abs(((X + 1.5) / .125) % 1 - .5)
def glass(L, m, seed, depth=-.16, curtain=True):
    r = np.random.default_rng(seed); base = hexc('1d2a30')[None, None] * (1 + .5 * np.clip((YU - 1) / 2, 0, 1))[..., None]; L.put(m, base, .07, h=depth)
    if curtain:
        fold = .5 + .5 * np.sin(X * 70 + 2 * np.sin(X * 13)); w = r.uniform(.12, .3); side = np.clip((np.abs(X) - (.5 - w)) / .02, 0, 1); L.put(m * side * .8, (hexc('b9b2a2') * (.35 + .25 * fold[..., None])), .25, h=depth)
def frame(L, x0, x1, y0, y1, cols, rows, color, shut=0., depth=-.12, w=.055, curtain=True, seed=1, arched=False):
    outer = arch(x0, x1, y0, y1) if arched else rect(x0, x1, y0, y1); L.put(outer, hexc(color), .5, shut=shut, h=depth)
    gw, gh = (x1 - x0 - w * (cols + 1)) / cols, (y1 - y0 - w * .8 * (rows + 1)) / rows; m = np.zeros((S, S))
    for i in range(cols):
        for j in range(rows): a = x0 + w + i * (gw + w); b = y0 + w * .8 + j * (gh + w * .8); m = np.maximum(m, rect(a, a + gw, b, b + gh))
    glass(L, np.minimum(m, outer if not arched else arch(x0 + w, x1 - w, y0 + w, y1 - w)), seed, depth - .03, curtain)
def leaf(L, x0, x1, y0, y1, h=.045, louvre=True):
    """One shutter leaf: stiles, a middle rail and slats."""
    L.put(rect(x0, x1, y0, y1), hexc('dcdcd6') * (1 + .06 * fine[..., None]), .55, shut=1, h=h)
    mid = (y0 + y1) / 2
    for a, b in ((y0 + .07, mid - .035), (mid + .035, y1 - .07)):
        m = rect(x0 + .055, x1 - .055, a, b); s = ((YU - a) / .05) % 1; L.put(m, (hexc('dcdcd6') * (.55 + .5 * s[..., None])) if louvre else hexc('cfcfc8'), .55, shut=1, h=(h - .028 + .022 * s) if louvre else h - .018)
def surround(L, x0, x1, y0, y1, w=.13, color='cfc6b4', arched=False):
    m = arch(x0 - w, x1 + w, y0, y1 + w) if arched else rect(x0 - w, x1 + w, y0, y1 + w); L.put(m, hexc(color) * (1 + .07 * fine + .05 * stain)[..., None], .8, h=.03)
def sill(L, x0, x1, y):
    under = rect(x0, x1, y - .9, y - .07, .12) * np.clip((YU - (y - .9)) / .8, 0, 1) * np.clip(.35 + .4 * streak, 0, 1); L.c *= (1 - .35 * under)[..., None]; L.put(rect(x0 - .06, x1 + .06, y - .07, y), hexc('cdc4b2'), .8, h=.07)

W0, W1, H0, H1 = -.5, .5, .95, 2.45
L = plaster(); surround(L, W0, W1, H0, H1); frame(L, W0, W1, H0, H1, 2, 3, 'e6e2d6', seed=2); leaf(L, W0 - .56, W0 - .04, H0, H1); leaf(L, W1 + .04, W1 + .56, H0, H1); sill(L, W0 - .1, W1 + .1, H0); L.save(9)
L = plaster(); surround(L, W0, W1, H0, H1); frame(L, W0, W1, H0, H1, 2, 3, 'e6e2d6', seed=3); leaf(L, W0, -.01, H0, H1, -.03); leaf(L, W1 + .04, W1 + .56, H0, H1); sill(L, W0 - .1, W1 + .1, H0); L.save(10)
L = plaster(); surround(L, -.6, .6, .02, 2.4); frame(L, -.6, .6, .02, 2.4, 2, 4, 'e2ddcf', seed=5); leaf(L, -1.22, -.64, .02, 2.4); leaf(L, .64, 1.22, .02, 2.4); L.save(11)
L = plaster(); surround(L, -.6, .6, 0, 2.5, .2, 'b9ae9a', True); L.put(arch(-.6, .6, 0, 2.5), hexc('d2d0c8') * (.8 + .25 * (boards < .46))[..., None], .5, shut=1, h=-.14 - .012 * (boards > .46)); glass(L, arch(-.5, .5, 1.98, 2.4), 7, -.17, False); L.put(rect(-.6, .6, 1.9, 1.98), hexc('d2d0c8'), .5, shut=1, h=-.11)
for a, b in ((-.5, -.06), (.06, .5)):
    for c, d in ((.15, .85), (1., 1.8)): L.put(rect(a, b, c, d), hexc('c8c6be'), .5, shut=1, h=-.165)
L.save(12)
L = plaster(); surround(L, -1.15, 1.15, 0, 2.8, .22, 'b0a48f', True); L.put(arch(-1.15, 1.15, 0, 2.8), hexc('c9c5ba') * (.75 + .3 * (boards < .45) + .06 * fine)[..., None], .65, shut=1, h=-.22 - .015 * (boards > .45)); L.put(rect(-.012, .012, 0, 2.8), hexc('1a1815'), .9, h=-.26)
for y in (.5, 1.7): L.put(rect(-1.05, 1.05, y, y + .12), hexc('b9b5aa'), .6, shut=1, h=-.19)
L.save(13)
L = plaster(); surround(L, -.28, .28, 1.35, 2.15, .09); frame(L, -.28, .28, 1.35, 2.15, 1, 2, 'd9d3c4', seed=9, curtain=False); sill(L, -.36, .36, 1.35); L.put(arch(.95, 1.03, 0, 3.4), hexc('8d8f8c'), .5, h=.06); L.save(14)
L = plaster(); surround(L, -.55, .55, .9, 2.5, .2, 'bcb19c'); L.put(rect(-.85, .85, 2.7, 2.84), hexc('c4b9a4'), .8, h=.12); frame(L, -.55, .55, .9, 2.5, 2, 4, 'a9764a', seed=12); sill(L, -.72, .72, .9); L.save(15)
# Shop front: glazed door and display window under a signboard, no lettering.
L = plaster(); L.put(rect(-1.3, 1.3, 0, 2.75), hexc('d6d2c8'), .5, shut=1, h=.03); L.put(rect(-1.24, 1.24, 2.35, 2.7), hexc('bdb9ae'), .5, shut=1, h=.05); glass(L, rect(-1.18, .22, .55, 2.25), 21, -.1, False); glass(L, rect(.42, 1.12, .3, 2.25), 22, -.12, False); L.put(rect(-.5, -.45, .55, 2.25), hexc('d6d2c8'), .5, shut=1, h=0.)
goods = np.clip(np.sin(X * 23) * np.sin(YU * 17 + X * 3), 0, 1) * rect(-1.15, .2, .55, 1.25); L.put(goods * .5, hexc('b98f5a'), .4, h=-.12); L.save(16)
gr = load('white_plaster_rough_01', 1, M); dry = noise(.5); L = Layer(gr, 0); L.c = np.clip(np.array([.20, .185, .10]) * (1 + .22 * dry + .2 * fine)[..., None] * (1 + np.clip(noise(1.), 0, 1)[..., None] * np.array([.35, .22, .1])), 0, 1); L.h = .015 * fine; L.r[:] = .95; L.save(17)

# Cut-outs.
flat = dict(c=np.full((S, S, 3), .5), n=np.dstack([np.zeros((S, S))] * 2 + [np.ones((S, S))]), r=np.full((S, S), .6))
bar = np.maximum.reduce([np.clip((.013 - np.abs(((X + 1.5) % .125) - .0625)) / .004 + .5, 0, 1), rect(-1.6, 1.6, 2.9, 3.1), rect(-1.6, 1.6, .14, .26), rect(-1.6, 1.6, 2.4, 2.47)]); L = Layer(flat, 0); L.c[:] = hexc('2b2e2d'); L.r[:] = .5; L.save(18, alpha=bar)
def leaves(i, count, size, cols, spread, slim=1.):
    im = np.zeros((S, S, 3)); al = np.zeros((S, S)); nx = np.zeros((S, S)); ny = np.zeros((S, S)); im[:] = lin([.2, .25, .12])
    r = np.random.default_rng(i)
    for k in range(count):
        a, q = r.uniform(0, 2 * np.pi), np.sqrt(r.uniform(0, 1)); x, y = np.cos(a) * q * spread[0], np.sin(a) * q * spread[1] + 1.5; t = r.uniform(0, np.pi) if slim >= 1 else r.normal(np.pi / 2, .5); s = size * r.uniform(.6, 1.3)
        cx, cy = int((x + 1.5) * PX), int((3 - y) * PX); R = int(s * PX) + 2; ys, xs = np.mgrid[max(0, cy - R):min(S, cy + R), max(0, cx - R):min(S, cx + R)]
        if ys.size == 0: continue
        dx, dy = (xs - cx) / PX, -(ys - cy) / PX; u, v = dx * np.cos(t) + dy * np.sin(t), -dx * np.sin(t) + dy * np.cos(t); m = (np.abs(v) < s * .32 * (1 - (u / s) ** 2)) & (np.abs(u) < s)
        lit = .55 + .6 * (k / count); c = hexc(cols[r.integers(len(cols))]) * lit * (1 + .5 * (np.abs(v[m]) < .01)[:, None] * .3); sl = (ys[m], xs[m]); im[sl] = c; al[sl] = 1; tx, ty = r.normal(0, .4, 2); nx[sl], ny[sl] = tx, ty
    L = Layer(dict(c=im, n=np.dstack([nx, ny, np.ones((S, S))]), r=np.full((S, S), .6)), 0); L.save(i, alpha=al)
leaves(19, 1500, .10, ['6f7d3a', '55692c', '7f8c48', '486026'], (1.32, 1.32)); leaves(20, 2600, .10, ['3a4a24', '2f3f1f', '475529', '53602f'], (1.2, 1.42), .3)
# Laundry line, antenna and dish: three strips in one layer (v 0-1 m, 1-2 m, 2-3 m).
L = Layer(flat, 0); al = rect(-1.5, 1.5, .93, .95, .01); cols = ['e9e6dc', '9fb3bf', 'e9e6dc', 'b9604a', 'dcd3b8', '49667a', 'e9e6dc', 'c9a24a']
for k, x in enumerate(np.linspace(-1.4, 1.1, 8)): w_, h_ = rng.uniform(.2, .32), rng.uniform(.35, .75); m = rect(x, x + w_, .93 - h_, .94); L.put(m, hexc(cols[k]) * (.85 + .15 * np.sin(X * 45))[..., None], .9, h=0.); al = np.maximum(al, m)
m = rect(-1.02, -.98, 1.02, 1.98)
for k in range(7): m = np.maximum(m, rect(-1.35 + .02 * k, -.65 - .02 * k, 1.25 + .09 * k, 1.268 + .09 * k))
L.put(m, hexc('7d8080'), .4, h=0.); al = np.maximum(al, m); d = np.hypot((X - .5) / .33, (YU - 1.55) / .38); m = np.clip((1 - d) / .02, 0, 1); L.put(m, hexc('d2d0c9'), .45, h=(.08 * (d ** 2))); al = np.maximum(al, m); al = np.maximum(al, rect(.47, .53, 1.02, 1.3)); L.save(21, alpha=al)
# Painted or galvanised metal, whitewash.
L = Layer(grey, 0); L.shut[:] = 1; L.r = L.r * .7; L.save(22)
L = Layer(dict(bricks, c=even(bricks, .47, .8, 1.)['c'] * np.array([1.05, 1, .92])), 0); surround(L, -.45, .45, .5, 2.6, .16, 'c9bfab', True); glass(L, arch(-.45, .45, .5, 2.6), 31, -.25, False); L.put(rect(-.02, .02, .5, 2.6), hexc('4a4a46'), .5, h=-.2); sill(L, -.5, .5, .5); L.save(23)
print()
