"""Ready parts built from geo.py. All sizes in millimetres. Each returns one object; put it on the model with Model.add()."""
import bpy, bmesh, math
from mathutils import Vector
from .geo import *

# ---------------------------------------------------------------- rails
PITCH, SLOT, RAILW = 10.01, 5.23, 21.2
def rail(y0, y1, z=0, base=4, bev=0.35, width=RAILW, foot=None, first=None):
    """Picatinny rail along y. z = top of the lands. base = material below the slot floor, foot = its width. Slots are centred, or start at `first` (y of a slot)."""
    f = (foot or 15.6) / 2; w = width / 2; p = mirror([(f, z - 3 - base), (f, z - 5.2), (w, z - 5.2 + (w - f)) if w - f < 2.4 else (w, z - 2.8), (w, z - 2.2), (w - 2.2, z)]); p = [(f, z - 3 - base), (f, z - 5.6), (w, z - 5.6 + (w - f)), (w, z - 2.1), (w - 2.1, z)]; p = mirror(p)
    o = prism(p, 'y', y0, y1, strip=False); ys = slots_y(y0, y1, first); return bevel(cut(o, join([box((0, y, z), (width + 6, SLOT, 6)) for y in ys])), bev, 2)
def slots_y(y0, y1, first=None):
    n = int((y1 - y0 - 6) // PITCH); a = (y0 + y1) / 2 - (n - 1) * PITCH / 2 if first is None else first; return [a + i * PITCH for i in range(200) if a + i * PITCH < y1 - 3.4]
def slot_cutters(n, pitch=40, w=7, l=32, depth=2.4, lip=1.6):
    """Cutters for accessory slots in a flat or tubular handguard, lying on the plane z = 0, along y, centred, going down. Turn and move them, then cut().
    Through slot plus a wider pocket behind the wall, as slot-type handguards have."""
    out = []
    for i in range(n): y = (i - (n - 1) / 2) * pitch; out += [prism(rect(0, y, w, l, w / 2 - 0.01, 6), 'z', -20, 6)]
    return join(out)
def recess_cutters(n, pitch=40, w=10, l=35, depth=0.8): return join([prism(rect(0, (i - (n - 1) / 2) * pitch, w, l, w / 2 - 0.01, 6), 'z', -depth, 6) for i in range(n)])
def shell(outer, wall, y0, y1, bev=0.5):
    """Handguard or tube with any cross-section: outer is an (x, z) outline, wall its thickness (scaled towards the middle)."""
    cx = sum(p[0] for p in outer) / len(outer); cz = sum(p[1] for p in outer) / len(outer); w = max(p[0] for p in outer) - min(p[0] for p in outer); h = max(p[1] for p in outer) - min(p[1] for p in outer)
    inner = [(cx + (u - cx) * (1 - 2 * wall / w), cz + (v - cz) * (1 - 2 * wall / h)) for u, v in outer]; f = lambda pts, y: [(u, y, v) for u, v in pts]
    o = loft([f(outer, y0), f(outer, y1), f(inner, y1), f(inner, y0)], closed=True, breaks=(1, 2, 3)); return bevel(o, bev, 2, 50) if bev else o
def vent_cutters(ys, w, l, axis='x', r=None, lean=0, z=0, depth=60):
    """Slanted or straight openings through a wall; axis = direction of the cut."""
    return join([prism([(y + u, z + v) if axis == 'x' else (v, y + u) for u, v in slant(0, 0, w, l, lean, r or w * 0.49)], axis, -depth, depth) for y in ys])

# ---------------------------------------------------------------- fasteners
def _sock(kind, r, n):
    k = 0.58 * r
    def f(i):
        a = 2 * PI * i / n
        if kind == 'hex': return k * math.cos(PI / 6) / math.cos((a % (PI / 3)) - PI / 6) * 1.05
        if kind == 'torx': return k * (0.86 + 0.17 * math.cos(6 * a))
        return k
    return f
def screw(at, axis, r=3.0, h=1.8, kind='hex', head='cap', n=36, turned=17):
    """Screw head standing on a surface at `at`, pointing along `axis`. kind: hex torx slot cross spanner none. head: cap button flat (flush, cone hidden)."""
    P = lambda q, z: [(q(i) * math.cos(2 * PI * i / n), q(i) * math.sin(2 * PI * i / n), z) for i in range(n)]; c = lambda v: (lambda i: v); b = min(0.35, r * 0.14)
    if head == 'button': prof = [(-0.6, r), (h * 0.15, r), (h * 0.5, r * 0.93), (h * 0.82, r * 0.74), (h, r * 0.62)]
    elif head == 'flat': prof = [(-0.8, r * 0.98), (h * 0.0 + 0.02, r), (0.12, r * 0.97)]; h = 0.12
    else: prof = [(-0.6, r), (h - 2.2 * b, r), (h - b * 0.7, r - b * 0.3), (h - b * 0.12, r - b * 0.95), (h, r - 2 * b)]
    if kind in ('hex', 'torx'):
        s = _sock(kind, r, n); d = r * 0.75; o = loft([P(c(q), z) for z, q in prof] + [P(lambda i: s(i) * 1.12, h), P(s, h - 0.22), P(s, h - d), P(lambda i: s(i) * 0.4, h - d - 0.25)])
    else:
        o = lathe([(z, q) for z, q in prof] + [(h, 0)], n, axis='z')
        if kind == 'slot': o = bevel(cut(o, box((0, 0, h), (r * 3, r * 0.36, r * 0.9))), b * 0.5, 1, 40, warn=False)
        if kind == 'cross': o = bevel(cut(o, box((0, 0, h), (r * 1.25, r * 0.3, r * 1.1)), box((0, 0, h), (r * 0.3, r * 1.25, r * 1.1))), b * 0.4, 1, 40, warn=False)
        if kind == 'spanner': o = bevel(cut(o, join([cyl(h - r * 0.5, h + 1, r * 0.17, 'z', (s * r * 0.55, 0, 0), 16) for s in (-1, 1)])), b * 0.4, 1, 40, warn=False)
    return orient(turn(o, 'Z', turned), at, axis)
def pin(at, axis, r=2.5, h=0.5, dish=True, n=36):
    """End of a cross pin: domed or with a turned dish in the middle."""
    return orient(lathe([(-0.6, r), (h * 0.5, r), (h, r * 0.86)] + ([(h, r * 0.6), (h - 0.45, r * 0.5), (h - 0.45, 0)] if dish else [(h * 1.15, r * 0.45), (h * 1.18, 0)]), n, axis='z', r=[0, 0.1] + [0.06] * 3 + [0] * 3 if dish else 0), at, axis)
def rollpin(at, axis, r=1.6, h=0.25, n=28):
    """Slotted spring pin, seen from its end."""
    o = lathe([(-1.2, r * 0.55), (-1.2, r), (h, r), (h, r * 0.55)], n, axis='z', closed=True, r=0.12); return orient(cut(o, box((r, 0, 0), (r * 1.6, r * 0.34, 6))), at, axis)
def nut(at, axis, r=5, h=4, n=6):
    """Hexagon nut with turned chamfers."""
    o = cut(prism(circle(0, 0, r, n), 'z', 0, h, strip=False), lathe([(h * 0.80, r * 1.4), (h * 0.8, r * 1.02), (h * 1.05, r * 0.72), (h * 1.4, r * 0.7), (h * 1.4, r * 1.4)], 60, axis='z', closed=True)); return orient(bevel(o, 0.2, 2), at, axis)
def qd(at, axis, r=6.2, ri=4.8, depth=7, n=48):
    """Push-button sling socket."""
    return orient(lathe([(-depth, 0), (-depth, ri), (-2.4, ri), (-2, ri + 0.5), (-1.4, ri + 0.5), (-1, ri), (0.2, ri), (0.7, ri + 0.4), (0.7, r - 0.3), (0.3, r), (-1.5, r)], n, axis='z', r=0.12, rn=2), at, axis)

# ---------------------------------------------------------------- gripping surfaces, threads, springs
def knurl(at, axis, r, h, pitch=1.3, depth=0.45, end=0.8, kind='diamond', cap=True, bore=0):
    """Turned knob or ring with real knurling, standing on `at`. kind: diamond or straight. end = smooth chamfer at both ends."""
    n = max(12, round(2 * PI * r / pitch)); m = max(2, round((h - 2 * end) / (pitch / 2 if kind == 'diamond' else h))); bm = bmesh.new(); lay = hints(bm); hh = new_hint(); H = []; z0 = end; z1 = h - end; ri = r - depth
    if kind == 'diamond':
        m += m % 2; k = 2 * n; P = {}
        for j in range(m + 1):
            for i in range(k):
                q = ri if (i + j) % 2 == 0 or j in (0, m) else r; a = PI * i / n; P[i, j] = bm.verts.new((q * math.cos(a), q * math.sin(a), z0 + (z1 - z0) * j / m))
        for j in range(m + 1):
            for i in range(k):
                if (i + j) % 2 == 0: continue
                L, R = P[(i - 1) % k, j], P[(i + 1) % k, j]; c = P[i, j]
                if j < m: U = P[i, j + 1]; H += [bm.faces.new((c, R, U)), bm.faces.new((c, U, L))]
                if j > 0: D = P[i, j - 1]; H += [bm.faces.new((c, D, R)), bm.faces.new((c, L, D))]
        lo = [P[i, 0] for i in range(k)]; hi = [P[i, m] for i in range(k)]
    else:
        k = 4 * n; q = lambda i: (ri, r, r, ri)[i % 4]; off = lambda i: (0, 0.30, 0.62, 0.92)[i % 4]; a = lambda i: 2 * PI * (i // 4 + off(i)) / n
        lo, hi = [[bm.verts.new((q(i) * math.cos(a(i)), q(i) * math.sin(a(i)), z)) for i in range(k)] for z in (z0, z1)]
        for i in range(k): H.append(bm.faces.new((lo[i], lo[(i + 1) % k], hi[(i + 1) % k], hi[i])))
    for i, f in enumerate(H): c = f.calc_center_median(); f[lay] = hh + int((math.atan2(c.y, c.x) / (2 * PI) % 1) * 4)
    ang = [math.atan2(v.co.y, v.co.x) for v in lo]; rc = r - end * 0.6; rings = lambda z, q: [bm.verts.new((q * math.cos(x), q * math.sin(x), z)) for x in ang]
    def strip(A, B):
        for i in range(k): f = bm.faces.new((A[i], A[(i + 1) % k], B[(i + 1) % k], B[i])); f[lay] = 0
    a1, b1 = rings(0, rc), rings(h, rc); a0, b0 = rings(end * 0.55, r + 0.02), rings(h - end * 0.55, r + 0.02); strip(a1, a0); strip(a0, lo); strip(hi, b0); strip(b0, b1)
    if bore: a2, b2 = rings(0, bore), rings(h, bore); strip(a2, a1); strip(b1, b2); strip(b2, a2)
    else: bm.faces.new(a1); bm.faces.new(b1)
    return orient(obj(bm), at, axis)
def gear(at, axis, r, h, teeth, depth=0.8, bev=0.25, duty=0.5, bore=0):
    """Coarse grip ring or turret: straight ribs with flat crowns."""
    p = [];
    for i in range(teeth):
        for t, q in ((0, r - depth), (0.5 - duty / 2 - 0.08, r - depth), (0.5 - duty / 2 + 0.06, r), (0.5 + duty / 2 - 0.06, r), (0.5 + duty / 2 + 0.08, r - depth)): a = 2 * PI * (i + t) / teeth; p.append((q * math.cos(a), q * math.sin(a)))
    o = prism(p, 'z', 0, h)
    if bore: o = cut(o, cyl(-1, h + 1, bore, 'z'))
    return orient(bevel(o, bev, 2, 60), at, axis)
def thread(y0, y1, r, pitch=1.5, depth=None, n=64, at=(0, 0, 0)):
    """Real helical outer thread along y, r = outer radius. Ends run into the neighbouring parts, so sink them by one pitch."""
    d = depth or pitch * 0.58; prof = [(0.0, r - d), (0.12, r - d), (0.44, r), (0.58, r)]; turns = math.ceil((y1 - y0) / pitch) + 1; bm = bmesh.new(); lay = hints(bm); hh = new_hint(); V = []
    for t in range(-1, turns + 1):
        for f, q in prof: V.append([bm.verts.new((q * math.cos(2 * PI * i / n), min(y1, max(y0, y0 + pitch * (t + f + i / n))), q * math.sin(2 * PI * i / n))) for i in range(n)])
    for a, b in range_pairs(len(V)):
        for i in range(n):
            j = (i + 1) % n; A = V[a][i], V[a][j] if j else (V[a + 4][0] if a + 4 < len(V) else None), V[b][j] if j else (V[b + 4][0] if b + 4 < len(V) else None), V[b][i]
            if None in A: continue
            if max(v.co.y for v in A) - min(v.co.y for v in A) < 1e-5 and A[0].co.y in (y0, y1): continue
            f = bm.faces.new(A); f[lay] = hh + i * 4 // n
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-4); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # core that closes the ends
    A, B = [[bm.verts.new(((r - d) * math.cos(2 * PI * i / n), y, (r - d) * math.sin(2 * PI * i / n))) for i in range(n)] for y in (y0, y1)]; bm.faces.new(A); bm.faces.new(B[::-1])
    for f in bm.faces:
        c = f.calc_center_median(); f.normal_update()
        if f.normal.dot(Vector((c.x, 0, c.z))) < -1e-6 and len(f.verts) < 8: f.normal_flip()
        if len(f.verts) > 8 and f.normal.y * (c.y - (y0 + y1) / 2) < 0: f.normal_flip()
    return move(obj(bm, fix=False), Vector(at))
def range_pairs(n): return [(i, i + 1) for i in range(n - 1)]
def spring(a, b, r, wire=0.6, turns=8, n=12, step=20, flat=1.0):
    """Coil spring from point a to b, with closed ends."""
    a, b = Vector(a), Vector(b); L = (b - a).length; d = (b - a) / L; m = Vector((0, 0, 1)).rotation_difference(d).to_matrix(); N = int(turns * step); path = []
    for i in range(N + 1):
        t = i / N * turns; e = 1.0; z = wire + (L - 2 * wire) * _ease(t / turns, e / turns); w = 2 * PI * t; path.append(a + m @ Vector((r * math.cos(w), r * math.sin(w), z)))
    return sweep([(u * flat, v) for u, v in circle(0, 0, wire, n)], path, up=d)
def _ease(t, e): lo = 0.06; return t / e * lo if t < e else 1 - (1 - t) / e * lo if t > 1 - e else lo + (t - e) / (1 - 2 * e) * (1 - 2 * lo)

# ---------------------------------------------------------------- cartridges: (case length, rim r, body r, shoulder r, neck r, neck start, shoulder start, bullet r, overall length, groove)
ROUNDS = {'556': (44.7, 4.80, 4.78, 4.50, 3.21, 39.6, 36.5, 2.85, 57.4), '762x39': (38.7, 5.68, 5.63, 5.03, 4.30, 33.1, 30.5, 3.95, 56.0), '762x51': (51.2, 6.01, 5.97, 5.77, 4.36, 43.5, 39.6, 3.91, 71.1), '338': (69.2, 7.46, 7.45, 6.92, 4.72, 60.5, 55.1, 4.30, 93.5),
          '9': (19.15, 4.98, 4.95, 4.85, 4.83, 12, 11, 4.51, 29.7), '46': (30.5, 4.00, 4.00, 3.86, 2.68, 25.4, 23.4, 2.33, 38.5), '44': (32.6, 6.53, 5.80, 5.80, 5.80, 20, 18, 5.45, 40.9)}
def cartridge(kind='556', at=(0, 0, 0), axis=(0, 1, 0), n=40, fired=False):
    """Returns (case, bullet, primer); bullet is None when fired. `at` = centre of the base, axis = towards the bullet. Materials: brass, copper, brass."""
    L, rr, rb, rs, rn, zn, zs, bl, oal = ROUNDS[kind]; rim = [(0, 2.3), (0, rr - 0.25), (0.25, rr), (1.0, rr), (1.25, rr - 0.2)]; g = [] if kind == '44' else [(1.5, rr * 0.87), (2.4, rr * 0.87), (3.2, rb)]
    prof = rim + (g or [(1.5, rb)]) + ([(zs, rs), (zn, rn)] if rn < rs - 0.2 else []) + [(L - 0.15, rn), (L, rn - 0.12), (L, rn - 0.45), (L - 3, rn - 0.45), (L - 3, 0)]
    case = lathe([(-0.0 + 0.35, 0), (0.35, 2.3)] + prof, n, axis='z', r=0.12, rn=2); pr = lathe([(0.32, 0), (0.12, 1.5), (0.1, 1.95), (0.35, 2.15), (0.8, 2.15)], n, axis='z') if not fired else lathe([(0.9, 0), (0.7, 0.55), (0.18, 0.8), (0.12, 1.95), (0.35, 2.15), (0.8, 2.15)], n, axis='z')
    out = [case, None if fired else _bullet(L, bl, oal, n, kind), pr]; return [orient(o, at, axis) if o else None for o in out]
def _bullet(L, r, oal, n, kind):
    nose = 0.05 if kind in ('556', '762x39', '762x51', '338', '46') else 0.45; z0 = L - 2; ogive = L + (oal - L) * (0.18 if nose < 0.2 else 0.1); p = [(z0, 0), (z0, r)]
    for i in range(13): t = i / 12; p.append((ogive + (oal - ogive) * t, r * (nose + (1 - nose) * (1 - t ** (1.9 if nose < 0.2 else 2.4)))))
    return lathe(p + [(oal + 0.02, 0)], n, axis='z')
def shotshell(at=(0, 0, 0), axis=(0, 1, 0), length=70, n=48):
    """12 gauge: (hull with star crimp, brass head, primer). Materials: plastic colour of choice, brass, brass."""
    hull = lathe([(8, 0), (8, 10.15), (length - 9, 10.15), (length - 7.6, 9.8), (length - 7.2, 8.6), (length - 9.5, 0.6), (length - 9.5, 0)], n, axis='z', r=0.5, wob=lambda i, m, al: -0.5 * abs(math.sin(6 * PI * i / m)) if al > length - 7.5 else 0)
    head = lathe([(0.3, 0), (0.3, 3.1), (0, 3.2), (0, 11), (0.4, 11.3), (1.3, 11.3), (1.7, 10.4), (15.5, 10.4), (16.4, 10.25), (16.4, 9)], n, axis='z', r=0.15, rn=2); return [orient(o, at, axis) for o in (hull, head, lathe([(0.1, 0), (0.05, 2.6), (0.4, 3.0), (0.9, 3.0)], n, axis='z'))]

# ---------------------------------------------------------------- larger helpers
def grip(sections, n=48, cap=0.25, p=2.5):
    """Hand-shaped body through sections [((x, y, z) centre, width x, depth, tilt in degrees), ...] from top to bottom. Tilt leans the section plane about x."""
    rings = []
    for (c, w, d, t) in sections: a = math.radians(t); rings.append([(c[0] + u, c[1] + v * math.cos(a), c[2] + v * math.sin(a)) for u, v in superellipse(0, 0, w, d, p, n)])
    def shrink(r, k, dz): m = [sum(q[i] for q in r) / n for i in range(3)]; return [tuple(m[i] + (q[i] - m[i]) * k + (dz if i == 2 else 0) for i in range(3)) for q in r]
    S = [[tuple(x) for x in zip(*[smooth2([(r[i][k], 0) for r in rings], 4) for k in range(3)])] for i in range(n)]; R = [[(S[i][j][0][0], S[i][j][1][0], S[i][j][2][0]) for i in range(n)] for j in range(len(S[0]))]
    if cap: R = [shrink(R[0], 0.94, cap * 0.8)] + R + [shrink(R[-1], 0.965, -cap * 1.2), shrink(R[-1], 0.88, -cap * 2)]
    return loft(R)
def trigger(at, w=7, h=24, curve=5, th=5, style='curved'):
    """Trigger blade; `at` = hinge. Hangs down, bow towards the muzzle."""
    y, z = at[1], at[2]; path = smooth2([(y - 1, z + 1), (y + 1.5, z - 3), (y - curve * 0.3, z - h * 0.45), (y - curve * 0.35 if style == 'flat' else y - curve * 0.5, z - h * 0.65), (y + (0 if style == 'flat' else curve * 0.7), z - h)], 6)
    o = prism(band(path, [th * (1.15 - 0.55 * i / (len(path) - 1)) for i in range(len(path))]), 'x', at[0] - w / 2, at[0] + w / 2); return bevel(o, w * 0.2, 3, 50)
def guard(path, w=11, th=3, bev=0.8):
    """Trigger guard or strap: a strip along a (y, z) line, width w across x."""
    return bevel(prism(band(path, th), 'x', -w / 2, w / 2), bev, 3, 50)
def lens(at, r, sag=1.2, axis=(0, -1, 0), n=48, rings=5):
    """Curved lens surface; material `glass`."""
    R = (r * r + sag * sag) / (2 * sag); p = [(0 - (R - math.sqrt(R * R - (r * k / rings) ** 2)) + sag, r * k / rings) for k in range(rings, -1, -1)]; return orient(lathe(p[:-1] + [(sag, 0)], n, axis='z'), at, axis)
