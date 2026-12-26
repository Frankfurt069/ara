# python3 -I tools/maps/gerbergasse/foliage.py <out.webp> [preview.jpg]   Paints the two leaf cards of the quarter: left a twig of the linden, right a tuft of ivy. Own work, no source picture.
# 1024 x 512 with alpha. Colours bleed under the alpha, so that small mip levels get no dark rim.
import sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
S = 3; N = 512 * S; R = random.Random(12)

def outline(kind):
    p = []
    if kind == 'linden':  # heart with a drawn-out tip, slightly lopsided, serrated edge. Stalk at (0, 0), tip at (0, 1)
        for i in range(181):
            a = i / 180 * 2 * math.pi - math.pi / 2; t = (a + math.pi / 2) / (2 * math.pi)
            y = t * 2 if t < .5 else 2 - t * 2; side = 1 if t < .5 else -1
            w = .47 * math.pow(math.sin(math.pi * min(1, (y + .035) / 1.035) ** .56), .82) * (1 - .12 * y) * (1.05 if side > 0 else .95)
            w += .012 * ((i % 6) / 5 - .5) * (1 if .05 < y < .95 else 0); p.append((side * w, y * 1.04 - .1 * math.exp(-(w - .22) ** 2 / .02) * math.exp(-y * 9)))
    else:  # five lobes
        for a, r in [(-90, .06), (-62, .34), (-40, .42), (-22, .50), (-8, .40), (8, .36), (22, .52), (36, .66), (50, .50), (62, .46), (76, .74), (90, 1.0)]: p.append((r * math.cos(math.radians(a)) * .92, .18 + r * math.sin(math.radians(a)) * .82))
        p = p + [(-x, y) for x, y in reversed(p[1:-1])]
        q = []  # soft corners
        for i in range(len(p)):
            a, b, c = np.array(p[i - 1]), np.array(p[i]), np.array(p[(i + 1) % len(p)])
            for t in np.linspace(0, 1, 7)[:-1]: q.append(tuple((1 - t) ** 2 * (a + b) / 2 + 2 * t * (1 - t) * b + t * t * (b + c) / 2))
        p = q
    return p

