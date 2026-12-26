"""Notices and pictures of the Gerbergasse, own texts and drawings. posters.py  ->  public/maps/gerbergasse/posters.webp, 4 x 2 cells of 256 x 384."""
import os, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/maps/gerbergasse/posters.webp'); W, H = 256, 384; S = Image.new('RGB', (W * 4, H * 2)); random.seed(5); np.random.seed(5)
D = '/usr/share/fonts/truetype/dejavu/'; have = lambda n: D + n if os.path.exists(D + n) else None
font = lambda size, serif=True, bold=True: ImageFont.truetype(have(('DejaVuSerif' if serif else 'DejaVuSans') + ('-Bold' if bold else '') + '.ttf') or have('DejaVuSans-Bold.ttf') or have('DejaVuSans.ttf'), size)
def mid(d, y, t, size, fill, serif=True, bold=True):
    f = font(size, serif, bold)
    while d.textlength(t, font=f) > W - 28: size -= 1; f = font(size, serif, bold)
    d.text((W / 2, y), t, font=f, fill=fill, anchor='mt')
def sheet(paper):
    im = Image.new('RGB', (W, H), paper); return im, ImageDraw.Draw(im)
def age(im, k=1.0):
    n = np.asarray(im, np.float32); g = np.asarray(Image.fromarray((np.random.rand(24, 16) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), np.float32) / 255; e = np.minimum.reduce([np.arange(W)[None].repeat(H, 0), W - 1 - np.arange(W)[None].repeat(H, 0), np.arange(H)[:, None].repeat(W, 1), H - 1 - np.arange(H)[:, None].repeat(W, 1)]); n *= (0.8 + 0.25 * g)[..., None] ** k * np.clip(0.75 + e / 60, 0, 1)[..., None]; n += np.random.randn(H, W, 1) * 5
    for y in (H // 2, H // 4, 3 * H // 4): n[y] *= .86; n[min(y + 1, H - 1)] *= 1.05
    return Image.fromarray(np.clip(n, 0, 255).astype(np.uint8))
C = []
im, d = sheet((226, 214, 186)); d.rectangle((10, 10, W - 11, H - 11), outline=(120, 28, 20), width=4); mid(d, 28, 'WOCHENMARKT', 30, (120, 28, 20)); mid(d, 72, 'am Brunnenplatz', 22, (50, 40, 30)); d.ellipse((78, 118, 178, 218), fill=(168, 60, 34)); d.ellipse((60, 150, 130, 226), fill=(190, 130, 40)); d.ellipse((130, 156, 200, 228), fill=(92, 110, 50)); d.line((128, 118, 140, 98), fill=(60, 45, 30), width=6); mid(d, 250, 'jeden Samstag', 24, (50, 40, 30)); mid(d, 284, '7 bis 13 Uhr', 24, (50, 40, 30)); mid(d, 330, 'Brot · Käse · Leder', 17, (120, 28, 20)); C.append(age(im))
im, d = sheet((236, 232, 220)); d.rectangle((0, 0, W, 56), fill=(150, 26, 22)); mid(d, 14, 'BEKANNTMACHUNG', 24, (245, 240, 230), False)
for i, t in enumerate(['Das Viertel wird geräumt.', 'Verlassen Sie bis 17 Uhr', 'Ihre Wohnung. Nehmen Sie', 'nur das Nötigste mit.', '', 'Sammelpunkt: Stadttor', '', 'Der Mühlgraben ist', 'gesperrt.']): mid(d, 78 + i * 27, t, 17, (30, 30, 30), False, i in (0, 5))
d.ellipse((160, 310, 220, 370), outline=(60, 60, 130), width=4); mid(d, 340, 'Die Stadt', 15, (30, 30, 30), False, False); C.append(age(im, .7))
im, d = sheet((38, 62, 70)); mid(d, 26, 'HERBSTKONZERT', 28, (232, 206, 140)); mid(d, 66, 'im Zunfthaus der Gerber', 17, (225, 220, 205)); d.ellipse((70, 196, 150, 262), fill=(232, 206, 140)); d.rectangle((140, 110, 150, 230), fill=(232, 206, 140)); d.polygon([(150, 110), (196, 140), (196, 166), (150, 136)], fill=(232, 206, 140)); mid(d, 290, 'Blaskapelle Lohtal', 21, (225, 220, 205)); mid(d, 326, 'Eintritt frei', 19, (232, 206, 140)); C.append(age(im))
im, d = sheet((214, 186, 130)); mid(d, 24, 'GUTES LEDER', 28, (60, 32, 18)); mid(d, 60, 'hält ein Leben', 21, (60, 32, 18)); d.polygon([(128, 104), (160, 122), (204, 116), (194, 160), (186, 220), (206, 268), (160, 258), (128, 282), (96, 258), (50, 268), (70, 220), (62, 160), (52, 116), (96, 122)], fill=(122, 66, 34)); mid(d, 306, 'Lohgerberei', 25, (60, 32, 18)); mid(d, 342, 'Verkauf: Ostgasse', 16, (60, 32, 18)); C.append(age(im))
def scene(k): # framed prints: hills, a tower, a mill, in brown ink
    im, d = sheet((206, 190, 158)); im = im.filter(ImageFilter.GaussianBlur(1)); d = ImageDraw.Draw(im)
    for j in range(4):
        pts = [(0, H)] + [(x, 190 + j * 38 + 26 * math.sin(x / (38 + 9 * j) + k * 2 + j) + 9 * math.sin(x / 11 + j)) for x in range(0, W + 8, 8)] + [(W, H)]; c = 165 - j * 34; d.polygon(pts, fill=(c, int(c * .84), int(c * .64)))
    x = 90 + 60 * (k % 2); d.rectangle((x, 130, x + 30, 262), fill=(92, 74, 54)); d.polygon([(x - 6, 130), (x + 15, 78), (x + 36, 130)], fill=(70, 50, 38))
    for i in range(5): u = 20 + i * 48 + 10 * random.random(); v = 262 + 14 * random.random(); d.rectangle((u, v, u + 34, v + 30), fill=(120, 98, 72)); d.polygon([(u - 4, v), (u + 17, v - 22), (u + 38, v)], fill=(84, 56, 40))
    return age(im.filter(ImageFilter.GaussianBlur(.8)))
C += [scene(0), scene(1)]
im, d = sheet((228, 220, 200)); mid(d, 24, 'ENTLAUFEN', 30, (40, 36, 32)); d.ellipse((74, 130, 182, 226), fill=(70, 58, 48)); d.ellipse((92, 84, 164, 150), fill=(80, 66, 54)); d.polygon([(96, 100), (92, 62), (122, 88)], fill=(80, 66, 54)); d.polygon([(160, 100), (164, 62), (134, 88)], fill=(80, 66, 54)); mid(d, 250, 'Kater „Lohmann“', 21, (40, 36, 32)); mid(d, 284, 'grau, hört auf nichts', 17, (40, 36, 32), True, False); mid(d, 326, 'Bitte in der Bäckerei melden', 15, (40, 36, 32)); C.append(age(im))
im, d = sheet((196, 200, 180)); mid(d, 24, 'GASTHAUS', 24, (34, 52, 38)); mid(d, 56, 'ZUM KRUG', 32, (34, 52, 38)); d.rectangle((92, 130, 158, 236), fill=(150, 104, 56)); d.rectangle((92, 120, 158, 140), fill=(240, 236, 222)); d.arc((146, 150, 192, 212), -90, 90, fill=(150, 104, 56), width=10); mid(d, 262, 'Heute: Linsen mit', 19, (34, 52, 38)); mid(d, 288, 'Spätzle', 19, (34, 52, 38)); mid(d, 330, 'Küche bis 21 Uhr', 17, (34, 52, 38), True, False); C.append(age(im))
for i, c in enumerate(C): S.paste(c, ((i % 4) * W, (i // 4) * H))
S.save(out, quality=86); print(os.path.getsize(out) // 1024, 'KB')
