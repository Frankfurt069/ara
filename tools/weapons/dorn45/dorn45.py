"""DORN 45: full-size .45 service pistol, own design. Tilting barrel, outside hammer, double-action trigger, alloy frame, screwed-on grip plates,
threaded barrel under a knurled cap, cover plate over the seat for a small red dot, three-dot night sights.
Run: tools/weapons/kit/run.sh tools/weapons/dorn45/dorn45.py mesh clay       Millimetres: x right, y to the muzzle, z up, origin in the palm."""
import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
import os
from kit import *
from kit import parts as _parts
_parts.ROUNDS['45'] = (22.8, 6.10, 6.05, 6.02, 6.0, 12, 11, 5.72, 32.4); _parts.ROUNDS['45g'] = _parts.ROUNDS['45']
Z, TOP, SB = 62.0, 76.0, 43.0           # bore line, top and lower edge of the slide
YR, YF = -40.0, 150.0                   # rear and front face of the slide
FT, FW = 42.6, 13.0                     # top of the frame, half its width
BY = 28.0                               # breech face
TAN = 0.315                             # lean of the grip and magazine: 17.5 degrees
AIM = 84.2                              # top of the sights
WELL = 1.3                              # middle of the magazine at z = 0
FLANK = [(13.5, SB), (13.5, 60.5), (12.7, 64.5), (9.3, 74.4), (7.7, TOP)]
def shear(o, k=TAN): return bend(o, lambda x, y, z: (x, y + k * z, z))
def side_edges(w, test): return lambda e: all(abs(abs(v.co.x) - w) < 0.02 and test(v.co.y, v.co.z) for v in e.verts) and abs(e.verts[0].co.x - e.verts[1].co.x) < 0.02

def round_edges(o, w, seg=2, ang=32, only=None, short=0.45, warn=True):
    """Bevel after pulling very short edges together; one tiny edge would hold back the width of all others. Keeps the part as it was if that tears it open."""
    old = o.data.copy(); lim = math.radians(ang)
    for _ in range(4):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); E = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim and (only is None or only(e)) and e.calc_length() < w * short]
        if not E: bm.free(); break
        used = set()
        for e in sorted(E, key=lambda e: e.calc_length()):
            if any(v in used for v in e.verts): continue
            used |= set(e.verts); q = max(e.verts, key=lambda v: len(v.link_edges)).co.copy()
            for v in e.verts: v.co = q
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-4); bm.to_mesh(o.data); bm.free()
    if geo.solid(o)[0]: print(f'round_edges: short edges could not be merged ({w})', flush=True); o.data = old.copy()
    o = bevel(o, w, seg, ang, only=only, warn=warn)
    if geo.solid(o)[0]: print(f'round_edges: left sharp ({w})', flush=True); o.data = old
    return o
def nodes(m):
    m.node('body'); m.node('bolt', (0, 0, Z), 'body'); m.node('sight', (0, -29, TOP), 'bolt'); m.node('std_optic', (0, 4, TOP), 'bolt')
    m.node('trigger', (0, 53, 37.5), 'body'); m.node('hammer', (0, -33.5, 34.5), 'body'); m.node('magazine', (0, WELL - 9.5, -30), 'body'); m.node('std_magazine', (0, WELL - 9.5, -30), 'magazine')
    m.node('std_barrel', (0, 148, Z), 'body'); m.node('std_muzzle', (0, 151.5, Z), 'body'); m.node('safety', (0, -23, 35.5), 'body', moves=True); m.node('catch', (0, 46, 37), 'body', moves=True); m.node('release', (0, 20.5, 16.5), 'body', moves=True)
    m.sock('sock_optic', (0, 4, TOP), 'bolt'); m.sock('sock_rear', (0, -29, TOP), 'bolt'); m.sock('sock_front', (0, 139.5, TOP), 'bolt'); m.sock('sock_canted', (0, 60, TOP), 'bolt')
    m.sock('sock_muzzle', (0, 151.5, Z), 'body'); m.sock('sock_barrel', (0, 148, Z), 'body'); m.sock('sock_under', (0, 110, 31), 'body'); m.sock('sock_side', (0, 110, 31), 'body', rot=rot('Z', 0)); m.sock('sock_mag', (0, WELL - 9.5, -30), 'magazine'); m.sock('sock_stock', (0, -48, 36), 'body'); m.sock('sock_grip', (0, 0, 0), 'body')
    m.sock('muzzle', (0, 165.5, Z), 'body'); m.sock('ejection', (14, 47, 69), 'body'); m.sock('hand_r', (0, 0, 0), 'body'); m.sock('hand_l', (-20, 10, -20), 'body'); m.sock('aim', (0, -300, AIM), 'body'); m.sock('butt', (0, -50, 0), 'body')
# ---------------------------------------------------------------- slide
def outline(grow=0.0):
    half = [(0, SB)] + [(x + grow, z) for x, z in FLANK[:-1]] + [(FLANK[-1][0] + grow, TOP), (0, TOP)]; r = [0, 0, 10, 10, 1.2, 0, 0]; return rnd(mirror(half), r[:-1] + [0] + r[1:-1][::-1], 6)
def slide_solid(y0=YR, y1=YF): return prism(outline(), 'y', y0, y1)
SIDE = sorted([p for p in outline() if p[0] > 7], key=lambda p: p[1])
def flank_at(z0, z1, d):
    """The slide's side between two heights, moved outwards by d (inwards when negative)."""
    x = lambda z: float(np.interp(z, [p[1] for p in SIDE], [p[0] for p in SIDE])); P = [(x(z0), z0)] + [p for p in SIDE if z0 + 0.4 < p[1] < z1 - 0.4] + [(x(z1), z1)]; out = []
    for i, p in enumerate(P):
        a, b = P[max(0, i - 1)], P[min(len(P) - 1, i + 1)]; t = Vector((b[0] - a[0], b[1] - a[1])).normalized(); out.append((p[0] + t.y * d, p[1] - t.x * d if 0 < i < len(P) - 1 else p[1]))
    return out
