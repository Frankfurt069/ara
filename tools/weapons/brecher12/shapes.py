"""Small helpers of the Brecher 12."""
import bmesh, math
from kit.geo import *
from kit import geo, parts as _p
def pin(at, axis, r=2.5, h=0.5, dish=True): return _p.pin(at, axis, r, h, dish, 18)
def screw(at, axis, r=3.0, h=1.8, kind='torx', head='cap', turned=17): return _p.screw(at, axis, r, h, kind, head, 20, turned)
def lin(a, b, n): return [a + (b - a) * i / (n - 1) for i in range(n)]
def split(o, *preds):
    """Take faces with pred(centre, normal) out as objects of their own (hidden sides get fewer texels). Returns [rest, first, ...]."""
    out = []
    for p in preds:
        bm = bmesh.new(); bm.from_mesh(o.data); b2 = bm.copy(); bm.normal_update(); b2.normal_update()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if p(f.calc_center_median(), f.normal)], context='FACES'); bmesh.ops.delete(b2, geom=[f for f in b2.faces if not p(f.calc_center_median(), f.normal)], context='FACES')
        bm.to_mesh(o.data); bm.free(); out.append(geo.obj(b2, fix=False))
    return [o] + out
def inward(x, z, rmax): return lambda c, n: math.hypot(c.x - x, c.z - z) < rmax and n.x * (c.x - x) + n.z * (c.z - z) < -0.35 * math.hypot(c.x - x, c.z - z)
def ell(cx, cz, rx, rz, n=14): return [(cx + rx * math.sin(PI / 2 * i / n), cz + rz * math.cos(PI / 2 * i / n)) for i in range(n + 1)]
def profile(rows, n):
    """Catmull-Rom through table rows of any width; n steps per span."""
    k = len(rows[0]); cols = [[v[1] for v in smooth2([(i, r[c]) for i, r in enumerate(rows)], n)] for c in range(k)]; return list(zip(*cols))
def bpy_del(o):
    import bpy; bpy.data.objects.remove(o)
def bevel(o, *a, **k):
    """The kit's bevel; a warning names the line that asked for it."""
    import io, sys, contextlib; s = io.StringIO()
    with contextlib.redirect_stdout(s): o = geo.bevel(o, *a, **k)
    if s.getvalue(): f = sys._getframe(1); print(f'{f.f_code.co_filename.split("/")[-1]}:{f.f_lineno} {s.getvalue().strip()[:70]}', flush=True)
    return o
