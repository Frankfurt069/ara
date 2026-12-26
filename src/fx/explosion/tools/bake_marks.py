"""python -I bake_marks.py <out dir> [cell size]   Blast marks on the ground, made from noise and height fields, no outside source.
Eight cells, 4 x 2: concrete, concrete, concrete, dirt, dirt, salt, metal, wood. Writes marks.color/normal/orm.png."""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; SPAN = 2.8 # metres across a cell
os.makedirs(OUT, exist_ok=True); Y, X = np.mgrid[0:N, 0:N].astype(np.float32); X = (X + .5) / N * 2 - 1; Y = 1 - (Y + .5) / N * 2; R = np.hypot(X, Y); A = np.arctan2(Y, X)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lin = lambda *c: np.array(c, np.float32) ** 2.2
def noise(g, cells, octaves=1, fall=.5):
    s = 0; w = 1; t = 0
    for _ in range(octaves):
        if cells > N / 2: break
        s = s + w * nd.zoom(g.random((int(cells) + 3,) * 2).astype(np.float32), N / cells, order=3)[int(N / cells):int(N / cells) + N, int(N / cells):int(N / cells) + N]; t += w; w *= fall; cells *= 2.03
    return s / t
def polar(g, na, nr, octaves=3): # noise in rays from the middle, seamless around
    s = 0; w = 1; t = 0
    for _ in range(octaves):
        a = g.random((nr + 2, na)).astype(np.float32); s = s + w * nd.map_coordinates(a, [np.sqrt(R) * nr * .8, (A / 6.28318 + .5) * na], order=1, mode='grid-wrap'); t += w; w *= .6; na *= 2; nr = nr * 2
    return nd.gaussian_filter(s / t, N / 1400)
def stones(g, count): # nearest and second nearest point: broken aggregate
    from scipy.spatial import cKDTree
    p = g.random((count, 2)) * 2 - 1; d, i = cKDTree(p).query(np.stack([X, Y], -1).reshape(-1, 2), k=2); return (d[:, 1] - d[:, 0]).reshape(N, N).astype(np.float32), g.random(count).astype(np.float32)[i[:, 0]].reshape(N, N)
def gouges(g, count, r0, r1, width, long): # splinters skimming the ground leave rays of short, deep scratches
    h = np.zeros((N, N), np.float32)
    for _ in range(count):
        a = g.random() * 6.283; r = r0 + (r1 - r0) * g.random() ** 1.5; l = long * (.25 + g.random()) * (.5 + r); w = width * (.35 + g.random() ** 2 * 1.3); a2 = a + g.normal() * .07; cx, cy = np.cos(a) * r, np.sin(a) * r
        b = l + w * 2; x0, x1 = [int(np.clip((cx + s * b + 1) / 2 * N, 0, N)) for s in (-1, 1)]; y0, y1 = [int(np.clip((1 - cy + s * b) / 2 * N, 0, N)) for s in (-1, 1)]
        if x1 - x0 < 2 or y1 - y0 < 2: continue
        x, y = X[y0:y1, x0:x1] - cx, Y[y0:y1, x0:x1] - cy; u = x * np.cos(a2) + y * np.sin(a2); v = -x * np.sin(a2) + y * np.cos(a2); t = np.clip(u / l + .5, 0, 1); d = np.abs(v) / (w * (.25 + .75 * np.sin(t ** .6 * 3.1416)) + 1e-5); q = np.clip(1.2 - d, 0, 1) * (np.abs(u) < l / 2); h[y0:y1, x0:x1] = np.maximum(h[y0:y1, x0:x1], q * (.4 + .6 * g.random()))
    return h
def grit(g, count, r0, size): # loose crumbs: height and a mask
    h = np.zeros((N, N), np.float32); m = np.zeros((N, N), np.float32); tone = np.zeros((N, N), np.float32)
    for _ in range(count):
        a = g.random() * 6.283; r = r0 * (.3 + abs(g.normal()) * .8); r = r if r < .93 else r0 * g.random(); s = size * (.35 + g.random() ** 3 * 1.6); cx, cy = np.cos(a) * r, np.sin(a) * r; b = s * 1.7 + 2 / N; x0, x1 = [int(np.clip((cx + k * b + 1) / 2 * N, 0, N)) for k in (-1, 1)]; y0, y1 = [int(np.clip((1 - cy + k * b) / 2 * N, 0, N)) for k in (-1, 1)]
        if x1 - x0 < 2 or y1 - y0 < 2: continue
        x, y = X[y0:y1, x0:x1] - cx, Y[y0:y1, x0:x1] - cy; q = np.max([(x * np.cos(e) + y * np.sin(e)) / d for e, d in [(j * 1.05 + g.random() * .9, .6 + .5 * g.random()) for j in range(6)]], 0); k = np.clip((1 - q / s) * 2.6, 0, 1); hh = k ** .6 * s; top = hh > h[y0:y1, x0:x1]; h[y0:y1, x0:x1] = np.where(top, hh, h[y0:y1, x0:x1]); m[y0:y1, x0:x1] = np.where(top, np.clip(k * 2, 0, 1), m[y0:y1, x0:x1]); tone[y0:y1, x0:x1] = np.where(top, g.random(), tone[y0:y1, x0:x1])
    return h, m, tone