def serrations(ys, z0, z1, lean, w=2.5, depth=0.95):
    """Saw-tooth grooves that follow the shape of the side: a ramp, then a steep wall to pull against."""
    out = []
    for y in ys:
        rings = []
        for dy, d in ((-0.55, 0.4), (w * 0.70, -depth), (w, -depth), (w + 0.12, 0.4)): q = flank_at(z0, z1, d); rings.append([(x, y + dy, z) for x, z in q] + [(24, y + dy, z1), (24, y + dy, z0)])
        o = loft(rings, strip=False); bend(o, lambda x, yy, z: (x, yy + (z - z0) * lean, z)); out += [flipx(o), o]
    return join(out)
def slide(m):
    o = slide_solid(); plate_ = slide_solid(-15.8, 24.3); ext = slide_solid(-6, 32)
    # lower flank set back, running up to the nose; nose drawn in so that it finds the holster
    low = rnd([(YR - 3, SB - 2), (YR - 3, 48.6), (90, 48.6), (99, 57.4), (YF + 3, 57.4), (YF + 3, SB - 2)], [0, 0, 5, 5, 0, 0], 4)
    o = cut(o, join([prism(low, 'x', *((12.75, 20) if s > 0 else (-20, -12.75))) for s in (1, -1)]), join([prism([(s * 12.75, YF - 11.3), (s * (12.75 - 0.211 * 14.3), YF + 3), (s * 20, YF + 3), (s * 20, YF - 11.3)], 'z', SB - 5, 57.4) for s in (1, -1)]))
    o = cut(o, join([prism([(s * 10.9, YF + 1), (s * 13.64, YF - 12), (s * 20, YF - 12), (s * 20, YF + 1)], 'z', SB - 5, TOP + 5) for s in (-1, 1)]), prism([(YF - 9, SB - 0.02), (YF + 1, SB + 1.4), (YF + 1, SB - 5), (YF - 9, SB - 5)], 'x', -20, 20), prism([(YF - 6, TOP + 0.02), (YF + 1, TOP - 2.0), (YF + 1, TOP + 5), (YF - 6, TOP + 5)], 'x', -20, 20))
    o = round_edges(o, 0.5, 3, 25)
    # inside: barrel, room above the locking block, channel for spring, frame and magazine lips
    o = cut(o, cyl(BY, YF + 5, 7.85, 'y', (0, 0, Z), 64), box((0, (BY + 118) / 2, 67), (15.4, 118 - BY, 10)), box((0, (BY + 137) / 2, 50), (17.0, 137 - BY, 22)), box((0, 8, 47), (15.8, 41, 16)), cyl(130, YF + 5, 4.75, 'y', (0, 0, 48.9), 48))
    o = cut(o, prism(rnd([(BY, 57.5), (68.5, 57.5), (72, 61), (72, 90), (BY, 90)], [0, 2, 2, 0, 0]), 'x', 3, 30), prism([(BY + 0.01, 67), (71.99, 67), (71.99, 90), (BY + 0.01, 90)], 'x', -7.5, 8))      # ejection port
    o = cut(o, box((0, YR + 3, 47.5), (10.8, 10, 15)), box((0, 4.25, TOP + 0.6), (40, 40.5, 8)))                                                                                               # hammer slot, seat for the optic
    o = cut(o, prism(rnd([(84, SB - 3), (84, SB + 3.4), (91, SB + 3.4), (91, SB - 3)], 1.2), 'x', -20, -11), prism(circle(64.5, SB, 3.6, 24), 'x', -20, -11))                                 # notches for catch and takedown lever
    near = lambda e: all(v.co.y < 146 for v in e.verts)
    o = round_edges(o, 0.32, 2, 40, only=near)
    o = cut(o, serrations([-36.8 + i * 3.8 for i in range(6)], 50.4, 72.4, 0.17), serrations([101.5 + i * 3.8 for i in range(6)], 59.4, 72.4, 0.17))
    o = cut(o, join([prism([(x - 0.62, TOP + 0.4), (x + 0.62, TOP + 0.4), (x, TOP - 0.62)], 'y', 76, 131) for x in [(-3.5 + i) * 1.5 for i in range(8)]]))                                    # glare lines
    o = cut(o, prism(rnd([(1.5, 57.6), (29, 57.6), (29, 62.9), (1.5, 62.9)], [0.8, 0, 0, 0.8]), 'x', 11.2, 20)); o = cut(o, box((0, -29, TOP), (30, 11, 3.4))); o = cut(o, box((0, 139.5, TOP), (30, 7.2, 3.0)))   # extractor, sight seats
    o = cut(o, prism(rnd([(-6.4, 57.2), (6.4, 57.2), (6.4, 70), (4.6, 72), (-4.6, 72), (-6.4, 70)], 1.2), 'y', YR - 3, YR + 1.2))                                                                # seat of the firing pin plate
    o = slices(o, 1, (-20.7, 20.3, 50.6, 95.7, 125.3), lambda f: abs(f.normal.z) > 0.9 and f.calc_center_median().z < 73)
    s = m.add('bolt', o, 'nitride', wear=0.6, label='slide')
    p = cut(plate_, box((0, 4.25, TOP - 23.35), (40, 60, 40))); p = round_edges(p, 0.35, 2, 32); p = cut(p, join([cyl(TOP - 1.25, TOP + 3, 2.75, 'z', (s_ * 4.4, 4.25, 0), 40) for s_ in (-1, 1)])); m.add('std_optic', p, 'nitride', wear=0.6, brush='x', label='optic_cover')
    for s_ in (-1, 1): m.add('std_optic', screw((s_ * 4.4, 4.25, TOP - 1.35), (0, 0, 1), 2.45, 1.15, 'torx', turned=10 + 25 * s_), 'steel_dark', wear=1.0, dens=1.3, twin='platescrew')
    e = cut(ext, prism([(1.75, 57.85), (28.6, 57.85), (28.6, 62.65), (1.75, 62.65)], 'x', 11.6, 20), op='INTERSECT'); m.add('bolt', round_edges(e, 0.35, 2), 'steel_dark', wear=1.0, brush='y', dens=1.2, label='extractor')
    m.add('bolt', pin((13.4, 11, 60.2), (1, 0, 0), 1.15, 0.2, False), 'steel', dens=1.2)
    m.add('bolt', rollpin((13.45, 8, 53.5), (1, 0, 0), 1.25, 0.1), 'steel_dark', dens=1.2); m.add('bolt', rollpin((-13.45, 8, 53.5), (-1, 0, 0), 1.25, 0.1), 'steel_dark', dens=1.2)
    # firing pin plate, firing pin
    q = prism(rnd([(-6.1, 57.5), (6.1, 57.5), (6.1, 69.8), (4.4, 71.7), (-4.4, 71.7), (-6.1, 69.8)], 1.1), 'y', YR + 0.35, YR + 2); q = cut(q, cyl(YR - 2, YR + 4, 2.6, 'y', (0, 0, 62.5), 40)); m.add('bolt', round_edges(q, 0.25, 2), 'nitride', wear=0.65, brush='x', dens=1.3, label='pin_plate')
    m.add('bolt', lathe([(YR + 0.1, 0), (YR + 0.1, 1.5), (YR + 0.5, 2.1), (YR + 4, 2.1)], 32, (0, 0, 62.5), r=[0, 0.25, 0.2, 0], rn=3), 'steel', brush='ry', dens=1.3, label='firing_pin')
    # spring and its front collar move with the slide
    m.add('bolt', lathe([(143, 3.15), (143, 4.6), (148.6, 4.6), (148.6, 3.15)], 40, (0, 0, 48.9), closed=True, r=0.35), 'steel_dark', brush='ry', label='collar'); m.add('bolt', spring((0, 74, 48.9), (0, 143, 48.9), 3.75, 0.5, 17, n=6, step=16), 'steel', tp=False, dens=0.5)
    m.mark(marks.text('DORN 45', 5.0, 0.10, 0.5), (-13.5, 43, 55.4), (-1, 0, 0), kind='engrave', depth=0.24, color=(.40, .39, .35), on=s); m.mark(marks.crystal(8.6, 0.045), (-13.5, 18.5, 55.4), (-1, 0, 0), kind='engrave', depth=0.22, color=(.40, .39, .35), on=s)
    m.mark(marks.text('ARA WERK SALZKUESTE\nKAL. .45   12+1', 1.5), (-13.5, 76.5, 55.2), (-1, 0, 0), kind='laser', on=s)
    m.mark(marks.text('SK 45-00871', 2.5), (13.5, 78.5, 53.2), (1, 0, 0), kind='engrave', depth=0.16, color=(.34, .33, .30), on=s); m.mark(marks.code(4.4, 14, 45), (13.5, 58.5, 53.2), (1, 0, 0), kind='laser', on=s)
