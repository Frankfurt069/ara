"""Lanze 338: measures shared by the gun and its parts (mm, gun space: x right, y muzzle, z up, origin in the palm)."""
import math
B = 80.0                    # bore
TOP = 116.5                 # top of the rail; line of sight = TOP + 38
P = 10.01                   # rail pitch; a slot is centred on y = 50 and on every pitch from there
slot = lambda k: 50 + k * P
RECV = (-6.0, 246.0)        # receiver (steel)
PORT = (106.0, 208.0)       # ejection port
BREECH = 212.0              # face of the closed bolt
SEAT = 246.0                # sock_barrel: the barrel leaves the receiver here
FORE = (249.0, 516.0)       # handguard, inside clear radius 22 round the bore
ARCA = 43.8                 # lower face of the dovetail = sock_under
SHOULDER = 800.0            # sock_muzzle: barrel shoulder, thread 800..817, radius 9
MUZZLE = 890.0              # front of the standard brake
MAG = (0, 155.0, 40)        # pivot of the magazine; body 30 x 100, y 105..205
HINGE = -60.0               # sock_stock: everything behind belongs to std_stock
SX, SZ = -15.5, 48.0        # hinge pin (vertical) and its middle height
BUTT = -314.0
STROKE = 118.0              # travel of the bolt; it turns 60 degrees (node `charge`) before it slides (node `bolt`)
OLIVE = (.105, .100, .062)  # coat of chassis and handguard, linear
BLK = (.022, .0225, .024)   # polymer and rubber
GREY = (.040, .041, .042)
def bevel(o, w=.6, seg=2, ang=35, only=None):
    """The kit's bevel. One very short edge holds back the width of all others, so on a warning short edges are pulled together and it is tried again.
    A warning that remains names the line that asked for it."""
    import io, sys, contextlib; from kit import geo
    keep = o.data.copy(); f = sys._getframe(1); f = f.f_back if f.f_code.co_name == 'bevel_at' else f; last = ''
    for short in (0, .35, .7, 1.1):
        if short: old = o.data; o.data = keep.copy(); geo.bpy.data.meshes.remove(old); merge_short(o, w * short, ang, only)
        s = io.StringIO()
        with contextlib.redirect_stdout(s): geo.bevel(o, w, seg, ang, only=only)
        last = s.getvalue()
        if not last: break
    geo.bpy.data.meshes.remove(keep)
    if last: print(f'{f.f_code.co_filename.split("/")[-1]}:{f.f_lineno} {last.strip()[:80]}', flush=True)
    return o
def merge_short(o, length, ang=35, only=None):
    import bmesh
    for _ in range(5):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); lim = math.radians(ang)
        E = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_length() < length and any(q.calc_face_angle(0) > lim for v in e.verts for q in v.link_edges if len(q.link_faces) == 2) and (only is None or only(e))]
        if not E: bm.free(); return
        used = set()
        for e in sorted(E, key=lambda e: e.calc_length()):
            if any(v in used for v in e.verts): continue
            used |= set(e.verts); q = max(e.verts, key=lambda v: sum(x.calc_face_angle(0) > lim for x in v.link_edges if len(x.link_faces) == 2)).co.copy()
            for v in e.verts: v.co = q
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-4); bm.to_mesh(o.data); bm.free()
def bevel_at(o, w, region, seg=2, ang=35):
    """Bevel only the edges whose middle lies in region(x, y, z): for openings cut after the outside is finished."""
    return bevel(o, w, seg, ang, only=lambda e: region(*((e.verts[0].co + e.verts[1].co) / 2)))
