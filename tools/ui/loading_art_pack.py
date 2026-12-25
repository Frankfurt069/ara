"""Joins the strips of loading_art.py, denoises, adds haze, glow and light shafts, grades and writes public/ui/loading/*.webp.

python -I tools/ui/loading_art_pack.py <outDir> <sunX> <sunY> <folder with strips> [--size 3840x1648] [--overlap 24] [--preview file.png]
"""
import bpy, sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom, map_coordinates
a = sys.argv[1:]; opt = {a[i][2:]: a[i + 1] for i in range(4, len(a), 2)}; prev = opt.get('preview'); lap = int(opt.get('overlap', 24)); FULL = tuple(map(int, opt.get('size', '3840x1648').split('x')))
out, sx, sy, tmp = a[0], float(a[1]), float(a[2]), os.path.abspath(a[3]); files = sorted(f'{tmp}/{f}' for f in os.listdir(tmp) if f[0].isdigit() and f.endswith('.exr')); n = len(files)

def denoise(path):
    """Runs Intel Open Image Denoise through the compositor and returns colour and depth as arrays, top row first."""
    bpy.ops.wm.read_factory_settings(use_empty=True); im = bpy.data.images.load(path); sc = bpy.context.scene; tree = bpy.data.node_groups.new('c', 'CompositorNodeTree'); sc.compositing_node_group = tree
    src = tree.nodes.new('CompositorNodeImage'); src.image = im; dn = tree.nodes.new('CompositorNodeDenoise'); tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); end = tree.nodes.new('NodeGroupOutput'); res = {}
    w, h = src.image.size[:] if src.image.size[0] else (0, 0); names = [o.name for o in src.outputs]
    sc.render.engine = 'CYCLES'; sc.render.compositor_device = 'CPU'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Raw'
    def run(sock, name):
        for l in list(end.inputs[0].links): tree.links.remove(l)
        tree.links.new(sock, end.inputs[0]); sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = SIZE[0], SIZE[1], 100; sc.render.filepath = f'{tmp}/{name}.exr'; bpy.ops.render.render(write_still=True); o = bpy.data.images.load(f'{tmp}/{name}.exr'); x = np.empty(o.size[0] * o.size[1] * 4, np.float32); o.pixels.foreach_get(x); x = x.reshape(o.size[1], o.size[0], 4)[::-1, :, :3].copy(); bpy.data.images.remove(o); return x
    pick = lambda *k: next(o for o in src.outputs if any(o.name == q for q in k))
    tree.links.new(pick('Combined', 'Image'), dn.inputs['Image']); tree.links.new(pick('Denoising Albedo'), dn.inputs['Albedo']); tree.links.new(pick('Denoising Normal'), dn.inputs['Normal'])
    return run(dn.outputs[0], '_dn'), run(pick('Depth', 'Z'), '_z')[..., 0]
def exr_size(path):
    import struct
    d = open(path, 'rb').read(65536); i = d.index(b'dataWindow\0box2i\0') + 21; x0, y0, x1, y1 = struct.unpack('<4i', d[i:i + 16]); return x1 - x0 + 1, y1 - y0 + 1
