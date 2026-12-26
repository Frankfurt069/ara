"""All lettering of the Hallenbad in one picture. Own words and layout, font Inter Display (OFL). signs.py <work folder> -> <work folder>/signs.png (4096 wide, then signs.mjs makes signs.2k.ktx2 of it),
public/maps/hallenbad/signs.webp (half the size, for phones) and src/map/maps/hallenbad/surface/signs.json
(name: [x, y, w, h, metres wide]). Alpha: chips of the plates are left as rust, the picture itself is opaque except the cells named in CLEAR."""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
F = '/usr/share/fonts/opentype/inter/InterDisplay-%s.otf'; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'); rng = np.random.default_rng(7); K = 2; N = 2048 * K
sheet = Image.new('RGBA', (N, N), (255, 255, 255, 0)); cells = {}; done = []; X = [0, 0, 0]
TEAL, CREAM, DARK, RED, YEL = (22, 96, 96), (226, 224, 211), (30, 36, 38), (150, 38, 30), (222, 170, 40)
class Draw:  # all numbers below are in small pixels, the picture is K times as fine
    def __init__(self, im): self.d = ImageDraw.Draw(im)
    def __getattr__(self, name):
        def call(xy, *a, **o):
            if 'width' in o: o['width'] *= K
            return getattr(self.d, name)([tuple(v * K for v in p) if isinstance(p, (tuple, list)) else p * K for p in xy], *a, **o)
        return call
    def textlength(self, s, f): return self.d.textlength(s, font=f) / K
    def text(self, xy, s, **o): self.d.text((xy[0] * K, xy[1] * K), s, **o)
