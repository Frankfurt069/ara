"""Economical versions of the kit's parts for first-person guns with at most 32,000 triangles: same arguments, same looks. `from leanparts import *` after `from kit import *`.
Weighted normals and the painted rounding (edge=) do what extra steps would do; tools/weapons/lean.mjs then removes what nobody can see."""
def bevel(o, *a, **k):
    """The kit's bevel; a warning names the line that asked for it."""
    import io, sys, contextlib; from kit import geo
    s = io.StringIO(); a = list(a) or [.6]; seg = a[1] if len(a) > 1 else k.pop('seg', 2); a[1:2] = [1 if a[0] <= .95 else min(2, seg)]      # weighted normals make one step look round; two steps only where the outline shows it
    with contextlib.redirect_stdout(s): o = geo.bevel(o, *a, **k)
    if s.getvalue(): f = sys._getframe(1); print(f'{f.f_code.co_filename.split("/")[-1]}:{f.f_lineno} {s.getvalue().strip()[:70]}', flush=True)
    return o
def bevel_at(o, w, region, seg=2, ang=35):
    """Bevel only the edges whose middle lies in region(x, y, z): for openings cut after the outside is finished."""
    return bevel(o, w, seg, ang, only=lambda e: region(*((e.verts[0].co + e.verts[1].co) / 2)))
# Small turned parts with plain profiles: the painted rounding (edge) does the rest. Same arguments as in the kit.
def pin(at, axis, r=2.5, h=0.5, dish=True, n=20):
    from kit import geo; return geo.orient(geo.lathe([(-.6, r), (h * .55, r), (h, r * .86)] + ([(h, r * .6), (h - .45, r * .5), (h - .45, 0)] if dish else [(h * 1.18, 0)]), n, axis='z'), at, axis)
def qd(at, axis, r=6.2, ri=4.8, depth=7, n=26):
    from kit import geo; return geo.orient(geo.lathe([(-depth, 0), (-depth, ri), (.35, ri), (.7, ri + .35), (.7, r - .3), (-.4, r)], n, axis='z'), at, axis)
def screw(at, axis, r=3.0, h=1.8, kind='torx', head='cap', n=18):
    """Screw head with a six-lobed socket, three points to a lobe."""
    from kit import geo; import math
    q = lambda i, k, z: (k(i) * math.cos(math.tau * i / n), k(i) * math.sin(math.tau * i / n), z); c = lambda v: (lambda i: v); s = lambda f: (lambda i: r * f * (.52 if i % 3 == 0 else .40))
    P = [(-.5, c(r)), (h * .25, c(r)), (h * .75, c(r * .86)), (h, c(r * .66))] if head == 'button' else [(-.5, c(r)), (h - .3, c(r)), (h, c(r - .3))]
    return geo.orient(geo.turn(geo.loft([[q(i, k, z) for i in range(n)] for z, k in P + [(h, s(1.08)), (h - r * .5, s(.96))]]), 'Z', 17), at, axis)
def rail(y0, y1, z, first, base=5.2, foot=15.6, low=None):
    """The kit's rail with bevels only where they are seen: the lands. low = height of the underside when it is not the plain foot."""
    from kit import geo; from kit.parts import RAILW, SLOT, slots_y; f, w = foot / 2, RAILW / 2; b = z - 3 - base if low is None else low
    o = geo.prism(geo.mirror([(f, b), (f, z - 5.6), (w, z - 5.6 + (w - f)), (w, z - 2.1), (w - 2.1, z)]), 'y', y0, y1, strip=False); o = geo.cut(o, geo.join([geo.box((0, y, z), (RAILW + 6, SLOT, 6)) for y in slots_y(y0, y1, first)]))
    return bevel(o, .35, 1, 35, only=lambda e: min(v.co.z for v in e.verts) > z - 1.0)
def lean(m, target=31900, **fine):
    """First-person file from the raw one of the step `glb`: at most `target` triangles. fine: factors on the allowed error of single meshes, std_muzzle_mesh=.4 keeps the muzzle rounder."""
    import subprocess, json, os; subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lean.mjs'), f'{m.work}/raw/{m.id}.glb', f'{m.out}/{m.id}.glb', str(target), json.dumps(fine)], check=True)
def lean_tp(m, target=5800, **fine):
    """The soldiers' file the same way: every loose part is thinned alone, so none pulls away from its neighbour and leaves a gap to look through, as the kit's own thinning can do."""
    import subprocess, json, os; subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lean.mjs'), f'{m.work}/raw/{m.id}.tp.glb', f'{m.out}/{m.id}.tp.glb', str(target), json.dumps(fine), '4'], check=True)
