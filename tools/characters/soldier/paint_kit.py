"""Colours of everything the six kinds wear: kit_a (enemy) and kit_f (friend, only the colour map differs). Materials per piece from <W>/pieces.json."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pt import *
import json
A = Atlas('kit'); P, N, pid = A.P, A.N, A.mat; info = json.load(open(W + '/pieces.json')); nI = len(info); order = np.argsort(pid, kind='stable'); starts = np.searchsorted(pid[order], np.arange(nI + 1)); span = lambda i: order[starts[i]:starts[i + 1]]
cav = A.cavity(2.5); wide = A.cavity(8); grime = fbm(P, .10, 5, 3); fine = fbm(P, .005, 3, 5); spec = noise(P, .0011, 6); n = len(P)
cls = np.array([{'cordura': 0, 'cloth': 0, 'cotton': 0, 'spacer': 0, 'webbing': 1, 'loop': 2, 'velcro': 2, 'polymer': 3, 'coat': 3, 'paint': 3, 'rubber': 4, 'foam': 4, 'lens': 6}.get(q['mat'], 5) for q in info])
def tapes(i, m):
    """Woven tape: threads along its long side"""
    X = P[m]; c = X.mean(0); u, s, v = np.linalg.svd(X[::max(1, len(X) // 400)] - c, full_matrices=False); a = (X - c) @ v[0]; b = (X - c) @ v[1]; return a, b
for i, q in enumerate(info):
    m = span(i)
    if not len(m): continue
    k = cls[i]; w = np.clip(cav[m] * 1.5, 0, 1); d = np.clip(.45 * ss(.45, .75, grime[m]) + .25 * ss(.9, .3, P[m, 2]) * ss(.3, .6, grime[m]), 0, .7)
    if k == 0: A.weave(m, .0011 if q['mat'] == 'cordura' else .0009, .00016 if q['mat'] == 'cordura' else .00009, 'cord'); A.h[m] += (fbm(P[m], .012, 2, 8) - .5) * .0005; A.rough[m] = .90 - .06 * w + .05 * d
    elif k == 1: a, b = tapes(i, m); A.h[m] += .00020 * np.abs(np.sin(np.pi * b / .0016)) * (.6 + .4 * np.sin(2 * np.pi * a / .0014)); A.rough[m] = .84 - .10 * w
    elif k == 2: A.h[m] += (spec[m] - .5) * .0006; A.rough[m] = .97
    elif k == 3: A.h[m] += (noise(P[m], .0009, 2) - .5) * .00007; A.rough[m] = .56 + .14 * (fine[m] - .5) + .18 * d - .12 * w
    elif k == 4: A.h[m] += (spec[m] - .5) * .00010; A.rough[m] = .74 if q['mat'] == 'rubber' else .95
    elif k == 5: A.rough[m] = .38 + .25 * fine[m] + .2 * d; A.metal[m] = .85
    elif k == 6: A.rough[m] = .09 + .10 * d; A.metal[m] = 0
# seams along the edges of bags: a sewn line a little inside every hard crease
edge = np.clip(np.abs(wide) * 1.4, 0, 1)
CAMO = {'a': [(.088, .094, .068), (.050, .058, .041), (.128, .118, .084), (.024, .027, .022)], 'f': [(.330, .262, .172), (.225, .172, .108), (.420, .352, .250), (.130, .098, .064)]}
def base_colour(q, look):
    """Linear colour of a piece. a: black, dark green and grey gear. f: coyote and sand."""
    l, name, mat = q['label'], q['name'], q['mat']; enemy = look == 'a'
    if mat == 'brass': return (.42, .27, .10)
    if l == 'shellhull': return (.23, .030, .020) if enemy else (.05, .09, .16)
    if name in ('can', 'canp') and mat == 'paint': return (.085, .090, .080)
    if name == 'bottle': return (.050, .056, .045) if enemy else (.20, .16, .11)
    if name == 'patch' or q['src'] == 'g' and name == 'sanpatch': return (.12, .018, .014) if enemy else (.030, .135, .330)
    if mat == 'lens': return (.012, .013, .016) if enemy else (.040, .030, .016)
    if mat in ('rubber', 'foam', 'mesh'): return (.020, .021, .020)
    if mat in ('steel', 'aluminium'): return (.36, .35, .33)
    if mat in ('steel_dark', 'nitride', 'anodised_grey'): return (.060, .060, .062)
    if l.startswith('scarf'): return (.150, .148, .105) if enemy else (.40, .33, .22)
    if name == 'roll': return (.060, .066, .046) if enemy else (.24, .19, .125)
    if mat in ('polymer', 'coat', 'paint'): return (.032, .034, .030) if enemy else (.145, .108, .068)
    if mat == 'webbing': return (.030, .032, .026) if enemy else (.185, .140, .088)
    if mat in ('loop', 'velcro'): return (.036, .038, .030) if enemy else (.200, .155, .100)
    return (.044, .047, .038) if enemy else (.235, .180, .112)
def colours(look):
    for i, q in enumerate(info):
        m = span(i)
        if not len(m): continue
        k = cls[i]; w = np.clip(cav[m] * 1.6, 0, 1); dk = np.clip(-cav[m] * 1.6, 0, 1); d = np.clip(.40 * ss(.45, .75, grime[m]) + .25 * ss(.95, .3, P[m, 2]) * ss(.3, .6, grime[m]), 0, .6); camo_on = q['label'].startswith(('cap', 'boonie')) and q['mat'] == 'cloth' or q['src'] == 'h' and q['mat'] in ('cloth', 'cordura')
        b = np.array(base_colour(q, look), 'f4'); r = np.random.default_rng(q['i'] * 7 + ord(q['src'])); b = b * (1 + (r.random() - .5) * .22); c = camo(P[m] + (.31 if q['src'] == 'h' else .9), CAMO[look], 5) * 1.0 if camo_on else np.repeat(b[None], len(m), 0); c = c * (.82 + .36 * fine[m])[:, None] * (1 - .5 * dk)[:, None]
        if k in (0, 1, 2): pale = c.mean(1, keepdims=True) * .5 + c * .5 + (.035 if look == 'a' else .06); c = c * (1 - .5 * w[:, None]) + pale * .5 * w[:, None]; c *= (1 - .10 * (spec[m] - .5))[:, None]
        elif k == 3: chip = ss(.35, .8, w) * ss(.45, .62, fine[m]); c = c * (1 - chip[:, None] * .7) + np.array([.13, .125, .115]) * chip[:, None] * .7
        elif k == 5: c = c * (1 + 1.2 * w[:, None])
        if k != 6: c = c * (1 - .55 * d[:, None]) + np.array([.155, .130, .098]) * .55 * d[:, None]
        A.col[m] = c
for look in sys.argv[1:] or 'af': colours(look); A.write('kit_' + look, only=None if look == 'a' else ('color',), bump=1.0)
