"""Marder 308: measures shared by the gun and its parts (mm, gun space: x right, y muzzle, z up, origin in the palm)."""
import math
B = 84.0                    # bore
TOP = 118.5                 # top of the rail; line of sight = TOP + 38
P = 10.01                   # rail pitch; a slot is centred on y = 60 and on every pitch from there
slot = lambda k: 60 + k * P
RECV = (-36.0, 183.0)       # upper receiver
HG = (184.4, 540.0)         # free-float tube, inside radius 22.4 round the bore
TR, FLAT = 25.2, 23.2       # tube: outer radius, distance of the side flats from the middle
ARCA = 51.6                 # lower face of the dovetail = sock_under
TOWER = (-53.0, -37.0)      # rear ring of the lower receiver
PLATE = -56.6               # back of the end plate = sock_stock; everything behind belongs to std_stock
SEAT = 184.0                # sock_barrel: the barrel leaves the receiver here
GAS = (452.0, 480.0)        # gas block, journal radius 11.1. kurz/lang must keep it
SHOULDER = 640.0            # sock_muzzle: barrel shoulder, thread 640..656, radius 7.9
MUZZLE = 694.0              # front of the standard muzzle device
BUTT = -322.0
MAG = (0, 135.0, 40)        # pivot of the magazine: middle of the well (inside 24.8 x 77.4)
TUBE_R = 14.8               # buffer tube
BLK = (.022, .0225, .024)   # polymer and rubber
TITAN = (.195, .190, .180) # anodised receivers, tube, sleeve
INOX = (.35, .345, .33)     # bead-blasted stainless steel of the barrel
CREAM = (.56, .54, .48)     # paint in the marks
def bevel(o, w=.6, seg=2, ang=35, only=None):
    """The kit's bevel. One very short edge holds back the width of all others, so on a warning short edges are pulled together, then edges that end
    in a cramped corner are left out. A warning that remains names the line that asked for it."""
    import io, sys, contextlib; from kit import geo
    keep = o.data.copy(); f = sys._getframe(1); f = f.f_back if f.f_code.co_name == 'bevel_at' else f; last = ''
    roomy = lambda k: (lambda e: (only is None or only(e)) and e.calc_length() > w * k and all(q.calc_length() > w * k for v in e.verts for q in v.link_edges))
    for short, o2 in ((0, only), (.4, only), (.9, only), (.4, roomy(1.05)), (.9, roomy(1.3)), (.9, roomy(2.2))):
        if short or o2 is not only: old = o.data; o.data = keep.copy(); geo.bpy.data.meshes.remove(old); merge_short(o, w * short, ang, only)
        s = io.StringIO()
        with contextlib.redirect_stdout(s): geo.bevel(o, w, seg, ang, only=o2)
        last = s.getvalue()
        if not last: break
    geo.bpy.data.meshes.remove(keep)
    if last or o2 is not only: print(f'{f.f_code.co_filename.split("/")[-1]}:{f.f_lineno} {last.strip()[:60] or f"bevel {w}: cramped corners left sharp"}', flush=True)
    return o
def merge_short(o, length, ang=35, only=None):
    import bmesh; lim = math.radians(ang)
    for _ in range(5):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
        E = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_length() < length and any(q.calc_face_angle(0) > lim for v in e.verts for q in v.link_edges if len(q.link_faces) == 2) and (only is None or only(e))]
        if not E: bm.free(); return
        used = set()
        for e in sorted(E, key=lambda e: e.calc_length()):
            if any(v in used for v in e.verts): continue
            used |= set(e.verts); q = max(e.verts, key=lambda v: sum(x.calc_face_angle(0) > lim for x in v.link_edges if len(x.link_faces) == 2)).co.copy()
            for v in e.verts: v.co = q
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-4); bm.to_mesh(o.data); bm.free()
def cup(at, axis, r=6.4, ri=4.8, depth=5.5, n=24):
    """Push-button sling socket, sunk into a hole of its host."""
    from kit import orient, lathe
    return orient(lathe([(-depth, 0), (-depth, ri), (-2.2, ri), (-1.8, ri + .45), (-1.2, ri + .45), (-.8, ri), (.4, ri), (.75, ri + .35), (.75, r - .35), (.3, r), (-1.2, r)], n, axis='z'), at, axis)
def bevel_at(o, w, region, seg=2, ang=35):
    """Bevel only the edges whose middle lies in region(x, y, z): for openings cut after the outside is finished."""
    return bevel(o, w, seg, ang, only=lambda e: region(*((e.verts[0].co + e.verts[1].co) / 2)))
def part(o, test):
    """Takes the faces out of o for which test(middle, normal) is true and returns them as their own object: insides get fewer pixels."""
    import bmesh; from kit import geo
    out = geo.copy(o)
    for q, inside in ((o, False), (out, True)):
        bm = bmesh.new(); bm.from_mesh(q.data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if bool(test(f.calc_center_median(), f.normal)) != inside], context='FACES'); bm.to_mesh(q.data); bm.free()
    return out
def carve(o, *cutters):
    """cut() without the tidying afterwards, which can close openings again when a flat face holds many of them. Use it after the bevel."""
    from kit import geo
    keep = geo.clean; geo.clean = lambda o, *a, **k: o
    try: return geo.cut(o, *cutters)
    finally: geo.clean = keep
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