def cell(kind, seed):
    g = np.random.default_rng(seed); n1, n2, fine = noise(g, 4, 4), noise(g, 16, 5), noise(g, 110, 3); rays, thin = polar(g, 22, 3, 3), polar(g, 90, 4, 3)
    wob = R * (1 + (n1 - .5) * .7 + (n2 - .5) * .35)
    # soot: dense in the middle, drawn out into rays, patchy at the rim
    soot = np.clip(1.12 - wob * (1.15 + 1.5 * (rays - .3)) - .20 * (thin - .5), 0, 1); soot = soot ** 1.25 * (.62 + .55 * n2) * (1 - ss(.72, .98, R)); grime = .5 * noise(g, 40, 5) + .5 * fine; height = np.zeros((N, N), np.float32); metal = np.zeros((N, N), np.float32); smallest = 1 / N
    if kind == 'concrete':
        hole = 1 - ss(.055, .16, wob * (1 + (noise(g, 9, 4) - .5) * 1.5)); plates = (1 - ss(-.02, .03, wob * (1 + (noise(g, 7, 3) - .5) * 1.9) - .16 - .05 * rays)) * (1 - ss(.55, .62, R)); edge, tone = stones(g, 9000); flake = gouges(g, 210, .13, .86, .0052, .11)
        depth = np.maximum(hole * .034, plates * .010) + flake * .006; rough = hole * .5 + plates * .5; height = -depth + (ss(0, .012, edge) * .0045 * (.4 + tone)) * np.clip(hole + plates * .8, 0, 1) + (fine - .5) * .004 * np.clip(rough + flake * .5, 0, 1)
        fresh = lin(.60, .575, .53)[None, None] * (.42 + .55 * n2 + .55 * tone * np.clip(hole + plates, 0, 1) + .35 * (1 - np.clip(hole + plates, 0, 1)) - .28 * (1 - ss(0, .010, edge)) - .22 * hole)[..., None]; open_ = np.clip(np.maximum(np.maximum(hole, plates), flake), 0, 1); dark = 1 - open_ * (1 - np.clip(soot * (1 - .42 * plates * (1 - hole * .9)) * (1 - .55 * flake), 0, 1))
        gh, gm, gt = grit(g, 900, .55, .0085); height = np.maximum(height, height * (1 - gm) + gm * gh * .9); col = fresh * (1 - dark[..., None]) + lin(.115, .105, .10) * dark[..., None]; pebble = lin(.50, .48, .45) * (.35 + .9 * gt)[..., None]; col = col * (1 - gm[..., None]) + pebble * gm[..., None]
        alpha = np.maximum.reduce([np.clip(soot * 1.12, 0, .84) * (.72 + .56 * grime), open_ * .97, gm]); rough = .93 - .06 * soot
    elif kind in ('dirt', 'salt'):
        rim = np.exp(-((wob - .27) / .075) ** 2); hole = 1 - ss(.05, .27, wob); throw = np.clip((rays - .42) * 4, 0, 1) * (1 - ss(.35, .92, wob)) * ss(.18, .3, wob); lump = noise(g, 34, 4); height = -hole * .085 + rim * .026 * (.5 + lump) + throw * .012 * lump + (fine - .5) * .010 * np.clip(hole + rim + throw, 0, 1)
        gh, gm, gt = grit(g, 1500, .5, .011); height = np.maximum(height, height + gm * gh * .9)
        a, b = (lin(.36, .285, .21), lin(.19, .145, .105)) if kind == 'dirt' else (lin(.90, .885, .86), lin(.66, .62, .57)); mixv = np.clip(lump * .8 + .4 * (n2 - .3) - hole * .35, 0, 1)[..., None]; col = b * (1 - mixv) + a * mixv; dark = np.clip(soot * (.92 if kind == 'dirt' else .74) * (1 - .55 * rim * lump), 0, 1); dark = (1 - np.clip(hole * 2 + rim * 1.4 + throw * 1.2, 0, 1) * (1 - dark))[..., None]; col = col * (1 - dark) + lin(.085, .075, .068) * dark; col = col * (1 - gm[..., None]) + (a * (.45 + .7 * gt)[..., None]) * gm[..., None]
        alpha = np.maximum.reduce([np.clip(hole * 2, 0, 1), np.clip(rim * 1.4, 0, 1) * .97, np.clip(throw * 1.2, 0, 1) * .9, np.clip(soot * 1.1, 0, .8) * (.72 + .56 * grime), gm]); rough = .95 - (.25 * (1 - dark[..., 0]) * fine if kind == 'salt' else 0)
    elif kind == 'metal':
        dent = 1 - ss(0, .3, wob); flake = gouges(g, 420, .06, .9, .0030, .10); height = -dent * .012 - flake * .0035; bare = np.clip(flake * 1.3, 0, 1); dark = (1 - np.clip(bare + .8 * np.exp(-((wob - .33) / .09) ** 2), 0, 1) * (1 - np.clip(soot * (1 - bare * .8), 0, 1)))[..., None]; heatring = np.exp(-((wob - .33) / .09) ** 2)[..., None] * .55
        col = lin(.62, .61, .60)[None, None] * (.8 + .3 * fine)[..., None]; col = col * (1 - heatring) + lin(.36, .27, .22) * heatring; col = col * (1 - dark) + lin(.10, .095, .092) * dark; alpha = np.maximum(np.clip(soot * 1.1, 0, .82) * (.72 + .56 * grime), bare * .95); metal = bare * (1 - dark[..., 0]); rough = .82 - .45 * bare + .1 * fine
    else: # wood: the grain runs along y
        grain = nd.zoom(g.random((9, N // 5)).astype(np.float32), (N / 9, N / (N // 5)), order=1)[:N, :N]; tear = 1 - ss(.10, .22, np.hypot(X * 1.7, Y * .62) * (1 + (n1 - .5) * .6 + (grain - .5) * .9)); flake = gouges(g, 230, .12, .88, .0042, .09); height = -tear * .030 * (.3 + grain) - flake * .005; char = np.clip(soot * 1.25, 0, 1)
        crack = np.clip(1 - np.abs(noise(g, 60, 2) - .5) * 14, 0, 1) * char; height -= crack * .003; col = lin(.62, .47, .32)[None, None] * (.55 + .7 * grain)[..., None]; dark = (1 - np.clip(tear + flake, 0, 1) * (1 - np.clip(char * (1 - .35 * flake), 0, 1)))[..., None]; col = col * (1 - dark) + lin(.075, .068, .062) * dark; alpha = np.maximum.reduce([np.clip(soot * 1.25, 0, .88) * (.72 + .56 * grime), tear, flake * .95]); rough = .9 - .1 * char
    alpha = np.clip(alpha, 0, 1) * (1 - ss(.9, .99, np.maximum(np.abs(X), np.abs(Y)))); px = SPAN / N; k = 1.9 * SPAN / 2 # heights are in half cells
    gy, gx = np.gradient(nd.gaussian_filter(height, .6) * k, px); nx, ny = -gx, gy; l = np.sqrt(nx ** 2 + ny ** 2 + 1); ao = np.clip(1 - np.clip((nd.gaussian_filter(height, N / 70) - height), 0, 1) * 26, .25, 1); col = col * (.45 + .55 * ao)[..., None]
    return np.dstack([np.clip(col, 0, 1) ** (1 / 2.2), alpha]), np.dstack([nx / l * .5 + .5, ny / l * .5 + .5, 1 / l * .5 + .5]), np.dstack([ao, np.clip(rough, 0, 1) * np.ones((N, N)), metal])
rows = [('concrete', 1), ('concrete', 2), ('concrete', 3), ('dirt', 4), ('dirt', 5), ('salt', 6), ('metal', 7), ('wood', 8)]
sheets = [np.zeros((2 * N, 4 * N, c), np.float32) for c in (4, 3, 3)]
for i, (k, s) in enumerate(rows):
    r, c = divmod(i, 4)
    for sheet, part in zip(sheets, cell(k, 40 + s)): sheet[r * N:(r + 1) * N, c * N:(c + 1) * N] = part
    print(k, flush=True)
# colour runs out under the transparent part, so that small mip levels show no pale rim
for name, a in zip(('color', 'normal', 'orm'), sheets): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/marks.{name}.png', compress_level=2)