W, H = FULL; img, dep, weight = np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32), np.zeros((H, 1, 1), np.float32)
for i, f in enumerate(files):
    key = f'{tmp}/{i:02d}.npz'
    if not os.path.exists(key): SIZE = exr_size(f); c, z = denoise(f); np.savez(key, c=c.astype(np.float32), z=z)
    q = np.load(key); c, z = q['c'], q['z']; top = max(0, H * i // n - lap); h = len(c); k = np.ones(h, np.float32); ramp = (np.arange(2 * lap) + 0.5) / (2 * lap)
    if i: k[:2 * lap] = ramp
    if i < n - 1: k[-2 * lap:] = ramp[::-1]
    img[top:top + h] += c * k[:, None, None]; weight[top:top + h] += k[:, None, None]; dep[top:top + h] = z
img /= np.maximum(weight, 1e-6)
for f in sorted(f for f in os.listdir(tmp) if f.startswith('patch_') and f.endswith('.exr')):  # parts that were rendered again, with a soft edge
    x0, y0 = map(int, f[6:-4].split('_')); SIZE = exr_size(f'{tmp}/{f}'); c, z = denoise(f'{tmp}/{f}'); h, w = z.shape; ex = np.minimum(np.arange(w) + 1, w - np.arange(w)); ey = np.arange(h) + 1; ey = ey if y0 + h >= H else np.minimum(ey, h - np.arange(h)); k = np.clip(np.minimum(ex[None], ey[:, None]) / 40, 0, 1).astype(np.float32)
    s = np.s_[y0:y0 + h, x0:x0 + w]; img[s] = img[s] * (1 - k[..., None]) + c * k[..., None]; dep[s] = np.where(k > 0.5, z, dep[s])
img = np.maximum(np.nan_to_num(img), 0); print('picture', W, H)

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); u, v = (xx / W - sx) * W / H, yy / H - sy; r = np.sqrt(u * u + v * v)
sky = dep > 5000; far = np.where(sky, 400.0, dep)
# Haze: warm towards the sun, cool away from it, thicker near the ground.
warm = np.exp(-(r / 0.42) ** 1.3)[..., None]; hz = np.array([0.30, 0.37, 0.43]) * 0.62 * (1 - warm) + np.array([1.55, 0.80, 0.37]) * warm
amount = 1 - np.exp(-np.maximum(far - 12, 0) / 135.0); amount = np.where(sky, 0.30 * np.exp(-np.maximum(sy + 0.06 - yy / H, 0) / 0.17) + 0.05, np.minimum(amount, 0.9))[..., None]
img = img * (1 - amount) + hz * amount
# Glow and shafts from the open sky round the sun.
def small(x, k): return np.stack([zoom(gaussian_filter(x[..., c], k / 2), 1 / k, order=1) for c in range(3)], -1)
def big(x): return np.stack([zoom(x[..., c], (H / x.shape[0], W / x.shape[1]), order=1) for c in range(3)], -1)[:H, :W]
k = max(1, W // 960); lo = small(np.minimum(img, 12) if k > 1 else img, k) if k > 1 else np.minimum(img, 12); h, w = lo.shape[:2]
br = np.maximum(lo - 0.9, 0); glow = sum(np.stack([gaussian_filter(br[..., c], w * s) for c in range(3)], -1) * g for s, g in ((0.0025, 0.22), (0.010, 0.14), (0.035, 0.10), (0.1, 0.07)))
mask = br * (np.array(Image.fromarray(sky.astype(np.uint8) * 255).resize((w, h), Image.BILINEAR), np.float32) / 255)[..., None]; Y, X = np.mgrid[0:h, 0:w].astype(np.float32); shaft = np.zeros_like(lo); cx, cy = sx * w, sy * h; n = 48
for i in range(n): t = 1 - 0.75 * i / n; q = 0.955 ** i; shaft += q * np.stack([map_coordinates(mask[..., c], [cy + (Y - cy) * t, cx + (X - cx) * t], order=1) for c in range(3)], -1)
img = img + big(glow) + big(np.stack([gaussian_filter(shaft[..., c], w * 0.002) for c in range(3)], -1)) * (0.55 / n)
# Film curve, a little split toning, vignette.
x = img * 0.66; lum = (x @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]; x = lum + (x - lum) * 1.16
f = lambda x: np.clip((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)
g = f(x * 0.72); hot = np.clip(lum / 9, 0, 1) ** 0.7; g = g * (1 - hot * 0.35) + hot * 0.35 * np.array([1.0, 0.95, 0.86]); s = np.clip(g, 0, 1); s = np.where(s <= 0.0031308, s * 12.92, 1.055 * np.maximum(s, 1e-6) ** (1 / 2.4) - 0.055)
s = s + (np.array([-0.006, 0.006, 0.012]) * (1 - s) ** 3); vig = 1 - 0.22 * np.clip(((xx / W - 0.5) ** 2 * 2.2 + (yy / H - 0.45) ** 2 * 1.6), 0, 1); s = np.clip(s * vig[..., None], 0, 1)
s += (np.random.default_rng(1).random(s.shape) - 0.5) / 255; pic = Image.fromarray((np.clip(s, 0, 1) * 255 + 0.5).astype(np.uint8))
if prev: pic.save(prev)
else:
    os.makedirs(out, exist_ok=True)
    for width, q in ((3840, 90), (2560, 88), (1600, 84)):
        if width > W: continue
        p = f'{out}/salzwerk-{width}.webp'; (pic if width == W else pic.resize((width, round(H * width / W)), Image.LANCZOS)).save(p, quality=q, method=6); print(p, os.path.getsize(p) // 1024, 'KB')
    small = pic.resize((48, round(48 * H / W)), Image.LANCZOS); import io, base64; f = io.BytesIO(); small.save(f, 'WEBP', quality=60)
    js = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/ui/loading/art.js'); open(js, 'w').write("// Written by tools/ui/loading_art_pack.py. tiny is shown until the picture has arrived.\nexport const ART = { path: 'ui/loading/salzwerk', widths: [1600, 2560, 3840], tiny: 'data:image/webp;base64," + base64.b64encode(f.getvalue()).decode() + "' };\n")
