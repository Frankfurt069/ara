"""Colours of the man: enemy set base_a and friendly set base_f (only its colour map differs)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pt import *
import design
A = Atlas('base'); P, m0 = A.P, A.mat; J = dict(np.load(W + '/joints.npz')); eye = J.pop('eye'); cav = A.cavity(3); wide = A.cavity(9); grime = fbm(P, .12, 5, 3); fine = fbm(P, .006, 3, 5); r = {}
def mk(k): r[k] = np.flatnonzero(np.isin(m0, k if isinstance(k, tuple) else (k,))); return r[k]
c = mk(0); Q = P[c].astype('f8'); q = design.cut(Q, J); g = lambda n: q[n][0]; run = lambda n: q[n][1]; A.weave(c, .0012, .00011, 'rip')
st = np.zeros(len(c), 'f4'); edge = np.zeros(len(c), 'f4')
for n, at in (('cargo', (-.002, -.0065)), ('flap', (-.002, -.0065)), ('knee', (-.002, -.007)), ('sleeve', (-.002, -.0065)), ('sflap', (-.002,)), ('patch', (-.0015,)), ('elbow', (-.002, -.007)), ('zip', (-.0025, -.010)), ('legseam', (.0035, .009)), ('armseam', (.0035, .009)), ('hip', (.003, .008)), ('hem', (.0,)), ('cuff', (.003, .008)), ('yoke', (.0035, .008)), ('collar', (.003,))):
    for a in at: st = np.maximum(st, stitches(g(n), run(n), a))
    edge = np.maximum(edge, np.exp(-(g(n) / .0016) ** 2) * (1 if n not in ('legseam', 'armseam') else .7))
A.h[c] += .00035 * st - .00045 * edge - .00012 * np.exp(-((g('knee') + .0045) / .002) ** 2); pk = np.zeros(len(c), 'f4'); velcro = ss(0, -.001, g('patch')); A.h[c] += velcro * (noise(P[c], .0009, 4) - .5) * .0005
def uniform(tones, band):
    lay = np.floor(Q[:, 2] * 0).astype(int); shift = np.zeros((len(c), 3), 'f4'); shift += .37 * (g('cargo') < 0)[:, None] + .81 * (g('flap') < 0)[:, None] + .53 * (g('sleeve') < 0)[:, None] + .29 * (g('knee') < 0)[:, None] + .67 * (g('elbow') < 0)[:, None]      # panels are cut from other parts of the cloth
    col = camo(P[c] + shift, tones, 2); col *= (.86 + .28 * fine[c])[:, None]; wear = np.clip(cav[c] * 1.3 + .1, 0, 1) * .5 + ss(.1, .8, st) * .0 + edge * .22 * (cav[c] > -.1); col = col * (1 - .35 * np.clip(-cav[c] * 1.4, 0, 1))[:, None]; pale = col.mean(1, keepdims=True) * .4 + col * .6 + .045; col = col * (1 - wear[:, None] * .55) + pale * wear[:, None] * .55
    if band is not None: b = ss(.0008, -.0008, g('band')); col = col * (1 - b[:, None]) + np.array(band, 'f4') * (.8 + .4 * fine[c])[:, None] * b[:, None]
    v = np.array(tones[3], 'f4') * 1.1 + .01; col = col * (1 - velcro[:, None]) + v * (.7 + .6 * noise(P[c], .0009, 4))[:, None] * velcro[:, None]; col = col * (1 - .75 * st[:, None]) + np.array(tones[2], 'f4') * .8 * .75 * st[:, None]
    z = P[c, 2]; dirt = np.clip(ss(.62, .16, z) * .62 * ss(.25, .62, grime[c]) + .5 * ss(-.0, -.05, g('knee')) * ss(.35, .65, grime[c]) + .4 * ss(-.0, -.04, g('elbow')) * ss(.4, .7, grime[c]) + .16 * ss(.5, .75, grime[c]), 0, .75); dust = np.array([.155, .130, .098], 'f4'); col = col * (1 - dirt[:, None] * .7) + dust * dirt[:, None] * .7; A.rough[c] = .90 + .06 * dirt - .10 * wear; return col
A.ao[c] *= 1 - .25 * edge
# boots: rough leather, padded nylon, rubber, laces, eyelets
b = mk(1); s = fbm(P[b], .011, 4, 7); A.h[b] += (noise(P[b], .0016, 8) - .5) * .00022; dirt = np.clip(ss(.13, .0, P[b, 2]) * ss(.3, .6, grime[b]) + .25 * ss(.45, .7, grime[b]), 0, .85); w = np.clip(cav[b] * 1.8, 0, 1); boot = np.array([.052, .036, .024]) * (.7 + .6 * s)[:, None] * (1 - .4 * np.clip(-cav[b] * 1.5, 0, 1))[:, None] + np.array([.060, .044, .030]) * w[:, None]; A.col[b] = boot * (1 - .65 * dirt[:, None]) + np.array([.15, .125, .095]) * .65 * dirt[:, None]; A.rough[b] = .62 + .25 * dirt - .1 * w
b = mk(2); A.weave(b, .0015, .0002, 'cord'); A.col[b] = np.array([.040, .033, .025]) * (.8 + .4 * fine[b])[:, None]; A.rough[b] = .92
b = mk(3); d = np.clip(ss(.03, .0, P[b, 2]) * .5 + ss(.35, .6, grime[b]) * .55, 0, .9); A.col[b] = np.array([.018, .017, .016]) * (.8 + .4 * fine[b])[:, None] * (1 - d[:, None]) + np.array([.14, .118, .09]) * d[:, None] * .7; A.rough[b] = .78 + .15 * d; A.h[b] += (noise(P[b], .002, 9) - .5) * .0002
b = mk(4); A.col[b] = np.array([.048, .040, .028]) * (.7 + .6 * noise(P[b], .0018, 2))[:, None]; A.rough[b] = .88
b = mk(5); A.col[b] = [.10, .095, .085]; A.rough[b] = .42; A.metal[b] = .9
# gloves: woven back, leather palm and finger tips
b = mk(6); up = A.N[b, 2] + .25 * np.sin(P[b, 1] * 60) * .2; x = np.abs(P[b, 0]); hand = np.array([abs(J['r-hand'][0]), J['r-hand'][1], J['r-hand'][2]]); rel = np.linalg.norm(np.stack([x, P[b, 1], P[b, 2]], 1) - hand, axis=1); pal = np.clip(ss(.12, -.06, up) + ss(.150, .158, rel), 0, 1); seam = np.exp(-((pal - .5) / .22) ** 2)
hb = A.weave(b, .0014, .00016, 'cord'); A.h[b] += (noise(P[b], .0013, 3) - .5) * .0002 * pal - .0003 * seam; wv = np.clip(cav[b] * 1.6, 0, 1)
def glove(back, palm): col = np.array(back, 'f4') * (1 - pal[:, None]) + np.array(palm, 'f4') * pal[:, None]; col = col * (.75 + .5 * fbm(P[gb], .012, 3, 9))[:, None] * (1 - .45 * np.clip(-cav[gb] * 1.4, 0, 1))[:, None]; col = col + .035 * wv[:, None]; d = .35 * ss(.4, .7, grime[gb])[:, None]; return col * (1 - d) + np.array([.12, .10, .075]) * d
A.rough[b] = .84 - .20 * pal; gb = b
# balaclava, skin, eyes: the cloth edge is drawn per texel
b = mk((7, 8)); Q = P[b]; ex, ez = abs(eye[0]), eye[2]; qx = Q[:, 0] / (ex + .030); qz = (Q[:, 2] - ez - .002 - .010 * np.exp(-(Q[:, 0] / .018) ** 2) * (Q[:, 2] < ez)) / .021; rr = (np.abs(qx) ** 3.2 + np.abs(qz) ** 3.2) ** (1 / 3.2); knit = np.maximum(ss(1.045, 1.075, rr), (Q[:, 1] < eye[1] - .035) * 1.)
k = knit > .5; kb = b[k]; hem = np.exp(-((rr[k] - 1.32) / .02) ** 2) * (P[kb, 1] > eye[1] - .035); A.weave(kb, .0016, .0003, 'knit'); A.h[kb] -= .0004 * hem; sb = b[~k]
import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
d = np.load('/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/body/shape/a.npz'); V, T, LT, UV = d['V'], d['T'], d['LT'], d['UV']; sc = 1 if V[:, 2].max() < 10 else .001; top = V[:, 2].max() * sc; V = V * sc; near = np.linalg.norm(V[T].mean(1) - [0, eye[1], eye[2]], axis=1) < .13; T, LT = T[near], LT[near]; bt = BVHTree.FromPolygons(V.tolist(), T.tolist()); tx = np.asarray(Image.open('/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/body/tex/2k/skin_a/color.webp').convert('RGB'), 'f4') / 255; suv = np.zeros((len(sb), 2))
from mathutils.interpolate import poly_3d_calc
for i, p in enumerate(P[sb].astype(float)):
    h = bt.find_nearest(Vector(p)); f = h[2]; w = poly_3d_calc([Vector(V[j]) for j in T[f]], h[0]); suv[i] = np.array(w) @ UV[LT[f]]
print('skin texels', len(sb), 'eye z', eye, 'head top', top); px = np.stack([map_coordinates(tx[..., k2], [(1 - suv[:, 1]) * tx.shape[0] - .5, suv[:, 0] * tx.shape[1] - .5], order=1, mode='nearest') for k2 in range(3)], 1); lin = px ** 2.2; avg = np.median(lin, 0); red = lin[:, 0] / np.maximum(lin[:, 1], .01); k3 = ss(1.05, 1.22, red / (avg[0] / avg[1]))[:, None] + ss(.30, .15, lin[:, 1] / avg[1])[:, None] * .5; k3 = np.clip(k3, 0, 1); lin = lin * (1 - k3) + avg * np.array([.80, .74, .70]) * k3; A.col[sb] = lin * (1 - .35 * ss(.80, 1.04, rr[~k]))[:, None]; A.rough[sb] = .50; A.h[sb] += (noise(P[sb], .0009, 5) - .5) * .00006
def knitc(t): return np.array(t, 'f4') * (.7 + .6 * noise(P[kb], .0016, 3))[:, None] * (1 - .35 * hem)[:, None] * (1 - .4 * np.clip(-cav[kb] * 1.5, 0, 1))[:, None] + .012 * np.clip(cav[kb], 0, 1)[:, None]
A.rough[kb] = .95
e = mk(9); tx = np.asarray(Image.open('/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/body/tex/shared/eye.webp').convert('RGB'), 'f4') / 255; px = tx[np.clip(((1 - A.suv[e, 1]) * tx.shape[0]).astype(int), 0, tx.shape[0] - 1), np.clip((A.suv[e, 0] * tx.shape[1]).astype(int), 0, tx.shape[1] - 1)]; lx = px ** 2.2; lm = lx.mean(1); iris = (lm > .02) & (lx.max(1) - lx.min(1) > .25 * lx.max(1)) & (lm < .30) & (lx[:, 0] < 1.9 * lx[:, 2] + .35); lx[iris] = lm[iris, None] * [1.25, .98, .72]; A.col[e] = lx * .8; A.rough[e] = .12; A.bn[e] = [0, 0, 1]; A.ao[e] = np.maximum(A.ao[e], .6)
SETS = {'a': dict(tones=[(.088, .094, .068), (.050, .058, .041), (.128, .118, .084), (.024, .027, .022)], band=None, knit=(.017, .018, .017), glove=((.030, .031, .026), (.040, .031, .022))),
        'f': dict(tones=[(.330, .262, .172), (.225, .172, .108), (.420, .352, .250), (.130, .098, .064)], band=(.030, .135, .330), knit=(.235, .185, .120), glove=((.150, .112, .068), (.105, .072, .042)))}
for n in sys.argv[1:] or 'af':
    o = SETS[n]; A.col[c] = uniform(o['tones'], o['band']); A.col[gb] = glove(*o['glove']); A.col[kb] = knitc(o['knit']); A.write('base_' + n, only=None if n == 'a' else ('color',))