def sights(m):
    # rear: dovetail foot, wide block with a hook at the front, square notch, glare lines on the back
    y0, y1 = -36.5, -21.5; b = prism(rnd([(y0 + 1.6, AIM), (y0, TOP + 0.7), (y0, TOP - 0.3), (y1, TOP - 0.3), (y1, TOP + 2.2), (y1 - 1.2, AIM - 1.0), (y1 - 4, AIM)], [0.4, 0.3, 0, 0, 0.8, 0.8, 0.5]), 'x', -9.6, 9.6)
    b = cut(b, prism(rnd([(-1.85, AIM + 3), (-1.85, AIM - 3.5), (1.85, AIM - 3.5), (1.85, AIM + 3)], [0, 0.25, 0.25, 0], 2), 'y', y0 - 3, y1 + 3), join([prism([(s * 9.7, AIM - 4.2), (s * 7.6, AIM + 0.1), (s * 14, AIM + 0.1), (s * 14, AIM - 4.2)], 'y', y0 - 3, y1 + 3) for s in (-1, 1)]))
    lines = []
    for i in range(9): z = TOP + 1.3 + i * 0.78; y = y0 + (z - TOP - 0.7) / (AIM - TOP - 0.7) * 1.6; lines.append(prism([(y - 1, z - 0.36), (y - 1, z + 0.36), (y + 0.34, z)], 'x', -12, 12))
    pockets = [cyl(y0 - 2, y0 + 4.2, 1.5, 'y', (s * 5.2, 0, AIM - 2.5), 36) for s in (-1, 1)]; b = round_edges(b, 0.3, 2, 32); b = cut(b, join(lines), join(pockets)); m.add('sight', b, 'phosphate', wear=0.5, dens=1.6, label='rear_sight')
    foot = prism([(-5.35, TOP - 1.75), (5.35, TOP - 1.75), (4.7, TOP + 0.4), (-4.7, TOP + 0.4)], 'x', -8.4, 8.4); m.add('sight', move(bevel(foot, 0.2, 1), (0, -29, 0)), 'phosphate', wear=0.6, dens=1.2)
    m.add('sight', screw((0, -28.2, AIM - 3.55), (0, 0, 1), 1.35, 0.5, 'hex'), 'steel_dark', dens=1.5) 
    for s in (-1, 1): dot(m, s * 5.2, y0 + 0.85, AIM - 2.5, 1.45, 0.62)
    # front: ramped blade with cross lines
    f0, f1 = 136.2, 143.4; f = prism(rnd([(f0, AIM), (f0 - 0.2, TOP - 0.3), (f1 + 1.6, TOP - 0.3), (f1 + 1.6, TOP + 1.4), (f1 - 2.6, AIM)], [0.25, 0, 0, 0.6, 0.6]), 'x', -1.75, 1.75); f = cut(bevel(f, 0.25, 2, 32), cyl(f0 - 3, f0 + 3.4, 1.42, 'y', (0, 0, AIM - 3.0), 36)); m.add('sight', f, 'phosphate', wear=0.5, dens=1.6, label='front_sight')
    foot = prism([(-3.5, TOP - 1.55), (3.5, TOP - 1.55), (3.0, TOP + 0.35), (-3.0, TOP + 0.35)], 'x', -7.0, 7.0); m.add('sight', move(bevel(foot, 0.2, 1), (0, 139.5, 0)), 'phosphate', wear=0.6, dens=1.2); dot(m, 0, f0 + 0.35, AIM - 3.0, 1.38, 0.68)
