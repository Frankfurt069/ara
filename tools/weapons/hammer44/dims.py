"""Shared measures of the HAMMER 44 in mm (x right, y to the muzzle, z up, origin in the palm)."""
import sys; sys.path.insert(0, '/home/user/ara/tools/weapons')
from kit import *
B = 78.0                       # bore line
R = 13.9                       # radius of the chamber circle
A = B - R                      # axis of the cylinder
CR, CY0, CY1 = 21.8, 29.0, 72.0  # cylinder: radius, rear and front face
SHIELD, WIN = 27.0, 76.4       # rear and front wall of the frame window
FRONT = 85.0                   # front of the frame, seat of the barrel (sock_barrel)
TOP, UNDER = 95.0, 86.8        # top strap
W = 9.2                        # half width of the frame
PX, PZ = -4.9, 38.0            # hinge line of the crane, parallel to the bore. Open = 100 degrees to the left
SHOULDER, MUZZLE = 206.0, 218.5  # thread 206..217, radius 8
AIM = 103.0                    # top edge of the sights
TRIG = (31.5, 37.0)            # trigger hinge (y, z)
HAM = (1.0, 50.0)              # hammer hinge (y, z)
STEEL_, DARK = 'stainless', 'nitride'  # stainless: hammer44.py
INK = (.022, .021, .020)       # old oil and dirt in the engravings
def tidy(o, w, seg=2, ang=32, only=None, short=0.45, warn=True):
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
    if geo.solid(o)[0]: print(f'tidy: short edges could not be merged ({w})', flush=True); o.data = old.copy()
    o = bevel(o, w, seg, ang, only=only, warn=warn)
    if geo.solid(o)[0]: print(f'tidy: left sharp ({w})', flush=True); o.data = old
    return o
def slices(o, axis, at, only=lambda f: True):
    """Cut faces into strips, for bending."""
    bm = bmesh.new(); bm.from_mesh(o.data); n = Vector((0, 0, 0)); n[axis] = 1
    for v in at: F = [f for f in bm.faces if only(f)]; bmesh.ops.bisect_plane(bm, geom=list({v for f in F for v in f.verts}) + list({e for f in F for e in f.edges}) + F, plane_co=n * float(v), plane_no=n, dist=1e-3)
    bm.to_mesh(o.data); bm.free(); return o
def chamber(i, r=R): a = math.radians(90 + 60 * i); return r * math.cos(a), A + r * math.sin(a)
