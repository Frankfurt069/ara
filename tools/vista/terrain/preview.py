"""Fast look without a browser: marches the height fields from an eye and shades with the same surface code. preview.py name:x,y,z:azimuth,fov,pitch:w,h ...  (degrees, azimuth 0 = east, 90 = south)"""
import sys, time, math, numpy as np, numba as nb
from PIL import Image
from common import *
import surface as S
@nb.njit(parallel=True, cache=True)
def pano(G, T, eye, az0, fov, pit, W, H, sun):
    img = np.zeros((H, W, 3)); f = W / 2 / math.tan(fov / 2); hf, hn, slf = G[0], G[1], G[5]
    for i in nb.prange(W):
        a = az0 + math.atan((i + 0.5 - W / 2) / f); ca = math.cos(a); sa = math.sin(a); cz = math.cos(a - az0); out = np.empty(8); row = H; d = 46.0
        for j in range(H): e = (H / 2 - j) / f + pit; img[j, i] = np.array([0.22, 0.40, 0.72]) * (0.75 + 0.2 * max(0, 1 - e)) + np.array([0.5, 0.45, 0.36]) * math.exp(-max(e, 0) * 7)
        while d < FAR * 1.35 and row > 0:
            x = eye[0] + ca * d; z = eye[2] + sa * d
            if abs(x) > FAR - 30 or abs(z) > FAR - 30: break
            foot = d / f * 1.0; land = height = 0.0; h = S.height(hf, hn, slf, x, z, foot); water = h < WATER
            if water: h = WATER
            r = H / 2 - ((h - eye[1]) / (d * cz) - pit) * f; k = int(math.ceil(r - 0.5)); k = max(k, 0)
            if k < row:
                if water: c = np.array([0.03, 0.075, 0.095]) + 0.25 * np.array([0.5, 0.6, 0.75]) + 0.5 * max(0.0, ca * sun[0] + sa * sun[2]) ** 24
                else:
                    S.texel(G, T, x, z, foot, sun, out); ny = math.sqrt(max(0.0, 1 - out[4] ** 2 - out[5] ** 2)); nl = max(0.0, out[4] * sun[0] + ny * sun[1] + out[5] * sun[2]); t = sun[1] / math.hypot(sun[0], sun[2]); sh = 1 - ss(t - 0.03, t + 0.03, out[6])
                    c = out[0:3] * (np.array([5.0, 4.2, 3.1]) * nl * sh / 3.14159 * 1.25 + np.array([0.42, 0.56, 0.80]) * out[3] * (0.65 + 0.35 * ny))
                T0 = np.exp(-np.array([2.6e-5, 5.0e-5, 10e-5]) * d - 2.5e-5 * d * math.exp(-max(h, 0) / 500)); c = c * T0 + np.array([0.50, 0.60, 0.74]) * (1 - T0)
                for j in range(k, row): img[j, i] = c
                row = k
            d += max(d * 0.0011, 0.35)
    return img
def aces(x): x = x * 0.72; return np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
if __name__ == '__main__':
    a = sys.argv; t = time.time(); G, T = S.load(); print('load', round(time.time() - t)); t = time.time()
    for job in a[1:]:                              # each job: name:x,y,z:azimuth,fov,pitch:w,h
        o, p, q, wh = job.split(':'); p = [float(v) for v in p.split(',')]; q = [math.radians(float(v)) for v in q.split(',')]; w, h = map(int, wh.split(','))
        Image.fromarray((aces(pano(G, T, np.array(p), q[0], q[1], q[2], w, h, S.SUN)) ** (1 / 2.2) * 255).astype(np.uint8)).save(f'{WORK}/{o}.png'); print(o, round(time.time() - t))