def dot(m, x, y, z, r, core):
    """Glass tube with a glowing filling, seen from its end, in a white ring."""
    m.add('sight', lathe([(y + 2.5, core), (y + 2.5, r), (y, r), (y + 0.12, core)], 32, (x, 0, z), closed=True, r=0.08), 'paint', color=(.72, .73, .68), wear=0.2, dens=1.6, paint=False, label='ring'); m.add('sight', lathe([(y + 2.4, core + 0.05), (y + 0.42, core + 0.05), (y + 0.24, core * 0.7), (y + 0.2, 0)][::-1], 24, (x, 0, z)), 'led_green', label='vial')
# ---------------------------------------------------------------- barrel, cap
def open_ends(o):
    """The thread comes with a solid core; take its end discs away so that the bore stays open."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 8], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
def rifled(y0, y1, n=36, lands=6, deep=0.17, turn_=0.62):
    """Bore as a thin liner: six lands with a right-hand twist, seen from the muzzle."""
    def ring(y, r): return [(r * math.cos(t), y, Z + r * math.sin(t)) for t in [2 * PI * i / n + (y1 - y) / 100 * turn_ for i in range(n)]]
    def bore(y): return [((5.62 + (deep if (i * lands / n) % 1 < 0.5 else 0)) * math.cos(t), y, Z + (5.62 + (deep if (i * lands / n) % 1 < 0.5 else 0)) * math.sin(t)) for i, t in enumerate([2 * PI * i / n + (y1 - y) / 100 * turn_ for i in range(n)])]
    ys = [y1 - (y1 - y0) * k / 4 for k in range(5)]; return loft([ring(y0, 6.3), ring(y1 - 0.4, 6.0), *[bore(y) for y in ys]], closed=True, strip=False)
def barrel(m):
    
    o = lathe([(BY + 1.2, 5.9), (BY + 1.2, 7.3), (152, 7.3), (152, 5.9)], 72, (0, 0, Z), closed=True, r=[0.2, 0.5, 0.1, 0])
    hood = prism(rnd([(-7.2, 63), (7.2, 63), (7.2, TOP - 1.2), (6.7, TOP - 0.45), (-6.7, TOP - 0.45), (-7.2, TOP - 1.2)], [0, 0, 0.5, 0.5, 0.5, 0.5], 2), 'y', BY + 1.2, 71.6)
    hood = bevel(hood, 0.4, 2); o = union(o, hood, prism(rnd([(33, 47.5), (45, 46.2), (59, 47.5), (62, 57), (32, 57)], 1.5), 'x', -5.2, 5.2)); o = cut(o, cyl(BY - 2, BY + 26, 6.12, 'y', (0, 0, Z), 64), cyl(BY + 25, 160, 6.6, 'y', (0, 0, Z), 64), prism([(BY - 1, 52), (BY + 6.5, 57.5), (BY - 1, 57.5)], 'x', -4.5, 4.5), prism(rnd([(BY, TOP - 2.4), (BY + 2.6, TOP - 2.4), (BY + 2.6, TOP + 2), (BY, TOP + 2)], 0.3), 'x', -1.4, 1.4))
    b = m.add('std_barrel', o, 'steel', wear=0.7, brush='ry', dens=0.8, label='barrel')
    m.add('std_barrel', open_ends(thread(150.6, 162.4, 7.25, 1.5875, at=(0, 0, Z))), 'steel_dark', wear=0.8, dens=1.0, label='muzzle_thread')
    # crown with the start of the rifling
    m.add('std_barrel', lathe([(162, 6.36), (164.4, 6.36), (164.4, 6.1), (163.6, 5.92), (162, 5.92)], 72, (0, 0, Z), closed=True, r=[0, 0.5, 0.25, 0, 0]), 'steel', brush='ry', dens=1.0, label='crown')
    m.add('std_barrel', rifled(BY + 24, 163.3), 'phosphate', dens=0.7, tp=False, wear=0.1, keep=True, label='rifling')
    m.mark(marks.text('.45 KAL', 3.0, 0.11), (0, 52, TOP - 0.45), (0, 0, 1), (-1, 0, 0), kind='engrave', depth=0.16, on=b); m.mark(marks.text('ARA', 1.8), (0, 39, TOP - 0.45), (0, 0, 1), (-1, 0, 0), kind='laser', on=b)
    # thread cap
    m.add('std_muzzle', knurl((0, 152.6, Z), (0, 1, 0), 9.0, 9.6, 1.55, 0.45, 0.9, bore=7.1), 'nitride', tp=False, wear=0.65, dens=1.2, label='cap_knurl')
    m.add('std_muzzle', lathe([(151.6, 7.2), (151.6, 8.6), (153, 8.6), (153, 7.2)], 72, (0, 0, Z), closed=True, r=0.25), 'nitride', tp=False, wear=0.65, brush='ry'); m.add('std_muzzle', lathe([(161.8, 6.9), (161.8, 8.7), (165.5, 7.9), (165.5, 6.5), (164.6, 6.5)], 72, (0, 0, Z), closed=True, r=[0.1, 0.3, 0.6, 0.3, 0.1]), 'nitride', tp=False, wear=0.65, brush='ry', dens=1.1, label='cap_front')

# ---------------------------------------------------------------- frame
BACK = smooth2([(-57.6, 36.6), (-56.4, 33.6), (-53, 32.0), (-44, 29.3), (-35, 24.7), (-29.6, 18), (-28.4, 6), (-31.4, -8), (-36.6, -24), (-42.2, -42), (-48.2, -62)], 5)
FRONT = smooth2([(4.2, -62), (9.4, -44), (14.8, -27), (17.8, -12), (21.0, -2.4), (24.0, 3.0), (27.6, 5.3), (32, 4.6), (38, 2.2), (46, 0.8), (57, 0.4), (69, 0.9), (77.6, 3.6), (82.4, 10), (85.4, 18), (88.6, 25.6)], 5)
TAIL = [(-38, FW), (-42, 12.7), (-46, 11.6), (-50, 9.8), (-54, 7.2), (-56.6, 5.0), (-58, 3.4)]     # half width of the beavertail over y
def slices(o, axis, at, only=lambda f: True):
    """Cut faces into strips: for bending, and because large faces with an opening in them do not triangulate well."""
    bm = bmesh.new(); bm.from_mesh(o.data); n = Vector((0, 0, 0)); n[axis] = 1
    for v in at: F = [f for f in bm.faces if only(f)]; bmesh.ops.bisect_plane(bm, geom=list({v for f in F for v in f.verts}) + list({e for f in F for e in f.edges}) + F, plane_co=n * float(v), plane_no=n, dist=1e-3)
    bm.to_mesh(o.data); bm.free(); return o
def beavertail(o):
    """Draw the tail in towards its end and sink a shallow valley under the hammer."""
    slices(o, 1, np.arange(-56, -37, 1.7)); slices(o, 0, np.arange(-8, 8.1, 1.6), lambda f: f.calc_center_median().y < -40.2 and f.normal.z > 0.5); Y, W = [p[0] for p in TAIL][::-1], [p[1] for p in TAIL][::-1]
    def go(x, y, z):
        if y > -38 or z < 28: return x, y, z
        top = z > 39.2 - 0.09 * (-41 - y); d = 1.7 * float(np.interp(y, [-56, -50, -44, -41], [0, 1, 1, 0.75])) * max(0, 1 - (x / 7.4) ** 2) ** 1.5 if top and y < -40.6 else 0; return x * float(np.interp(y, Y, W)) / FW, y, z - d
    return bend(o, go)
def frame(m):
    out = [(-40.5, FT), (-45, 41.9)] + smooth2([(-50, 41.6), (-53.4, 41.1), (-55.7, 40.1), (-57.1, 38.5), BACK[0]], 3)[:-1] + BACK + FRONT + [(94, 31), (138, 31), (138, FT)]; w = FW; o = prism(out, 'x', -w, w, strip=True)
    zb = lambda y, z: (z < 41.8 and y < -38) or (y < 34 and z < 34); o = bevel(o, 3.7, 5, 0.5, only=lambda e: side_edges(w, zb)(e) and not (e.verts[0].co.z < -61.9 and e.verts[1].co.z < -61.9), warn=False); o = beavertail(o)
    # dust cover: side grooves of the rail; flat machined into the side above the trigger
    o = cut(o, join([prism([(s * 10.6, 37.0), (s * 10.6, 34.9), (s * 12.2, 33.3), (s * 20, 33.3), (s * 20, 38.4), (s * 12.0, 38.4)], 'y', 97, 141) for s in (-1, 1)]), prism([(133, 30), (139, 34), (139, 30)], 'x', -20, 20))
    o = cut(o, join([prism(rnd([(40, 33.2), (90, 33.2), (92.5, 35.7), (92.5, 41), (6, 41), (6, 35.2), (34, 35.2)], [3, 2, 1.5, 1.5, 1.5, 1.5, 6]), 'x', *((FW - 0.55, 20) if s > 0 else (-20, -FW + 0.55))) for s in (1, -1)]))
    o = round_edges(o, 0.45, 2, 33, only=lambda e: not all(v.co.y < -38 for v in e.verts) and not all(23 < v.co.y < 100 and v.co.z < 32 for v in e.verts))
    # trigger guard: thinner than the frame, big finger hole
    base = rnd([(24.4, -12), (24.8, 7), (29.5, 20.5), (39, 31.5), (95.5, 31.5), (95.5, -12)], [0, 12, 12, 4, 0, 0], 6)
    side = lambda k: [(y - 0.4 * k if y > 90 else y + k * float(np.interp(z, [6, 18], [2.6, 1.0])), z - (0.12 * k if z > 25 else 0)) for y, z in base]
    side_cut = [loft([[(s * x, y, z) for y, z in side(k)] for x, k in ((5.7, 3.4), (6.6, 2.1), (8.4, 1.0), (10.8, 0.25), (13.2, 0), (30, 0))], strip=False) for s in (1, -1)]
    hole = smooth2([(31.4, 19), (32.0, 12), (35.4, 7.0), (42, 5.0), (56, 4.5), (69, 4.8), (76, 7.4), (80.0, 14), (83.4, 24), (84.0, 30.4), (80.5, 33), (56, 33), (40, 33), (35.4, 28.5)], 5, closed=True)
    o = cut(o, join(side_cut), prism(hole, 'x', -20, 20))
    guard_ = lambda e: all(abs(abs(v.co.x) - 5.7) < 0.05 and v.co.z < 31.4 and v.co.y > 24.4 for v in e.verts) and any(abs(f.normal.x) < 0.3 for f in e.link_faces)
    # magazine well, room for hammer, trigger and spring
    well = lambda z0, z1, hx, a, b, r: shear(prism(rect(0, WELL + (a + b) / 2, 2 * hx, b - a, r), 'z', z0, z1))
    o = cut(o, well(-70, 31, 11.5, -18.6, 18.6, 3.5), well(28, 50, 8.0, -18.6, 18.6, 2), shear(loft([[(x * k, WELL + (y - WELL) * k2, z) for x, y in rect(0, WELL, 23, 37.2, 3.5)] for z, k, k2 in ((-64, 1.10, 1.09), (-61.9, 1.075, 1.065), (-57.5, 1.0, 1.0), (-56, 0.98, 0.98))], strip=False)))
    o = cut(o, box((0, -27, 42), (10.0, 28, 16)), box((0, -20, 36), (10.6, 16, 20)), box((0, 49, 38), (8.6, 24, 16)), cyl(60, 141, 7.6, 'y', (0, 0, 48.9), 48)); o = cut(o, join([bevel(box((0, y, 31), (40, 5.2, 5.0)), 0.3, 1) for y in (102.5, 112.5, 122.5)]))
    o = slices(o, 1, np.arange(27.3, 99, 4.7)); o = bevel(o, 1.5, 4, 40, only=guard_, warn=False)
    f = m.add('body', o, 'anodised_grey', color=(.072, .075, .080), wear=0.6, label='frame')
    for s in (-1, 1): f.pattern('checker', rnd([(-8.4, -58), (8.4, -58), (8.4, -2), (-8.4, -2)], 2), 'y', 1.35, 0.32, border=0.8, side=1) if s > 0 else f.pattern('checker', rnd([(-8.4, -58), (8.4, -58), (8.4, 2), (-8.4, 2)], 2), 'y', 1.35, 0.32, border=0.8, side=-1)
    # guide rod, stays with the frame
    m.add('body', lathe([(60, 0), (60, 4.4), (63, 4.4), (63, 2.9), (149.2, 2.9), (149.2, 0)], 40, (0, 0, 48.9), r=[0, .3, .3, .2, .7, 0]), 'steel_dark', brush='ry', wear=0.6, dens=0.8, label='guide_rod')
    # inside: ejector, sear housing, trigger bar on the right
    m.add('body', bevel(prism(rnd([(-14, 34), (-14, 47), (-9, 50.5), (2, 50.5), (2, 47), (-6, 44), (-6, 34)], 0.8), 'x', -7.0, -5.2), 0.2, 1), 'steel_dark', tp=False, label='ejector')
    for y, z, r in ((53, 37.3, 1.9), (-12.5, 31.5, 1.7), (73.5, 37.2, 2.1)):
        for s in (-1, 1):
            if s < 0 and y == 73.5: continue
            m.add('body', pin((s * (FW - (0.55 if y > 6 else 0) - 0.05), y, z), (s, 0, 0), r, 0.42, r > 1.8), 'steel_dark', wear=1.2, brush='rx', dens=1.2)
    m.add('body', rollpin((-(FW - 0.1), -40.5, -55.4), (-1, 0, 0), 1.3, 0.15), 'steel_dark'); m.add('body', rollpin((FW - 0.1, -40.5, -55.4), (1, 0, 0), 1.3, 0.15), 'steel_dark')
    # takedown lever, left
    t = [orient(lathe([(0, 0), (0, 4.5), (3.0, 4.5), (3.0, 3.4), (2.6, 3.0), (2.6, 0)], 48, axis='z', r=0.35), (-(FW - 0.8), 73.5, 37.2), (-1, 0, 0)), round_edges(prism(rnd([(72.0, 40.4), (72.0, 34.2), (76, 33.6), (86.2, 34.4), (87.4, 36.4), (86.2, 38.6), (77, 40.8)], 1.2), 'x', -(FW + 1.3), -(FW - 0.45)), 0.4, 3)]
    t[1] = cut(t[1], join([prism([(-(FW + 1.8), y - 0.6), (-(FW + 1.8), y + 0.6), (-(FW + 0.6), y)], 'z', 30, 48) for y in (80.4, 82.2, 84.0)])); m.add('body', join(t), 'nitride', wear=0.65, dens=1.2, label='takedown')
    m.mark(marks.text('ARA STAHLWERK', 1.7), (FW - 0.55, 24, 38.2), (1, 0, 0), kind='laser', on=f)
    for s in (-1, 1): m.mark(marks.symbol('one', 3.0), (s * FW, -31.6, 37.6), (s, 0, 0), kind='engrave', depth=0.14, color=(.55, .03, .015), on=f)
def grips(m):
    P = rnd([(-20.6, 26.6), (6, 26.6), (11.2, 23.4), (12.4, 14), (18.4, 8.6), (19.4, 2), (12.0, -14), (6.4, -34), (0.4, -56.6), (-41.0, -56.6), (-36.4, -40), (-30.6, -22), (-25.0, -4), (-23.6, 10), (-23.9, 20)], [4, 4, 5, 6, 3, 4, 10, 20, 4, 4, 20, 20, 15, 12, 5], 6)
    for s in (-1, 1):
        o = prism(P, 'x', 0, 3.6); c = []
        for y, z in ((-7.5, 18.2), (-24.2, -46)): c.append(orient(cyl(1.5, 9, 3.6, 'z', n=40), (0, y, z), (1, 0, 0)))
        o = bevel(o, 2.0, 4, 50, only=lambda e: all(v.co.x > 3.5 for v in e.verts), warn=False)
        o = cut(o, join(c)); o = grid(o); mid = lambda z: -9.0 + TAN * (z + 14)
        def dome(x, y, z):
            d = (y - mid(z)) / 24; k = x / 3.6; return (x + k * (2.3 * max(0, 1 - d * d) + 0.5 * math.exp(-((z + 8) / 22) ** 2)), y, z)
        bend(o, dome); bevel(o, 0.25, 2, 50, warn=False); move(o, (FW - 0.25, 0, 0)); o = o if s > 0 else mirror_x(o); g = m.add('body', o, 'polymer', color=(.018, .025, .026), wear=0.8, dirt=0.8, brush=None, label='grip_' + 'lr'[s > 0])
        inner = rnd([(-18.5, 9), (15.6, 4), (9.0, -14), (3.6, -34), (-1.2, -52.6), (-35.2, -52.6), (-32.4, -40), (-26.8, -22), (-21.4, -4)], 3); g.pattern('checker', inner, 'x', 1.9, 0.42, border=1.1, side=s)
        m.mark(marks.crystal(10.5, 0.045), (s * (FW + 5.4), 3.6, 17.2), (s, 0, 0), kind='emboss', depth=0.35, on=g)
        for (y, z), a in zip(((-7.5, 18.2), (-24.2, -46)), (13, 41)): m.add('body', screw((s * (FW + 2.9), y, z), (s, 0, 0), 3.15, 1.5, 'torx', 'button', turned=a), 'steel_dark', wear=1.2, dens=1.2, twin='gripscrew')
def mirror_x(o): c = flipx(o); bpy.data.objects.remove(o); return c
def grid(o, step=3.0):
    """Cut large faces into strips so that they can be bent."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    for ax, lo, hi in ((1, -42, 21), (2, -57, 27)):
        n = Vector((0, 1, 0)) if ax == 1 else Vector((0, 0, 1)); v = lo + 0.37
        while v < hi: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * v, plane_no=n, dist=1e-4); v += step
    bm.to_mesh(o.data); bm.free(); return o
