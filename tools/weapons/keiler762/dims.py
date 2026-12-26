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
from leanparts import rail      # bevels only on the lands
def sides(r): return 14 if r < 3 else 18 if r < 4.6 else 24 if r < 7.7 else 32 if r < 10.6 else 40
def lathe(prof, n=64, at=(0, 0, 0), axis='y', closed=False, wob=None, r=0, rn=1):
    """Turned part with as many sides as its size needs and one step per rounded corner: the first-person model has 32,000 triangles."""
    return geo.lathe(prof, min(n, sides(max(q for _, q in prof))), at, axis, closed, wob, r, min(rn, 1))
def linspace(a, b, n): return [a + (b - a) * i / (n - 1) for i in range(n)]
def rivet(at, axis, r=3.3, h=1.5, n=18): return orient(geo.lathe([(-.6, r + .1), (.15, r + .1), (h * .62, r * .8), (h, r * .3), (h, 0)], 16, axis='z'), at, axis)      # hammered head on a sunk edge
def pin(at, axis, r=2.5, h=0.5, dish=True):
    p = [(-.6, r), (h * .6, r), (h, r * .88)]; return orient(lathe(p + ([(h, r * .6), (h - .4, r * .5), (h - .4, 0)] if dish else [(h * 1.15, r * .45), (h * 1.18, 0)]), 18, axis='z'), at, axis)
def rollpin(at, axis, r=1.6, h=.25): return orient(cut(lathe([(-.6, r), (h - .15, r), (h, r - .15), (h, r * .62), (-.5, r * .55), (-.5, 0)], 16, axis='z'), box((r, 0, 0), (r * 2, r * .3, 3))), at, axis)
def screw(at, axis, r=3.0, h=1.8, kind='torx', head='cap'):
    if kind != 'slot':      # socket head: twelve sides, clean hexagon
        ring = lambda f, z: [(f(i) * math.cos(PI * i / 6), f(i) * math.sin(PI * i / 6), z) for i in range(12)]; six = lambda i: r * (.52 if i % 2 == 0 else .45); c = lambda v: (lambda i: v)
        return orient(turn(loft([ring(c(r), -.5), ring(c(r), h * .72), ring(c(r * .84), h), ring(six, h), ring(six, h - min(h * .8, r * .55))]), 'Z', 17), at, axis)
    o = lathe([(-1.2, 0), (-1.2, r), (h * .3, r), (h * .75, r * .84), (h, r * .5), (h * 1.05, 0)], 20, axis='z'); return orient(turn(cut(o, box((0, 0, h * .2 + 2), (3 * r, r * .3, 4))), 'Z', 24), at, axis)      # the slot ends inside the head
def flat(half, r, n=5): p = mirror(half); return rnd(p, r + r[1:-1][::-1], n) if isinstance(r, list) else rnd(p, r, n)
def weld(path, r):
    """Hand-laid seam: a bead whose thickness ripples."""
    P = [Vector(p) for p in path]; rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = Vector((0, 0, 1)) - t * t.z; u = (u if u.length > .05 else Vector((1, 0, 0))).normalized(); s = t.cross(u); q = r * (1 + .16 * math.sin(i * 2.1) + .07 * math.sin(i * 5.3)); rings.append([p + s * (q * math.cos(2 * PI * k / 6)) + u * (q * math.sin(2 * PI * k / 6)) for k in range(6)])
    return loft(rings)
def unfold(o):
    """A face with many openings can be triangulated across them. Faces where that happens are divided until every piece comes out clean."""
    import bmesh; import numpy as np
    from mathutils import Vector
    for _ in range(9):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); n = len(bm.faces); real = np.array([f.calc_area() for f in bm.faces]); t = bm.copy(); lay = t.faces.layers.int.new('src')
        for i, f in enumerate(t.faces): f[lay] = i
        bmesh.ops.triangulate(t, faces=t.faces, quad_method='BEAUTY', ngon_method='BEAUTY'); got = np.bincount([f[lay] for f in t.faces], [f.calc_area() for f in t.faces], n); t.free()
        bad = [bm.faces[i] for i in np.flatnonzero((got > real * 1.003 + .4) & np.array([len(f.verts) > 4 for f in bm.faces]))]
        if not bad: bm.free(); return o
        for f in bad:
            if not f.is_valid: continue
            P = [v.co for v in f.verts]; lo = Vector([min(p[i] for p in P) for i in range(3)]); hi = Vector([max(p[i] for p in P) for i in range(3)]); a = max(range(3), key=lambda i: hi[i] - lo[i]); no = Vector((0, 0, 0)); no[a] = 1
            bmesh.ops.bisect_plane(bm, geom=[f, *f.edges, *f.verts], dist=1e-4, plane_co=lo + (hi - lo) * .5137, plane_no=no)
        bm.to_mesh(o.data); bm.free()
    print(f'{o.name}: {len(bad)} folded faces remain', flush=True); return o
