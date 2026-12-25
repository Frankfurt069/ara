"""A model: files, nodes, sockets, pieces, marks. A model has ONE texture set (one atlas) and may hold several GLB files that share it.
See docs/WEAPON-KIT.md for the way to work with it."""
import bpy, bmesh, math, os, json, sys, time, re
import numpy as np
from mathutils import Vector, Matrix
from . import geo
WORK = '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/kit-out'
PUBLIC = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../public/models'))
SPECIAL = ('glass', 'reticle', 'shade', 'led_red', 'led_green')
MOVES = ('bolt', 'magazine', 'trigger', 'charge', 'pump', 'cylinder', 'crane', 'hammer', 'cover', 'belt', 'dustcover', 'std_barrel', 'std_muzzle', 'std_magazine', 'std_stock')

class Piece:
    """One part with one material. Keep it to add patterns: p.pattern('stipple', area, 'x', depth=.2)"""
    def __init__(s, i, obj, node, file, mat, o): s.i, s.obj, s.node, s.file, s.mat, s.o, s.patterns = i, obj, node, file, mat, o, []
    def pattern(s, kind, area=None, axis='x', pitch=1.6, depth=0.25, border=0.0, centre=(0, 0), angle=0, side=0):
        """Surface relief in the normal map. kind: stipple checker ribs dots cubes knurl brushed. area = outline in the plane across `axis` (same coordinates
        as prism()), None = everywhere. axis 'x' 'y' 'z' = flat projection, 'rx' 'ry' 'rz' = wrapped round that axis through `centre` (area then in mm along
        the turn and along the axis). border = width of a groove round the area. side: 1 or -1 = only faces looking that way."""
        s.patterns.append(dict(kind=kind, area=[list(map(float, p)) for p in area] if area else None, axis=axis, pitch=pitch, depth=depth, border=border, centre=list(centre), angle=angle, side=side)); return s