# ---------------------------------------------------------------- controls
def controls(m):
    path = smooth2([(51.6, 40), (52.2, 35.5), (50.0, 29.5), (47.6, 23.5), (48.6, 17.0), (52.4, 11.6)], 7); t = prism(rnd(band(path, [6.4 - 2.4 * i / (len(path) - 1) for i in range(len(path))]), 1.9, 5), 'x', -3.7, 3.7); t = union(t, cyl(-3.7, 3.7, 2.02, 'x', (0, path[-1][0], path[-1][1]), 28)); m.add('trigger', bevel(t, 1.3, 4, 40, only=side_edges(3.7, lambda y, z: True), warn=False), 'nitride', wear=0.9, brush='z', dens=1.2, label='trigger')
    # hammer: ring above a slim neck, thumb side with cross grooves
    H = rnd([(-28.6, 30), (-37.6, 29.6), (-40.8, 38), (-44.6, 48.5), (-49.6, 54.4), (-54.6, 59.2), (-57.0, 65.0), (-54.8, 69.8), (-49.6, 70.4), (-44.6, 68.4), (-40.55, 67.4), (-40.55, 55.8), (-37.6, 49), (-30.2, 38)], [4, 4, 14, 8, 8, 6, 5, 3, 5, 6, 0.8, 1.2, 8, 6], 6); h = prism(H, 'x', -4.0, 4.0); h = cut(h, prism(circle(-48.2, 62.0, 3.7, 40), 'x', -9, 9)); path = smooth2([(-55.4, 60.2), (-57.0, 65.0), (-55.0, 69.6), (-50.4, 70.4), (-46.6, 69.2)], 24)
    d = np.r_[0, np.cumsum([math.dist(p, q) for p, q in zip(path, path[1:])])]; g = [cyl(-9, 9, 0.62, 'x', (0, np.interp(t, d, [p[0] for p in path]), np.interp(t, d, [p[1] for p in path])), 14) for t in np.arange(0.8, d[-1], 1.7)]
    h = cut(round_edges(h, 0.8, 3, 40), join(g)); m.add('hammer', h, 'nitride', wear=0.8, brush='x', dens=1.4, label='hammer')
    for s in (-1, 1): m.add('hammer', pin((s * 3.9, -33.5, 34.5), (s, 0, 0), 2.6, 0.5), 'steel', tp=False)
    # safety and decocker, both sides: hub, arm, thumb shelf
    for s in (-1, 1):
        hub = orient(lathe([(0.25, 0), (0.25, 5.1), (2.9, 5.1), (2.9, 0)], 56, axis='z', r=0.45), (FW - 0.2, -23, 35.5), (1, 0, 0)); arm = round_edges(prism(rnd([(-24, 39.6), (-22, 31.4), (-12, 33.4), (-3.6, 34.6), (1.6, 36.8), (1.2, 40.8), (-12, 41.0)], [3, 4, 6, 5, 2, 1.4, 4]), 'x', FW + 0.15, FW + 1.9), 0.4, 3)
        shelf = prism(rnd([(-15.4, 36.0), (-6, 36.0), (2.0, 37.0), (1.6, 41.0), (-15.4, 41.0)], [2, 3, 1.6, 1.4, 2]), 'x', FW + 1, FW + (5.4 if s < 0 else 4.4)); shelf = round_edges(shelf, 0.7, 3); shelf = cut(shelf, join([prism([(y - 0.62, 41.6), (y + 0.62, 41.6), (y, 40.2)], 'x', FW + 2.0, FW + 9) for y in [-13.2 + i * 1.75 for i in range(8)]]))
        a = join([hub, arm, shelf]); a = a if s > 0 else mirror_x(a); m.add('safety', a, 'nitride', wear=0.4, dens=1.3, label='safety_' + 'lr'[s > 0])
        m.add('safety', pin((s * (FW + 2.65), -23, 35.5), (s, 0, 0), 2.3, 0.45), 'steel_dark', brush='rx', wear=1.3, dens=1.2)
    # slide stop: long flat spring-steel lever with a fluted pad
    F = FW - 0.55; c = round_edges(prism(rnd([(8.6, 41.6), (8.6, 37.6), (13, 36.6), (40, 35.4), (43, 33.6), (49, 33.6), (50.8, 37), (49, 40.4), (34, 41.0), (24, 41.6)], [1.2, 1.4, 4, 5, 3, 3, 3, 3, 6, 3]), 'x', -(F + 1.75), -(F + 0.1)), 0.4, 3); pad = round_edges(prism(rnd([(8.4, 41.8), (8.4, 37.4), (13, 36.4), (21.6, 36.9), (22.6, 41.8)], [1.2, 1.4, 2, 2, 1]), 'x', -(F + 3.9), -(F + 0.8)), 0.6, 3)
    pad = cut(pad, join([prism([(-(F + 4.4), y - 0.75), (-(F + 4.4), y + 0.75), (-(F + 3.0), y)], 'z', 30, 48) for y in [10.8 + i * 1.95 for i in range(6)]])); m.add('catch', join([c, pad]), 'nitride', wear=0.65, dens=1.3, label='slide_stop'); m.add('catch', pin((-(F + 1.65), 46, 37), (-1, 0, 0), 2.2, 0.4), 'steel_dark', brush='rx', wear=1.2, dens=1.2)
    m.add('body', orient(lathe([(-0.4, 0), (-0.4, 3.2), (1.0, 3.2), (1.0, 0)], 40, axis='z', r=0.35), (F, 46, 37), (1, 0, 0)), 'steel_dark', brush='rx', dens=1.2, label='stop_pin')
    # magazine release: knurled button through the frame
    m.add('release', knurl((-(FW - 1), 20.5, 16.5), (-1, 0, 0), 5.0, 4.2, 1.25, 0.4, 0.7), 'nitride', wear=0.65, dens=1.4, label='release_button').pattern('checker', circle(20.5, 16.5, 3.5, 24), 'x', 1.2, 0.35, border=0.5, side=-1); m.add('release', orient(lathe([(-1, 0), (-1, 3.4), (1.2, 3.4), (1.2, 2.3), (0.7, 1.9), (0.7, 0)], 40, axis='z', r=0.2), (FW - 0.6, 20.5, 16.5), (1, 0, 0)), 'steel_dark', brush='rx', label='release_end')
