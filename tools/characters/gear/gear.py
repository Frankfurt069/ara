"""Load-bearing gear of the Salzwacht. gear.py <a|b|c> <steps...>   steps: mesh clay uv bake paint glb   (each through run.sh)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from items import *
import skin as SK
OUT = os.path.abspath(HERE + '/../../../public/models/characters'); ID = next((a for a in sys.argv[1:] if a in 'abc' and len(a) == 1), 'a')
RANGER, COYOTE, GREY, BLACK, TAN = (.088, .092, .058), (.175, .120, .066), (.115, .120, .112), (.016, .016, .0155), (.27, .205, .13)
LOOK = {'a': dict(main=RANGER, pouch=(.094, .092, .055), web=(.076, .076, .047), pack=COYOTE, packweb=(.13, .092, .052), belt=RANGER, thread=(.13, .125, .085)),
        'b': dict(main=COYOTE, pouch=(.185, .13, .074), web=(.15, .108, .062), pack=GREY, packweb=(.07, .072, .068), belt=(.03, .03, .028), thread=(.26, .19, .11)),
        'c': dict(main=GREY, pouch=(.10, .104, .094), web=(.075, .078, .072), pack=RANGER, packweb=(.07, .07, .045), belt=GREY, thread=(.17, .175, .16))}[ID]
LOOK = dict(plastic=(.021, .021, .020), mag=(.024, .024, .023), cord=(.05, .05, .036), **LOOK)
if ID == 'b': LOOK['mag'] = (.20, .145, .085)

class Fit:
    """All the surfaces of one body."""
    def __init__(s, B):
        s.B = B; T = B.trunk; hit = lambda x, z, k: (lambda h: h[0].y if h[0] else 0)(T.ray_cast(Vector((x, 500 * k, z)), Vector((0, -k, 0)))); R = 620; X = np.arange(-126, 127, 14); Z = np.arange(1165, 1461, 15); s.neck = B.bone('neck_01')[2]
        def plane(k, clear):                                                                    # smallest tilted, slightly curved plate that clears the body
            need = np.array([max(hit(x, z, k) * k + clear + x * x / (2 * R) for x in X if abs(x) < 126 - max(0, z - 1400) * .7) for z in Z]); best = None
            for b in np.linspace(-.16, .16, 65): a = (need - b * (Z - 1310)).max(); c = a * len(Z) + b * (Z - 1310).sum(); best = min(best or (1e9,), (c, a, b))
            return best[1], best[2]
        s.pf, s.pb = plane(1, 17), plane(-1, 19); print('plates', s.pf, s.pb); q = np.arange(-137, 138, 5)
        def extra(v):
            z = np.clip(v, 1160, 1475); f = s.pf[0] + s.pf[1] * (z - 1310) - q * q / (2 * R); b = -(s.pb[0] + s.pb[1] * (z - 1310) - q * q / (2 * R)); return np.concatenate([np.stack([f - 25, -q], 1), np.stack([b - 25, -q], 1)]) if 1130 < v < 1500 else None
        s.top = Shell(T, 1120, 1475, 21, extra=extra); s.hip = Shell(T, 1000, 1110, 21, smooth=(3, 5)); s.strap = {}
        for k, x in (('l', -97), ('r', 97)):
            a = s.top([[-x, 1441, 15]])[0]; b = s.top([[x, 1445, 15]], True)[0]; s.strap[k] = Strap(T, x, a, b, 27, 26)
        s.leg = {q: Shell(B.leg[q], 40, 400, 21, axis=(B.bone('calf_' + q), B.bone('thigh_' + q)), step=8, smooth=(2, 5)) for q in 'rl'}
        s.waist = s.hip.length(1055); s.chest = s.top.length(1232); print('straps', s.strap['r'].L, 'waist', s.waist, 'chest', s.chest)

def carrier(K, f):
    m, c = K.m, K.c; T = f.top; out = [(-139, 1163), (139, 1163), (139, 1368), (129, 1420), (129, 1462), (65, 1462), (54, 1428), (-54, 1428), (-65, 1462), (-129, 1462), (-129, 1420), (-139, 1368)]; vm = 1310; P = rnd([(u, v - vm) for u, v in out], [16, 16, 30, 14, 5, 5, 16, 16, 5, 5, 14, 30], 4); D = 31
    rim = [(u * .966, (v - vm) * .972) for u, v in out]
    for k, back in (('bagf', False), ('bagb', True)):
        mk = lambda: bevel(prism(P, 'z', 0, D), 9, 3); p = K.soft(k, mk, on(T, 0, vm, 0, back), 'plate', 4.4, lambda q: np.maximum((q[:, 2] < 5) * 1., .7 * np.exp(-((q[:, 2] - D + 5) / 4) ** 2)), .55, .03, 1900, frames=22, bend=1.5, color=c['main'], dens=.8 if back else 1)
        m.sew(p, [(u, v, D) for u, v in rim], 'seam', closed=True, color=c['thread']); m.sew(p, [(-128, 48, D), (128, 48, D)], 'double', color=c['thread'])
    # soft lining towards the body, seen at the rims
    for back in (False, True): K.soft('lining', lambda: bevel(prism(rnd([(u * .95, (v - vm) * .965) for u, v in out], 14, 3), 'z', -9, 4), 4, 2), on(T, 0, vm, 0, back), 'plate', 6, lambda q: (q[:, 2] > 0) * 1., .8, .05, 500, mat='spacer', color=(.03, .03, .026), dens=.45, twin=True)
    for k, sg in (('l', 1), ('r', -1)):                                                          # shoulder straps with pads
        S = f.strap[k]; L = S.L; at = on(S); K.soft('pad', lambda: bevel(prism(rnd([(-31, 26), (31, 26), (33, L * .3), (33, L * .7), (31, L - 26), (-31, L - 26), (-33, L * .7), (-33, L * .3)], 9), 'z', -6, 10), 5.5, 3), at, 'strap', 3.6, lambda q: np.maximum((q[:, 2] < -3) * 1., .85 * (np.abs(np.abs(q[:, 0]) - 31) < 3.5)), 1.0, .05, 900, color=c['main'], twin=False, wear=1.4)
        q = m.pieces[-1]; m.sew(q, [(-25, 32, 10), (-25, L / 2, 10), (-25, L - 32, 10)], 'stitch', color=c['thread']); m.sew(q, [(25, 32, 10), (25, L / 2, 10), (25, L - 32, 10)], 'stitch', color=c['thread'])
        x = np.arange(14, L - 10, 12); K.tape([(-14, 2), (-2, 2)] + [(a, 11.6 + .5 * math.sin(a * .3) + (3 if 60 < a < L - 60 and int(a / 38) % 2 else 0)) for a in x] + [(L, 3), (L + 14, 1)], -12.5, 12.5, at, 'strap', axis='v'); fr = stiff(S, 0, 40, 11.5); K.slider(fr, 'strap!', 25); K.tape([(4, 15), (0, 18), (-16, 17), (-38, 15), (-62, 19), (-66, 17)], -11.5, 11.5, off(at, 0, 40, 0), 'strap', axis='v')
        for y in (-20, 20): K.tape([(-60, 1.4), (-34, 1.2)], -19 + 0, 19, off(on(S), 0, L + 40 if y > 0 else 40, 14 if y > 0 else 10), 'strap', axis='v', th=2) if False else None
    # cummerbund, both sides, three rows of tape
    L = f.chest
    for sg in (1, -1):
        a, b = 116, L / 2 - 112; mid = sg * (a + b) / 2; w = b - a; q = K.soft(f'cumb{sg}', lambda: bevel(prism(rect(0, 0, w, 116, 10), 'z', 0, 9.5), 3.8, 2), on(T, mid, 1232, 0), 'side', 4.6, lambda p: np.maximum((p[:, 2] < 2) * 1., .8 * (np.abs(p[:, 1]) > 53)), .7, .04, 1100, color=c['main']); m.sew(q, [(-w / 2 + 6, 52, 9), (w / 2 - 6, 52, 9)], 'stitch', color=c['thread']); m.sew(q, [(-w / 2 + 6, -52, 9), (w / 2 - 6, -52, 9)], 'stitch', color=c['thread'])
        for y in (-37, 0, 37): K.molle(-w / 2 + 2, w / 2 - 2, y, on(T, mid, 1232, 9.2), 'side', color=c['web'])
def chest(K, f, mags=3, back_panel=False):
    m, c = K.m, K.c; T = f.top; W = 31
    for i in range(mags): K.magpouch((i - (mags - 1) / 2) * 84.5, 1230, W, T, 'plate', i)
    at = on(T, 0, 1386, W); q = K.soft('admin', lambda: bevel(prism(rect(0, 0, 176, 74, 8, 5), 'z', 0, 21), 6, 3), at, 'plate', 3, lambda p: np.maximum((p[:, 2] < 4) * 1., .8 * (np.maximum(np.abs(p[:, 0]) - 88, np.abs(p[:, 1]) - 37) > -5) * (np.abs(p[:, 2] - 13) < 5)), 1.1, .035, 800, color=c['pouch'], wear=1.2)
    m.sew(q, [(-88, -8, 12), (-88, 30, 12), (-80, 37, 12), (80, 37, 12), (88, 30, 12), (88, -8, 12)], 'zip'); K.puller(off(stiff(T, 62, 1386 + 38, W + 12), 0, 0, 1), 'plate'); p = K.tape([(-79, 21.3), (-40, 22.6), (0, 23), (40, 22.6), (79, 21.3)], -26, 26, at, 'plate', mat='loop', color=c['web'], th=2); m.sew(p, [(-76, -23.5, 23), (76, -23.5, 23), (76, 23.5, 23), (-76, 23.5, 23)], 'stitch', closed=True, color=c['thread'])
    fr = stiff(T, 0, 1386, W); n = K.tape([(-27, 25.2), (73, 24.8)], -11, 11, fr, 'plate', mat='cotton', color=(.045, .047, .034), th=2.4); m.mark(marks.text('SALZWACHT', 8.5, .13), (23, 0, 26), (0, 0, 1), (0, 1, 0), kind='print', color=(.42, .39, .30), on=n, reach=4)
    p = m.lay(prism(rect(-52, 0, 38, 38, 5), 'z', 23.6, 26.8), 'cotton', fr, 'plate', color=(.05, .10, .10), wear=1.2, label='patch'); m.mark(marks.crystal(26, .06), (-52, 0, 26.8), (0, 0, 1), (0, 1, 0), kind='print', color=(.55, .56, .52), on=p, reach=3); m.sew(p, [(-52 + x * 17, y * 17, 26.8) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 'stitch', closed=True, color=(.35, .36, .33))
def sides(K, f, left=(), right=()):
    T = f.top; m, c = K.m, K.c
    for sg, what in ((1, left), (-1, right)):
        for kind, u in what:
            at, fr = on(T, sg * u, 1232, 11.5), stiff(T, sg * u, 1232, 11.5)
            if kind == 'util': K.flap(f'util{sg}', 92, 118, 42, at, 'side!')
            if kind == 'can':
                q = K.soft('canp', lambda: bevel(prism(rect(0, 0, 70, 104, 12, 5), 'z', 0, 56), 14, 4), at, 'side!', 3, lambda p: np.maximum((p[:, 2] < 4) * 1., .9 * (p[:, 1] > 44)), 1.5, .05, 650, color=c['pouch'], twin=True); m.sew(q, [(-25, 45, 56), (25, 45, 56)], 'double', color=c['thread']); K.can(off(fr, 0, 24, 30), 'side!', (.16, .19, .185)); K.tape([(22, 57), (48, 60), (84, 60), (106, 46), (110, 30), (106, 12), (70, 1)], -10, 10, off(fr, -15), 'side!', axis='v'); K.molle(-31, 31, -22, off(fr, 0, 0, 56.5), 'side!')
            if kind == 'frag': K.flap('frag', 68, 92, 50, off(at, 0, -8), 'side!', molle=False, tris=650)
            if kind == 'radio':
                q = K.soft('radp', lambda: bevel(prism(rect(0, 0, 76, 128, 9, 4), 'z', 0, 44), 8, 3), at, 'side!', 3, lambda p: np.maximum((p[:, 2] < 4) * 1., .9 * (p[:, 1] > 56)), 1.3, .04, 650, color=c['pouch']); m.sew(q, [(-30, 57, 44), (30, 57, 44)], 'double', color=c['thread']); K.radio(off(fr, 0, 30, 22), 'side!', 190, (0, 14)); K.molle(-33, 33, -20, off(fr, 0, 0, 44.5), 'side!')
def belt(K, f, buckle=True):
    m, c = K.m, K.c; H = f.hip; L = f.waist; q = K.soft('belt', lambda: bevel(prism(rect(0, 0, L - 26, 66, 14, 5), 'z', -2, 8), 3.8, 2), on(H, L / 2, 1055), 'belt', 5.2, lambda p: np.maximum((p[:, 2] < 1) * 1., .85 * (np.abs(p[:, 1]) > 29)), .6, .035, 2100, color=c['belt'], dens=.75); m.sew(q, [(-L / 2 + 20, 28, 8), (L / 2 - 20, 28, 8)], 'stitch', color=c['thread']); m.sew(q, [(-L / 2 + 20, -28, 8), (L / 2 - 20, -28, 8)], 'stitch', color=c['thread'])
    K.molle(-L / 2 + 30, L / 2 - 30, 0, on(H, L / 2, 1055, 8), 'belt', h=44, bump=2.2, color=tuple(x * .75 for x in c['web']), dens=.8); fr = stiff(H, 0, 1055, 10)
    o = bevel(cut(prism(rnd([(-30, -21), (30, -21), (33, 0), (30, 21), (-30, 21), (-33, 0)], 5), 'z', 0, 9), join([box((0, y, 9), (30, 2.2, 3)) for y in (-8, 0, 8)] + [prism(rect(x, 0, 4, 45, 1), 'z', -2, 4) for x in (-26, 26)])), 1.2, 2, warn=False); K.hard(o, fr, 'belt', 'anodised_grey', wear=1.4, label='bucklebody')
    for x in (-1, 1): K.hard(bevel(prism(rect(x * 24, 0, 11, 15, 3), 'z', 5, 11.4), 1, 2, warn=False), fr, 'belt', 'steel_dark', wear=1.5, label='latch')
    K.tape([(-86, 3), (-60, 5.6), (-34, 5.2), (-20, 5)], -22, 22, on(H, 0, 1055, 8), 'belt', twin=None); K.tape([(20, 5), (34, 5.2), (60, 7), (92, 8), (112, 5.5)], -22, 22, on(H, 0, 1055, 8), 'belt')
def beltkit(K, f, pist=True, dump=True, med=True, tq=True):
    m, c = K.m, K.c; H = f.hip
    if pist:
        for i in (0, 1):
            u = 128 + i * 47; at, fr = on(H, u, 1046, 12), stiff(H, u, 1046, 12); q = K.soft('pp', lambda: bevel(prism(rect(0, 0, 42, 92, 7, 4), 'z', 0, 27), 6, 3), at, 'belt', 2, lambda p: np.maximum((p[:, 2] < 4) * 1., .9 * (p[:, 1] > 38)), 1.6, .05, 420, color=c['pouch'], twin=True)
            if i == 0: m.sew(q, [(-17, 39, 27), (17, 39, 27)], 'double', color=c['thread'])
            b = bevel(prism(rect(0, 0, 33, 19, 4), 'y', -20, 56), .6, 2, warn=False); K.hard(b, off(fr, 0, 12, 13.5), 'belt', 'nitride', wear=1.4, twin='pma', label='pmag'); K.hard(bevel(prism(rect(0, 0, 36, 23, 5), 'y', 55, 63), 1.4, 2, warn=False), off(fr, 0, 12, 13.5), 'belt', wear=1.5, color=c['plastic'], twin='pmb', label='pmagbase'); K.tape([(8, 28), (40, 30.5), (66, 29), (79, 20), (79, 6), (60, 1)], -9, 9, fr, 'belt', axis='v', twin='ppt')
    if dump:
        at = on(H, 292, 1008, 11); q = K.soft('dump', lambda: bevel(prism(rnd([(-62, 66), (62, 66), (70, 0), (58, -62), (-58, -62), (-70, 0)], 16), 'z', 0, 40), 13, 4), at, 'belt', 3.4, lambda p: np.maximum((p[:, 2] < 4) * 1., .75 * (p[:, 1] > 57)), .5, .16, 1000, color=c['pouch'], sag=1.2, bend=.3, wear=1.2); m.sew(q, [(-50, 56, 38), (50, 56, 38)], 'double', color=c['thread']); fr = stiff(H, 292, 1008, 11); K.cable([(-50, 62, 42), (-20, 64, 46), (20, 63, 46), (50, 62, 42)], fr, 'belt', 2.2, c['cord']); K.hard(bevel(prism(rect(26, 63, 17, 14, 4), 'z', 40, 53), 1.5, 2, warn=False), fr, 'belt', wear=1.3, color=c['plastic'], label='cordlock')
    if med:
        fr = stiff(H, -300, 1036, 12); K.flap('ifak', 150, 104, 58, fr, 'belt', color=c['pouch'], zipped=True, molle=False, tris=950); K.tape([(-70, 58), (0, 63), (70, 58)], -19, 19, off(fr, 0, 6), 'belt', color=c['web'], h=0) if False else None; p = m.lay(prism(rect(0, 6, 46, 28, 3), 'z', 60, 64), 'cotton', fr, 'belt', color=(.36, .045, .035), label='sanpatch'); m.mark(marks.text('SAN', 12, .15), (0, 6, 64), (0, 0, 1), (0, 1, 0), kind='print', color=(.62, .6, .55), on=p, reach=3); K.molle(-66, 66, -30, off(fr, 0, 0, 60), 'belt')
    if tq: K.tourniquet(stiff(H, -122, 1055, 12, tilt=0), 'belt')
def holster(K, f, side='r'):
    """Drop-leg platform with a moulded shell and the pistol in it."""
    m, c = K.m, K.c; T = f.leg[side]; q = T.length(260) / 4; u = -q - 6 if side == 'r' else q + 6; sk = 'thigh' if side == 'r' else 'thighl'; v = 262; L = T.length(v); at, fr = on(T, u, v, 0), stiff(T, u, v, 0); k = 1 if side == 'r' else -1
    p = K.soft('legpad', lambda: bevel(prism(rnd([(-58, -62), (58, -62), (64, 30), (44, 78), (-44, 78), (-64, 30)], 14), 'z', 0, 9), 3.6, 2), at, sk, 3.6, lambda p: np.maximum((p[:, 2] < 2) * 1., .8 * (np.abs(p[:, 0]) > 54)), .8, .03, 700, color=c['pouch']); m.sew(p, [(-52, -56, 9), (52, -56, 9), (57, 30, 9), (40, 71, 9), (-40, 71, 9), (-57, 30, 9)], 'double', closed=True, color=c['thread'])
    for y in (-34, 12): Lv = T.length(v + y); K.tape([(56, 6), (72, 2.4)] + [(x, 2.0 + .5 * math.sin(x * .09)) for x in np.arange(90, Lv - 80, 14)] + [(Lv - 72, 2.4), (Lv - 56, 6)], -19, 19, off(at, 0, y), sk, color=(.03, .03, .027)); K.buckle(off(stiff(T, u + k * 98, v + y, 2.5, tilt=90), 0, 0, 0), sk, 38, twin='lg')
    sh = [(-19, -108), (19, -108), (21, -20), (21, 44), (14, 52), (-22, 52), (-40, 40), (-44, 14), (-36, 2), (-24, -4), (-21, -20)]; sh = [(x * k, y) for x, y in sh]; gu = off(fr, 4 * k, -4, 10); o = bevel(cut(prism(rnd(sh, 6), 'z', 0, 37), join([box((x, 30, 38), (2.5, 80, 3)) for x in (-9, 9)] + [box((0, -60, 38), (22, 60, 2.4))])), 3, 3, warn=False); K.hard(o, gu, sk, 'polymer', color=(.10, .082, .055) if ID != 'c' else (.022, .022, .022), wear=1.6, label='shell')
    for x, y in ((12, -92), (-12, -92), (12, 40), (-30, 20)): K.hard(move(cyl(0, 2.2, 4.6, 'z', n=20, c=.5), (x * k, y, 36.4)), gu, sk, 'steel_dark', wear=1.3, twin='rivet', label='rivet')
    K.hard(bevel(prism(rnd([(-13 * k, 46), (17 * k, 46), (17 * k, 88), (-9 * k, 90), (-13 * k, 84)], 2.5), 'z', 5, 32), 1.6, 2, warn=False), gu, sk, 'nitride', wear=1.4, label='slide'); K.hard(bevel(cut(prism(rect(17 * k, 80, 9, 8, 1), 'z', 11, 26), box((17 * k, 84, 18.5), (12, 12, 3.4))), .4, 1, warn=False), gu, sk, 'steel_dark', label='rearsight')
    g = bevel(prism(rnd([(-20 * k, 42), (-8 * k, 76), (-24 * k, 82), (-88 * k, 84), (-94 * k, 52), (-62 * k, 50), (-40 * k, 42)], [3, 3, 8, 5, 6, 10, 6]), 'z', 4, 33), 6.5, 4, warn=False); p = K.hard(g, gu, sk, 'polymer', wear=1.3, color=(.024, .024, .023), label='grip'); p.pattern('stipple', [(-84 * k, 54), (-84 * k, 80), (-34 * k, 78), (-34 * k, 50)], 'z', depth=.35, border=1, side=1); K.hard(bevel(prism(rnd([(-87 * k, 86), (-96 * k, 86), (-102 * k, 50), (-92 * k, 50)], 3), 'z', 6, 31), 1.5, 2, warn=False), gu, sk, wear=1.4, color=c['plastic'], label='gripbase')
    K.tape([(30, 36), (52, 41), (74, 39), (92, 34), (98, 18), (90, 2), (60, -1)], -11, 11, off(gu, -13 * k), sk, axis='v')
    A = f.hip([[u * f.waist / L if False else -f.waist / 4 * k - 8 * k, 1050, 13]])[0]; Z = T([[u, v + 66, 10]])[0]                                 # hanger from the belt
    for dx in (-24, 24):
        a, z = A + [0, dx, 0], Z + [0, dx * .9, 0]; o = V3(k, 0, 0); pts = [a + [0, 0, 22], a, a * .55 + z * .45 + o * 5, a * .2 + z * .8 + o * 1.5, z, z * 1.0 + [k * 1, 0, -34]]; pts = np.array(smooth2(G3(pts), 5)); line = Rail(pts, (0, k, 0)); K.tape([(x, 1.5) for x in np.linspace(0, line.L, 12)], -12, 12, line, 'sling' if k == 1 else 'belt', axis='v', color=c['web'])
        if k == 1: K.slider(stiff(lambda P, b: line(P), 0, line.L * .52, 2), 'sling!', 25)
class Rail:
    """Tape hanging free along a 3D line. side = direction of u."""
    def __init__(s, P, side): s.C = np.asarray(P, float); e = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s.C, axis=0), axis=1))]; s.t, s.L = e, e[-1]; T = unit(np.gradient(s.C, axis=0)); U = np.tile(np.array(side, float), (len(e), 1)); s.U = unit(U - T * (U * T).sum(1, keepdims=True)); s.W = np.cross(s.U, T)
    def __call__(s, P, back=False): P = np.atleast_2d(P); f = lambda A: np.stack([np.interp(P[:, 1], s.t, A[:, k]) for k in range(3)], 1); return f(s.C) + unit(f(s.U)) * P[:, :1] + unit(f(s.W)) * P[:, 2:3]
def pack(K, f, roll=True, radio=True, bottle=True, size=(292, 372, 122)):
    m = K.m; c0 = K.c; K.c = c = dict(c0, web=c0['packweb'], pouch=c0['pack'], main=c0['pack']); W, H, D = size; fr = stiff(f.top, 0, 1322, 27, True); mk = lambda: bevel(prism(rnd([(-W / 2, -H / 2), (W / 2, -H / 2), (W / 2 - 6, H / 2 - 30), (W / 2 - 44, H / 2), (-W / 2 + 44, H / 2), (-W / 2 + 6, H / 2 - 30)], [34, 34, 40, 40, 40, 40], 6), 'z', 0, D), 24, 5)
    q = K.soft('pack', mk, fr, 'plate', 5, lambda p: np.maximum((p[:, 2] < 8) * 1., .6 * (np.abs(p[:, 2] - 88) < 4) * (np.maximum(np.abs(p[:, 0]) - W / 2, np.abs(p[:, 1]) - H / 2) > -14)), 1.0, .06, 2600, frames=30, wear=1.2); r = [(-W / 2, -90), (-W / 2 + 5, H / 2 - 34), (-W / 2 + 42, H / 2), (W / 2 - 42, H / 2), (W / 2 - 5, H / 2 - 34), (W / 2, -90)]
    m.sew(q, [(x, y, 88) for x, y in r], 'zip'); m.sew(q, [(x, y, 24) for x, y in r], 'seam', color=c['thread']); [K.puller(off(fr, x, y, 88), 'plate', twin='pp') for x, y in ((-W / 2 - 3, -60), (-W / 2 - 3, 20))]
    d2 = D + 4; pk = off(fr, 0, -58, d2 - 6); q = K.soft('ppock', lambda: bevel(prism(rnd([(-112, -112), (112, -112), (112, 78), (84, 104), (-84, 104), (-112, 78)], 20, 5), 'z', 0, 46), 15, 4), pk, 'plate', 4, lambda p: np.maximum((p[:, 2] < 6) * 1., .75 * np.exp(-((p[:, 2] - 40) / 3) ** 2) * (np.abs(p[:, 0]) > 96)), 1.1, .06, 1500, wear=1.3); m.sew(q, [(-112, -40, 22), (-112, 78, 22), (-84, 104, 22), (84, 104, 22), (112, 78, 22), (112, -40, 22)], 'zip'); m.sew(q, [(-99, -96, 46), (-99, 70, 46), (-76, 90, 46), (76, 90, 46), (99, 70, 46), (99, -96, 46)], 'seam', closed=True, color=c['thread']); K.puller(off(pk, 60, 106, 22), 'plate', twin='pp')
    for y in (-70, -32, 6, 44): K.molle(-92, 92, y, off(pk, 0, 0, 47.5), 'plate')
    q = K.soft('ptop', lambda: bevel(prism(rect(0, 0, 196, 86, 18, 5), 'z', 0, 30), 11, 4), off(fr, 0, 106, D - 6), 'plate', 3.6, lambda p: np.maximum((p[:, 2] < 5) * 1., .7 * (np.abs(p[:, 0]) > 88)), 1.1, .06, 800); m.sew(q, [(-90, 32, 24), (0, 36, 27), (90, 32, 24)], 'zip'); m.sew(q, [(-84, -34, 30), (84, -34, 30)], 'double', color=c['thread']); K.puller(off(fr, 70, 106 + 28, D + 22), 'plate', twin='pp'); p = K.tape([(-60, 26.5), (60, 26.5)], -20, 14, off(fr, 0, 104, D - 1), 'plate', mat='loop', th=2.4); n = K.tape([(-46, 29), (46, 29)], -10, 10, off(fr, 0, 101, D - 1), 'plate', mat='cotton', color=(.045, .047, .034), th=2.2); m.mark(marks.text({'a': 'BRANDT', 'b': 'KESSLER', 'c': 'OTTE'}[ID], 9, .13), (0, 0, 30), (0, 0, 1), (0, 1, 0), kind='print', color=(.42, .39, .30), on=n, reach=4)
    for x in (-1, 1):                                                                       # two tapes over everything, side compression
        X = x * 122; pts = [(-H / 2 + 16, 40), (-H / 2 + 6, D * .75), (-H / 2 + 22, D + 1), (-120, D + 3), (0, D + 3.5), (90, D + 2.5), (H / 2 - 40, D - 2), (H / 2 - 14, D - 26), (H / 2 - 12, 50)]; K.tape(smooth2(pts, 4), -12.5, 12.5, off(fr, X), 'plate', axis='v'); K.buckle(off(fr, X, 62, D + 4.5), 'plate', 25)
        for y in (-104, 52): K.tape(smooth2([(x * (W / 2 - 5), 16), (x * (W / 2 + 5), 44), (x * (W / 2 + 4), D - 40), (x * (W / 2 - 12), D - 5), (x * 118, D + 6)], 4)[::x], -12.5, 12.5, off(fr, 0, y), 'plate')
    K.tape(smooth2([(-46, 40), (-46, 60), (-34, 76), (0, 82), (34, 76), (46, 60), (46, 40)], 4), -14, 14, lambda P, g=fr: g(np.stack([P[:, 0], P[:, 2] + H / 2 - 52, 40 - P[:, 1]], 1)), 'plate', th=4.5)
    if roll:
        R = 47; Y = -H / 2 - 40; sp = lambda i, n, a: 1.6 * math.sin(3 * 2 * math.pi * i / n + a * .02) + 1.2 * math.sin(a * .13 + i * .5); o = lathe([(-150, 0), (-150, R * .35), (-147, R * .4), (-149, R * .6), (-146, R * .66), (-149, R * .84), (-143, R), (-90, R), (-82, R - 6), (-74, R), (-30, R + 1), (30, R + 1), (74, R), (82, R - 6), (90, R), (143, R), (149, R * .84), (146, R * .66), (149, R * .6), (147, R * .4), (150, R * .35), (150, 0)], 44, axis='x', r=3, wob=sp); q = m.lay(subd(o), 'cotton', off(fr, 0, Y, 66), 'plate', color=TAN if ID == 'a' else (.07, .075, .05), wear=1.2, label='roll', smooth=80)
        for x in (-82, 82): K.tape([(R * 1.0 * math.cos(a), R * 1.0 * math.sin(a)) for a in np.linspace(.6, 2 * math.pi + .55, 30)], -12.5, 12.5, off(fr, x, Y, 66), 'plate', axis='v'); K.buckle(off(fr, x, Y, 66 + R - .5), 'plate', 25)
        for x in (-82, 82): K.tape([(-H / 2 - 2, 20), (-H / 2 + 8, 5), (-H / 2 + 60, 0)], -12.5, 12.5, off(fr, x, 0, 0), 'plate', axis='v') if False else None
    if radio:                                                                               # radio pocket on his left, whip aerial behind the shoulder
        sf = off(fr, -W / 2 - 17, -30, 42); K.c['plastic'] = c0['plastic']; q = K.soft('radp', lambda: bevel(prism(rect(0, 0, 50, 176, 10, 4), 'z', -8, 66), 9, 3), sf, 'plate', 3.4, lambda p: np.maximum((p[:, 0] > 21) * 1., .9 * (p[:, 1] > 80)), 1.2, .05, 750); m.sew(q, [(-26, 80, 0), (-26, 80, 58)], 'double', color=c['thread']); K.radio(lambda P: sf(np.stack([-P[:, 2], P[:, 1] + 62, P[:, 0] + 28], 1)), 'plate', 330, (0, -30)) if False else K.radio(lambda P: sf(np.stack([P[:, 2], P[:, 1] + 62, 28 - P[:, 0]], 1)), 'plate', 330, (24, 16)); K.tape(smooth2([(60, 66), (92, 67), (128, 64), (134, 40), (134, 14), (122, -6)], 4), -10, 10, off(sf, 0), 'plate', axis='v')
    if bottle:
        sf = off(fr, W / 2 + 18, -56, 50); q = K.soft('botp', lambda: bevel(prism(rect(0, 0, 60, 138, 12, 4), 'z', -34, 40), 16, 4), sf, 'plate', 3.4, lambda p: np.maximum((p[:, 0] < -25) * 1., .9 * (p[:, 1] > 60)), 1.2, .05, 700, mat='spacer', color=c['main']); m.sew(q, [(28, 60, -26), (28, 60, 32)], 'double', color=c['thread']); K.hard(lathe([(-40, 0), (-40, 30), (-36, 33), (86, 33), (98, 28), (106, 20), (108, 17), (113, 17), (114, 20), (134, 20), (136, 18), (136, 0)], 40, axis='y', r=2), off(sf, 2, 0, 2), 'plate', 'paint', color=(.055, .062, .045), wear=1.6, label='bottle')
    K.c = c0
def subd(o): return o
def lines(K, f, radio=True, tube=True):
    """Radio lead with push-to-talk on his left strap, drinking tube on the right one."""
    if radio:
        S = f.strap['l']; L = S.L; at = on(S); K.cable([(-6, L + 60, 34), (-10, L + 6, 24), (-14, L * .72, 17), (-13, L * .5, 16), (-14, L * .3, 17), (-10, 66, 18), (2, 34, 24), (6, 12, 24)], at, 'strap', coil=(.56, .90, 4.6, 17)); fr = stiff(S, 6, -6, 20); K.hard(cut(bevel(prism(rnd([(-17, -30), (17, -30), (19, 0), (14, 27), (-14, 27), (-19, 0)], 7), 'z', 0, 19), 3.2, 3, warn=False), join([box((x, -22, 19), (2.2, 12, 3)) for x in (-9, -3, 3, 9)])), fr, 'plate', wear=1.5, color=(.022, .022, .021), label='ptt'); K.hard(lathe([(0, 12.5), (3, 12.5), (4.6, 11), (4.9, 8), (4.2, 0)], 30, (0, 3, 18.6), 'z', r=.6), fr, 'plate', 'rubber', wear=1.4, color=(.03, .03, .03), label='pttbtn')
        for x in (0,): K.tape([(-10, 20.5), (10, 20.5)], -14, 14, off(fr, 0, -14), 'plate', color=(.03, .03, .028)) if False else None
    if tube:
        S = f.strap['r']; L = S.L; at = on(S); K.cable([(4, L + 70, 38), (10, L + 8, 24), (15, L * .72, 17), (14, L * .5, 16), (15, L * .28, 17), (12, 60, 18), (4, 12, 24), (10, -24, 26)], at, 'strap', 5.2, (.035, .036, .027), 10); fr = stiff(S, 10, -24, 26); K.hard(lathe([(8, 0), (8, 6.5), (0, 7.5), (-14, 7.5), (-16, 6), (-34, 5), (-46, 7), (-48, 5), (-48, 0)], 20, axis='y', r=1), fr, 'plate', wear=1.3, color=(.045, .05, .035), label='mouthpiece')
        for v in (.3, .72): K.tape([(4, 11), (7, 18), (11, 23.5), (19, 23.5), (23, 18), (26, 11)], -8, 8, off(at, 0, L * v), 'strap', th=1.8)

def build(m):
    m.node('gear'); B = Body(ID); f = Fit(B); K = Kit(m, LOOK)
    if ID == 'a': carrier(K, f); chest(K, f, 3); sides(K, f, left=[('frag', 178), ('util', 268)], right=[('can', 182), ('can', 262)]); belt(K, f); beltkit(K, f); holster(K, f); pack(K, f); lines(K, f)
def main():
    m = Gear(f'gear_{ID}', size=4096, density=3.2); install(m); st = [a for a in sys.argv[1:] if a != ID and not a.startswith('--')]; opt = dict(zip([a[2:] for a in sys.argv if a.startswith('--')], [sys.argv[i + 1] for i, a in enumerate(sys.argv[:-1]) if a.startswith('--')])); st = [a for a in st if a not in opt.values()]
    for s in st:
        if s == 'mesh': m.mesh(build)
        elif s in ('uv', 'paint', 'clay', 'look'): m.run(None, [s] + sum([['--' + k, v] for k, v in opt.items()], []))
        elif s == 'bake':
            for n in CACHE_KEYS: tex.tile(n)
            m.run(None, ['bake'] + (['--quick', 'x'] if 'quick' in opt else [])); flatten(m)
        elif s == 'glb': bpy.ops.wm.read_factory_settings(use_empty=True); B = Body(ID); SK.export(m, B, f'{m.work}/gear_{ID}.glb')
        else: raise SystemExit('unknown step ' + s)
if __name__ == '__main__': main()
