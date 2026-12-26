"""Side views of the finished weapon models as vector paths for the kill feed.
python -I tools/ui/feed/trace_weapons.py <project> <folder of unpack.mjs>     (the Python with bpy, numpy and Pillow; run it again when a model changes)
First: node tools/ui/feed/unpack.mjs <folder>. Reads <folder>/<id>.glb and writes src/ui/feed/traced.js. Weapons without a model keep their drawn view.
"""
import sys, os, json
import bpy, numpy as np
from PIL import Image, ImageDraw
root = sys.argv[1]; IDS = ['falk7', 'wespe9', 'brecher12', 'lanze338', 'amboss6', 'dorn45', 'keiler762', 'natter57', 'marder308', 'hammer44']
PX = 1500  # pixels per metre while tracing

def triangles(path):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); deps = bpy.context.evaluated_depsgraph_get(); out = []
    for o in bpy.context.scene.objects:
        p, hidden = o, False
        while p: hidden |= p.name.startswith(('att_', 'cartridge', 'hand_')); p = p.parent
        if o.type != 'MESH' or hidden: continue
        e = o.evaluated_get(deps); m = e.to_mesh(); m.calc_loop_triangles(); co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3]
        t = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('vertices', t); out.append(co[t.reshape(-1, 3)]); e.to_mesh_clear()
    return np.concatenate(out)[:, :, [1, 2]] * [1, -1]  # glTF -Z forward is Blender +Y: muzzle to the right, y down

def loops(mask):
    """Outlines along the pixel edges, solid on the left, holes the other way round."""
    m = np.pad(mask, 1); nxt = {}
    def add(ys, xs, a, b):
        for y, x in zip(ys.tolist(), xs.tolist()): nxt.setdefault((x + a[0], y + a[1]), []).append((x + b[0], y + b[1]))
    add(*np.nonzero(m[1:-1, 1:-1] & ~m[:-2, 1:-1]), (0, 0), (1, 0)); add(*np.nonzero(m[1:-1, 1:-1] & ~m[2:, 1:-1]), (1, 1), (0, 1)); add(*np.nonzero(m[1:-1, 1:-1] & ~m[1:-1, :-2]), (0, 1), (0, 0)); add(*np.nonzero(m[1:-1, 1:-1] & ~m[1:-1, 2:]), (1, 0), (1, 1))
    while nxt:
        start = p = next(iter(nxt)); path = [p]
        while True:
            to = nxt[p]; q = to.pop();
            if not to: del nxt[p]
            path.append(q); p = q
            if p == start: break
        yield np.array(path, float)

def simplify(p, tol):
    """Douglas-Peucker without recursion."""
    keep = np.zeros(len(p), bool); far = int(np.argmax(((p - p[0]) ** 2).sum(1))); keep[[0, far, -1]] = True; todo = [(0, far), (far, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2: continue
        d = p[b] - p[a]; q = p[a + 1:b] - p[a]; n = np.hypot(*d); dist = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / n if n else np.hypot(q[:, 0], q[:, 1]); i = int(np.argmax(dist))
        if dist[i] > tol: keep[a + 1 + i] = True; todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return p[keep]

result = {}
for name in IDS:
    path = next((f for f in (f'{sys.argv[2]}/{name}.glb',) if os.path.exists(f)), None)
    if not path: print(name, 'no model yet'); continue
    try: tri = triangles(path)
    except Exception as e: print(name, 'cannot be read:', str(e).strip()[-200:]); continue
    low, high = tri.min((0, 1)), tri.max((0, 1)); size = np.ceil((high - low) * PX).astype(int) + 2; im = Image.new('1', tuple(size.tolist())); draw = ImageDraw.Draw(im)
    for t in ((tri - low) * PX + 1).tolist(): draw.polygon([tuple(v) for v in t], fill=1)
    d = ''
    for loop in loops(np.array(im)):
        area = abs(np.sum(loop[:-1, 0] * loop[1:, 1] - loop[1:, 0] * loop[:-1, 1])) / 2
        if area < (0.008 * PX) ** 2: continue  # gaps and specks under 8 mm only make noise at this size
        pts = np.round(simplify(loop, 0.0018 * PX)[:-1] / PX * 100, 1)
        if len(pts) > 2: d += 'M' + 'L'.join(f'{x:g} {y:g}' for x, y in pts) + 'z'
    w, h = np.round((high - low) * 100, 1).tolist(); result[name] = [w, h, d]; print(name, w, 'x', h, 'cm,', len(d), 'characters')
with open(f'{root}/src/ui/feed/traced.js', 'w') as f:
    f.write('// Written by tools/ui/feed/trace_weapons.py from public/models/weapons. Weapons that are missing here use the drawn views in glyphs.js.\nexport const TRACED = {\n' + ''.join(f'  {k}: {json.dumps(v)},\n' for k, v in result.items()) + '};\n')
