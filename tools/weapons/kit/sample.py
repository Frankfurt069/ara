"""Finished sample part: a receiver section with everything the kit can do. Run: tools/weapons/kit/run.sh tools/weapons/kit/sample.py"""
import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
from kit import *
Z = 60; TOP = Z + 24.5                     # bore line and top of the rail
def build(m):
    m.node('body'); m.node('bolt', (0, 30, Z), 'body'); m.node('trigger', (0, 22, 26), 'body'); m.node('charge', (0, -40, Z + 13), 'body')
    receiver(m); lower(m); handguard(m); barrel(m); hand(m)
    m.sock('sock_optic', (0, 40, TOP), 'body'); m.sock('sock_side', (28, 150, Z), 'body'); m.sock('muzzle', (0, 330, Z), 'body'); m.sock('hand_r', (0, 0, 0), 'body')
def receiver(m):
    side = mirror([(0, Z + 18.5), (9, Z + 18.5), (12.5, Z + 15.5), (15.4, Z + 8), (15.8, Z), (15.4, Z - 8), (13.4, Z - 13.2), (11, Z - 14.6), (0, Z - 14.6)]); o = prism(rnd(side, [0, 3, 4, 14, 14, 10, 2, 1.5, 0] + [1.5, 2, 10, 14, 14, 4, 3][::1], 5), 'y', -38, 94)
    o = cut(o, cyl(-60, 120, 11.2, 'y', (0, 0, Z), 64), prism(slant(36, Z + 1.5, 58, 15.5, 0, 3.2), 'x', 6, 30), box((0, 20, Z - 15), (13, 80, 12)))
    o = cut(o, join([prism(rnd([(64, Z - 20), (78, Z - 20), (92, Z - 3), (92, Z + 5), (71, Z + 5), (64, Z - 3)], 2.2), 'x', s * 14.4, s * 22) for s in (-1, 1)]), prism(rnd([(-34, Z + 9), (4, Z + 9), (8, Z + 5), (8, Z - 1), (-34, Z - 1)], 2), 'x', -20, -14.6))
    bevel(o, 0.55, 2); r = m.add('body', o, 'anodised', wear=1.0, brush=None, label='upper')
    m.add('body', rail(-37, 93, TOP, 2.2), 'anodised', wear=1.25, dens=1.2, label='rail')
    d = prism(rnd([(6, Z - 7.4), (66, Z - 7.4), (66, Z - 9.4), (6, Z - 9.4)], 0.6), 'x', 15, 16.8); m.add('body', bevel(d, 0.3, 2), 'anodised', wear=1.3, label='port_lip')
    # shell deflector and forward assist with real knurling
    m.add('body', bevel(prism(rnd([(-12, Z - 6), (3, Z - 6), (3, Z + 9), (-4, Z + 9), (-12, Z + 1)], 2), 'x', 13, 21), 1.4, 4), 'anodised', wear=1.5, label='deflector')
    a = Vector((0.80, -0.60, 0.05)); m.add('body', orient(lathe([(-14, 0), (-14, 7.4), (5, 7.4), (5, 0)], 48, axis='z', r=0.6), (14, -18, Z + 1.5), a), 'anodised', label='assist_housing'); m.add('body', knurl(Vector((14, -18, Z + 1.5)) + a * 6.2, a, 5.8, 5.2, 1.15, 0.4, 0.8), 'phosphate', wear=1.5, dens=1.5, label='assist_knob')
    m.add('body', orient(cyl(4, 7, 3.2, 'z', n=32), (14, -18, Z + 1.5), a), 'steel', label='assist_shaft')
    # bolt carrier in the port, chambered round
    c = lathe([(-34, 0), (-34, 10.9), (62, 10.9), (62, 8.6), (70, 8.6), (70, 0)], 64, (0, 0, Z), r=0.5); c = cut(c, prism(slant(16, Z + 4, 26, 4.2, 0, 1.6), 'x', 9.4, 14), join([box((10.6, 40 + i * 4, Z - 3), (2, 1.6, 9)) for i in range(5)])); bevel(c, 0.3, 2); m.add('bolt', c, 'nitride', wear=1.6, brush='ry', label='carrier')
    ca, bu, pr = cartridge('556', (0, 52, Z), (0, 1, 0)); m.add('bolt', ca, 'brass', brush='ry', tp=False); m.add('bolt', bu, 'copper', brush='ry', tp=False); m.add('bolt', pr, 'brass', tp=False)
    # charging handle
    h = prism(rnd([(-21, -44), (21, -44), (23, -40), (21, -33), (9, -31), (6, -24), (-6, -24), (-9, -31), (-21, -33), (-23, -40)], 2.2), 'z', Z + 10.4, Z + 16.4); m.add('charge', bevel(cut(h, *[join([box((s * (13 + i * 2.2), -44, Z + 13), (1.0, 2.4, 12)) for i in range(4)]) for s in (-1, 1)]), 0.5, 2), 'anodised', wear=1.6, label='handle')
    # marks: cut by machine, one row filled with paint
    m.mark(marks.text('ARA PRÜFSTÜCK 01'.replace('Ü', 'UE'), 3.2), (-15.6, 44, Z + 3.4), (-1, 0, 0.05), kind='engrave', depth=0.16, on=r); m.mark(marks.text('KAL. 5.56x45\nSALZWERK NR. 004711', 2.2), (-15.2, 56, Z - 6.6), (-1, 0, -0.1), kind='laser', on=r); m.mark(marks.crystal(11), (-15.4, 22, Z - 6.2), (-1, 0, 0), depth=0.18, on=r); m.mark(marks.code(6.5, seed=7), (15.3, 82, Z + 10), (1, 0, 0.35), kind='laser', on=r)
