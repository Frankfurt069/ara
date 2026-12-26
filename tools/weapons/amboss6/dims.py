"""Amboss 6: measures shared by the gun and its parts (mm, gun space: x right, y muzzle, z up, origin in the palm)."""
import math
B = 77.0                    # bore
TOP = 128.0                 # top of the rail on the feed cover; optics look along TOP + 38
AIM = 146.0                 # line of sight of the gun's own sights
P = 10.01
slot = lambda k: 110 + k * P   # rail slots, k -4 .. 12
RECV = (-58.0, 250.0)       # receiver
PLATE = -66.0               # back of the end plate = sock_stock
SEAT = 250.0                # sock_barrel
SHOULDER = 652.0            # sock_muzzle: barrel shoulder, thread 652..667, radius 6.35
MUZZLE = 704.0
GAS = (482.0, 512.0)        # gas block; every barrel needs a journal of radius 10.4 there
GZ = 51.5                   # middle of the gas tube
FORE = (253.0, 470.0)       # handguard
UNDER = (0, 405.0, 27.6)    # sock_under: lands of the lower rail
MAG = (-26.0, 192.0, 40.0)  # pivot of the ammunition box
HINGE = (0, 240.0, 103.0)   # feed cover turns about X here
FRONT = (0, 495.0, 105.0)   # front sight folds about X
REAR = (0, 13.0, 113.0)     # rear sight folds about X
HANDLE = (0, 272.0, 105.0)  # carry handle turns about Y
BUTT = -318.0
BASE = 166.0                # y of the case bases on the belt
PITCH = 10.75               # belt pitch
GREEN = (.066, .074, .061)  # coat of handguard and handle
GREENP = (.060, .066, .054) # polymer of stock, grip, box
BLK = (.020, .0205, .022)
CREAM = (.46, .44, .37)     # paint in the marks
RED = (.50, .028, .014)
def belt_path():
    """Middle line of the belt in the plane (x, z), from the feeding position over the tray lip down into the box."""
    r, cx, cz = 15.8, -41.5, 87.2; p = [(0, cz + r), (cx, cz + r)] + [(cx - r * math.sin(a), cz + r * math.cos(a)) for a in [math.radians(6 * i) for i in range(1, 15)]]
    return p + [(-57.6, 80), (-58.4, 70), (-58.8, 58), (-58.0, 46), (-55.8, 34), (-52, 22), (-46, 11), (-38, 3), (-28, -2)]
def belt_poses(n=16):
    """(x, z, angle in degrees) of each round: the next one is PITCH away in a straight line, as stiff links demand."""
    P_ = belt_path(); fine = []
    for a, b in zip(P_, P_[1:]):
        k = max(1, int(math.dist(a, b) / .05)); fine += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
    c = [fine[0]]
    for q in fine:
        if math.dist(q, c[-1]) >= PITCH: c.append(q)
        if len(c) > n: break
    return [(c[i][0], c[i][1], math.degrees(math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0]))) for i in range(len(c) - 1)]

# ---------------------------------------------------------------- helpers around the kit
def bevel(o, w=.6, seg=2, ang=35, only=None):
    """The kit's bevel. One very short edge holds back the width of all others, so on a warning short edges are pulled together, then edges that end
    in a cramped corner are left out. A warning that remains names the line that asked for it."""
    import io, sys, contextlib; from kit import geo
    seg = 1 if w <= .75 else min(seg, 2)          # weighted normals and the painted rounding make one step look round
    keep = o.data.copy(); f = sys._getframe(1); f = f.f_back if f.f_code.co_name == 'bevel_at' else f; last = ''; lim = math.radians(ang)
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
def part(o, test):
    """Takes the faces out of o for which test(middle, normal) is true and returns them as their own object: insides get fewer pixels."""
    import bmesh; from kit import geo
    out = geo.copy(o)
    for q, inside in ((o, False), (out, True)):
        bm = bmesh.new(); bm.from_mesh(q.data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if bool(test(f.calc_center_median(), f.normal)) != inside], context='FACES'); bm.to_mesh(q.data); bm.free()
    return out