class Model:
    def __init__(s, id, kind='weapon', set='main', size=4096, density=7.0, out=None, work=None):
        """kind: weapon | attachment | test (written to the work folder only). size: edge of the largest map. density: pixels per mm wanted at that size."""
        s.id, s.kind, s.set, s.size, s.density = id, kind, set, size, density; s.work = work or f'{WORK}/{id}-{set}'; s.out = out or (f'{s.work}/public' if kind == 'test' else f'{PUBLIC}/{kind}s/{id}')
        s.files, s.pieces, s.marks, s.arts = {}, [], [], []; s._file = None; s.file(id)
    # ---------------- files and nodes
    def file(s, name, tp=True):
        """Following nodes and pieces go into <name>.glb (for example 'parts/lang'). tp: also write <name>.tp.glb for soldiers."""
        s._file = name; s.files.setdefault(name, dict(tp=tp, nodes={})); return s
    def node(s, name, at=(0, 0, 0), parent=None, rot=None, moves=None):
        """Empty with its pivot at `at` (gun space). rot: Matrix or None. moves: seen alone when shadows are baked (default: known moving parts)."""
        s.files[s._file]['nodes'][name] = dict(at=[float(v) for v in at], parent=parent, rot=[list(r)[:3] for r in rot][:3] if rot is not None else None, moves=name in MOVES if moves is None else moves); return name
    def sock(s, name, at, parent=None, rot=None):
        """Socket or point. sock_side is turned by itself (+Y away from the gun) unless rot is given."""
        if name == 'sock_side' and rot is None: rot = geo.rot('Y', 90)
        return s.node(name, at, parent, rot, False)
    # ---------------- pieces
    def add(s, node, obj, mat, dens=1.0, wear=1.0, tp=True, twin=None, smooth=50, dirt=1.0, brush=None, color=None, tint=None, edge=0.3, keep=False, paint=None, rough=0.0, label=None):
        """dens: texel density compared with the model (0.4 for hidden sides, 1.5 for sights). wear: 0 new .. 2 battered. tp: also in the soldiers' file.
        twin: same string = same shape, shares one piece of the texture (screws, belt links); marks and shadows are those of the first. smooth: edges sharper than this stay hard.
        edge: radius of the rounding painted on hard edges, mm. brush: axis of tool marks 'x' 'y' 'z' or turned 'rx' 'ry' 'rz'. color: linear RGB for coat, polymer, rubber, paint.
        keep: do not remove buried faces. paint: False = the sand finish leaves it bare. rough: added to the roughness."""
        nodes = s.files[s._file]['nodes']
        if node not in nodes: s.node(node)
        p = Piece(len(s.pieces), obj, node, s._file, mat, dict(dens=dens, wear=wear, tp=tp, twin=twin, smooth=smooth, dirt=dirt, brush=brush, color=color, tint=tint, edge=edge, keep=keep, paint=paint, rough=rough)); obj.name = label or f'{node}_{p.i}'; p.label = obj.name; s.pieces.append(p); return p
    def both(s, node, obj, mat, **k): c = geo.flipx(obj); return s.add(node, obj, mat, **k), s.add(node, c, mat, **k)
    def mark(s, art, at, normal, up=(0, 0, 1), kind='engrave', depth=0.12, color=None, on=None, wrap=None, reach=1.5, rough=None, wear=1.0, anchor='centre'):
        """Put a Mark (marks.py) on the surface. `at` = its centre (or anchor 'left'), normal = way out of the surface, up = up of the picture.
        kind: engrave (cut in, optional colour fill), emboss, laser (bright on anodised metal), print (paint). on: Piece or list, default everything near. wrap: radius of a drum, `at` on its surface."""
        a = len(s.arts); s.arts.append(art); on = None if on is None else [p.i for p in (on if isinstance(on, (list, tuple)) else [on])]
        s.marks.append(dict(art=a, at=[float(v) for v in at], n=[float(v) for v in normal], up=[float(v) for v in up], kind=kind, depth=depth, color=color, on=on, wrap=wrap, reach=reach, rough=rough, wear=wear, anchor=anchor, file=s._file)); return s
    # ---------------- steps
    def run(s, build, argv=None):
        """Entry point of a weapon script: m.run(build). Steps on the command line: mesh uv bake paint[:finish] glb look[:views] info. No step = help."""
        a = list(sys.argv[1:] if argv is None else argv); opt = {}; steps = []
        while a:
            x = a.pop(0)
            if x.startswith('--'): opt[x[2:]] = a.pop(0) if a and not a[0].startswith('--') else True
            else: steps.append(x)
        os.makedirs(s.work, exist_ok=True)
        if not steps: print('steps: mesh uv bake paint[:werk|sand|salz] glb look[:views] turn info   (options --quick, --views a,b --spp N --size WxH --finish sand)'); return
        for st in steps:
            t = time.time(); name, _, arg = st.partition(':')
            if name == 'mesh': s.mesh(build)
            elif name == 'uv': from . import uv; uv.run(s)
            elif name == 'bake': from . import bake; bake.run(s, opt)
            elif name == 'paint': from . import paint; paint.run(s, arg or opt.get('finish', 'werk'), opt)
            elif name == 'glb': from . import glb; glb.run(s, opt)
            elif name in ('look', 'turn', 'clay'): from . import look; look.run(s, name, arg, opt)
            elif name == 'info': s.info()
            else: raise SystemExit('unknown step ' + st)
            print(f'== {s.id} {st}: {time.time() - t:.0f} s', flush=True)
    def load(s, uv=True): d = np.load(f'{s.work}/{"uv" if uv else "mesh"}.npz'); return {k: d[k] for k in d.files}, json.load(open(f'{s.work}/model.json'))
    def mesh(s, build):
        bpy.ops.wm.read_factory_settings(use_empty=True); t = time.time(); build(s); print(f'built {len(s.pieces)} pieces in {time.time() - t:.0f} s', flush=True)
        for f in s.files.values():
            for n, d in f['nodes'].items():
                if d['parent'] and d['parent'] not in f['nodes']: raise SystemExit(f'node {n}: parent {d["parent"]} does not exist')
        parts = [soup(p) for p in s.pieces]; out = {k: np.concatenate([q[k] for q in parts]) for k in ('P', 'N', 'fid', 'hint')}; out['piece'] = np.concatenate([np.full(len(q['P']), p.i, 'i4') for p, q in zip(s.pieces, parts)])
        fo = np.cumsum([0] + [q['fid'].max() + 1 for q in parts[:-1]]); out['fid'] = np.concatenate([q['fid'] + o for q, o in zip(parts, fo)]); drop = s._buried(out); out = {k: v[~drop] for k, v in out.items()}
        E = [q['edges'] for q in parts]; out['ep'] = np.concatenate([np.full(len(e), p.i, 'i4') for p, e in zip(s.pieces, E)]); out['edges'] = np.concatenate(E); np.savez(f'{s.work}/mesh.npz', **out)
        json.dump(dict(id=s.id, set=s.set, size=s.size, density=s.density, out=s.out, kind=s.kind, files=s.files, marks=s.marks, pieces=[dict(i=p.i, node=p.node, file=p.file, mat=p.mat, label=p.label, patterns=p.patterns, **p.o) for p in s.pieces]), open(f'{s.work}/model.json', 'w'))
        np.savez(f'{s.work}/arts.npz', **{f'a{i}': m.img for i, m in enumerate(s.arts)}, wh=np.array([[m.w, m.h] for m in s.arts], 'f').reshape(-1, 2)); print(f'removed {int(drop.sum())} buried triangles'); s.info()
    def info(s):
        d, j = s.load(False); area = 0.5 * np.linalg.norm(np.cross(d['P'][:, 1] - d['P'][:, 0], d['P'][:, 2] - d['P'][:, 0]), axis=1); n = np.bincount(d['piece'], minlength=len(j['pieces'])); ar = np.bincount(d['piece'], area, len(j['pieces']))
        for f in j['files']:
            per = {}
            for p in j['pieces']:
                if p['file'] == f: q = per.setdefault(p['node'], [0, 0, 0]); q[0] += n[p['i']]; q[1] += ar[p['i']]; q[2] += 1
            print(f'{f}: {sum(q[0] for q in per.values())} triangles  ' + '  '.join(f'{k} {q[0]} ({q[2]} pieces, {q[1] / 100:.0f} cm2)' for k, q in per.items()))
        top = np.argsort(-n)[:8]; print('largest: ' + ', '.join(f'{j["pieces"][i]["label"]} {n[i]}' for i in top))
    def _buried(s, d):
        """Triangles that lie inside another closed piece of the same node are never seen: remove them, they would waste triangles and texture."""
        from mathutils.bvhtree import BVHTree
        P, pc = d['P'], d['piece']; drop = np.zeros(len(P), bool); groups = {}
        for p in s.pieces: groups.setdefault((p.file, p.node), []).append(p.i)
        for ids in groups.values():
            ids = [i for i in ids if s.pieces[i].mat not in SPECIAL]; closed = [i for i in ids if solid_soup(P[pc == i])]
            if len(ids) < 2 or not closed: continue
            box = {i: (P[pc == i].min((0, 1)), P[pc == i].max((0, 1))) for i in ids}; tree = {}
            for i in ids:
                if s.pieces[i].o['keep'] or s.pieces[i].o['twin']: continue
                k = np.flatnonzero(pc == i); T = P[k]; c = T.mean(1); a, b = box[i]; near = [j for j in closed if j != i and (box[j][0] < b).all() and (box[j][1] > a).all()]
                if not near: continue
                pts = np.concatenate([c[:, None], T * 0.96 + c[:, None] * 0.04, (T + T[:, [1, 2, 0]]) * 0.48 + c[:, None] * 0.04], 1); inside = np.zeros(pts.shape[:2], bool)
                for j in near:
                    m = ((pts > box[j][0]) & (pts < box[j][1])).all(2) & ~inside
                    if not m.any(): continue
                    if j not in tree: q = P[pc == j].reshape(-1, 3); tree[j] = BVHTree.FromPolygons(q.tolist(), [(3 * x, 3 * x + 1, 3 * x + 2) for x in range(len(q) // 3)])
                    t = tree[j]
                    for x, y in zip(*np.nonzero(m)):
                        o = Vector(pts[x, y]); hit = 0
                        for dr in ((0.31, 0.77, 0.56), (-0.62, -0.35, 0.70)):
                            dr = Vector(dr); h = t.ray_cast(o, dr); hit += h[0] is not None and h[1].dot(dr) > 0
                            if not hit: break
                        inside[x, y] = hit == 2
                drop[k[inside.all(1)]] = True
        return drop

def solid_soup(T):
    """True when a triangle soup is a closed surface."""
    q = np.round(T.reshape(-1, 3), 4); _, i = np.unique(q, axis=0, return_inverse=True); i = i.reshape(-1, 3); e = np.sort(np.concatenate([i[:, [0, 1]], i[:, [1, 2]], i[:, [2, 0]]]), 1); e = e[e[:, 0] != e[:, 1]]; _, c = np.unique(e, axis=0, return_counts=True); return len(c) > 0 and (c % 2 == 0).all()

def soup(p):
    """Triangles with corner normals weighted by face size; edges sharper than `smooth` stay hard and are listed for the painted rounding."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    bm = bmesh.new(); bm.from_mesh(p.obj.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.001); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-7], context='FACES')
    lay = bm.faces.layers.int.get('hint') or bm.faces.layers.int.new('hint'); fl = bm.faces.layers.int.new('fid'); bm.verts.index_update(); bm.faces.index_update(); bm.faces.ensure_lookup_table(); bm.normal_update(); fan = {}; k = 0; C = []
    for f in bm.faces:
        f[fl] = f.index; a = f.calc_area(); n = f.normal
        for lp in f.loops: lp.index = k; fan[f.index, lp.vert.index] = k; w = a * (lp.calc_angle() if len(f.verts) < 5 else 1.0); C.append((n.x * w, n.y * w, n.z * w)); k += 1
    r, c, E = [], [], []; lim = math.radians(p.o['smooth'])
    for e in bm.edges:
        if len(e.link_faces) != 2: continue
        A, B = e.link_faces; ang = A.normal.angle(B.normal, 0)
        if ang < lim:
            for v in e.verts: r.append(fan[A.index, v.index]); c.append(fan[B.index, v.index])
        elif e.calc_length() > 0.05: E.append((*e.verts[0].co, *e.verts[1].co, *A.normal, *B.normal))
    _, comp = connected_components(coo_matrix((np.ones(len(r)), (r, c)), (k, k)), directed=False); C = np.array(C); S = np.stack([np.bincount(comp, C[:, i]) for i in range(3)], 1); S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-20; CN = S[comp]
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY'); T, N, F, H = [], [], [], []
    for f in bm.faces:
        q = f[fl]; T.append([v.co[:] for v in f.verts]); N.append([CN[fan[q, v.index]] for v in f.verts]); F.append(q); H.append(f[lay])
    bm.free(); T = np.array(T, 'f8'); a = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); ok = a > 1e-7
    return dict(P=T[ok], N=np.array(N, 'f8')[ok], fid=np.array(F, 'i4')[ok], hint=np.array(H, 'i4')[ok], edges=np.array(E, 'f8').reshape(-1, 12))
