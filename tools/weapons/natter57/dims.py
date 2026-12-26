"""Natter 57: measures shared by the gun and its parts (mm, gun space: x right, y muzzle, z up, origin in the palm)."""
B = 66.0                    # bore
TOP = 125.0                 # top of the rail; line of sight = TOP + 38
P = 10.01                   # rail pitch; a slot is centred on y = 60 and on every pitch from there
slot = lambda k: 60 + k * P
W = 23.5                    # half width of the polymer chassis; the metal upper reaches 28
DECK = 84.0                 # floor under the magazine
ARCH = (-27.0, 138.0)       # metal upper with the bridge over the magazine
SEAT = 138.0                # sock_barrel: the barrel leaves the upper here
SHOULDER = 186.0            # sock_muzzle: barrel shoulder, thread 186..200.5, radius 6.35
MUZZLE = 230.0              # front of the standard flash hider
BUTT = -277.0
MAG = (0, -190, 88)         # pivot of the magazine: the rear lower edge, where it tips up out of the gun
MAGY = (-211.0, 61.0)       # rear and front end of the magazine
FACE = -128.0               # bolt face, end of the chamber
FOLD = (0, 118, 38)         # hinge of the front grip: +90 degrees about X folds it forward under the barrel
SHELL = (.070, .076, .055)  # polymer of the chassis, linear: dark olive grey
BLK = (.020, .021, .022)
ROWS = (94.3, 101.0); PITCH_R = 8.6; FIRST = -157.0; PER_ROW = 20   # rounds in the magazine: height of the two layers, spacing, middle of the first round to be fired
def stad(cx, cy, w, h, lean=0, n=6):
    """Slot with round ends, without the tiny straight edges that stop a bevel. lean shears it along the first coordinate."""
    import math; r = min(w, h) / 2; L = max(w, h) / 2 - r; out = []
    for k in (0, 1):
        for i in range(n + 1):
            a = math.pi * (i / n + k); u, v = r * math.cos(a), r * math.sin(a) + (L if k == 0 else -L)
            if w > h: u, v = v, -u
            out.append((cx + u + lean * v / h, cy + v))
    return out
from leanparts import bevel, bevel_at, screw, pin, qd, rail    # few triangles, same looks
def tiny(at, axis, r=2.4, h=.8):
    """Small screw head with a six-pointed socket, 84 triangles."""
    import math; from kit import geo; c = lambda i, k, z: (k * math.cos(math.tau * i / 12), k * math.sin(math.tau * i / 12), z); st = lambda k: (lambda i: r * k * (.58 if i % 2 == 0 else .44))
    rings = [[c(i, r, -.4) for i in range(12)], [c(i, r, h * .55) for i in range(12)], [c(i, r * .74, h) for i in range(12)], [c(i, st(1)(i), h) for i in range(12)], [c(i, st(.94)(i), h - r * .45) for i in range(12)]]; return geo.orient(geo.turn(geo.loft(rings), 'Z', 17), at, axis)
def split(o, *preds):
    """Take faces out of an object, one new object per pred(centre, normal): inside walls get their own, lower texel density. Returns [rest, first, ...]."""
    import bmesh; from kit import geo; out = []
    for p in preds:
        bm = bmesh.new(); bm.from_mesh(o.data); b2 = bm.copy(); bm.normal_update(); b2.normal_update()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if p(f.calc_center_median(), f.normal)], context='FACES'); bmesh.ops.delete(b2, geom=[f for f in b2.faces if not p(f.calc_center_median(), f.normal)], context='FACES')
        bm.to_mesh(o.data); bm.free(); out.append(geo.obj(b2, fix=False))
    return [o] + out
def sides(fn): return [fn(s) for s in (-1, 1)]
def slices(o, *planes):
    """Cut a large shell into pieces, [(axis, position), ...] one after the other from what is left below it: smaller charts fill the texture much better. Paint is projected in 3D, so nothing shows."""
    import bmesh; out = []
    for ax, v in planes:
        n = [0, 0, 0]; n['xyz'.index(ax)] = 1; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=[c * v for c in n], plane_no=n, dist=1e-3); bm.to_mesh(o.data); bm.free(); o, up = split(o, lambda c, _: getattr(c, ax) > v); out.append(up)
    return out + [o]
