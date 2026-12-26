"""Painters of the watch, its band, and the sleeve."""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
from texel import *
def make(p_):
    Coat, C, RUB, WEB, TEAL = p_.Coat, p_.C, p_.RUBBER_, p_.WEB, p_.TEAL
    def end(o, P, seed, worn=1.0): o.dirt = fbm(P, 20, 4, seed + 31); o.worn = np.full(len(P), worn); o.grime = np.zeros(len(P)); return o
    def watch(p, st, x, seed, P):
        n = len(st); o = Coat(n); m = x['mat']; fine = fbm(P, .7, 2, seed); steel, dial, lume, blk = (m < .5), (m > .5) & (m < 1.5), (m > 1.5) & (m < 2.5), m > 2.5; r = np.hypot(st[:, 0], st[:, 1]); a = np.degrees(np.arctan2(st[:, 1], st[:, 0])) % 360
        o.c[:] = C(.17, .172, .178); o.r[:] = .34 + .10 * fine; o.m[:] = 1; b = fbm(P, 6, 3, seed + 3); o.r += .12 * (b - .5); k = ss(.62, .82, b + .12 * (fine - .5)) * .5; o.put(k * steel, C(.42, .42, .43), .30)
        o.put(dial, C(.035, .037, .042), .55, 0); d5 = np.abs((a + 15) % 30 - 15) * np.pi / 180 * r; d1 = np.abs((a + 3) % 6 - 3) * np.pi / 180 * r; mark = np.maximum(ss(.85, .65, d5) * ss(10.3, 10.6, r) * ss(14.0, 13.7, r), ss(.16, .08, d1) * ss(14.5, 14.7, r) * ss(15.7, 15.5, r)) * dial
        big = ss(1.0, .8, np.abs(np.abs((a % 90 + 45) % 90 - 45) * np.pi / 180 * r)) * ss(9.4, 9.7, r) * ss(14.0, 13.7, r) * dial; o.put(np.maximum(mark, big), C(.72, .78, .66), .6); o.h += .12 * np.maximum(mark, big); ring = np.exp(-((r - 5.2) / .12) ** 2) * dial; o.put(ring * .8, TEAL * 1.4, .5); o.put(lume, C(.74, .80, .68), .55, 0); o.put(blk, RUB * .8, .6, 0); return end(o, P, seed, .7)
    def bandp(p, st, x, seed, P):
        n = len(st); o = Coat(n); L, v = st[:, 0], st[:, 1]; h, i = weave(L, v, 1.1, 'twill'); fine = fbm(P, 1, 2, seed); o.h += .16 * h; o.c[:] = C(.17, .175, .155) * (.65 + .45 * h + .2 * (i - .5) + .15 * (fine - .5))[:, None]; o.r[:] = .85 - .05 * h; k = ss(9.0, 9.7, np.abs(v)); o.h += .12 * k; o.put(np.exp(-((np.abs(v) - 4.6) / .55) ** 2) * .8, TEAL * .75, .85); return end(o, P, seed)
    def stitchrow(d, a, step=2.8, half=.38): f = (a % step) / step - .5; return np.sqrt(np.clip(1 - (d / .40) ** 2 - np.abs(f / half) ** 2.6, 0, 1))
    def sleeve(p, st, x, seed, P):
        n = len(st); o = Coat(n); u, v = st[:, 0], st[:, 1]; Q = np.column_stack([u, v, np.full(n, seed * 1.0)]).astype('f4'); fine = fbm(Q, 1.0, 2, seed); mott = fbm(Q, 14, 3, seed + 1); w1 = fbm(Q, 60, 3, seed + 2) - .5; n2 = lambda s, sz, ax=(1, 1): fbm(np.column_stack([u * ax[0] + 14 * w1, v * ax[1] + 22 * w1, np.full(n, 3.0)]), sz, 4, s)
        # ripstop cloth: fine plain weave, a thicker double thread every 6 mm
        hw, iw = weave(u, v, .80, 'plain'); rip = np.maximum(np.exp(-((((u + 3) % 6) - 3) / .34) ** 2), np.exp(-((((v + 3) % 6) - 3) / .34) ** 2)); o.h += .075 * hw + .13 * rip
        # pattern of ARA: wet concrete, dry reed, rust and slate, broken along the arm
        base = C(.385, .375, .325); edge = lambda f, t: ss(t - .012, t + .012, f + .035 * (fine - .5)); c = np.tile(base, (n, 1)); a = n2(11, 58, (1, .62)); b = n2(23, 44, (.72, 1.1)); d = n2(37, 30, (1, .6)); e = n2(51, 21, (1.2, .8))
        for m, col in ((edge(a, .53), C(.275, .285, .245)), (edge(b, .585), C(.435, .41, .335)), (edge(d, .625), C(.205, .20, .185)), (edge(e, .71), C(.305, .25, .195))): c += (col - c) * m[:, None]
        o.c[:] = c * (.74 + .24 * hw + .10 * (iw - .5) - .10 * rip + .16 * (mott - .5))[:, None]; o.r[:] = .90 - .04 * hw
        # small creases that the simulation does not reach
        cr = fbm(np.column_stack([u * .55, v * 1.5, np.zeros(n)]), 13, 3, seed + 5); o.h += .55 * np.exp(-((cr - .5) / .10) ** 2) * ss(.45, .7, fbm(Q, 40, 2, seed + 8)) * ss(26, 60, v) + .35 * (fbm(Q, 9, 2, seed + 6) - .5) * ss(8, 25, v)
        def seam(d, a, rows=(-1.6, -7.2), depth=1.0, k=1.0):
            s = np.zeros(n); g = depth * (-.7 * np.exp(-(d / .5) ** 2) + .5 * ss(-9.2, -8.4, d) * ss(.2, -.2, d)); pk = .22 * np.sin(a * 2 * np.pi / 7.4 + 3 * mott) * np.exp(-(d / 11) ** 2)
            for r in rows: s = np.maximum(s, stitchrow(d - r, a)); g = g - .20 * np.exp(-((d - r) / .7) ** 2)
            o.h[:] += k * (g + pk + .32 * s); o.put(k * ss(0, .25, s), C(.30, .29, .24) * (.85 + .3 * fine)[:, None], .8)
        half = np.interp(v, *p['wide'])
        seam(u - half * .56, v); seam(-(u + half * .88), v, rows=(-1.8,), depth=.7)
        cuff = ss(27.5, 26.8, v); o.h += .55 * cuff; seam(v - 27, u, rows=(-1.7, -6.6), depth=.35); seam(-(v - 1.2) - 3, u, rows=(0,), depth=0)
        # elbow patch: second layer with stitched border
        le = float(x['le'][0]); ex, ey = u + half * .5, v - le * 1.09; B = np.array([(-46, -62), (46, -62), (56, -30), (56, 40), (40, 72), (-40, 72), (-56, 40), (-56, -30)]); D = sdpoly(np.stack([(ex + half) % (2 * half) - half, ey], 1), rounded(B, 22)) if p['elbow'] else np.full(n, 9.); inn = ss(.25, -.25, D); an = np.arctan2(ey, ex) * 62; s = np.maximum(stitchrow(D + 2.4, an), stitchrow(D + 7.4, an)); o.h += .6 * inn - .2 * np.exp(-((D + 2.4) / .7) ** 2) * inn - .5 * np.exp(-(D / .5) ** 2) + .32 * s; o.c = o.c * (1 - .22 * inn)[:, None]; o.put(ss(0, .25, s), C(.29, .28, .235), .8)
        o = end(o, P, seed, .6); o.dirt = fbm(Q, 34, 4, seed + 31); return o
    def tab(p, st, x, seed, P):
        n = len(st); o = Coat(n); L, v = st[:, 0], st[:, 1]; e = p['Lmax'][0] - L; hw, iw = weave(L, v, .62, 'plain'); fine = fbm(P, 1, 2, seed); o.h += .075 * hw; o.c[:] = C(.275, .285, .245) * (.76 + .24 * hw + .12 * (iw - .5) + .12 * (fine - .5))[:, None]; o.r[:] = .9; edge = np.minimum(13.5 - np.abs(v), np.minimum(e, L + 40)); s = stitchrow(edge - 2.2, np.where(e < 6, v, L)); o.h += .32 * s - .2 * np.exp(-((edge - 2.2) / .7) ** 2); o.put(ss(0, .25, s), C(.42, .40, .32), .8)
        box = np.maximum(np.abs(e - 24) - 9, np.abs(v) - 9); s = stitchrow(box, np.where(np.abs(e - 24) > 8.6, v, L)); o.h += .32 * s; o.put(ss(0, .25, s), C(.42, .40, .32), .8); return end(o, P, seed)
    return dict(watch=watch, watchband=bandp, crystal=watch, sleeve=sleeve, tab=tab)
