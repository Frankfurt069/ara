"""python3 -I papers.py <outDir>: draws the papers of the Kontor (forms, plans, notices, photo, labels, rug) into one 2048 picture and writes papers.json with the places.
Everything is made up: no real company, person, address or document."""
import sys, json, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import numpy as np
out = sys.argv[1]; S = 2048; random.seed(4); rng = np.random.default_rng(4)
F = '/usr/share/fonts/'
import subprocess
def find(name, style): return subprocess.run(['fc-match', '-f', '%{file}', f'{name}:style={style}'], capture_output=True, text=True).stdout
SANS, BOLD, MONO, SERIF, SERIFB, HAND = find('Liberation Sans', 'Regular'), find('Liberation Sans', 'Bold'), find('Liberation Mono', 'Regular'), find('Caladea', 'Regular'), find('Caladea', 'Bold'), find('Caladea', 'Italic')
font = lambda f, s: ImageFont.truetype(f, s)
INK, BLUE, RED, GREY = (38, 36, 34), (44, 58, 110), (150, 40, 30), (120, 116, 106)
atlas = Image.new('RGB', (S, S), (200, 194, 178)); cells = {}
def aged(im, base=1.0, stain=0.5, fold=True):
    w, h = im.size; a = np.asarray(im).astype(np.float32) / 255
    def noise(n):
        q = Image.fromarray((rng.random((max(2, h // n), max(2, w // n))) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); return np.asarray(q).astype(np.float32)[..., None] / 255
    broad, fine = noise(90), noise(3); y, x = np.mgrid[0:h, 0:w]; edge = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y))[..., None].astype(np.float32)
    dirt = np.clip((broad - 0.45) * 1.6, 0, 1) * stain + np.exp(-edge / (0.05 * min(w, h))) * 0.35 * stain
    a = a * (1 - dirt * np.array([0.10, 0.17, 0.33])) * (0.96 + fine * 0.06) * base
    if fold:
        for t in ([h // 3, 2 * h // 3] if h > w else [w // 2]):
            d = np.abs((y if h > w else x) - t)[..., None]; a *= 1 - 0.10 * np.exp(-d / 1.2); a += 0.03 * np.exp(-np.abs((y if h > w else x) - t - 3)[..., None] / 1.5)
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
def place(name, im, x, y, **k):
    if im.size == (300, 424): im = im.resize((276, 390), Image.LANCZOS)
    if im.size == (1000, 700): im = im.resize((860, 602), Image.LANCZOS)
    atlas.paste(aged(im, **k), (x, y)); cells[name] = [x, y, im.size[0], im.size[1]]
def sheet(w, h, col=(240, 234, 217)): im = Image.new('RGB', (w, h), col); return im, ImageDraw.Draw(im)
def scrawl(d, x, y, w, col=BLUE, size=8):
    p = []; px = x
    while px < x + w: p.append((px, y + random.uniform(-1, 1) * size * (0.9 if random.random() < 0.3 else 0.45))); px += random.uniform(2, 4.5)
    d.line(p, fill=col, width=1, joint='curve')
def typed(d, x, y, w, lines, size=10, gap=15, col=INK):
    f = font(MONO, size); words = 'Salz Menge Schicht Probe Kessel Pfanne Lieferung Woche Bericht Lager Verladung Sole Feuchte Korn Waage Dampf Tonnen Kai Anlage Reparatur Meldung geprüft erhalten laut Liste vom Werk Halle Pumpe'.split()
    for i in range(lines):
        t = ''; 
        while f.getlength(t) < w * (0.55 if i == lines - 1 else 0.93): t += random.choice(words) + ' '
        while f.getlength(t) > w: t = t[:-1]
        d.text((x, y + i * gap), t, font=f, fill=col)
W, H = 300, 424
def head(d, title, sub='SALZWERK  Kontor'):
    d.text((22, 20), sub, font=font(SERIFB, 12), fill=INK); d.line((22, 38, W - 22, 38), fill=INK, width=1); d.text((22, 46), title, font=font(BOLD, 19), fill=INK)
def table(d, x, y, w, rows, cols, rh=17, fill=True, heads=()):
    xs = [x] + [x + int(w * c) for c in cols] + [x + w]
    for i in range(rows + 1): d.line((x, y + i * rh, x + w, y + i * rh), fill=GREY, width=1)
    for q in xs: d.line((q, y, q, y + rows * rh), fill=GREY, width=1)
    for i, t in enumerate(heads): d.text((xs[i] + 3, y + 3), t, font=font(BOLD, 9), fill=INK)
    if fill:
        for i in range(1, rows):
            for j in range(len(xs) - 1):
                if random.random() < 0.82: d.text((xs[j] + 4, y + i * rh + 3), str(random.randint(1, 999)) if j else f'{random.randint(1, 28):02d}.{random.randint(1, 12):02d}.', font=font(MONO, 10), fill=BLUE if random.random() < .5 else INK)
def form(title, kind):
    im, d = sheet(W, H, random.choice([(240, 234, 217), (236, 232, 222), (232, 226, 200)])); head(d, title)
    if kind == 'table': table(d, 22, 82, W - 44, 15, [.25, .5, .75], heads=('Tag', 'Soll', 'Ist', 'Summe')); scrawl(d, 40, 372, 90, size=12); d.line((22, 384, 150, 384), fill=INK); d.text((22, 388), 'Unterschrift', font=font(SANS, 9), fill=INK)
    elif kind == 'letter': typed(d, 26, 90, W - 52, 5); typed(d, 26, 180, W - 52, 7); scrawl(d, 30, 330, 100, size=13); d.ellipse((190, 300, 262, 372), outline=RED, width=2); d.text((204, 328), 'ERLEDIGT', font=font(BOLD, 9), fill=RED)
    else:
        for i in range(9): d.text((24, 88 + i * 30), ['Name', 'Nummer', 'Abteilung', 'Schicht', 'Beginn', 'Ende', 'Grund', 'Vermerk', 'Datum'][i], font=font(SANS, 10), fill=INK); d.line((100, 101 + i * 30, W - 24, 101 + i * 30), fill=GREY); (random.random() < .8) and scrawl(d, 106, 95 + i * 30, random.randint(50, 150))
    return im
x = 0
for name, t, k in [('form1', 'Lohnabrechnung', 'table'), ('form2', 'Tagesbericht', 'table'), ('form3', 'Urlaubsschein', 'form'), ('form4', 'Mitteilung', 'letter'), ('form5', 'Lieferschein', 'table'), ('form6', 'Prüfbericht Labor', 'form')]: place(name, form(t, k), x, 0); x += W + 4
# notices, second row
def notice(title, lines, col, big=30, tc=INK, w=W, h=H):
    im, d = sheet(w, h, col); y = 26; f = font(BOLD, big)
    for t in title.split('|'): d.text((w / 2, y), t, font=f, fill=tc, anchor='ma'); y += int(big * 1.12)
    d.line((24, y + 6, w - 24, y + 6), fill=tc, width=3); y += 24
    for t in lines: d.text((26, y), t, font=font(SERIF, 16), fill=INK); y += 23
    return im
y2 = 394; x = 0
place('closing', notice('Der Betrieb|wird eingestellt', ['Letzte Schicht: Freitag.', 'Restlohn am Schalter 1,', 'nur gegen Vorlage der', 'Stempelkarte.', '', 'Spinde bitte räumen.', 'Schlüssel an das Kontor.', '', 'Die Werksleitung'], (243, 236, 214), 31), x, y2); x += W + 4
place('shift', (lambda im: im)(form('Schichtplan', 'table')), x, y2); x += W + 4
place('safety', notice('Augen|schützen!', ['Beim Umgang mit Lauge', 'immer Brille tragen.', '', 'Augendusche: neben dem', 'Abzug im Labor.'], (228, 178, 60), 40), x, y2); x += W + 4
im, d = sheet(W, H, (238, 232, 216)); d.rectangle((0, 0, W, 90), fill=(52, 92, 92)); d.text((W / 2, 45), 'OKTOBER', font=font(BOLD, 38), fill=(238, 232, 216), anchor='mm')
for i in range(35):
    c, r = i % 7, i // 7; cx, cy = 28 + c * 41, 128 + r * 56
    if i < 31: d.text((cx, cy), str(i + 1), font=font(BOLD, 21), fill=RED if c == 6 else INK, anchor='mm')
    if i < 17: d.line((cx - 13, cy - 11, cx + 13, cy + 11), fill=BLUE, width=2)
d.ellipse((28 + 3 * 41 - 20, 128 + 2 * 56 - 20, 28 + 3 * 41 + 20, 128 + 2 * 56 + 20), outline=RED, width=3); place('calendar', im, x, y2, fold=False); x += W + 4
im, d = sheet(W, H, (236, 230, 210)); head(d, 'Körnungen')
for i, (n, r) in enumerate([('0  Staub', 1), ('1  fein', 2), ('2  mittel', 3), ('3  grob', 5), ('4  Hagel', 8)]):
    yy = 86 + i * 66; d.rectangle((22, yy, 130, yy + 56), fill=(70, 66, 60)); d.text((142, yy + 18), n, font=font(BOLD, 16), fill=INK)
    for _ in range(int(900 / r ** 1.6)): px, py = random.uniform(24 + r, 128 - r), random.uniform(yy + 2 + r, yy + 54 - r); g = random.randint(200, 250); d.rectangle((px - r / 2, py - r / 2, px + r / 2, py + r / 2), fill=(g, g, g - 8))
place('grain', im, x, y2); x += W + 4
im, d = sheet(W, H, (222, 208, 168)); head(d, 'Stempelkarten'); table(d, 22, 82, W - 44, 18, [.3, .65]); place('cardlist', im, x, y2)
# plans: site plan as blue print, section of a pan on white
y3 = 788; PW, PH = 1000, 700
im, d = sheet(PW, PH, (44, 74, 118)); L = (206, 220, 232)
for i in range(0, PW, 25): d.line((i, 0, i, PH), fill=(52, 84, 128))
for i in range(0, PH, 25): d.line((0, i, PW, i), fill=(52, 84, 128))
d.rectangle((14, 14, PW - 15, PH - 15), outline=L, width=2)
def house(x0, y0, x1, y1, t):
    d.rectangle((x0, y0, x1, y1), outline=L, width=3)
    for k in range(int(x0) - int(y1 - y0), int(x1), 14):
        a, b = max(k, x0), min(k + (y1 - y0), x1)
        if b > a: d.line((a, y0 + (a - k), b, y0 + (b - k)), fill=(112, 142, 178))
    tw = font(BOLD, 15).getlength(t); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; d.rectangle((cx - tw / 2 - 5, cy - 11, cx + tw / 2 + 5, cy + 11), fill=(44, 74, 118)); d.text((cx, cy), t, font=font(BOLD, 15), fill=L, anchor='mm')
house(70, 80, 330, 290, 'SIEDEHALLE'); house(580, 80, 800, 240, 'KONTOR'); house(70, 480, 215, 610, 'PUMPEN'); d.line((880, 20, 880, 680), fill=L, width=4); d.line((845, 20, 845, 680), fill=L, width=1); d.line((855, 20, 855, 680), fill=L, width=1); d.text((925, 350), 'KAI', font=font(BOLD, 26), fill=L, anchor='mm')
d.line((330, 330, 640, 330), fill=L, width=2); d.line((330, 352, 640, 352), fill=L, width=2); d.text((485, 341), 'Bandbrücke', font=font(SANS, 13), fill=L, anchor='mm')
for cx, cy, r in [(380, 210, 42), (470, 395, 32), (430, 130, 38)]: d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=L, width=2); d.ellipse((cx - r / 2, cy - r / 2, cx + r / 2, cy + r / 2), outline=L)
d.line((60, 440, 830, 440), fill=L, width=1); d.line((60, 660, 580, 660), fill=L, width=1); d.rectangle((620, 520, 830, 670), outline=L, width=2)
for i, t in enumerate(['Lageplan 1:500', 'Blatt 3', 'gez. K.', 'Stand März']): d.line((620, 520 + i * 37, 830, 520 + i * 37), fill=L); d.text((632, 530 + i * 37), t, font=font(SANS, 15), fill=L)
place('siteplan', im, 0, y3, stain=.35)
im, d = sheet(PW, PH, (232, 228, 214)); K = (52, 50, 48); d.rectangle((14, 14, PW - 15, PH - 15), outline=K, width=2)
d.polygon([(120, 260), (860, 260), (820, 380), (160, 380)], outline=K); d.line((120, 266, 860, 266), fill=K); d.rectangle((150, 380, 200, 520), outline=K, width=2); d.rectangle((780, 380, 830, 520), outline=K, width=2); d.line((80, 520, 900, 520), fill=K, width=3)
for i in range(18): d.line((90 + i * 46, 520, 74 + i * 46, 540), fill=K)
for i in range(9): cx = 240 + i * 62; d.ellipse((cx - 16, 400, cx + 16, 432), outline=K, width=2); d.line((cx, 392, cx, 440), fill=RED); d.line((cx - 24, 416, cx + 24, 416), fill=RED)
d.line((490, 60, 490, 260), fill=K, width=3); d.rectangle((440, 60, 540, 110), outline=K, width=2); d.line((300, 240, 680, 240), fill=K, width=5)
def dim(x0, x1, y, t): d.line((x0, y, x1, y), fill=K); [d.line((q - 5, y + 5, q + 5, y - 5), fill=K, width=2) for q in (x0, x1)]; d.text(((x0 + x1) / 2, y - 4), t, font=font(SANS, 14), fill=K, anchor='mb')
dim(120, 860, 590, '8000'); dim(150, 200, 560, '300'); dim(200, 780, 560, '5400'); d.text((40, 36), 'Siedepfanne 2, Schnitt A–A', font=font(BOLD, 24), fill=K); d.rectangle((690, 610, 980, 680), outline=K, width=2); d.text((702, 618), 'Maßstab 1:25', font=font(SANS, 15), fill=K); d.text((702, 646), 'Heizrohre erneuert', font=font(HAND, 18), fill=BLUE); scrawl(d, 560, 330, 140, RED, 14)
place('panplan', im, 864, y3, stain=.45)
# third band: photo, coast map, rug, ledger
y4 = y3 + 606
im = Image.new('L', (520, 360), 178); d = ImageDraw.Draw(im)
for i in range(200): d.line((0, i, 520, i), fill=int(196 - i * .22))
d.rectangle((0, 250, 520, 360), fill=92); d.polygon([(40, 250), (40, 150), (120, 118), (200, 150), (200, 250)], fill=70); d.polygon([(200, 250), (200, 158), (270, 130), (340, 158), (340, 250)], fill=82); d.rectangle((372, 48, 392, 250), fill=60); d.rectangle((368, 44, 396, 56), fill=52); d.rectangle((392, 176, 500, 250), fill=104)
for i in range(6): d.rectangle((54 + i * 24, 176, 66 + i * 24, 212), fill=140); d.rectangle((212 + i * 21, 180, 222 + i * 21, 212), fill=148)
for i in range(5): d.rectangle((402 + i * 19, 190, 412 + i * 19, 206), fill=60)
for i in range(60): r = 6 + i * .6; cx, cy = 384 + i * 2.1, 40 - i * .4 + math.sin(i * .4) * 5; d.ellipse((cx - r, cy - r * .6, cx + r, cy + r * .6), fill=160 + int(i * .3))
for i in range(23): px = 60 + i * 17 + random.randint(-3, 3); hh = random.randint(34, 42); d.rectangle((px, 330 - hh, px + 9, 330), fill=random.randint(24, 58)); d.ellipse((px + 1, 330 - hh - 9, px + 9, 330 - hh), fill=128)
im = im.filter(ImageFilter.GaussianBlur(1.1)); a = np.asarray(im).astype(np.float32) + rng.normal(0, 7, (360, 520)); im = Image.merge('RGB', [Image.fromarray(np.clip(a * k, 0, 255).astype(np.uint8)) for k in (1.02, .94, .78)]); place('photo', im, 0, y4, fold=False, stain=.8)
im, d = sheet(520, 400, (214, 206, 178)); pts = [(0, 210)] + [(i * 26, 205 + math.sin(i * .9) * 34 + random.uniform(-14, 14)) for i in range(1, 20)] + [(520, 190)]; d.polygon(pts + [(520, 0), (0, 0)], fill=(168, 188, 186)); d.line(pts, fill=(70, 84, 90), width=2)
for k in range(1, 5): d.line([(p[0], p[1] - k * 17 - math.sin(p[0] * .03 + k) * 5) for p in pts], fill=(136, 162, 166))
for i in range(26): px, py = random.uniform(10, 510), random.uniform(265, 390); d.ellipse((px - 2, py - 2, px + 2, py + 2), fill=INK); 
for i in range(7): d.line([(random.uniform(0, 520), 400), (random.uniform(0, 520), 320), (random.uniform(0, 520), 250)], fill=(170, 92, 66), width=2)
d.ellipse((262, 216, 282, 236), outline=RED, width=3); d.text((290, 218), 'Werk', font=font(BOLD, 15), fill=RED); d.text((18, 16), 'KÜSTE UND ZUFAHRT', font=font(SERIFB, 20), fill=INK); place('coast', im, 524, y4)
RW, RH = 640, 448; im, d = sheet(RW, RH, (112, 38, 32)); R2, R3, R4 = (38, 40, 62), (188, 160, 112), (150, 72, 48)
for k, c in [(0, R3), (8, R2), (44, R3), (50, (128, 44, 36)), (66, R3), (70, (104, 34, 30))]: d.rectangle((k, k, RW - 1 - k, RH - 1 - k), fill=c)
for i in range(18): 
    for yy in (26, RH - 26): cx = 34 + i * 33.6; d.polygon([(cx - 12, yy), (cx, yy - 11), (cx + 12, yy), (cx, yy + 11)], fill=R4, outline=R3)
for i in range(11):
    for xx in (26, RW - 26): cy = 42 + i * 36.4; d.polygon([(xx - 11, cy), (xx, cy - 12), (xx + 11, cy), (xx, cy + 12)], fill=R4, outline=R3)
for r, c in [(150, R3), (142, R2), (104, R3), (98, R4), (58, R3), (52, R2), (20, R3)]: d.polygon([(RW / 2 - r * 1.35, RH / 2), (RW / 2, RH / 2 - r), (RW / 2 + r * 1.35, RH / 2), (RW / 2, RH / 2 + r)], fill=c)
for sx in (-1, 1):
    for sy in (-1, 1):
        for j in range(3): cx, cy = RW / 2 + sx * (232 - j * 46), RH / 2 + sy * (138 - (j % 2) * 34); d.regular_polygon((cx, cy, 15), 8, fill=R4, outline=R3); d.regular_polygon((cx, cy, 6), 4, fill=R3)
a = np.asarray(im).astype(np.float32); knot = rng.random((RH // 2, RW // 2, 1)).repeat(2, 0).repeat(2, 1); im = Image.fromarray(np.clip(a * (.78 + knot * .4), 0, 255).astype(np.uint8)); place('rug', im, 1048, y4, fold=False, stain=.9)
im, d = sheet(340, 240, (232, 224, 200)); table(d, 10, 12, 154, 13, [.3, .62], 16); table(d, 176, 12, 154, 13, [.3, .62], 16); place('ledger', im, 1692, y4)
im, d = sheet(340, 200, (74, 72, 66)); place('cork', im, 1692, y4 + 244, fold=False)
# labels: file backs, jars, boxes, time cards, small plates
y5 = y4 + 452; x = 0
def label(name, w, h, draw, col=(236, 230, 212)):
    global x; im, d = sheet(w, h, col); draw(d, w, h); place(name, im, x, y5, fold=False, stain=.6); x += w + 4
for i, (t, y0) in enumerate([('Löhne', '71'), ('Labor', '68'), ('Kai', '74'), ('Rechnungen', '69'), ('Schichten', '73'), ('Zoll', '66')]):
    def back(d, w, h, t=t, y0=y0): d.rectangle((3, 3, w - 4, h - 4), outline=INK); q = Image.new('RGB', (h - 60, w - 12), (236, 230, 212)); e = ImageDraw.Draw(q); e.text((4, (w - 12) / 2), t, font=font(BOLD, 21), fill=INK, anchor='lm'); d._image.paste(q.rotate(90, expand=True), (6, 8)); d.text((w / 2, h - 28), y0, font=font(BOLD, 24), fill=RED if i % 2 else BLUE, anchor='mm')
    label(f'back{i + 1}', 58, 190, back)
for i in range(4):
    def jar(d, w, h, i=i): d.rectangle((3, 3, w - 4, h - 4), outline=RED if i % 2 else BLUE, width=2); d.text((w / 2, 16), 'PROBE', font=font(BOLD, 13), fill=INK, anchor='mm'); d.text((w / 2, 42), f'{random.choice("ABK")} {random.randint(11, 98)}', font=font(HAND, 25), fill=BLUE, anchor='mm'); scrawl(d, 14, 70, w - 30)
    label(f'jar{i + 1}', 104, 86, jar)
for i, t in enumerate(['LOHNLISTEN|1961–1965', 'LABOR|Proben 1970', 'VERLADUNG|Kai, Bahn', 'PERSONAL|A bis K']):
    def box(d, w, h, t=t): a, b = t.split('|'); d.rectangle((3, 3, w - 4, h - 4), outline=INK, width=2); d.text((w / 2, 32), a, font=font(BOLD, 21), fill=INK, anchor='mm'); d.text((w / 2, 66), b, font=font(HAND, 21), fill=BLUE, anchor='mm')
    label(f'box{i + 1}', 170, 96, box)
def card(d, w, h): d.rectangle((0, 0, w, 26), fill=(168, 88, 62)); d.text((w / 2, 13), 'STEMPELKARTE', font=font(BOLD, 9), fill=(236, 230, 212), anchor='mm'); table(d, 6, 34, w - 12, 13, [.4, .7], 11, fill=False); [d.text((12 + (j * 28), 47 + k * 11), f'{random.randint(5, 22)}.{random.randint(10, 59)}', font=font(MONO, 7), fill=BLUE) for j in range(2) for k in range(9)]
label('card', 92, 186, card, (226, 214, 176))
print('used', x, y5 + 190); atlas.save(f'{out}/papers.png'); json.dump({'size': S, 'cells': cells}, open(f'{out}/papers.json', 'w'))