def lower(m):
    p = [(-38, 45), (-38, 30), (-24, 24), (-6, 18), (30, 18), (34, 6), (92, -2), (94, 8), (93, 45)]; o = prism(rnd(p, [3, 6, 10, 6, 3, 2, 4, 4, 3], 5), 'x', -11.4, 11.4); o = cut(o, box((0, 63, 15), (17.4, 52, 80)))
    o = cut(o, join([prism(rnd([(42, 38), (86, 38), (86, 4), (42, 9)], 3), 'x', s * 10.2, s * 16) for s in (-1, 1)])); bevel(o, 0.45, 2); l = m.add('body', o, 'anodised', label='lower')
    ribs = [bevel(prism(slant(64, 13 + i * 5.2, 38, 1.7, 0, 0.8), 'x', s * 10.3, s * 11.6), 0.4, 2, warn=False) for s in (-1, 1) for i in range(4)]; m.add('body', join(ribs), 'anodised', label='ribs')
    for y, z in ((-30, 38), (86, 41)):
        for s in (-1, 1): m.add('body', pin((s * 11.4, y, z), (s, 0, 0), 3.3, 1.0), 'steel', wear=1.4, brush='rx', twin='pin3')
    for y, z in ((3, 24), (24, 26)):
        for s in (-1, 1): m.add('body', pin((s * 11.4, y, z), (s, 0, 0), 2.0, 0.5, False), 'phosphate', twin='pin2')
    m.add('body', rollpin((-11.4, 37, 12), (-1, 0, 0), 1.7), 'steel', brush='rx')
    # selector lever with fences and signs
    for s in (-1, 1):
        lv = union(orient(lathe([(0, 0), (0, 5.4), (3.0, 5.4), (3.0, 0)], 48, axis='z', r=0.4), (0, 0, 0), (0, 0, 1)), prism(rnd([(-3.4, -4), (-3, 17), (1.6, 18.5), (3.4, 16), (3.6, -3)], 1.4), 'z', 0.9, 3.7)); lv = cut(lv, join([box((0, 9 + i * 2.1, 4.1), (12, 0.9, 1.4)) for i in range(4)])); bevel(lv, 0.35, 2); lv = move(turn(lv, 'Z', -78 if s > 0 else 78), rot('Y', 90 * s)); move(lv, (s * 11.4, -13, 33)); m.add('body', lv, 'phosphate', wear=1.4, dens=1.2, label='selector')
        for k, (y, z) in {'safe': (-1, 38.6), 'one': (-13, 42), 'auto': (-26, 32)}.items(): m.mark(marks.symbol(k, 4), (s * 11.4, y, z), (s, 0, 0), depth=0.15, color=(.72, .70, .64) if k == 'safe' else (.55, .03, .015), on=l)
    m.add('body', screw((-11.4, 78, 27), (-1, 0, 0), 3, 1.6, 'torx'), 'steel', wear=1.2, dens=1.3); m.add('body', screw((11.4, 78, 27), (1, 0, 0), 3, 1.6, 'hex', 'button'), 'steel', wear=1.2, dens=1.3)
    m.add('body', guard(smooth2([(37, 8), (35, -9), (25, -16), (8, -15), (-3, -6), (-5, 20)], 6), 10.5, 2.6), 'anodised', wear=1.2, label='guard'); m.add('trigger', trigger((0, 22, 26), 7, 32, 6, 5), 'steel', wear=0.8, brush='x')
