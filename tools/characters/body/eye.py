"""Eye picture, four eyes in one file: a top left, b top right, c bottom left, spare bottom right. python -I eye.py <file.webp> [size]
Each quarter is the front of the eyeball seen along the line of sight: distance from the centre = angle / 65 degrees."""
import sys, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter
S = (int(sys.argv[2]) if len(sys.argv) > 2 else 2048) // 2; rng = np.random.default_rng(3); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
IRIS = 24.0 / 65 * .98
KINDS = [((.20, .24, .19), (.34, .27, .13), 1.0), ((.075, .034, .016), (.13, .058, .022), .9), ((.16, .235, .30), (.30, .29, .22), 1.0), ((.16, .11, .045), (.30, .17, .05), 1.0)]   # linear: outer, inner
Y, X = np.mgrid[0:S, 0:S]; u, v = (X + .5) / S * 2 - 1, 1 - (Y + .5) / S * 2; r = np.hypot(u, v); a = np.arctan2(v, u)
def ring(freq, seed, oct=3):                                                       # noise that closes around the pupil
    g = np.random.default_rng(seed); out = 0
    for o in range(oct): n = int(freq * 2 ** o); k = g.random(n); t = (a / 2 / np.pi % 1) * n; i = np.floor(t).astype(int); f = t - i; f = f * f * (3 - 2 * f); out = out + (k[i % n] * (1 - f) + k[(i + 1) % n] * f) * .6 ** o
    return out / sum(.6 ** o for o in range(oct))
def eye(k):
    outer, inner, white = KINDS[k]; q = r / IRIS; pupil = .33; wob = a * 0 + .010 * (ring(9, 40 + k) - .5)
    c = np.ones((S, S, 3)) * np.array([.62, .545, .50]) * white; n = gaussian_filter(rng.random((S, S)), S / 40); n = (n - n.mean()) / n.std(); c = c * (1 + .03 * n)[..., None]
    c = c * (1 - .42 * ss(.55, 1.0, r)[..., None] * np.array([.35, .8, .9])); side = ss(.42, .85, np.abs(u))[..., None]; c = c * (1 - side * np.array([.04, .22, .24]))
    ves = np.zeros((S, S))                                                         # small blood vessels, from the corners inwards
    for _ in range(70):
        s = rng.choice((-1, 1)); p = np.array([s * rng.uniform(.75, .98), rng.uniform(-.5, .5)]); d = np.array([-s, -p[1] * .4 + rng.normal(0, .4)]); d /= np.linalg.norm(d); n_ = int(rng.uniform(.15, .5) * 260); w = rng.uniform(.25, .8)
        for i in range(n_):
            t = rng.normal(0, .16); d = np.array([d[0] - d[1] * t, d[1] + d[0] * t]); d /= np.linalg.norm(d); p = p + d / 260
            if np.hypot(*p) < IRIS * 1.12: break
            y, x = int((1 - p[1]) / 2 * S), int((p[0] + 1) / 2 * S)
            if 1 < x < S - 2 and 1 < y < S - 2: ves[y, x] = max(ves[y, x], w * (1 - i / n_))
    ves = np.clip(gaussian_filter(ves, S / 1024 * .9) * 3.2, 0, 1) + .5 * np.clip(gaussian_filter(ves, S / 1024 * 4) * 4, 0, 1); c *= np.exp(-ves[..., None] * np.array([.10, .75, .70]))
    fib = ring(75, 1 + k) * .6 + ring(210, 11 + k, 2) * .4; cryp = ring(26, 21 + k, 2); t = ss(pupil, 1, q + .06 * (cryp - .5)); col = np.array(inner) * (1 - ss(.10, .52, t + .25 * (cryp - .5)))[..., None] + np.array(outer) * ss(.10, .52, t + .25 * (cryp - .5))[..., None]
    col = col * (.45 + 1.15 * ss(.25, .80, fib) * (.7 + .5 * np.sin(q * 34 + cryp * 9) ** 2 * .3 + .2))[..., None]; coll = np.exp(-((q - .52 - .05 * (cryp - .5)) / .035) ** 2); col = col * (1 + .45 * coll)[..., None]; col = col * (1 - .72 * ss(.80, 1.0, q))[..., None]
    col = col * .78 * (1 + .55 * ss(.5, -1, v / IRIS) * ss(.3, .6, q))[..., None]; m = (1 - ss(.955, 1.05, q + wob))[..., None]; c = c * (1 - .55 * np.exp(-((q - 1.03) / .07) ** 2))[..., None]; c = c * (1 - m) + col * m; p_ = (1 - ss(pupil - .025, pupil + .02, q + wob * 1.5))[..., None]; c = c * (1 - p_) + .0035 * p_
    c = c * (1 - .62 * ss(.10, .42, v + .10 * u * u) ** 1.2)[..., None] * (1 - .30 * ss(-.25, -.5, v))[..., None]          # shade of the lids
    return c
im = np.zeros((2 * S, 2 * S, 3))
for k in range(4): im[(k // 2) * S:(k // 2 + 1) * S, (k % 2) * S:(k % 2 + 1) * S] = eye(k)
im = np.where(im < .0031308, im * 12.92, 1.055 * np.maximum(im, 1e-6) ** (1 / 2.4) - .055); Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[1], quality=93, method=5)
