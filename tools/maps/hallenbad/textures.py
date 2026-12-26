"""Texture sets of the Hallenbad.  textures.py <polyhaven folder> <work folder> [set ...]
Writes <work>/<set>/{color,normal,orm}.png for encode.mjs.
tile   16 x 16 wall and floor tiles of 15 cm, mosaic 32 x 32 of 5 cm: own height fields on an exact grid, so that the shader may swap whole tiles and nothing ever repeats.
       The rows are sorted by age: the first ten of sixteen are sound, then scratched and crazed, the last three chipped and cracked.
       orm: red = occlusion, green = roughness, blue = 1 on glaze, 0 on joint and bare clay (the tint of the material only colours the glaze).
others Poly Haven scans (CC0), evened out in brightness. orm: red = occlusion, green = roughness, blue = height, by which layers break into each other."""
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
Image.MAX_IMAGE_PIXELS = None
SRC, WORK = sys.argv[1:3]; only = sys.argv[3:]
F = np.float32
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4).astype(F)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055).astype(F)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a * (1 - t) + b * t
def save(name, color, normal, orm):
    os.makedirs(f'{WORK}/{name}', exist_ok=True)
    for k, a in (('color', srgb(np.clip(color, 0, 1))), ('normal', normal * .5 + .5), ('orm', orm)):
        Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{WORK}/{name}/{k}.png', compress_level=1)
    print(name, color.shape[0], flush=True)
def load(scan, file, size, mode='RGB'):
    return np.asarray(Image.open(f'{SRC}/textures/{scan}/{file}.jpg').convert(mode).resize((size, size), Image.LANCZOS), F) / 255
def noise(rng, size, s, wrap='wrap'):
    n = gaussian_filter(rng.standard_normal((size, size)).astype(F), s, mode=wrap); return n / n.std()
