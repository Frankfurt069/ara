"""Lettering of the quarter: names in brush letters (white, tinted by the game) and enamel street plates. Own words. signs.py <font.ttf>  -> public/maps/gerbergasse/signs.webp, 2 x 10 cells of 1024 x 128.
The order of the cells is the order of CELLS in src/map/maps/gerbergasse/arch/signs.js."""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
NAMES = ['Apotheke', 'Eisenwaren', 'Schuhmacher', 'Bäckerei', 'Färberei', 'Fuhrhalterei', 'Gasthaus Zum Krug', 'Sattlerei', 'Böttcherei', 'Lohgerberei']
PLATES = ['Gerbergasse', 'Brunnenplatz', 'Westgasse', 'Ostgasse', 'Küfergang', 'Lohgasse', 'Zum Graben', '7', '12', '4']
W, H, S = 1024, 128, 3; rng = np.random.default_rng(4); out = Image.new('RGBA', (2 * W, 10 * H), (255, 255, 255, 0))
def fit(d, text, wide, tall, space):
    for size in range(tall, 10, -4):
        f = ImageFont.truetype(sys.argv[1], size); w = sum(d.textlength(c, f) for c in text) + space * size * (len(text) - 1)
        if w <= wide: return f, w, size
def write(d, text, cx, cy, wide, tall, fill, space=.06):
    f, w, size = fit(d, text, wide, tall, space); x = cx - w / 2
    for c in text: d.text((x, cy), c, font=f, fill=fill, anchor='lm'); x += d.textlength(c, f) + space * size
def noise(w, h, cell):
    n = Image.fromarray((rng.random((h // cell + 2, w // cell + 2)) * 255).astype(np.uint8)); return np.asarray(n.resize((w, h), Image.BICUBIC), np.float32) / 255
for i, t in enumerate(NAMES):
    im = Image.new('L', (W * S, H * S), 0); write(ImageDraw.Draw(im), t, W * S / 2, H * S * .5, W * S * .95, int(H * S * .82), 255, .1); a = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255
    worn = noise(W, H, 5) * .5 + noise(W, H, 17) * .5; a = a * np.clip((worn - .22) / .12, .12, 1) * (.86 + .14 * noise(W, H, 3)); cell = np.full((H, W, 4), 255, np.float32); cell[..., 3] = a * 255
    out.paste(Image.fromarray(cell.astype(np.uint8), 'RGBA'), (0, i * H))
for i, t in enumerate(PLATES):
    num = t.isdigit(); w = H if num else 560; im = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); x0 = (W - w) / 2 * S; box = [x0 + 6, 6, x0 + w * S - 6, H * S - 6]
    d.rounded_rectangle(box, 24, fill=(222, 218, 204, 255)); d.rounded_rectangle([box[0] + 15, box[1] + 15, box[2] - 15, box[3] - 15], 16, fill=(24, 44, 82, 255)); d.rounded_rectangle([box[0] + 24, box[1] + 24, box[2] - 24, box[3] - 24], 12, outline=(222, 218, 204, 255), width=5)
    write(d, t, W * S / 2, H * S * .5, (w - 60) * S, int(H * S * .6), (232, 228, 214, 255), .04); im = im.resize((W, H), Image.LANCZOS); a = np.asarray(im, np.float32).copy(); r = noise(W, H, 4) * .55 + noise(W, H, 13) * .45
    edge = np.asarray(Image.fromarray(a[..., 3].astype(np.uint8)).filter(ImageFilter.GaussianBlur(9)), np.float32) / 255; k = np.clip((r + (1 - edge) * .5 - .80) / .05, 0, 1)[..., None]; a[..., :3] = a[..., :3] * (1 - k) + np.array([74, 40, 24]) * (.6 + r[..., None] * .7) * k; out.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'), (W, i * H))
out.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/maps/gerbergasse/signs.webp'), quality=90, alpha_quality=92, method=6)
