"""python -I letters.py <repo>   Alphabet for the lettering of the Salzwerk: public/maps/salzwerk/letters.webp (distance field, sharp at every size) and src/map/salzwerk/letters.json.
Two hands from Liberation Sans Bold (SIL OFL), drawn 20 percent narrower: 'paint' as sign writers do it, 'stencil' with the bridges of a zinc stencil."""
import sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt, label
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'; root = sys.argv[1]
CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜabcdefghijklmnopqrstuvwxyzäöüß0123456789.,:;-–+/()!?&%°²³→←↑↓"\'='
BIG, CAP, PAD, W, NARROW = 4, 62, 7, 1024, .8; font = ImageFont.truetype(FONT, round(CAP * BIG / .729 * 1.0)); asc = font.getbbox('H', anchor='ls'); cap = -asc[1]
cells = {}; sheet = np.zeros((W, W), np.float32); x = y = 0; row = 0
def arrow(c, s):
    im = Image.new('L', (s, s)); d = ImageDraw.Draw(im); k = s / 100; d.polygon([(8 * k, 38 * k), (52 * k, 38 * k), (52 * k, 14 * k), (94 * k, 50 * k), (52 * k, 86 * k), (52 * k, 62 * k), (8 * k, 62 * k)], fill=255); return im.rotate({'→': 0, '↑': 90, '←': 180, '↓': 270}[c])
for style in ('paint', 'stencil'):
    cells[style] = {}
    for c in CHARS:
        if c in '→←↑↓': im = arrow(c, cap); box = (0, -cap, cap, 0); adv = cap * 1.1
        else:
            box = font.getbbox(c, anchor='ls'); adv = font.getlength(c); im = Image.new('L', (max(1, box[2] - box[0]), max(1, box[3] - box[1]))); ImageDraw.Draw(im).text((-box[0], -box[1]), c, font=font, fill=255, anchor='ls'); im = im.resize((max(1, round(im.width * NARROW)), im.height), Image.LANCZOS); box = (box[0] * NARROW, *box[1:]); adv *= NARROW
        a = np.asarray(im) > 127
        if style == 'stencil' and c in 'ABDOPQRÄÖabdegopqäö04689%&':  # a bridge through every counter
            holes, n = label(~np.pad(a, 1)); cols = [np.nonzero(holes == k)[1].mean() - 1 for k in range(1, n + 1) if k != holes[0, 0]]; g = np.ones(a.shape, bool)
            for m in cols: g[:, max(0, int(m - cap * .045)):int(m + cap * .045)] = False
            a = a & g
        p = PAD * BIG; a = np.pad(a, p); d = distance_transform_edt(a) - distance_transform_edt(~a); h, w = (-(-a.shape[0] // BIG), -(-a.shape[1] // BIG)); d = np.pad(d, ((0, h * BIG - a.shape[0]), (0, w * BIG - a.shape[1])), constant_values=-p).reshape(h, BIG, w, BIG).mean((1, 3)) / BIG
        if x + w + 1 > W: x, y, row = 0, y + row + 1, 0
        assert y + h < W, 'sheet full'; sheet[y:y + h, x:x + w] = np.clip(.5 + d / (2 * PAD), 0, 1); r = lambda v: round(v / cap, 4)
        cells[style][c] = [x, y, w, h, r(box[0] - p), r(-box[1] + p), r(adv)]; x += w + 1; row = max(row, h)
used = y + row; print('used', used, 'of', W); a = (sheet * 255 + .5).astype(np.uint8); Image.fromarray(np.dstack([a, a, a])).save(f'{root}/public/maps/salzwerk/letters.webp', lossless=True, method=6)
json.dump({'size': W, 'range': 2 * PAD, 'pixel': round(BIG / cap, 6), 'cells': cells}, open(f'{root}/src/map/salzwerk/letters.json', 'w'), ensure_ascii=False, separators=(',', ':'))