def tris(o):
    """Triangulate now, so that turned copies keep the same triangles (needed for twin)."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='FIXED', ngon_method='BEAUTY'); bm.to_mesh(o.data); bm.free(); return o
def rivet(at, axis, r=2.4, h=.9, n=11):
    """Pressed rivet head: few points, the dome comes from the smooth normals."""
    from kit import orient, lathe
    return orient(lathe([(-.4, r), (h * .3, r), (h, r * .5), (h, 0)], min(n, 14), axis='z'), at, axis)
def stud(at, axis, r=2.6, h=.8, n=14):
    """End of a cross pin with a turned chamfer."""
    from kit import orient, lathe
    return orient(lathe([(-.4, r), (h - .35, r), (h, r - .4), (h, 0)], 14, axis='z'), at, axis)
def screw(at, axis, r=3.0, h=1.8, kind='torx', head='cap', n=36, turned=17):
    """Screw heads with few triangles: six-lobed from leanparts, slotted from the kit, hexagon socket in twelve points."""
    from kit import orient, geo, parts; import leanparts
    if kind == 'slot': return parts.screw(at, axis, r, h, kind, head, 20, turned)
    if kind == 'torx': return leanparts.screw(at, axis, r, h, kind, head)
    ring = lambda q, z: [(q(i) * math.cos(math.tau * i / 12), q(i) * math.sin(math.tau * i / 12), z) for i in range(12)]; hx = lambda k: (lambda i: r * k * (1 if i % 2 == 0 else .866)); k = .66 if head == 'button' else .88
    return orient(geo.turn(geo.loft([ring(lambda i: r, -.4), ring(lambda i: r, h * (.3 if head == 'button' else .8)), ring(lambda i: r * k, h), ring(hx(.55), h), ring(hx(.55), h - r * .45)]), 'Z', turned), at, axis)
def cup(at, axis, r=6.4, ri=4.8, depth=5, n=20):
    """Push-button sling socket."""
    from kit import orient, lathe
    return orient(lathe([(-depth, 0), (-depth, ri), (.4, ri), (.75, ri + .35), (.75, r - .35), (.3, r), (-3, r)], n, axis='z'), at, axis)
def light(fn, *a, **k):
    """A ready part of the kit with a single step in its bevels: rails and gears nobody sees from close by."""
    import sys; q = sys.modules[fn.__module__]; old = q.bevel; q.bevel = lambda o, w=.6, seg=2, *r, **s: old(o, w, 1, *r, **s)
    try: return fn(*a, **k)
    finally: q.bevel = old
def slit(P, d=2e-3):
    """Outline with an opening joined to it by a double edge: pull the two sides apart a hair, so that every point lies on the outline once."""
    from mathutils import Vector
    n = len(P); key = [(round(p.x, 3), round(p.y, 3)) for p in P]; out = []
    for i, p in enumerate(P):
        if key.count(key[i]) < 2: out.append(p); continue
        a, b = (p - P[i - 1]), (P[(i + 1) % n] - p); m = Vector((-a.y, a.x)).normalized() + Vector((-b.y, b.x)).normalized(); out.append(p + (m.normalized() * d if m.length > 1e-4 else Vector((0, 0))))
    return out
def whole(o):
    """Flat faces with several openings are sometimes filled wrongly when they are cut into triangles (black or missing areas). Finds them by their area and
    orientation and cuts them with another method. Returns (faces repaired, faces left wrong)."""
    import bmesh; from mathutils import Vector; from mathutils.geometry import delaunay_2d_cdt
    def ok(f, how):
        b = bmesh.new(); g = b.faces.new([b.verts.new(v.co) for v in f.verts]); g.normal_update(); a = g.calc_area(); bmesh.ops.triangulate(b, faces=[g], ngon_method=how); b.normal_update(); s = sum(q.calc_area() for q in b.faces); t = any(q.normal.dot(f.normal) < .5 for q in b.faces if q.calc_area() > 1e-3); b.free(); return abs(s - a) < a * 1e-3 + .01 and not t
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); bad = [f for f in bm.faces if len(f.verts) > 8 and not ok(f, 'BEAUTY')]; clip = [f for f in bad if ok(f, 'EAR_CLIP')]; rest = [f for f in bad if f not in clip]; lay = bm.faces.layers.int.get('hint'); left = 0
    for f in rest:
        n = f.normal.copy(); u = n.orthogonal().normalized(); w = n.cross(u); vs = list(f.verts); P = [Vector((v.co.dot(u), v.co.dot(w))) for v in vs]; P = slit(P); _, _, F, ov, _, _ = delaunay_2d_cdt(P, [], [list(range(len(P)))], 1, 1e-6, True); T = [[ov[i][0] if ov[i] else None for i in t] for t in F]
        ar = sum(abs((P[t[1]] - P[t[0]]).cross(P[t[2]] - P[t[0]])) / 2 for t in T if None not in t)
        if any(None in t or len(set(t)) < 3 for t in T) or abs(ar - f.calc_area()) > ar * 3e-3 + .03: left += 1; print('   bad face', o.name, [round(v, 1) for v in f.calc_center_median()], 'n', [round(v, 2) for v in n], 'area', round(f.calc_area(), 2), 'cdt', round(ar, 2), len(f.verts)); continue
        h = f[lay] if lay else 0; bmesh.ops.delete(bm, geom=[f], context='FACES_ONLY')
        for t in T:
            try: g = bm.faces.new([vs[i] for i in t])
            except ValueError: continue
            if lay: g[lay] = h
            g.normal_update(); g.normal.dot(n) < 0 and g.normal_flip()
    if clip: bmesh.ops.triangulate(bm, faces=[f for f in clip if f.is_valid], ngon_method='EAR_CLIP')
    if bad: bm.to_mesh(o.data)
    bm.free(); return len(bad) - left, left