def leaf(kind, size, base, seed):
    r = random.Random(seed); n = int(size * 2.4); im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); T = lambda x, y: (n / 2 + x * size, n / 2 - y * size + size * .1)
    d.polygon([T(*q) for q in outline(kind)], fill=255); mask = np.asarray(im, float) / 255
    v = Image.new('L', (n, n)); dv = ImageDraw.Draw(v); wide = max(2, int(size * .022))
    if kind == 'linden':
        dv.line([T(0, -.04), T(.01, .55), T(0, 1)], fill=255, width=wide)
        for k in range(7):
            y = .04 + k * .125; l = .5 * (1 - k * .1)
            for s in (-1, 1): dv.line([T(0, y), T(s * l * .55, y + .17 * (1 + k * .06)), T(s * l, y + .42 * (.8 + k * .05))], fill=int(210 - k * 12), width=max(1, int(wide * .6)))
    else:
        for a, l in [(90, .95), (32, .62), (148, .62), (-28, .42), (208, .42)]:
            dv.line([T(0, .06), T(math.cos(math.radians(a)) * l * .85, .16 + math.sin(math.radians(a)) * l * .8)], fill=255, width=wide)
            for k in (.35, .6): 
                for s in (-1, 1): x, y = math.cos(math.radians(a)) * l * k * .85, .1 + math.sin(math.radians(a)) * l * k * .8; b = math.radians(a + s * 42); dv.line([T(x, y), T(x + math.cos(b) * .16, y + math.sin(b) * .16)], fill=130, width=max(1, wide // 2))
    vein = np.asarray(v.filter(ImageFilter.GaussianBlur(S * .55)), float) / 255; soft = np.asarray(v.filter(ImageFilter.GaussianBlur(size * .035)), float) / 255
    yy, xx = np.mgrid[0:n, 0:n] / n; half = np.where(xx < .5, .9, 1.1)  # the two halves of a leaf never face the light alike
    noise = np.asarray(Image.fromarray((np.random.RandomState(seed).rand(9, 9) * 255).astype('uint8')).resize((n, n), Image.BICUBIC), float) / 255
    rim = np.asarray(im.filter(ImageFilter.GaussianBlur(size * .05)), float) / 255
    c = np.array(base)[None, None] * (half * (.82 + .3 * noise) * (1.12 - .5 * soft) * (.75 + .3 * rim))[..., None]
    vc = np.array([.46, .5, .27] if kind == 'linden' else [.5, .54, .38]); c = c * (1 - .6 * vein[..., None]) + vc * .6 * vein[..., None]
    if r.random() < .4: spot = np.clip((noise - .72) * 6, 0, 1)[..., None]; c = c * (1 - .5 * spot) + np.array([.42, .34, .1]) * .5 * spot
    return Image.fromarray(np.dstack([np.clip(c, 0, 1) * 255, mask * 255]).astype('uint8'), 'RGBA')

def stamp(sheet, kind, x, y, size, turn, shade, seed):
    r = random.Random(seed); g = r.uniform(.85, 1.15); w = r.random(); base = ([(.25 + .07 * w) * g, (.31 + .02 * w) * g, .125 - .02 * w] if kind == 'linden' else [.12 * g, .185 * g, .085]); base = [min(1, b * shade) for b in base]
    im = leaf(kind, size, base, seed); w, h = im.size; k = r.uniform(.68, 1); im = im.resize((int(w * k), h), Image.LANCZOS).rotate(turn, Image.BICUBIC, expand=True)
    a = im.split()[3]; sh = Image.new('RGBA', im.size, (8, 14, 4, 0)); sh.putalpha(a.filter(ImageFilter.GaussianBlur(size * .05)).point(lambda v: int(v * .5))); at = (int(x - im.width / 2), int(y - im.height / 2))
    ins = Image.new('RGBA', sheet.size); ins.paste(sh, (at[0] + int(size * .04), at[1] + int(size * .07))); below = sheet.split()[3]; dark = Image.composite(ins, Image.new('RGBA', sheet.size), below.point(lambda v: 255 if v > 128 else 0)); sheet.alpha_composite(dark)
    top = Image.new('RGBA', sheet.size); top.paste(im, at); sheet.alpha_composite(top)

def card(kind):
    sheet = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(sheet)
    if kind == 'linden':
        twigs = [((.5, .99), (.49, .08))] + [((.5, .9 - i * .13 - (s > 0) * .05), (.5 + s * (.4 - i * .05), .7 - i * .13 - (s > 0) * .05)) for i in range(6) for s in (-1, 1)]
        for (a, b), (c, e) in twigs: d.line([(a * N, b * N), (c * N, e * N)], fill=(70, 54, 34, 255), width=int(S * 2.4))
        spots = [(a + (c - a) * t, b + (e - b) * t) for (a, b), (c, e) in twigs for t in (.35, .62, .86, 1.0)]
        for ring, count in ((0, 88), (1, 84), (2, 44)):
            for i in range(count): (x, y) = R.choice(spots); x += R.uniform(-.045, .045); y += R.uniform(-.045, .045); x = min(.93, max(.07, x)); y = min(.92, max(.07, y)); stamp(sheet, kind, x * N, y * N, N * R.uniform(.06, .092), math.degrees(math.atan2(.55 - y, x - .5)) - 90 + R.uniform(-45, 45) if ring else R.uniform(0, 360), (.5, .78, 1.05)[ring] * R.uniform(.9, 1.1), R.randrange(1 << 30))
    else:
        for i in range(5): x = .2 + i * .15; d.line([(x * N, .98 * N), ((x + R.uniform(-.1, .1)) * N, .5 * N), ((x + R.uniform(-.15, .15)) * N, .06 * N)], fill=(62, 48, 32, 255), width=int(S * 2.6))
        for ring, count in ((0, 44), (1, 46), (2, 26)):
            for i in range(count):
                a, r = R.uniform(0, 6.283), math.sqrt(R.random()) * .385; stamp(sheet, kind, (.5 + math.cos(a) * r) * N, (.5 + math.sin(a) * r) * N, N * R.uniform(.075, .115), 180 + R.uniform(-55, 55), (.5, .82, 1.15)[ring] * R.uniform(.85, 1.15), R.randrange(1 << 30))
    return sheet.resize((512, 512), Image.LANCZOS)

out = Image.new('RGBA', (1024, 512)); out.paste(card('linden'), (0, 0)); out.paste(card('ivy'), (512, 0))
a = np.asarray(out, float); al = a[..., 3:] / 255; fill = a[..., :3].copy(); done = al > .5; pre = Image.fromarray(np.where(done, a[..., :3], 0).astype('uint8')); hard = Image.fromarray((done[..., 0] * 255).astype('uint8'))
for r in (2, 6, 20, 60):
    w = np.asarray(hard.filter(ImageFilter.GaussianBlur(r)), float)[..., None]; f = np.asarray(pre.filter(ImageFilter.GaussianBlur(r)), float) * 255 / np.maximum(w, 1); new = ~done & (w > 12); fill = np.where(new, f, fill); done = done | new
fill = np.where(done, fill, fill[done[..., 0]].mean(0))
img = Image.fromarray(np.dstack([np.clip(fill, 0, 255), a[..., 3]]).astype('uint8'), 'RGBA'); img.save(sys.argv[1], quality=86, exact=True, method=6)
if len(sys.argv) > 2: bg = Image.new('RGBA', img.size, (190, 200, 215, 255)); bg.alpha_composite(img); bg.convert('RGB').save(sys.argv[2])