def new(mode, size, *a): return Image.new(mode, (size[0] * K, size[1] * K), *a)
def font(size, w='SemiBold'): return ImageFont.truetype(F % w, size * K)
def noise(w, h, c): return np.asarray(Image.fromarray((rng.random((h // c + 3, w // c + 3)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
def text(d, xy, s, size, fill, w='SemiBold', anchor='lm', wide=None):
    while wide and d.textlength(s, font(size, w)) > wide: size -= 2
    d.text(xy, s, font=font(size, w), fill=fill, anchor=anchor)
def put(name, im, metres, wear=1., clear=False):
    w, h = im.size
    a = np.asarray(im.convert('RGBA'), np.float32).copy(); n = noise(w, h, 5 * K) * .32 + noise(w, h, 23 * K) * .53 + noise(w, h, 3) * .15; yy, xx = np.mgrid[0:h, 0:w]; edge = np.minimum(np.minimum(xx, w - xx), np.minimum(yy, h - yy)) / (40. * K)
    dirt = noise(w, h, 60 * K) * .5 + noise(w, h, 9 * K) * .3 + np.repeat(noise(w, 3, 7 * K)[:1], h, 0) * .35; a[..., :3] *= (1 - wear * .42 * np.clip(dirt * 1.5 - .55, 0, 1))[..., None] * np.array([1, .97, .9])
    if clear: a[..., 3] *= np.clip((n - .28 * min(1, wear * 1.6 + .15)) / .1, .1, 1)
    else:
        k = np.clip((n + (1 - np.clip(edge, 0, 1)) * .33 * wear - .87) / .04, 0, 1)[..., None]; halo = np.clip((n + (1 - np.clip(edge, 0, 1)) * .33 * wear - .77) / .12, 0, 1)[..., None]
        rust = np.array([74, 42, 25]) * (.6 + .8 * noise(w, h, 3)[..., None]); a[..., :3] = a[..., :3] * (1 - halo * np.array([.15, .3, .42])) * (1 - k) + rust * k
    done.append((name, Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'), metres))
def plate(name, s, w=620, h=128, bg=TEAL, fg=CREAM, metres=1.4, sub=None, arrow=0):
    im = new('RGB', (w, h), bg); d = Draw(im); d.rectangle([7, 7, w - 8, h - 8], outline=fg, width=3); x = 34
    if arrow:
        c, m = (x + 26 if arrow < 0 else w - 60), h // 2; d.line([c - 26, m, c + 26, m], fill=fg, width=10); d.line([c + arrow * 8, m - 22, c + arrow * 28, m, c + arrow * 8, m + 22], fill=fg, width=10, joint='curve')
    left = 34 + (80 if arrow < 0 else 0); room = w - 68 - (80 if arrow else 0)
    text(d, (left, h * (.38 if sub else .5)), s, int(h * (.5 if sub else .6)), fg, wide=room)
    if sub: text(d, (left, h * .76), sub, int(h * .22), fg, 'Medium', wide=room)
    put(name, im, metres)
plate('changing', 'Umkleiden', arrow=1); plate('showers', 'Duschen', arrow=1); plate('hall', 'Schwimmhalle', arrow=-1)
plate('gallery', 'Galerie', arrow=1, sub='Zuschauer bitte Straßenschuhe abtreten'); plate('cash', 'Kasse'); plate('guard', 'Aufsicht', sub='Erste Hilfe')
plate('plant', 'Technik', bg=(58, 62, 62), sub='Zutritt nur für Personal', metres=1.1); plate('exit', 'Notausgang', bg=(20, 104, 62), fg=(236, 240, 232), arrow=1, metres=1.1); plate('nojump', 'Nicht vom Beckenrand springen', 940, 110, bg=CREAM, fg=RED, metres=2.6)
plate('men', 'Herren', 420, 110, metres=.7); plate('women', 'Damen', 420, 110, metres=.7); plate('site', 'Baustelle', bg=YEL, fg=DARK, sub='Betreten verboten. Eltern haften für ihre Kinder.', metres=1.2)
# Big letters on the wall of the hall, no plate
im = new('RGBA', (1500, 190), (18, 84, 86, 0)); Draw(im).text((750, 95), 'STADTBAD', font=font(210, 'Bold'), fill=(18, 84, 86, 255), anchor='mm'); put('name', im, 7.2, .5, True)
for k, s in enumerate(['1', '2', '3', '4']):
    im = new('RGB', (128, 128), CREAM); d = Draw(im); d.ellipse([10, 10, 118, 118], fill=TEAL); text(d, (64, 64), s, 86, CREAM, 'Bold', 'mm'); put(f'n{s}', im, .34)
for k, s in [('d1', '1,05 m'), ('d2', '1,40 m'), ('d3', '1,80 m')]:
    im = new('RGB', (256, 110), CREAM); text(Draw(im), (128, 55), s, 72, DARK, 'Bold', 'mm'); put(k, im, .45)
def warn(name, s, sub, sign):
    im = new('RGB', (420, 280), YEL); d = Draw(im); d.rectangle([8, 8, 411, 271], outline=DARK, width=6); d.polygon([(100, 40), (180, 176), (20, 176)], fill=DARK); d.polygon([(100, 68), (156, 164), (44, 164)], fill=YEL)
    if sign == 'bolt': d.polygon([(108, 84), (84, 128), (100, 128), (92, 160), (118, 114), (102, 114)], fill=DARK)
    else: text(d, (100, 134), '!', 62, DARK, 'Black', 'mm')
    text(d, (196, 90), s, 64, DARK, 'Bold', wide=200); text(d, (196, 146), sub[0], 32, DARK, 'SemiBold', wide=200); text(d, (24, 226), sub[1], 30, DARK, 'Medium', wide=374); put(name, im, .55)
warn('chlorine', 'Chlor', ['Giftig, ätzend', 'Raum nur mit Atemschutz betreten'], '!'); warn('volt', '400 V', ['Lebensgefahr', 'Nur Elektrofachkräfte'], 'bolt')
def board(name, title, rows, w, h, metres, bg=CREAM, fg=DARK):
    im = new('RGB', (w, h), bg); d = Draw(im); d.rectangle([0, 0, w, int(h * .13)], fill=TEAL); text(d, (30, h * .066), title, int(h * .075), CREAM, 'Bold', wide=w - 60); y = h * .13 + 34; step = (h * .87 - 60) / len(rows)
    for r in rows:
        text(d, (30, y + step * .3), r[0], min(int(step * .62), 34), fg, 'Medium', wide=(w - 60) * (.7 if len(r) > 1 else 1))
        if len(r) > 1: text(d, (w - 30, y + step * .3), r[1], min(int(step * .62), 34), fg, 'SemiBold', 'rm')
        y += step
    put(name, im, metres)
board('prices', 'Eintritt', [['Erwachsene', '3,50 €'], ['Kinder bis 14 Jahre', '1,80 €'], ['Zehnerkarte', '30,00 €'], ['Familien', '8,00 €'], ['Zuschauer Galerie', 'frei'], ['Kassenschluss 19 Uhr', '']], 520, 560, .9)
board('rules', 'Badeordnung', [['1. Vor dem Baden gründlich duschen.'], ['2. Straßenschuhe nur bis zur Kasse.'], ['3. Am Beckenrand nicht laufen.'], ['4. Nicht vom Beckenrand springen.'], ['5. Kein Glas in der Schwimmhalle.'], ['6. Ball spielen nur mit Erlaubnis.'], ['7. Den Anweisungen der Aufsicht'], ['    ist Folge zu leisten.']], 560, 680, .95)
board('closed', 'Geschlossen', [['Wegen Bauarbeiten bleibt das Bad'], ['bis auf Weiteres geschlossen.'], [''], ['Jahreskarten behalten ihre Gültigkeit.'], ['Ihre Stadtwerke']], 460, 420, .42)
# Score board: four lanes with dead digits, and the clock
im = new('RGB', (1040, 352), (24, 27, 28)); d = Draw(im); text(d, (30, 38), 'BAHN', 34, CREAM); text(d, (300, 38), 'ZEIT', 34, CREAM); text(d, (890, 38), 'PLATZ', 34, CREAM)
for i in range(4):
    y = 104 + i * 66; d.rectangle([22, y - 28, 1018, y + 28], fill=(14, 16, 17)); text(d, (52, y), str(i + 1), 46, CREAM, 'Bold')
    for x in [250, 300, 380, 430, 510, 560, 920]:
        for seg in [(4, -22, 32, -18), (4, -2, 32, 2), (4, 18, 32, 22), (0, -20, 4, -1), (0, 1, 4, 20), (32, -20, 36, -1), (32, 1, 36, 20)]: d.rectangle([x + seg[0], y + seg[1], x + seg[2], y + seg[3]], fill=(52, 34, 30))
put('score', im, 4.2, .8)
im = new('RGB', (512, 512), (231, 230, 220)); d = Draw(im)
for i in range(60):
    a = i * np.pi / 30; r0 = 190 if i % 5 == 0 else 216; d.line([256 + r0 * np.sin(a), 256 - r0 * np.cos(a), 256 + 238 * np.sin(a), 256 - 238 * np.cos(a)], fill=DARK, width=14 if i % 5 == 0 else 5)
put('clock', im, 1.4, .35)
im = new('RGB', (420, 594), (30, 78, 104)); d = Draw(im)
for i in range(9): d.line([(x, 330 + i * 24 + 9 * np.sin(x / 34 + i)) for x in range(0, 421, 6)], fill=(70 + i * 12, 140 + i * 8, 158 + i * 6), width=9)
text(d, (30, 60), 'Schwimmverein', 48, CREAM, 'Bold', wide=360); text(d, (30, 112), 'sucht Nachwuchs', 34, CREAM, 'Medium'); text(d, (30, 176), 'Dienstag 16 Uhr', 38, YEL, 'SemiBold'); text(d, (30, 226), 'Bahn 1 und 2', 34, CREAM, 'Medium'); put('poster', im, .6, 1.3)
im = new('RGB', (300, 300), (24, 96, 60)); d = Draw(im); d.rectangle([130, 60, 170, 240], fill=CREAM); d.rectangle([60, 130, 240, 170], fill=CREAM); put('firstaid', im, .3)
# Print on cartons, sacks, tanks and foil: only ink, no plate
def ink(name, w, h, metres, draw, wear=.35):
    im = new('RGBA', (w, h), (255, 255, 255, 0)); draw(Draw(im)); put(name, im, metres, wear, True)
def up(d, x, y, s, c):  # this way up
    for k in (0, 1): d.polygon([(x + k * s * .62, y - s * .5), (x + s * .24 + k * s * .62, y - s * .12), (x - s * .24 + k * s * .62, y - s * .12)], fill=c); d.rectangle([x + k * s * .62 - s * .08, y - s * .14, x + k * s * .62 + s * .08, y + s * .38], fill=c)
    d.rectangle([x - s * .3, y + s * .46, x + s * .92, y + s * .53], fill=c)
def cup(d, x, y, s, c): d.polygon([(x - s * .3, y - s * .5), (x + s * .3, y - s * .5), (x + s * .16, y - s * .02), (x - s * .16, y - s * .02)], fill=c); d.rectangle([x - s * .04, y - s * .05, x + s * .04, y + s * .4], fill=c); d.rectangle([x - s * .22, y + s * .4, x + s * .22, y + s * .5], fill=c)
BROWN = (48, 30, 20, 255); BLUE = (24, 62, 118, 255)
def tilebox(size, glaze):
    def f(d): text(d, (6, 34), 'WANDFLIESE', 44, BROWN, 'Black', wide=250); text(d, (6, 76), size, 30, BROWN, 'Bold'); text(d, (6, 110), glaze, 22, BROWN, 'Medium'); up(d, 300, 60, 78, BROWN); cup(d, 402, 60, 78, BROWN)
    return f
ink('tilebox', 440, 130, .235, tilebox('150 × 150 × 6 mm', 'weiß glänzend · 44 Stück')); ink('tilebox2', 440, 130, .235, tilebox('150 × 150 × 6 mm', 'petrol glänzend · 44 Stück'))
def sack(d): text(d, (200, 50), 'BAUSCHUTT', 64, BLUE, 'Black', 'mm'); d.rectangle([10, 92, 390, 98], fill=BLUE); text(d, (200, 134), 'max. 1000 kg', 46, BLUE, 'Bold', 'mm'); text(d, (200, 182), 'Nur an allen vier Schlaufen heben', 22, BLUE, 'SemiBold', 'mm')
ink('bagprint', 400, 205, .6, sack, .4)
def foam(d): text(d, (0, 34), 'DÄMMPLATTE PUR', 46, BLUE, 'Black'); text(d, (0, 80), '1200 × 600 × 120 mm   WLG 025', 26, BLUE, 'SemiBold'); up(d, 470, 50, 80, BLUE)
ink('foam', 540, 105, .62, foam)
def tank(name, rows, w=300, h=190, metres=.24):
    im = new('RGB', (w, h), (178, 180, 174)); d = Draw(im); d.rectangle([5, 5, w - 6, h - 6], outline=DARK, width=2); d.rectangle([5, 5, w - 6, 42], fill=DARK); text(d, (16, 24), name, 25, CREAM, 'Bold', wide=w - 30)
    for x, y in [(13, h - 14), (w - 14, h - 14)]: d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=(90, 92, 90))
    for i, r in enumerate(rows):
        y = 64 + i * 30; text(d, (16, y), r[0], 19, DARK, 'Medium'); text(d, (w - 18, y), r[1], 19, DARK, 'SemiBold', 'rm'); d.line([14, y + 14, w - 15, y + 14], fill=(110, 112, 108), width=1)
    put('tank' + str(len([c for c in done if c[0].startswith('tank')]) + 1), im, metres, .8)
tank('SANDFILTER', [['Inhalt', '3 400 l'], ['Betriebsdruck', '2,5 bar'], ['Prüfdruck', '3,8 bar'], ['Baujahr', '1974']]); tank('WÄRMETAUSCHER', [['Leistung', '290 kW'], ['Vorlauf', '90 °C'], ['Becken', '27 °C'], ['Baujahr', '1974']])
def flow(name, s, bg, arrow):
    im = new('RGB', (260, 60), bg); d = Draw(im); text(d, (18 if arrow > 0 else 60, 30), s, 30, CREAM, 'Bold', wide=182); x = 222 if arrow > 0 else 32; d.polygon([(x + arrow * 20, 30), (x - arrow * 12, 12), (x - arrow * 12, 48)], fill=CREAM); put(name, im, .26, .8)
flow('flow1', 'Rohwasser', (24, 96, 60), 1); flow('flow2', 'Reinwasser', (24, 96, 60), -1); flow('flow3', 'Heizung', (150, 38, 30), 1)
for name, im, metres in sorted(done, key=lambda c: -c[1].size[1]):
    im = im.resize([round(v * .82) for v in im.size], Image.LANCZOS)
    w, h = im.size
    if X[0] + w > N: X = [0, X[1] + X[2] + 8, 0]
    assert X[1] + h <= N, name; sheet.paste(im, (X[0], X[1])); cells[name] = [X[0], X[1], w, h, metres]; X[0] += w + 8; X[2] = max(X[2], h)
sheet = sheet.crop((0, 0, N, int(np.ceil((X[1] + X[2]) / 256) * 256)))
bg = sheet.convert('RGB').filter(ImageFilter.GaussianBlur(4 * K)); out = np.asarray(sheet).copy(); m = out[..., 3] == 0; out[m, :3] = np.asarray(bg)[m]; sheet = Image.fromarray(out)
sheet.save(f'{sys.argv[1]}/signs.png'); sheet.resize((sheet.size[0] // 2, sheet.size[1] // 2), Image.LANCZOS).save(f'{ROOT}/public/maps/hallenbad/signs.webp', quality=88, method=6); json.dump({'size': sheet.size, 'cells': cells}, open(f'{ROOT}/src/map/maps/hallenbad/surface/signs.json', 'w')); print(sheet.size)
