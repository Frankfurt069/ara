# venv/bin/python -I tools/maps/hallenbad/bag.py <picture of the Poly Haven bag 1024> <out.png>   Own German print on the cement bag, muted red. Put it back with bag.mjs.
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F = '/usr/share/fonts/opentype/inter/InterDisplay-%s.otf'; im = Image.open(sys.argv[1]).convert('RGB'); rng = np.random.default_rng(3)
a = np.asarray(im).astype(float); red = np.clip((a[..., 0] - a[..., 1] - 70) / 60, 0, 1)[..., None]; lum = a.mean(2, keepdims=True) / 130; a = a * (1 - red) + np.array([126, 52, 42]) * lum * red; im = Image.fromarray(a.clip(0, 255).astype('uint8'))
def blank(x0, y0, x1, y1, src):  # lay clean paper or clean red over the old print, soft at the rim
    s = im.crop(src); w, h = x1 - x0, y1 - y0; t = Image.new('RGB', (w, h)); sw, sh = s.size
    for j in range(0, h, sh):
        for i in range(0, w, sw):
            p = s; 
            if (i // sw) % 2: p = p.transpose(Image.FLIP_LEFT_RIGHT)
            if (j // sh) % 2: p = p.transpose(Image.FLIP_TOP_BOTTOM)
            t.paste(p, (i, j))
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rectangle([5, 5, w - 6, h - 6], fill=255); im.paste(t, (x0, y0), m.filter(ImageFilter.GaussianBlur(3)))
paper = (266, 640, 328, 960)
blank(82, 200, 604, 512, paper); blank(76, 612, 264, 962, paper); blank(326, 612, 590, 962, paper); blank(704, 446, 784, 948, paper); blank(826, 424, 912, 926, paper)
blank(66, 52, 380, 118, (380, 40, 440, 118)); blank(600, 40, 914, 104, (916, 40, 946, 104))
def text(w, h, lines, box, turn, ink):  # lines: [x, y, size, weight, text]; worn print
    m = Image.new('L', (w * 2, h * 2), 0); d = ImageDraw.Draw(m)
    for x, y, s, f, t in lines:
        if f == 'line': d.rectangle([x * 2, y * 2, (x + s) * 2, y * 2 + 3], fill=255)
        else: d.text((x * 2, y * 2), t, font=ImageFont.truetype(F % f, s * 2), fill=255)
    m = m.resize((w, h), Image.LANCZOS).rotate(turn, expand=True); n = Image.fromarray((rng.random((m.height // 5 + 1, m.width // 5 + 1)) * 255).astype('uint8')).resize(m.size, Image.BICUBIC); k = np.asarray(n) / 255
    im.paste(Image.new('RGB', m.size, ink), box, Image.fromarray((np.asarray(m) * np.clip(.62 + k * .5, 0, .95)).astype('uint8')))
RED, INK, SAND = (130, 48, 38), (52, 50, 48), (190, 156, 112)
text(340, 250, [[0, 0, 84, 'Black', 'ZEMENT'], [4, 96, 22, 'SemiBold', 'Portlandzement CEM I 42,5 R'], [4, 134, 330, 'line', ''], [4, 146, 62, 'Bold', '50 kg'], [4, 220, 15, 'Medium', 'Trocken lagern. Handschuhe und Brille tragen.']], (330, 616), -90, RED)
text(300, 420, [[0, 0, 74, 'Black', 'ZEMENT'], [2, 84, 17, 'SemiBold', 'CEM I 42,5 R   50 kg'], [2, 114, 290, 'line', ''], *[[2, 124 + i * 22, 14, 'Medium', t] for i, t in enumerate(['Für Mörtel, Estrich und Beton.', 'Mit sauberem Wasser anmachen.', 'Nicht unter 5 Grad verarbeiten.', 'Verursacht Verätzungen an nasser Haut.', 'Augen sofort mit Wasser spülen.'])], [2, 244, 290, 'line', ''], [2, 254, 14, 'Medium', 'Innerhalb von drei Monaten verbrauchen.'], [2, 278, 14, 'Medium', 'Höchstens zehn Säcke stapeln.']], (92, 208), 90, INK)
text(480, 70, [[0, 0, 56, 'Black', 'ZEMENT'], [250, 6, 24, 'Bold', '50 kg'], [250, 36, 16, 'Medium', 'CEM I 42,5 R']], (708, 455), -90, INK); text(480, 70, [[0, 0, 56, 'Black', 'ZEMENT'], [250, 6, 24, 'Bold', '50 kg'], [250, 36, 16, 'Medium', 'CEM I 42,5 R']], (840, 436), 90, INK)
for x, y in [(76, 50), (608, 38)]: text(300, 66, [[0, 0, 54, 'Black', 'ZEMENT']], (x, y), 180, SAND)
im.save(sys.argv[2])
