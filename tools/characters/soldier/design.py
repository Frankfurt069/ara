"""Cut of the uniform: pockets, reinforcements, seams as signed distances, read by the high mesh (relief) and by the painter (colour, stitches). Metres, rest pose."""
import numpy as np
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def rrect(u, v, cu, cv, hu, hv, r=.010): qx, qy = np.abs(u - cu) - hu + r, np.abs(v - cv) - hv + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def limb(P, a, b, c):
    a, b, c = map(np.asarray, (a, b, c)); u, v = b - a, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); t1 = np.clip((P - a) @ u / lu ** 2, -.4, 1); t2 = np.clip((P - b) @ v / lv ** 2, 0, 1.4); q1 = a + t1[:, None] * u; q2 = b + t2[:, None] * v
    s = np.linalg.norm(P - q1, axis=1) < np.linalg.norm(P - q2, axis=1); q = np.where(s[:, None], q1, q2); d = np.where(s[:, None], u / lu, v / lv); return np.where(s, t1 * lu, lu + t2 * lv), P - q, d, lu, lv
def cut(P, J):
    """P (n, 3), J: joint positions. -> dict of name: (signed distance, along the edge) in metres; missing = 1"""
    out = {}; far = lambda: np.full(len(P), 1.0); leg = np.zeros(len(P), bool)
    def put(n, m, sd, run): a = out.setdefault(n, (far(), np.zeros(len(P)))); k = m & (sd < a[0]); a[0][k] = sd[k]; a[1][k] = run[k]
    for s, k in (('r', 1), ('l', -1)):
        m = (P[:, 0] * k > 0) & (P[:, 2] < 1.0) & (np.abs(P[:, 0]) < .34) & (P[:, 2] > .12); a, b, c = J[s + '-upper-leg'], J[s + '-knee'], J[s + '-ankle']; t, r, d, lu, lv = limb(P, a, b, c); ang = np.arctan2(r[:, 0] * k, r[:, 1]); R = .092; side = (ang - 1.62) * R; front = (ang - .12) * R
        leg |= m; put('cargo', m, rrect(side, t, 0, lu * .66, .078, .098, .012), side + t); put('flap', m, rrect(side, t, 0, lu * .66 - .076, .081, .030, .008), side + t); put('knee', m, rrect(front, t, 0, lu + .015, .078, .115, .03), front + t)
        put('legseam', m, np.minimum(np.abs(side), np.where(np.abs(ang) > 2, np.abs(np.abs(ang) - np.pi) * R + .004, 1)), t); put('hip', m, np.abs(front * .55 + t - .085 - .05) * .9 + np.where((front > .015) & (front < .16) & (t < .16), 0, 1), front)
        m2 = (np.abs(P[:, 0]) > abs(J[s + '-shoulder'][0]) - .02) & (P[:, 0] * k > 0) & (P[:, 2] > .95) & ~m; a, b, c = J[s + '-shoulder'], J[s + '-elbow'], J[s + '-hand']; t, r, d, lu, lv = limb(P, a, b, c); e1 = np.array([k, 0, 0]) - d * (d @ np.array([k, 0, 0]))[:, None]; e1 /= np.linalg.norm(e1, axis=1, keepdims=True); e2 = np.cross(d, e1); ang = np.arctan2((r * e2).sum(1), (r * e1).sum(1)) * k; R = .062; o = ang * R; el = ((np.abs(ang) - 0) * 0 + np.arctan2(-r[:, 1], (r * e1).sum(1))) * .055
        put('sleeve', m2, rrect(o, t, 0, .128, .056, .068, .010), o + t); put('sflap', m2, rrect(o, t, 0, .076, .058, .020, .006), o + t); put('patch', m2, rrect(o, t, 0, .140, .040, .034, .004), o + t); put('elbow', m2, rrect(el, t, .055, lu + .01, .058, .085, .03), el + t); put('cuff', m2, np.abs(t - lu - lv * .86), o); put('armseam', m2, np.minimum(np.abs(t - .012), np.where(np.abs(ang) > 2.2, np.abs(np.abs(ang) - np.pi) * R + .003, 1)), o); put('band', m2, np.abs(t - .235) - .030, o)
    tr = ~leg; put('zip', tr & (P[:, 1] > 0) & (P[:, 2] > .9), np.abs(P[:, 0]) - .022, P[:, 2]); put('hem', tr & (np.abs(P[:, 0]) < .25), np.abs(P[:, 2] - .975), P[:, 0]); put('collar', tr & (np.abs(P[:, 0]) < .14), np.abs(P[:, 2] - 1.508 + .25 * (P[:, 1])) , P[:, 0]); put('yoke', tr & (np.abs(P[:, 0]) < .2) & (P[:, 1] < 0), np.abs(P[:, 2] - 1.42), P[:, 0])
    return out
def relief(q):
    """Height in metres that belongs into the mesh."""
    g = lambda n: q[n][0]; r = lambda n, w=.0035: ss(w, -w, g(n)); h = .011 * ss(.004, -.010, g('cargo')) + .0032 * r('flap', .002) + .0016 * r('knee', .0016) + .0045 * ss(.004, -.008, g('sleeve')) + .0026 * r('sflap', .002) + .0014 * r('patch', .0012) + .0016 * r('elbow', .0016) + .0018 * r('zip', .0015)
    for n in ('legseam', 'armseam', 'yoke'): h = h - .0011 * np.exp(-(g(n) / .0022) ** 2)
    return h - .0013 * np.exp(-(g('cuff') / .003) ** 2) - .0010 * np.exp(-(g('hem') / .0025) ** 2)
JOINTS = [s + '-' + n for s in 'rl' for n in ('upper-leg', 'knee', 'ankle', 'shoulder', 'elbow', 'hand')]
