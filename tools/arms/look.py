"""Quick textured pictures of the finished set without a renderer: look.py glove|sleeve <size of the textures> <out.png> [side]"""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
import pickle, quick
from texel import *
from PIL import Image
DONE = 'glove-1' if len(sys.argv) > 5 else None; name, size, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]; side = int(sys.argv[4]) if len(sys.argv) > 4 else 0; d = pickle.load(open(f'{WORK}/{DONE or name + "-done"}.pkl', 'rb')); base = f'/home/user/ara/public/models/arms/tex/{name}/4k' if size == 4096 else f'{WORK}/quick/tex/{name}/{size // 1024}k'
im = {k: np.asarray(Image.open(f'{base}/{k}.webp').convert('RGB'), 'f4') / 255 for k in ('color', 'normal', 'orm')}; P, N, X, U, T, n = [], [], [], [], [], 0
for e in d['atlas']:
    p = d['pieces'][e['piece']]
    if e['side'] != side or p.get('glass'): continue
    P.append(p['P'][e['src']]); N.append(p['N'][e['src']]); X.append(e['tan']); U.append(e['uv']); T.append(e['T'] + n); n += len(e['src'])
P, N, X, U, T = map(np.vstack, (P, N, X, U, T))
VG = [((40, 60, 500), (0, 70, 0), (0, 1, 0), 240), ((0, 60, -500), (0, 60, 0), (0, 1, 0), 240), ((60, 260, 330), (5, 95, 5), (0, 1, 0), 90), ((-200, -160, 260), (0, 0, 0), (0, 0, 1), 130)]
if side: VG[2:] = [((-250, -160, -250), (-10, -44, -20), (0, 1, 0), 75), ((-300, 40, -160), (0, -30, 0), (0, 1, 0), 150)]
VS = [((0, -200, 700), (-60, -190, 0), (0, 1, 0), 460), ((400, -200, -700), (-60, -190, 0), (0, 1, 0), 460), ((-200, -100, 500), (0, -90, 0), (0, 1, 0), 130), ((500, -500, 300), (0, -250, 0), (0, 0, 1), 260)]
def view(v, s=1100):
    eye, to, up, w = v; _, on, t, B = quick.shot(P, N, T, eye, to, up, w, s, attr=True); mix = lambda A: (A[T[t]] * B[..., None]).sum(1); uv = mix(U); g = lambda k: bilinear(im[k], uv[:, 0], uv[:, 1]); c, nm, orm = g('color') ** 2.2, g('normal') * 2 - 1, g('orm'); nn, x = norm(mix(N)), norm(mix(X[:, :3])); y = np.cross(nn, x) * X[T[t, 0], 3:4]; m = norm(x * nm[:, :1] + y * nm[:, 1:2] + nn * nm[:, 2:])
    z = unit(np.array(eye, float) - to); xx = unit(np.cross(up, z)); yy = np.cross(z, xx); L = unit(z * .6 + yy * .8 - xx * .6); sun = np.clip(m @ L, 0, 1); amb = .5 + .5 * (m @ yy); r = np.clip(orm[:, 1], .08, 1); h = unit(L + z); a = r ** 2; D = a * a / (np.pi * ((m @ h).clip(0) ** 2 * (a * a - 1) + 1) ** 2); F = .04 + (c - .04) * orm[:, 2:]; dif = c * (1 - orm[:, 2:]); col = dif * (sun[:, None] * 2.6 + (amb * .75 + .15)[:, None] * orm[:, :1]) + F * (D * sun * .8)[:, None] + F * (.35 * orm[:, :1]) * (amb[:, None] * 1.2 + .3); pic = np.full((s * s, 3), .16); pic[on] = np.clip(col / (1 + col * .35), 0, 1) ** (1 / 2.2); return pic.reshape(s, s, 3)
quick.save(out, [view(v) for v in (VG if name == 'glove' else VS)])