# ---------------------------------------------------------------- magazine
def shell_groove(q):
    """Finger line round the floor plate."""
    k = lambda s: [(x * s, -20.7 + (y + 20.7) * s, ) for x, y in q]; f = lambda p, z: [(u, v - 0.10 * (72.2 + z - 9.6) * -1 * 0, z) for u, v in p]; return loft([f(k(1.2), -66.2), f(k(1.2), -64.9), f(k(0.955), -65.2), f(k(0.955), -65.9)], closed=True, strip=False)
def magazine(m):
    half = [(0, -66), (11.0, -66), (11.0, 28), (7.3, 41), (7.3, 53.4), (5.6, 55.0), (0, 55.0)]; o = prism(rnd(mirror(half), [0, 0, 6, 6, 2.2, 1, 0, 1, 2.2, 6, 6, 0], 5), 'y', WELL - 17.9, WELL + 17.9)
    o = bevel(o, 3.2, 5, 60, only=lambda e: abs(e.verts[0].co.y - e.verts[1].co.y) < 0.01 and abs(e.verts[0].co.x) > 5.3 and abs(e.verts[1].co.x) > 5.3 and max(v.co.z for v in e.verts) < 54, warn=False)
    o = cut(o, prism(rnd(mirror([(0, 36), (6.35, 36), (6.35, 52.4), (5.0, 53.9), (0, 53.9)]), [0, 0, 1.5, 0.6, 0, 0.6, 1.5, 0]), 'y', WELL - 16.9, WELL + 16.9), box((0, WELL + 2, 56), (8.7, 40, 8)), prism([(WELL + 9, 58), (WELL + 9, 53.4), (WELL + 14, 44.5), (WELL + 22, 44.5), (WELL + 22, 58)], 'x', -9, 9))
    holes = [(y, -46 + i * 11.4) for i in range(7) for y in (WELL - 9.6,)]; o = cut(o, join([orient(cyl(-1.2, 3, 1.9, 'z', n=28), (s * 11.0, y, z), (s, 0, 0)) for y, z in holes for s in (-1, 1)]), join([prism(rnd([(WELL + 2, -52), (WELL + 9, -52), (WELL + 9, 22), (WELL + 2, 22)], 3), 'x', s * 10.5, s * 14) for s in (-1, 1)]))
    b = m.add('std_magazine', round_edges(shear(o), 0.3, 2, 35), 'blued', wear=0.45, brush='z', dens=0.7, label='mag_body')
    m.add('std_magazine', join([orient(cyl(0, 0.7, 1.75, 'z', n=20), (s * 9.75, y + TAN * z, z), (s, 0, 0)) for y, z in holes for s in (-1, 1)]), 'brass', dens=0.6, tp=False)
    ys = WELL + TAN * 49.6 - 16.4
    for x, z, kind in ((0, 48.0, '45'), (0, 36.2, '45')):
        for ob, mat in zip(cartridge(kind, (x, ys - TAN * (48 - z), z), (0, 1, 0), 36), ('brass', 'copper', 'brass')): m.add('std_magazine', ob, mat, brush='ry', tp=False, wear=0.6, dens=0.9 if z > 40 else 0.4, label='round')
    q = rnd([(-13.2, -46.6), (13.2, -46.6), (13.2, 5.2), (-13.2, 5.2)], [8, 8, 7, 7], 7); f = bend(prism(q, 'z', 0, 9.6), lambda x, y, z: (x * (1 + 0.012 * z / 9.6), y - 0.10 * (9.6 - z) + (1.4 if y > 0 else 0) * (1 - z / 9.6), -72.2 + z + (y + 20) * 0.028 * (1 - z / 9.6))); f = round_edges(f, 1.0, 3, 40); f = cut(f, shell_groove(q))
    fp = m.add('std_magazine', f, 'polymer', color=(.021, .022, .022), wear=1.1, label='floorplate'); m.mark(marks.text('12', 3.0), (-13.0, -21, -68.9), (-1, 0, 0), kind='emboss', depth=0.3, on=fp); m.mark(marks.text('.45', 3.0), (13.0, -21, -68.9), (1, 0, 0), kind='emboss', depth=0.3, on=fp)
    m.add('std_magazine', orient(lathe([(-0.5, 0), (-0.5, 3.1), (0.5, 3.1), (0.5, 0)], 32, axis='z', r=0.4), (0, -18.6, -72.1), (0, 0, -1)), 'steel_dark', brush='rz', label='floor_catch')
