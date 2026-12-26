"""python -I bake_muzzle.py <assets dir>   The sheet `muzzle`, computed from nothing but noise: gas jets are followed as many small parcels
that leave the muzzle, slow down, curl and cool. Every parcel leaves its light behind, so tongues get real filaments and torn tips.
4 x 4 cells: 0-4 rifle star (3 to 5 tongues) | 5-7 round and short (pistol, SMG) | 8-9 wide and ragged (shotgun) | 10-11 side jets of a brake | 12-14 plume seen from the side, tip up | 15 soft glow."""
import sys, json, numpy as np, scipy.ndimage as nd
from PIL import Image
OUT, N = sys.argv[1], 512
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
Y, X = np.mgrid[0:N, 0:N]; X = (X + .5) / N * 2 - 1; Y = 1 - (Y + .5) / N * 2; R = np.hypot(X, Y)

def curl(g, waves):  # a turning velocity field out of a few smoothed noises
    fx = fy = 0
    for s, a in waves:
        p = nd.gaussian_filter(g.normal(size=(N, N)), s, mode='wrap'); p /= p.std(); dy, dx = np.gradient(p); fx = fx + dy * s * a; fy = fy + dx * s * a
    return fx, fy

def gas(g, jets, parcels=26000, steps=70, wild=1., start=.03, cool=1.5, tear=1.):
    """jets: (angle, half opening, reach, share, start offset x, y)"""
    fx, fy = curl(g, ((46, .20), (20, .21), (9, .17), (4, .09))); share = np.array([j[3] for j in jets], float); which = g.choice(len(jets), parcels, p=share / share.sum()); J = np.array(jets, float)[which]
    spread = np.clip(g.normal(size=parcels), -2.4, 2.4) * .5; a = J[:, 0] + spread * J[:, 1]; reach = J[:, 2] * (1 - .55 * np.abs(spread) ** 1.3) * (.35 + .65 * g.random(parcels) ** .55)
    s0 = start * np.sqrt(g.random(parcels)); w0 = g.random(parcels) * 6.283; x = J[:, 4] + np.cos(w0) * s0; y = J[:, 5] + np.sin(w0) * s0; ux, uy = np.cos(a), np.sin(a); img = np.zeros(N * N); k = 3.2; rays = nd.gaussian_filter1d(g.random(900), 2.2, mode='wrap'); rays = np.clip((rays - rays.mean()) / rays.std() * .55 + .85, .12, 2.2); puff = rays[((a / 6.283 % 1) * 899).astype(int)] * (.6 + .8 * g.random(parcels))  # gas leaves in threads
    for i in range(steps):
        t = (i + g.random(parcels)) / steps; v = reach * k * np.exp(-k * t) / (1 - np.exp(-k)) / steps; px = np.clip(((x + 1) * N / 2).astype(int), 0, N - 1); py = np.clip(((1 - y) * N / 2).astype(int), 0, N - 1)
        turb = wild * (.15 + t) * reach / steps * 1.5; x += ux * v + fx[py, px] * turb; y += uy * v + fy[py, px] * turb
        qx, qy = ((x + 1) * N / 2), ((1 - y) * N / 2); ok = (qx > 1) & (qx < N - 2) & (qy > 1) & (qy < N - 2); heat = puff * (1 - t) ** cool / np.maximum(.25, reach / .6)
        img += np.bincount(qy[ok].astype(int) * N + qx[ok].astype(int), heat[ok], N * N)
    img = img.reshape(N, N); torn = nd.gaussian_filter(g.normal(size=(N, N)), 7) ; torn = torn / torn.std() + .8 * (lambda q: q / q.std())(nd.gaussian_filter(g.normal(size=(N, N)), 16)); img = img * np.clip(1 - .20 * tear + .42 * tear * torn * ss(.06, .42, R), .05, 1.9)
    return .62 * nd.gaussian_filter(img, 1.3) + .30 * nd.gaussian_filter(img, 3.2) + .16 * nd.gaussian_filter(img, 9)

