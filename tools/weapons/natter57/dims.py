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
SHELL = (.040, .046, .036)  # polymer of the chassis, linear: dark olive grey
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
def bevel(o, *a, **k):
    """The kit's bevel; a warning names the line that asked for it."""
    import io, sys, contextlib; from kit import geo
    s = io.StringIO()
    with contextlib.redirect_stdout(s): o = geo.bevel(o, *a, **k)
    if s.getvalue(): f = sys._getframe(1); f = f if f.f_code.co_name != 'bevel_at' else f.f_back; print(f'{f.f_code.co_filename.split("/")[-1]}:{f.f_lineno} {s.getvalue().strip()[:70]}', flush=True)
    return o
def bevel_at(o, w, region, seg=2, ang=35):
    """Bevel only the edges whose middle lies in region(x, y, z): for openings cut after the outside is finished."""
    return bevel(o, w, seg, ang, only=lambda e: region(*((e.verts[0].co + e.verts[1].co) / 2)))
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