def build(m):
    nodes(m); slide(m); sights(m); barrel(m); frame(m); grips(m); controls(m); magazine(m)
class Gun(Model):
    def add(s, node, obj, mat, **k):
        """Faces with several openings are cut into triangles safely (helper of the Amboss 6)."""
        sys.path.append('/home/user/ara/tools/weapons/amboss6'); from dims import whole; n, w = whole(obj); w and print(f'{k.get("label")}: {w} faces filled wrongly'); return super().add(node, obj, mat, **k)
M = Gun('dorn45', size=4096, density=9, out=os.environ.get('OUT_DIR'))
if __name__ == '__main__':
    from kit import glb; import subprocess, json; full = glb.run
    EYES = '-0.085,0.14,0.36>-0.08,0.1,-0.64>50>1;0,0.084,0.3>0,0.08,-0.7>40>1;-0.2,0.2,0.2>0,0.03,0>50>0.8;0.25,0.12,0.12>0,0.03,-0.03>50>0.8;-0.26,0.06,0>0,0.02,-0.03>50>0.8;-0.15,0.12,-0.35>0,0.05,-0.1>50>0.6;-0.15,-0.2,0.1>0,0,0>50>0.5'
    def go(m, o): full(m, o); subprocess.run(['node', '/home/user/ara/tools/weapons/amboss6/thin.mjs', f'{m.work}/raw/dorn45.glb', f'{m.out}/dorn45.glb', '31900', json.dumps({**dict(std_magazine_mesh=.7, std_barrel_mesh=.5), '@-16,-15,10': .25, '@0,-5,2': .4, 'hidden:std_barrel_mesh': .15, '@0,62,-163': .4, '@0,62,-164': .4, '@16,-15,10': .25}), EYES], check=True)
    glb.run = go; M.run(build)      # first-person file under 32,000 triangles
