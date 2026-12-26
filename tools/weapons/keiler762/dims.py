"""Keiler 762: measures shared by the gun and its parts (mm, gun space: x right, y muzzle, z up, origin in the palm)."""
import bmesh, math, io, sys, contextlib
from kit import geo, parts as _p
from kit.geo import *
B = 75.0                    # bore
GAS = 99.0                  # gas tube and piston
TOP = 117.0                 # top of the rail; optics look along TOP + 38
SIGHT = 130.0               # open sights
P = 10.01
slot = lambda k: 60 + k * P # a rail slot is centred on y = 60
RECV = (-64.0, 178.0); HW = 17.0; ZB, ZT = 32.0, 84.0      # receiver: ends, half width, bottom and top edge
COVER = (-57.0, 176.2)      # 0.3 in front of it stands the sight block
SEAT = 178.0                # sock_barrel
HG = (179.6, 360.0)         # wooden handguard
CAP = (359.6, 371.0)        # its steel front cap
BLOCK = (379.0, 413.0)      # gas block with the front sight; barrel journal radius 9.0. kurz/lang must keep it
SHOULDER, MUZZLE = 545.0, 594.0      # thread 545..560, radius 7.0
MAG = (0.0, 124.0, 40.0)    # pivot of the magazine: middle of the well
BUTT = -279.0
POLY = (.028, .0225, .0205) # plum-black polymer
WOOD = (.58, .27, .115)     # oiled, reddish walnut
def bevel(o, w=.6, seg=2, ang=35, only=None, warn=True):
    """The kit's bevel; a warning names the line that asked for it."""
    s = io.StringIO(); seg = 1 if w <= .95 else min(2, seg)      # weighted normals make one step look round (see leanparts.py)
    with contextlib.redirect_stdout(s): o = geo.bevel(o, w, seg, ang, only, warn)
    if s.getvalue(): f = sys._getframe(1); print(f'{f.f_code.co_filename.split("/")[-1]}:{f.f_lineno} {s.getvalue().strip()[:80]}', flush=True)
    return o
def cut(o, *c, **k):
    s = io.StringIO()
    with contextlib.redirect_stdout(s): o = geo.cut(o, *c, **k)
    if s.getvalue(): f = sys._getframe(1); print(f'{f.f_code.co_filename.split("/")[-1]}:{f.f_lineno} {s.getvalue().strip()[:120]}', flush=True)
    return o
def union(o, *c): return cut(o, *c, op='UNION')
def bevel_at(o, w, region, seg=2, ang=35): return bevel(o, w, seg, ang, only=lambda e: region(*((e.verts[0].co + e.verts[1].co) / 2)))
def part(o, pred):
    """Take the faces with pred(centre, normal) out as an object of their own: insides get fewer texels. Returns (rest, taken)."""
    t = copy(o)
    for q, keep in ((o, False), (t, True)):
        bm = bmesh.new(); bm.from_mesh(q.data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if bool(pred(f.calc_center_median(), f.normal)) != keep], context='FACES'); bm.to_mesh(q.data); bm.free()
    return o, t
def facing_in(x, z, rmax): return lambda c, n: math.hypot(c.x - x, c.z - z) < rmax and n.x * (c.x - x) + n.z * (c.z - z) < -0.35 * math.hypot(c.x - x, c.z - z)
def linspace(a, b, n): return [a + (b - a) * i / (n - 1) for i in range(n)]
def rivet(at, axis, r=3.3, h=1.5, n=18): return orient(lathe([(-.6, r + .15), (0, r + .15), (.25, r), (h * .55, r * .86), (h * .9, r * .5), (h, 0)], n, axis='z'), at, axis)      # hammered head on a sunk edge
def pin(at, axis, r=2.5, h=0.5, dish=True):
    p = [(-.6, r), (h * .6, r), (h, r * .88)]; return orient(lathe(p + ([(h, r * .6), (h - .4, r * .5), (h - .4, 0)] if dish else [(h * 1.15, r * .45), (h * 1.18, 0)]), 22, axis='z'), at, axis)
def rollpin(at, axis, r=1.6, h=.25): return _p.rollpin(at, axis, r, h, 16)
def screw(at, axis, r=3.0, h=1.8, kind='torx', head='cap'):
    if kind != 'slot': return _p.screw(at, axis, r, h, kind, head, 24)
    o = lathe([(-1.2, 0), (-1.2, r), (h * .3, r), (h * .75, r * .84), (h, r * .5), (h * 1.05, 0)], 32, axis='z'); return orient(turn(cut(o, box((0, 0, h * .2 + 2), (3 * r, r * .3, 4))), 'Z', 24), at, axis)      # the slot ends inside the head
def flat(half, r, n=5): p = mirror(half); return rnd(p, r + r[1:-1][::-1], n) if isinstance(r, list) else rnd(p, r, n)
def weld(path, r):
    """Hand-laid seam: a bead whose thickness ripples."""
    P = [Vector(p) for p in path]; rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = Vector((0, 0, 1)) - t * t.z; u = (u if u.length > .05 else Vector((1, 0, 0))).normalized(); s = t.cross(u); q = r * (1 + .16 * math.sin(i * 2.1) + .07 * math.sin(i * 5.3)); rings.append([p + s * (q * math.cos(2 * PI * k / 6)) + u * (q * math.sin(2 * PI * k / 6)) for k in range(6)])
    return loft(rings)
