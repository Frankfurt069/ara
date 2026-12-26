# python3 -I tools/maps/salzwerk/sky.py <kloofendal_48d_partly_cloudy_puresky 4K .hdr> <workDir>   Sky of the Salzwerk from a CC0 panorama (Poly Haven, Greg Zaal).
# The sun of the scan stands 48 degrees high; the band below it is pressed together until it stands at SUN, the clouds stay round enough. Writes sky.png (4096 x 2048, sqrt-free sRGB of light / RANGE,
# only the upper half carries a picture, below lies the haze of the horizon) and light.npy (512 x 256, for the image light: without the disc of the sun, the ground sends the light of sunny concrete).
import sys, numpy as np
from PIL import Image
SUN, RANGE = 30.0, 4.0
def load(f):
    d = open(f, 'rb').read(); i = d.index(b'\n\n') + 2; j = d.index(b'\n', i); s = d[i:j].split(); H, W = int(s[1]), int(s[3]); a = np.frombuffer(d, np.uint8); p = j + 1; out = np.zeros((H, W, 4), np.uint8)
    for y in range(H):
        p += 4
        for c in range(4):
            x = 0
            while x < W:
                n = int(a[p]); p += 1
                if n > 128: out[y, x:x + n - 128, c] = a[p]; p += 1; x += n - 128
                else: out[y, x:x + n, c] = a[p:p + n]; p += n; x += n
    return out[..., :3].astype(np.float32) * np.exp2(out[..., 3:].astype(np.float32) - 136)
src = load(sys.argv[1]); H, W, _ = src.shape; lum = src.mean(2); sy, sx = np.unravel_index(lum.argmax(), lum.shape); high = 90 - (sy + .5) / H * 180; print('sun', high, sx / W, W, H)
def warp(h):  # new elevation of every row -> elevation in the scan: straight up to the sun, then a smooth way to 90
    e = 90 - (np.arange(h) + .5) / h * 180; k = high / SUN; t = np.clip((e - SUN) / (90 - SUN), 0, 1); up = high + (90 - high) * (t + (k * (90 - SUN) / (90 - high) - 1) * t * (1 - t) ** 3); return np.where(e < SUN, e * k, up), e
def take(img, h, w):
    s, e = warp(h); y = np.clip((90 - np.maximum(s, .25)) / 180 * img.shape[0] - .5, 0, img.shape[0] - 1.001); y0 = y.astype(int); f = (y - y0)[:, None, None]; r = img[y0] * (1 - f) + img[y0 + 1] * f
    if w != img.shape[1]: r = r.reshape(h, w, -1, 3).mean(2)
    return r, e
def grade(r):  # the scan is a very saturated violet blue: turned to a cooler, lighter one; clouds a little warm from the late sun
    l = r @ np.array([.2126, .7152, .0722], np.float32); c = l[..., None] + (r - l[..., None]) * .74; blue = np.clip((c[..., 2] - c[..., 0]) / np.maximum(c[..., 2], 1e-4) * 1.4, 0, 1)[..., None]
    c = c * (1 + blue * (np.array([.93, 1.09, .97]) - 1)); return np.maximum(c * (1 + (1 - blue) * (np.array([1.05, 1., .93]) - 1)), 0).astype(np.float32)
r, e = take(src, H, W); r = grade(r); haze = np.array([.62, .70, .78], np.float32) * float(np.median(r[(e > 1) & (e < 4)].mean(2)) / .70)
k = np.clip(1 - e / 7, 0, 1)[:, None, None] ** 2 * .55; k[e < 0] = 1; r = r * (1 - k) + haze * k
v = np.clip(r / RANGE, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055); rng = np.random.default_rng(1); Image.fromarray(np.clip(v * 255 + rng.random(v.shape[:2])[..., None], 0, 255).astype(np.uint8)).save(sys.argv[2] + '/sky.png')
# image light
s = src.reshape(H // 8, 8, W // 8, 8, 3) ; s = np.minimum(src, 14).reshape(H // 8, 8, W // 8, 8, 3).mean((1, 3)); g, e = take(s, 256, 512); g = grade(g); w = np.cos(np.radians(e))
print('sky mean', (g[:128] * w[:128, None, None]).sum((0, 1)) / (w[:128].sum() * 512)); np.save(sys.argv[2] + '/light.npy', g)
GROUND = np.array([.50, .44, .37], np.float32); g[e < 0] = GROUND
m = g.max(2); ex = np.ceil(np.log2(np.maximum(m, 1e-6))); o = np.zeros((256, 512, 4), np.uint8); o[..., :3] = np.clip(g * np.exp2(8 - ex)[..., None], 0, 255); o[..., 3] = ex + 128
open(sys.argv[2] + '/light.hdr', 'wb').write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 256 +X 512\n' + o.tobytes())
