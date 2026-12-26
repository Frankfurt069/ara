"""atlas.py [cloth|gear|head ...]   puts the pictures of the parts together -> WORK/tex/<set>/{color,normal,orm}.png and WORK/gear_<n>.json (where each part went)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import numpy as np; from PIL import Image
Image.MAX_IMAGE_PIXELS = None; T = WORK + '/tex'
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def load(f, mode='RGB'): return Image.open(f'{SRC}/{f}').convert(mode)
def save(im, name, kind): d = f'{T}/{name}'; os.makedirs(d, exist_ok=True); im.save(f'{d}/{kind}.png', compress_level=2); print(name, kind, im.size, im.mode)
def half(im, w=None): return im.resize((w or im.width // 2, (w or im.width // 2) * im.height // im.width), Image.LANCZOS)
def renorm(im): a = np.asarray(im, 'f4') / 127.5 - 1; a /= np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-4); return Image.fromarray(np.uint8(np.clip((a + 1) * 127.5 + .5, 0, 255)))
def recolour(im, hexa):
    """new mean colour, all light and dark kept"""
    if not hexa: return im
    a = lin(np.asarray(im, 'f4') / 255); want = lin(np.array([int(hexa[i:i + 2], 16) for i in (0, 2, 4)]) / 255.); mean = a.reshape(-1, 3).mean(0); grey = a @ [.3, .59, .11]; g = grey / grey.mean()
    keep = a / mean; return Image.fromarray(np.uint8(np.clip(srgb((keep * .35 + g[..., None] * .65) * want) * 255 + .5, 0, 255)))
def pack(items, W, H, gap=10):
    """skyline packing of (name, w, h); None when they do not fit"""
    sky = [(0, 0, W)]; out = {}
    for name, w, h in sorted(items, key=lambda i: (-i[2], -i[1])):
        w2, h2, best = w + gap, h + gap, None
        for i, (x, _, _) in enumerate(sky):
            if x + w > W: continue
            y = max(s[1] for s in sky if s[0] < x + min(w2, W - x) and s[0] + s[2] > x)
            if y + h <= H and (best is None or (y, x) < best): best = (y, x)
        if best is None: return None
        y, x = best; out[name] = (x, y, w, h); x1 = min(W, x + w2); new = []
        for a, b, c in sky:
            if a + c <= x or a >= x1: new.append((a, b, c)); continue
            if a < x: new.append((a, b, x - a))
            if a + c > x1: new.append((x1, b, a + c - x1))
        sky = sorted(new + [(x, y + h2, x1 - x)])
    return out
def spread(im, box, pad=5):
    """repeats the edge of a part around it, so that small mip levels do not pick up the neighbour"""
    a = np.asarray(im).copy(); x, y, w, h = box; X0, Y0, X1, Y1 = max(VEST, x - pad), max(0, y - pad), min(im.width, x + w + pad), min(im.height, y + h + pad)
    a[Y0:Y1, X0:X1] = a[y:y + h, x:x + w][np.clip(np.arange(Y0, Y1) - y, 0, h - 1)][:, np.clip(np.arange(X0, X1) - x, 0, w - 1)]; return Image.fromarray(a)
def forearms(op, im):
    """skin of the forearms in the tone of the face (metal .4 in the orm picture marks skin)"""
    skin = lambda f: np.abs(np.asarray(load(f), 'f4')[..., 2] / 255 - .4) < .12; m = skin(f'cloth/tex/cloth_{op}_orm.png')
    if m.mean() < .002: return im
    o = OPS[op]; f = f"heads/tex/{o['face']}_{o['state']}"; c = lin(np.asarray(load(f + '_color.png'), 'f4') / 255); k = skin(f + '_orm.png'); k[1536:] = False; k[:, :600] = k[:, -600:] = False; g = c.sum(-1); lo, hi = np.percentile(g[k], (60, 92)); face = c[k & (g > lo) & (g < hi)].mean(0)
    a = lin(np.asarray(im, 'f4') / 255); mean = a[m].mean(0); fix = (face * .86 / mean) ** .85; print(op, 'forearm', mean.round(3), 'face', face.round(3)); w = np.asarray(Image.fromarray(np.uint8(m * 255)).resize((1024, 1024), Image.BILINEAR).resize(im.size, Image.BILINEAR), 'f4')[..., None] / 255
    b = a * fix; b = b * .8 + .2 * b.sum(-1, keepdims=True) * face / face.sum(); return Image.fromarray(np.uint8(np.clip(srgb(a * (1 - w) + b * w) * 255 + .5, 0, 255)))
def cloth():
    for op in OPS:
        for t in 'fa': save(forearms(op, load(f'cloth/tex/cloth_{op}_color_{t}.png')), f'op_cloth_{op}_{t}', 'color')
        save(load(f'cloth/tex/cloth_{op}_normal.png'), f'op_cloth_{op}_a', 'normal'); save(half(load(f'cloth/tex/cloth_{op}_orm.png')), f'op_cloth_{op}_a', 'orm')
def head():
    for op, o in OPS.items():
        f = f"heads/tex/{o['face']}_{o['state']}"; save(load(f + '_color.png', 'RGBA'), f'op_head_{op}', 'color'); n = load(f + '_normal.png'); save(n if op == 'leader' else renorm(half(n)), f'op_head_{op}', 'normal'); save(half(load(f + '_orm.png')), f'op_head_{op}', 'orm')
def gear():
    L = json.load(open(SRC + '/headgear/layout.json')); N = 4096
    hg = {k: load(f'headgear/tex/hg_{k}.png') for k in ('normal', 'own_color', 'enemy_color', 'own_orm')}
    for g, G in GEAR.items():
        W = G['width'] - VEST; hs, dr = parts_of(g, 'headgear'), parts_of(g, 'drape'); src = {}
        for p in hs: r = L[p]['rect']; src[p] = (round(r[0] * N), round((1 - r[1] - r[3]) * N), round(r[2] * N), round(r[3] * N))
        at = None
        for s in np.arange(.60, .30, -.01):
            at = pack([(p, round(src[p][2] * s), round(src[p][3] * s)) for p in hs] + [(p, *[round(v * min(1, s * 2)) for v in DRAPE]) for p in dr], W, VEST)
            if at: break
        print('gear', g, 'scale of the head gear', round(s, 2)); at = {p: (x + VEST, y, w, h) for p, (x, y, w, h) in at.items()}; size = (G['width'], VEST)
        json.dump({'size': size, 'vest': VEST, 'parts': {p: {'to': at[p], 'from': [v / N for v in src[p]] if p in src else [0, 0, 1, 1]} for p in at}}, open(f'{WORK}/gear_{g}.json', 'w'))
        def build(vests, pick, fix=lambda i: i):
            im = Image.new('RGB', size, (128, 128, 255) if vests.endswith('normal') else (40, 40, 40)); im.paste(load(f'vests/tex/{vests}.png'), (0, 0))
            for p, b in at.items():
                i = hg[pick(p)].crop((src[p][0], src[p][1], src[p][0] + src[p][2], src[p][1] + src[p][3])) if p in src else pick(p); im.paste(fix(i.resize(b[2:], Image.LANCZOS)), b[:2]); im = spread(im, b)
            return im
        for t in 'fa': save(build(f"vests_color_{G[t]}", lambda p: {'f': 'own_color', 'a': 'enemy_color'}[t] if p in src else recolour(load(f'heads/tex/{p}_color.png'), CLOTH[p][t])), f'op_gear_{g}_{t}', 'color')
        save(build('vests_normal', lambda p: 'normal' if p in src else load(f'heads/tex/{p}_normal.png'), renorm), f'op_gear_{g}_a', 'normal')
        save(half(build('vests_orm', lambda p: 'own_orm' if p in src else load(f'heads/tex/{p}_orm.png'))), f'op_gear_{g}_a', 'orm')
for w in sys.argv[1:] or ('cloth', 'head', 'gear'): globals()[w]()