def big(rng, size, s):  # broad noise, made small and enlarged
    k = max(1, int(s // 4)); n = noise(rng, size // k, s / k); i = np.arange(size, dtype=F) / k; return map_coordinates(n, np.meshgrid(i, i, indexing='ij'), order=1, mode='grid-wrap').astype(F)

def glazed(name, count, size, mm, joint, seed):
    """joint in mm between tiles of mm; everything below works in millimetres"""
    rng = np.random.default_rng(seed); p = size // count; pmm = p / mm
    yy, xx = np.mgrid[0:p, 0:p].astype(F); u, v = (xx + .5) / pmm, (yy + .5) / pmm
    small = mm < 100; round_ = 2.2 if small else 3.2; corner = 1.2
    H = np.zeros((size, size), F); C = np.zeros((size, size, 3), F); R = np.zeros((size, size), F); M = np.zeros((size, size), F); AO = np.ones((size, size), F)
    clay = lin(np.array([.72, .60, .47], F)); glaze = lin(np.array([.93, .935, .915], F))
    cement = load('scuffed_cement', 'color', size, 'L'); cement = cement / gaussian_filter(cement, 40 * size / 4096, mode='wrap')
    fine = noise(rng, size, 1.1); wave = big(rng, size, 9 * pmm); dirt = big(rng, size, 26 * pmm); speck = noise(rng, size, 2.2 * size / 4096); smear = gaussian_filter(rng.standard_normal((size, size)).astype(F), (1.2, 26), mode='wrap'); smear /= smear.std()
    for j in range(count):
        age = 0 if j < count * 10 / 16 else 1 if j < count * 13 / 16 else 2
        for i in range(count):
            s = np.s_[j * p:(j + 1) * p, i * p:(i + 1) * p]; half = joint / 2 + rng.uniform(-.12, .12)
            dx = np.minimum(u, mm - u) - half; dy = np.minimum(v, mm - v) - half
            q = np.minimum(np.minimum(dx, dy), corner - np.hypot(np.minimum(dx - corner, 0), np.minimum(dy - corner, 0)))   # distance to the edge of the tile, corners rounded
            q = q + fine[s] * .05
            on = smooth(-.35, .35, q); t = np.clip(q / round_, 0, 1); body = 1.1 * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) + 1.0
            tilt = rng.normal(0, .0035 if small else .0028, 2); lift = rng.normal(0, .12)
            h = body + lift + (u - mm / 2) * tilt[0] + (v - mm / 2) * tilt[1] + wave[s] * (.02 if small else .035) + .0 * on
            tone = 1 + rng.normal(0, .035); hue = 1 + rng.normal(0, .012, 3).astype(F)
            c = glaze * hue * tone; c = np.broadcast_to(c, (p, p, 3)).copy(); mask = np.ones((p, p), F)
            c *= (1 - .05 * smooth(2.2, 3.2, speck[s]))[..., None]                                            # specks of the glaze
            rough = .15 + .025 * wave[s] + .05 * smooth(.2, 2.4, dirt[s]) + .02 * np.abs(smear[s])
            if age >= 1:  # crazed glaze: a net of hair cracks, brown where dirt went in
                n = 16 if small else 46; pts = rng.uniform(-mm * .1, mm * 1.1, (n, 2)).astype(F); warp = wave[s] * .7
                d = np.sort(np.stack([np.hypot(u + warp - a, v - warp - b) for a, b in pts]), 0)[:2]; net = 1 - smooth(.0, .55, d[1] - d[0] + np.abs(fine[s]) * .06)
                amount = rng.uniform(.25, .75) if rng.random() < .75 else .05; tone_ = smooth(-.6, 1.2, dirt[s])
                c *= 1 - net[..., None] * amount * (.35 + .65 * tone_[..., None]) * (1 - np.array([.62, .47, .32], F)); rough = rough + net * .3 * amount + rng.uniform(0, .1); h = h - net * .03
                if rng.random() < .5:  # limescale and wear
                    w = smooth(.3, 1.6, dirt[s] + .35 * speck[s]); c = mix(c, c * .86 + .05, w[..., None]); rough = rough + w * .32
            if age == 2:
                for _ in range(rng.integers(1, 4) if rng.random() < .85 else 0):  # chips on edges and corners
                    e = rng.uniform(0, mm); cx, cy = [(e, 0), (e, mm), (0, e), (mm, e), (0, 0), (mm, mm), (0, mm), (mm, 0)][rng.integers(8)]; r = rng.uniform(.05, .22) * mm
                    d = np.hypot((u - cx) * rng.uniform(.7, 1.3), (v - cy) * rng.uniform(.7, 1.3)) + wave[s] * .12 * r + fine[s] * .25 + speck[s] * .35
                    hole = 1 - smooth(r - .4, r + .15, d); rim = smooth(r - 1.6, r - .2, d) * hole; deep = hole * np.clip((r - d) / r, 0, 1) ** .5
                    h = h - hole * (.5 + 1.6 * deep) + hole * fine[s] * .07; dusty = clay * (1 + .1 * speck[s] + .12 * dirt[s])[..., None]; c = mix(c, mix(dusty, dusty * .55, smooth(-.5, 1.5, dirt[s])[..., None] * .6), hole[..., None]); c = mix(c, glaze * .97, (rim * .35)[..., None]); mask = np.minimum(mask, 1 - hole); rough = mix(rough, .88, hole)
                for _ in range(1 if rng.random() < .75 else 2):  # a crack right through, one side a little higher
                    a = rng.uniform(0, np.pi); o = mm / 2 + rng.uniform(-.22, .22, 2) * mm; side = (u - o[0]) * np.sin(a) - (v - o[1]) * np.cos(a); along = (u - o[0]) * np.cos(a) + (v - o[1]) * np.sin(a)
                    bend = mm * .035 * np.sin(along / mm * 7 + rng.uniform(0, 6)) + mm * .012 * np.sin(along / mm * 23 + rng.uniform(0, 6)) + fine[s] * .12 + speck[s] * .12; d = side + bend
                    line = 1 - smooth(.12, .55 + .2 * rng.random(), np.abs(d)); h = h + np.where(d > 0, 1, -1) * rng.uniform(.02, .1) * smooth(0, .6, np.abs(d)) - line * .8; c = c * (1 - .8 * line)[..., None]; rough = mix(rough, .9, line)
            # grey cement between the tiles, sunk, sandy, black in places
            g = lin(np.array([.60, .585, .55], F)) * (np.clip(cement[s], .7, 1.3) * (1 + .07 * speck[s]) * mix(1.05, .42, smooth(.1, 1.7, dirt[s] + .25 * speck[s])))[..., None]
            hj = .55 + fine[s] * .06 + speck[s] * .05
            H[s] = mix(hj, h, on); C[s] = mix(g, c * (1 - .28 * (1 - smooth(0, 1.2, q)) * on)[..., None], on[..., None]); R[s] = mix(.93, rough, on); M[s] = mask * on; AO[s] = mix(.55, .8 + .2 * smooth(0, 2., q), on)
    k = pmm * .85; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * .5 * k; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * .5 * k
    n = np.stack([-gx, gy, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    save(name, C, n, np.stack([AO, np.clip(R, .06, 1), M], -1))

def scanned(name, scan, size, mean, sat, even, contrast, rough, tint=(1, 1, 1)):
    c = lin(load(scan, 'color', size)); w = np.array([.2126, .7152, .0722], F); l = c @ w
    s = np.asarray(Image.fromarray(l).resize((256, 256), Image.BOX)); b = np.asarray(Image.fromarray(gaussian_filter(s, 20, mode='wrap')).resize((size, size), Image.BICUBIC))
    c = mix(l[..., None], c, sat) * ((l.mean() / b) ** even)[..., None]; c = np.clip(c / (c @ w).mean(), 0, None) ** contrast; c = c / (c @ w).mean() * mean * np.array(tint, F)
    a = load(scan, 'arm', size); h = load(scan, 'height', size, 'L'); lo, hi = np.percentile(h, (1, 99)); n = load(scan, 'normal', size) * 2 - 1; n /= np.linalg.norm(n, axis=-1, keepdims=True)
    save(name, c, n, np.stack([a[..., 0], np.clip(a[..., 1] * rough, .05, 1), np.clip((h - lo) / (hi - lo), 0, 1)], -1))
JOBS = {
  'tile': lambda: glazed('tile', 16, 4096, 150., 3., 5), 'mosaic': lambda: glazed('mosaic', 32, 4096, 50., 2.2, 9),
  'paint': lambda: scanned('paint', 'plastered_wall_04', 2048, .62, .3, .8, 1.3, 1.), 'flake': lambda: scanned('flake', 'cracked_concrete_wall', 2048, .42, .85, .45, 1.05, 1.),
  'form': lambda: scanned('form', 'concrete_wall_008', 2048, .36, .35, .3, 1.25, 1.), 'screed': lambda: scanned('screed', 'scuffed_cement', 2048, .30, .35, .6, 1.3, 1.),
  'floor': lambda: scanned('floor', 'concrete_floor_damaged_01', 2048, .17, .45, .3, 1.0, 1.),
}
for name, job in JOBS.items():
    if not only or name in only: job()