def handguard(m):
    out = rnd(mirror([(0, Z + 18), (10, Z + 18), (20.5, Z + 9), (21.5, Z), (20.5, Z - 11), (12, Z - 21), (0, Z - 21)]), [0, 3, 6, 40, 7, 6, 0, 6, 7, 40, 6, 3], 6); g = shell(out, 2.6, 101, 232, 0)
    base = lambda: slot_cutters(3, 38); tools = [join([move(turn(base(), 'Y', s * a), (s * x, 170, z)) for s in (-1, 1)]) for x, z, a in ((21, Z - 1, 90),)]; tools.append(move(turn(base(), 'Y', 180), (0, 170, Z - 21)))
    vents = join([move(turn(vent_cutters([115 + i * 19 for i in range(7)], 11, 5, 'x', 2.4, 4, 0, 9), 'Y', -s * 42), (s * 18.5, 0, Z + 13.6)) for s in (-1, 1)]); g = cut(g, *tools, vents); g = cut(g, prism(rnd([(95, Z - 30), (113, Z - 30), (113, Z - 24), (101.6, Z - 5), (95, Z - 5)], 1.5), 'x', -40, 40)); bevel(g, 0.5, 2, 40); h = m.add('body', g, 'coat', color=(.235, .165, .092), wear=1.2, label='handguard')
    m.add('body', rail(101, 231, TOP, 3.6, first=104.8 + 2.5), 'coat', color=(.235, .165, .092), wear=1.3, dens=1.1, label='hg_rail')
    for y in (108, 224):
        for s in (-1, 1): m.add('body', screw((s * 20.6, y, Z - 9.2), (s, 0, -0.12), 2.7, 1.2, 'torx', 'button'), 'phosphate', wear=1.3, dens=1.2, twin='hgscrew')
    m.add('body', qd((-16.6, 119, Z - 16), (-0.76, 0, -0.65)), 'steel_dark', label='qd'); m.mark(marks.text('SLZ-2', 5, 0.09), (-15.6, 150, Z - 16.4), (-0.76, 0, -0.65), kind='engrave', depth=0.25, on=h); m.mark(marks.stripe(1.2, 6), (20.4, 226.6, Z + 6), (1, 0, 0.1), kind='print', color=(.7, .68, .62), on=h)
def barrel(m):
    m.add('body', gear((0, 94, Z), (0, 1, 0), 15.8, 7, 24, 1.6, 0.35), 'phosphate', brush='ry', label='barrel_nut'); fl = lambda i, n, y: -1.1 * max(0, math.cos(6 * 2 * PI * i / n)) ** 1.5 if 246 < y < 286 else 0
    prof = [(96, 0), (96, 10), (240, 9.6), (244, 9.0)] + [(246.5 + i * 3.0, 9.0) for i in range(14)] + [(288, 9.0), (290, 9.4), (296, 9.4), (298, 8.6), (306, 8.6), (306, 0)]; b = m.add('body', lathe(prof, 72, (0, 0, Z), wob=fl), 'phosphate', brush='ry', wear=1.1, label='barrel'); m.add('body', thread(304, 322, 6.6, 1.5, at=(0, 0, Z)), 'steel', wear=1.0, dens=1.3); m.add('body', lathe([(320, 0), (320, 5.6), (330, 5.6), (330, 3.4), (329, 2.85), (300, 2.85), (300, 0)], 64, (0, 0, Z), r=[0, 0, 0.8, 0.5, 0, 0, 0], rn=4), 'steel', brush='ry', label='crown')
    m.add('body', bevel(move(union(cyl(276, 296, 13, 'y', n=48, c=0.8), box((0, 286, 11), (13, 17, 12))), (0, 0, Z)), 0.6, 2), 'phosphate', brush='ry', label='gasblock'); m.add('body', rod([(0, y, Z + 14.6) for y in range(200, 296, 8)], 2.4, 20), 'steel', brush='ry', label='gastube'); m.add('body', nut((0, 291, Z + 18), (0, 0, 1), 4.6, 3), 'steel', dens=1.2)
    m.add('body', spring((9.0, 236, Z + 12.4), (9.0, 280, Z + 12.4), 2.6, 0.5, 13), 'steel', dens=0.8, label='spring'); m.mark(marks.text('GAS 1', 2.6), (-13, 286, Z - 1), (-1, 0, 0), kind='engrave', depth=0.14, wrap=13)
def hand(m):
    S = [((0, -12, 25), 23, 40, -14), ((0, -16, 14), 25, 38, -16), ((0, -23, -4), 27, 37, -18), ((0, -31, -28), 27.5, 37, -18), ((0, -40, -54), 28, 39, -18), ((0, -45, -72), 29, 42, -10), ((0, -46, -78), 28.5, 41, -4)]; g = m.add('body', grip(S), 'polymer', color=(.024, .025, .024), label='grip')
    side = [(-33, 4), (-14, 6), (-12, -6), (-19, -34), (-25, -58), (-40, -62), (-55, -58), (-51, -34), (-40, -8)]
    for s in (-1, 1): g.pattern('stipple', rnd(side, 5), 'x', depth=0.32, border=1.0, side=s)
    m.mark(marks.crystal(9), (-14, -36, -66), (-1, 0, 0), kind='emboss', depth=0.35, on=g); m.add('body', orient(lathe([(-3, 0), (-3, 12), (0.8, 12), (0.8, 0)], 48, axis='z', r=0.5), (0, -46.5, -78.6), (0, 0, -1)), 'rubber', label='plug')
M = Model('sample', kind='test', size=4096, density=7)
if __name__ == '__main__': M.run(build)
