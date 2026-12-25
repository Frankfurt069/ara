"""Joins the strips of loadout_backdrop.py and writes the files the game loads.

python -I tools/ui/loadout_backdrop_pack.py view <in.exr> <strips> <out.webp> [out2.webp:width ...]
python -I tools/ui/loadout_backdrop_pack.py pano <in.exr> <out.hdr>
view: the linear picture is stored as (x / RANGE) ^ (1 / 2.4) with fine noise, so dark gradients stay smooth in 8 bits; src/ui/loadout/scene.js decodes it.
"""
import bpy, sys, numpy as np
from PIL import Image
RANGE = 6.0
CARDS = [  # direction, half angle in degrees, radiance, colour
    ((-0.75, 0.62, 0.8), 46, 2.6, (1.0, 0.9, 0.78)), ((0.95, 0.12, 0.85), 34, 0.75, (0.72, 0.88, 1.0)), ((0.0, -0.35, 1.0), 60, 0.28, (1.0, 0.86, 0.7)), ((0.35, 0.75, -0.9), 26, 4.0, (0.85, 0.95, 1.0)),
]
def load(path):
    im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[..., :3]  # row 0 = bottom
kind, src = sys.argv[1:3]
if kind == 'pano':
    a = np.maximum(load(src)[::-1], 0); h, w, _ = a.shape
    # Photographer's cards: broad soft lights on the camera side and one behind, so flat dark metal has something to reflect. three.js axes, camera at +Z.
    u, v = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h); lon, lat = (u - 0.5) * 2 * np.pi, (0.5 - v) * np.pi; d = np.stack([np.cos(lat) * np.cos(lon), np.sin(lat), np.cos(lat) * np.sin(lon)], 2)
    for at, size, power, color in CARDS:
        at = np.array(at) / np.linalg.norm(at); c = np.clip((d @ at - np.cos(np.radians(size))) / (1 - np.cos(np.radians(size))), 0, 1); a += ((c * c * (3 - 2 * c)) * power)[..., None] * np.array(color)
    a = a.astype(np.float32); m = a.max(2); e = np.where(m > 1e-9, np.ceil(np.log2(np.maximum(m, 1e-9)) + 1e-6), -128); s = np.ldexp(256.0, -e.astype(int)); rgbe = np.zeros((h, w, 4), np.uint8); rgbe[..., :3] = np.clip(a * s[..., None], 0, 255); rgbe[..., 3] = np.clip(e + 128, 0, 255); rgbe[m <= 1e-9] = 0
    def rle(ch):  # literal runs and repeats of the new RGBE scanline format
        out, i, n = bytearray(), 0, len(ch)
        while i < n:
            r = 1
            while i + r < n and r < 127 and ch[i + r] == ch[i]: r += 1
            if r >= 4: out += bytes((128 + r, ch[i])); i += r; continue
            j = i
            while j < n and j - i < 128 and not (j + 3 < n and ch[j] == ch[j + 1] == ch[j + 2] == ch[j + 3]): j += 1
            out += bytes((j - i,)) + bytes(ch[i:j]); i = j
        return out
    with open(sys.argv[3], 'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + f'-Y {h} +X {w}\n'.encode())
        for y in range(h):
            f.write(bytes((2, 2, w >> 8, w & 255))); row = rgbe[y]
            for k in range(4): f.write(rle(row[:, k].tolist()))
    print('pano', w, h, 'max', float(m.max()), 'mean', float(a.mean()))
else:
    n = int(sys.argv[3]); a = None
    for i in range(n):
        s = load(src.replace('.exr', f'.{i}.exr') if n > 1 else src); h = s.shape[0]
        if a is None: a = np.zeros_like(s); wsum = np.zeros((h, 1, 1), np.float32)
        y = (np.arange(h) + 0.5) / h; pad = 20 / h if n > 1 else 1; w = np.clip(np.minimum(y - i / n, (i + 1) / n - y) / pad * 0.5 + 0.5, 0, 1)
        if i == 0: w = np.where(y < 0.5 / n, 1, w)
        if i == n - 1: w = np.where(y > 1 - 0.5 / n, 1, w)
        a += s * w[:, None, None]; wsum += w[:, None, None]
    a = (a / wsum)[::-1]; v = np.clip(a / RANGE, 0, 1) ** (1 / 2.4); rng = np.random.default_rng(1)
    for t in sys.argv[4:]:
        name, _, w = t.partition(':'); p = v
        if w: w = int(w); hh = round(v.shape[0] * w / v.shape[1]); p = np.stack([np.asarray(Image.fromarray(v[..., k].astype(np.float32), 'F').resize((w, hh), Image.LANCZOS)) for k in range(3)], 2)
        q = np.clip(p * 255 + rng.triangular(-1, 0, 1, p.shape[:2])[..., None], 0, 255).round().astype(np.uint8); Image.fromarray(q).save(name, quality=93, method=6); print(name, q.shape)
