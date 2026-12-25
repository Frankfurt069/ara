"""First texture sets, own work (noise, masks, AO bake). The materials specialist replaces them at 4K and 2K, same file names."""
from mhlib import *
from PIL import Image
import uvtools as U
TEX = OUT + '/textures'

def vnoise(p, seed=0):
    """Value noise, p (N,3) -> 0..1"""
    i = np.floor(p).astype(np.int64); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ seed * 2654435; n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; n = (n ^ (n >> 16)) & 0xffff
                r = r + n / 65535 * (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
    return r

def fbm(p, freq, oct=4, seed=0): return sum(vnoise(p * freq * 2 ** o, seed + o) * .5 ** o for o in range(oct)) / sum(.5 ** o for o in range(oct))

def height_to_normal(hgt, strength):
    gx = np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1); gy = np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0); n = np.stack([-gx * strength, gy * strength, np.ones_like(hgt)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5

def save(name, tier, **maps):
    d = f'{TEX}/{tier}/{name}'; os.makedirs(d, exist_ok=True)
    for k, a in maps.items(): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{d}/{k}.webp', quality=90 if k == 'color' else 92, method=4)

def loops(ob, per_vertex): a = np.asarray(per_vertex); return a[[l.vertex_index for l in ob.data.loops]]

def bake_ao(ob, size, samples=24):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = False; s.render.threads_mode = 'FIXED'; s.render.threads = 3
    img = bpy.data.images.new('ao', size, size, float_buffer=True); slots = []
    for m in ob.data.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; slots.append((m, n))
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; s.render.bake.margin = 8
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = .25; bpy.ops.object.bake(type='AO')
    a = np.array(img.pixels[:], np.float32).reshape(size, size, 4)[::-1, :, 0]; [m.node_tree.nodes.remove(n) for m, n in slots]; bpy.data.images.remove(img)
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(a, size / 1024)

def attributes(ob, size, uv='mhUV'):
    a = {'pos': loops(ob, [v.co[:] for v in ob.data.vertices]), 'nor': loops(ob, [v.normal[:] for v in ob.data.vertices])}
    if uv in ob.data.uv_layers: b = np.zeros(len(ob.data.loops) * 2); ob.data.uv_layers[uv].data.foreach_get('uv', b); a['src'] = b.reshape(-1, 2)
    return U.raster(ob, size, a)

def mh_mask(name, src):
    im = np.asarray(Image.open(MP + f'textures/mpfb_{name}.jpg').convert('L'), np.float32) / 255; n = im.shape[0]
    return im[np.clip(((1 - src[..., 1]) * n).astype(int), 0, n - 1), np.clip((src[..., 0] * n).astype(int), 0, n - 1)]

def skin(ob, name, h, size=2048, tone=(.66, .47, .38), ao=None):
    r = attributes(ob, size); P = r['pos'].reshape(-1, 3); g = lambda *a, **k: fbm(P, *a, **k).reshape(size, size); m = lambda n: mh_mask(n, r['src'])
    lips, ears, nails, lids = m('lips'), m('ears'), m('fingernails'), m('eyelids'); z, y, x = r['pos'][..., 2], r['pos'][..., 1], r['pos'][..., 0]; top = h.co[:13380, 2].max(); mouth = h.co[h.joints['joint-mouth']].mean(0) if 'joint-mouth' in h.joints else [0, 0, top - .18]
    ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); head = ss(top - .33, top - .29, z)
    c = np.ones((size, size, 3), np.float32) * tone; blotch = g(38, 4); fine = g(420, 3, seed=5)
    red = .55 * np.clip(ears, 0, 1) + .35 * np.exp(-(((z - (top - .145)) / .022) ** 2 + (x / .06) ** 2)) * head + .25 * (blotch - .5) + .25 * lids + (1 - head) * .22
    c *= 1 + np.stack([red * .10, -red * .20, -red * .17], -1); c *= (.9 + .2 * fine)[..., None]
    jaw = head * ss(top - .315, top - .285, z) * (1 - ss(top - .175, top - .155, z)) * ss(.02, .06, y) * (1 - np.clip(lips, 0, 1)); hair = head * ss(top - .125, top - .07, z - .5 * np.clip(.03 - y, -.05, .07) * -1 - .0)
    scalp = head * np.maximum(ss(top - .062, top - .045, z), ss(top - .15, top - .11, z) * (1 - ss(-.02, .02, y))) ; dots = ss(.52, .72, g(1500, 2, seed=9))
    c = c * (1 - .20 * jaw - .55 * scalp)[..., None] * (1 - .35 * dots * np.maximum(jaw * .8, scalp))[..., None]
    c = c * (1 - lips[..., None] * .5) + np.array([.52, .27, .24]) * lips[..., None] * .5 * (.9 + .2 * fine)[..., None]; c = c * (1 - .12 * nails[..., None]) + .12 * nails[..., None] * np.array([.8, .62, .55])
    pores = g(900, 2, seed=20) * .6 + g(260, 2, seed=21) * .4 + dots * .5 * np.maximum(jaw, scalp); nrm = height_to_normal(pores, 1.1); rough = .56 - .12 * lips + .10 * (blotch - .5) + .12 * scalp - .06 * head * np.exp(-(x / .03) ** 2)
    occ = ao if ao is not None else np.ones((size, size)); save(name, '2k', color=c, normal=nrm, orm=np.stack([occ, np.clip(rough, .25, .9), np.zeros_like(rough)], -1))

def cloth(ob, name, h, base, size=2048, rough=.86, dirt=.6, ao=None):
    """Atlas: colour variation, sun fade on top, dirt and wet from below, AO. The weave itself is a tiled detail normal (weave.webp)."""
    r = attributes(ob, size); P = r['pos'].reshape(-1, 3); n1, n2 = fbm(P, 9, 4).reshape(size, size), fbm(P, 60, 4, seed=3).reshape(size, size); z, up = r['pos'][..., 2], r['nor'][..., 2]
    occ = ao if ao is not None else np.ones((size, size)); c = np.ones((size, size, 3), np.float32) * base * (.80 + .40 * n1)[..., None] * (.9 + .2 * n2)[..., None] * (1 + .10 * np.clip(up, 0, 1))[..., None]
    low = np.clip(1 - z / .75, 0, 1) ** 1.6 * (.35 + 1.1 * n2) * dirt; low = np.clip(low + dirt * .3 * np.clip(n1 - .55, 0, 1) * 2, 0, .85)[..., None]; c = c * (1 - low) + np.array([.205, .175, .14]) * low * (.8 + .4 * n2)[..., None]
    c *= (.55 + .45 * occ)[..., None]; save(name, '2k', color=c, normal=height_to_normal(fbm(P, 160, 3, seed=8).reshape(size, size), .9), orm=np.stack([occ, np.clip(rough - .18 * low[..., 0] + .12 * (n2 - .5), .3, 1), np.zeros((size, size))], -1))

def weave(size=1024, threads=64):
    """Seamless ripstop: 2x2 twill plus a raised double thread every 16."""
    u, v = np.meshgrid(np.arange(size) / size * threads, np.arange(size) / size * threads); iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); over = ((iu + iv) % 4) < 2
    a, b = np.abs(np.sin(np.pi * u)), np.abs(np.sin(np.pi * v)); hgt = np.where(over, a ** .6 * (.65 + .35 * b), b ** .6 * (.65 + .35 * a) * .92); rip = ((iu % 16) < 2) | ((iv % 16) < 2); rng = np.random.default_rng(4)
    hgt = hgt + .35 * rip * np.where(over, a, b) + .10 * rng.random((threads, threads))[iv, iu]; save('detail', 'shared', weave_normal=height_to_normal(hgt, 2.2))