# Colour from the rim to the core (sRGB). The particle is many times brighter than white, and the tone curve of the game (AgX) turns bright red-orange into pink:
# so the rim is dark brown-grey smoke, the flame behind it a yellowish orange, never a pure red.
HEAT = [0, .08, .18, .36, .60, .90, 1.2, 1.5]; RAMP = np.array([(.17, .165, .16), (.19, .17, .155), (.29, .20, .11), (.56, .335, .045), (.78, .50, .07), (.93, .72, .24), (1, .90, .56), (1, .97, .86)])
def cell(e, top, core=0., gamma=.62):
    e = e / np.percentile(e[e > 1e-4], top); e = np.clip(e, 0, None) ** gamma + core; e = e * (1 - ss(.80, .985, np.maximum(abs(X), abs(Y)))); b = np.clip(e - .035, 0, 1.6)
    return np.dstack([np.interp(b, HEAT, RAMP[:, i]) for i in range(3)] + [np.clip(1 - np.exp(-3.4 * b ** 1.15), 0, 1)])

def star(s, n):  # n tongues around the slots of a flash hider, none like the other
    g = np.random.default_rng(s); a0 = g.random() * 6.283; j = [(a0 + i * 6.283 / n + g.normal() * .20, .20 + .16 * g.random(), .58 + .38 * g.random(), .7 + .6 * g.random(), 0, 0) for i in range(n)]; j += [(b[0] + .5 * 6.283 / n, .55, .30 + .14 * g.random(), .35, 0, 0) for b in j]
    return cell(gas(g, j, wild=.85), 97.2, .75 * np.exp(-(R / .13) ** 2))
def ball(s):  # short barrel: a round, torn puff with a few tips
    g = np.random.default_rng(s); j = [(g.random() * 6.283, .75, .50 + .46 * g.random() ** 2, 1, 0, 0) for _ in range(9)]; return cell(gas(g, j, 30000, wild=1.35, start=.07), 97.5, .8 * np.exp(-(R / .21) ** 2))
def wide(s):  # shotgun: much unburnt powder, wide and ragged
    g = np.random.default_rng(s); a0 = g.random() * 6.283; j = [(a0 + i * 6.283 / 11 + g.normal() * .22, .26, .50 + .46 * g.random(), .6 + .8 * g.random(), 0, 0) for i in range(11)]; return cell(gas(g, j, 36000, wild=1.25, start=.09), 97.2, .7 * np.exp(-(R / .19) ** 2))
def brake(s):  # two chambers blow to both sides and a little back towards the shooter, a small flame leaves at the front
    g = np.random.default_rng(s); j = [(d + g.normal() * .05 + (.17 if k else -.12) * (1 if d < 1 else -1), .17, (.92 if k else .70) + .06 * g.random(), 1.15, .03 * (1 if d < 1 else -1), .02 if k else -.02) for d in (0, np.pi) for k in (0, 1)]; j += [(1.57 + g.normal() * .5, .8, .36, .5, 0, 0)]
    return cell(gas(g, j, 34000, wild=.9), 97.3, .8 * np.exp(-((X / .17) ** 2 + (Y / .11) ** 2)))
def plume(s):  # from the side: narrow at the muzzle, a belly, a torn tip
    g = np.random.default_rng(s); j = [(1.571 + g.normal() * .05, .13, 1.72, 1.5, 0, -.88), (1.571 + g.normal() * .12, .34, 1.15 + .3 * g.random(), 1.0, 0, -.88), (1.571 + g.normal() * .3, .8, .5, .35, 0, -.86)]
    return cell(gas(g, j, 32000, wild=.62, tear=.45, cool=1.15), 97.0, .7 * np.exp(-((X / .09) ** 2 + ((Y + .76) / .16) ** 2)))
def glow():
    b = np.exp(-(R / .30) ** 2) * .55 + np.exp(-(R / .55) ** 2) * .30; b = b * (1 - ss(.70, .98, R)); return np.dstack([np.ones_like(b), .76 + .14 * b, .44 + .3 * b, b])

m = [star(21, 3), star(22, 4), star(23, 5), star(24, 4), star(25, 5), ball(31), ball(32), ball(33), wide(41), wide(42), brake(51), brake(52), plume(61), plume(62), plume(63), glow()]
big = np.concatenate([np.concatenate([m[r * 4 + c] for c in range(4)], 1) for r in range(4)], 0)
for z, a in (('2k', big), ('1k', (big[::2, ::2] + big[1::2, ::2] + big[::2, 1::2] + big[1::2, 1::2]) / 4)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/muzzle.color.{z}.webp', method=6, exact=True, quality=86)
json.dump({'name': 'muzzle', 'kind': 'color', 'cols': 4, 'rows': 4, 'frames': 16, 'variants': 16, 'files': {z: {'color': f'muzzle.color.{z}.webp'} for z in ('2k', '1k')}}, open(f'{OUT}/muzzle.json', 'w'), indent=1)
