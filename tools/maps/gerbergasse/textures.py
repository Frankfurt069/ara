"""Texture sets of the Gerbergasse from Poly Haven scans (CC0).  textures.py <polyhaven folder> <second folder> <work folder>
Writes <work>/<set>/{color,normal,orm}.png in 2048 px (4096 for HERO sets) for encode.mjs and the 1024 px WebP files of the game.
Colours are evened out, so that the tint of a material alone decides how a house looks and no blotch repeats every two metres."""
import sys, os
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter
Image.MAX_IMAGE_PIXELS = None
A, B, WORK = sys.argv[1:4]; only = sys.argv[4:]
GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/maps/gerbergasse/textures')
# set: scan, mean brightness, share of its own colour, how much of the broad light and dark is taken out, contrast, roughness scale
SETS = {
  'plaster': ('grey_plaster_03', .62, 0., .85, 1.25, 1.), 'brick': ('castle_brick_02_red', .36, 1., .35, 1., 1.), 'cobble': ('cobblestone_05', .40, .8, .5, 1.12, .92),
  'paving': ('patterned_cobblestone', .38, .9, .4, 1.1, .92), 'rooftile': ('clay_roof_tiles', .34, .92, .3, 1.05, 1.), 'fieldstone': ('old_stone_wall', .42, .9, .5, 1.1, 1.),
  'sandstone': ('sandstone_cracks', .60, .45, .8, 1.3, 1.), 'timber': ('rough_wood', .36, .7, .4, 1., 1.), 'paint': ('rough_wood', .72, .15, .85, .42, .72),
  'jute': ('hessian_230', .45, .2, .95, 1.4, 1.), 'linen': ('rough_linen', .60, .1, .9, 1.2, 1.), 'leather': ('brown_leather', .42, .35, .7, 1.1, 1.),
  'planks': ('weathered_planks', .36, .8, .3, 1.1, 1.), 'boards': ('wood_floor_worn', .36, .75, .3, 1., .9),
}
HERO = {'cobble', 'paving'}
def pick(name, size):
    best = None
    for root in (B, A):
        f = f'{root}/textures/{name}/color.jpg'
        if os.path.exists(f):
            w = Image.open(f).size[0]
            if best is None or w > best[0]: best = (w, f'{root}/textures/{name}')
    return best[1]
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, None) ** (1 / 2.4) - .055)
for name, (scan, mean, sat, even, contrast, rough) in SETS.items():
    if only and name not in only: continue
    d = pick(scan, 2048); size = 4096 if name in HERO else 2048
    load = lambda f: Image.open(f'{d}/{f}.jpg').convert('RGB').resize((size, size), Image.LANCZOS)
    c = lin(np.asarray(load('color'), np.float32) / 255); l = c @ np.array([.2126, .7152, .0722], np.float32)
    small = np.asarray(Image.fromarray(l).resize((256, 256), Image.BOX)); broad = np.asarray(Image.fromarray(gaussian_filter(small, 22, mode='wrap')).resize((size, size), Image.BICUBIC))
    c = l[..., None] * (1 - sat) + c * sat; c = c * ((l.mean() / broad) ** even)[..., None]
    m = (c @ np.array([.2126, .7152, .0722], np.float32)).mean(); c = np.clip((c / m), 0, None) ** contrast; c = c / c.mean() * lin(np.float32(mean * .9 + .05)); c = np.clip(srgb(np.clip(c, 0, 1)), 0, 1)
    n = load('normal'); o = np.asarray(load('arm'), np.float32) / 255; o[..., 1] = np.clip(o[..., 1] * rough, .05, 1); o[..., 2] = 0
    out = {'color': Image.fromarray((c * 255 + .5).astype(np.uint8)), 'normal': n, 'orm': Image.fromarray((o * 255 + .5).astype(np.uint8))}
    os.makedirs(f'{WORK}/{name}', exist_ok=True); os.makedirs(f'{GAME}/{name}', exist_ok=True)
    for k, im in out.items():
        im.save(f'{WORK}/{name}/{k}.png', compress_level=1); im.resize((1024, 1024), Image.LANCZOS).save(f'{GAME}/{name}/{k}.webp', quality={'color': 84, 'normal': 88, 'orm': 78}[k], method=5)
    print(name, d.split('/')[-1], size, flush=True)
