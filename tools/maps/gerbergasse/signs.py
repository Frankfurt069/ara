"""Lettering of the quarter: names in brush letters (white, tinted by the game) and enamel street plates. Own words.
python3 -I tools/maps/gerbergasse/signs.py <font.ttf> <work folder>  -> <work>/signs.png (2048 x 2048), public/maps/gerbergasse/signs.webp (1024, phones) and src/map/maps/gerbergasse/arch/signs.json (place of every word).
Then: node tools/maps/gerbergasse/signs.mjs <work>/signs.png  -> signs.2k.ktx2, 1 byte per pixel on the card. Font today: Young Serif (SIL Open Font License)."""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
NAMES = ['Apotheke', 'Eisenwaren', 'Schuhmacher', 'Bäckerei', 'Färberei', 'Fuhrhalterei', 'Sattlerei', 'Böttcherei', 'Lohgerberei', 'Gasthaus Zum Krug']
PLATES = ['Gerbergasse', 'Brunnenplatz', 'Westgasse', 'Ostgasse', 'Küfergang', 'Lohgasse', 'Zum Graben', '7', '12', '4']
N, H, S = 2048, 186, 3; K = H / 128; rng = np.random.default_rng(4); out = Image.new('RGBA', (N, N), (255, 255, 255, 0)); rows, place = [0] * 11, {}
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
def put(t, im):  # first row with room
    r = next(i for i in range(11) if rows[i] + im.width + 12 <= N); out.paste(im, (rows[r], r * H)); place[t] = [rows[r] / N, 1 - (r * H + H) / N, (rows[r] + im.width) / N, 1 - r * H / N]; rows[r] += im.width + 12
def write(d, t, x, cy, f, fill, gap):
    for c in t: d.text((x, cy), c, font=f, fill=fill, anchor='lm'); x += d.textlength(c, f) + gap
    return x - gap
def noise(w, h, cell):
    n = Image.fromarray((rng.random((h // cell + 2, w // cell + 2)) * 255).astype(np.uint8)); return np.asarray(n.resize((w, h), Image.BICUBIC), np.float32) / 255
for t in sorted(PLATES, key=len, reverse=True):
    num = t.isdigit(); w = H if num else int(560 * K); im = Image.new('RGBA', (w * S, H * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); q = lambda v: v * K; box = [q(6), q(6), w * S - q(6), H * S - q(6)]
    d.rounded_rectangle(box, q(24), fill=(222, 218, 204, 255)); d.rounded_rectangle([box[0] + q(15), box[1] + q(15), box[2] - q(15), box[3] - q(15)], q(16), fill=(24, 44, 82, 255)); d.rounded_rectangle([box[0] + q(24), box[1] + q(24), box[2] - q(24), box[3] - q(24)], q(12), outline=(222, 218, 204, 255), width=int(q(5)))
    size = int(H * S * .56)
    while True:
        f = ImageFont.truetype(sys.argv[1], size); g = size * .04; wide = sum(d.textlength(c, f) for c in t) + g * (len(t) - 1)
        if wide <= (w - 62 * K) * S: break
        size -= 4
    write(d, t, (w * S - wide) / 2, H * S * .49, f, (232, 228, 214, 255), g); im = im.resize((w, H), Image.LANCZOS); a = np.asarray(im, np.float32).copy(); r = noise(w, H, 5) * .5 + noise(w, H, 19) * .5
    edge = np.asarray(Image.fromarray(a[..., 3].astype(np.uint8)).filter(ImageFilter.GaussianBlur(13)), np.float32) / 255; k = np.clip((r + (1 - edge) * .5 - .84) / .04, 0, 1)[..., None]; rim = np.clip((r + (1 - edge) * .5 - .78) / .06, 0, 1)[..., None]
    a[..., :3] = a[..., :3] * (1 - .35 * rim) * (.95 + .08 * noise(w, H, 60)[..., None]); a[..., :3] = a[..., :3] * (1 - k) + np.array([74, 40, 24]) * (.55 + r[..., None] * .8) * k; put(t, Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'))
for t in sorted(NAMES, key=len, reverse=True):
    size = int(H * S * .70); f = ImageFont.truetype(sys.argv[1], size); g = size * .1; d = ImageDraw.Draw(Image.new('L', (8, 8))); w = int((sum(d.textlength(c, f) for c in t) + g * (len(t) - 1)) / S) + 16
    im = Image.new('L', (w * S, H * S), 0); write(ImageDraw.Draw(im), t, 8 * S, H * S * .48, f, 255, g); a = np.asarray(im.resize((w, H), Image.LANCZOS), np.float32) / 255
    worn = noise(w, H, 3) * .25 + noise(w, H, 8) * .35 + noise(w, H, 40) * .4; a = a * np.clip((worn - .3) / .08, .1, 1) * (.8 + .2 * noise(w, H, 3)) * (.86 + .14 * noise(w, H, 2)); cell = np.full((H, w, 4), 255, np.float32); cell[..., :3] *= (.86 + .14 * noise(w, H, 24))[..., None]; cell[..., 3] = a * 255; put(t, Image.fromarray(np.clip(cell, 0, 255).astype(np.uint8), 'RGBA'))
os.makedirs(sys.argv[2], exist_ok=True); out.save(os.path.join(sys.argv[2], 'signs.png')); out.resize((1024, 1024), Image.LANCZOS).save(os.path.join(root, 'public/maps/gerbergasse/signs.webp'), quality=90, alpha_quality=92, method=6)
json.dump({k: [round(x, 5) for x in v] for k, v in place.items()}, open(os.path.join(root, 'src/map/maps/gerbergasse/arch/signs.json'), 'w'), ensure_ascii=False, separators=(',', ':')); print(rows)
