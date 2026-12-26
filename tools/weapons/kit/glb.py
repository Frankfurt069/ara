"""Own small GLB writer (exact names, empties, tangents; no pictures inside), then pack.mjs: meshopt compression and the light copy for soldiers."""
import json, os, struct, subprocess, sys
import numpy as np
from .model import SPECIAL
from .bake import tangents
Y = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)          # gun space to game space
def _quat(R):
    M = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float); m = M @ np.array(R, float) @ M.T; w, V = np.linalg.eigh(np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3); q = V[:, -1]; return q, m
def write(path, j, name, d, T, tp=False):
    f = j['files'][name]; nodes = f['nodes']; pcs = j['pieces']; mats, out, bufs, acc = [], [], [], []; idx = {}; views = []; off = [0]; tris = 0
    fixed = lambda n: n if not tp or n in ('magazine', 'std_barrel', 'std_muzzle', 'std_magazine', 'std_stock') or not nodes[n]['parent'] else fixed(nodes[n]['parent'])
    def buf(a, target): b = a.tobytes(); views.append(dict(buffer=0, byteOffset=off[0], byteLength=len(b), target=target)); bufs.append(b + b'\0' * (-len(b) % 4)); off[0] += len(bufs[-1]); return len(views) - 1
    def accessor(a, typ, comp, target, mm=False): e = dict(bufferView=buf(a, target), componentType=comp, count=len(a), type=typ); mm and e.update(min=a.min(0).tolist(), max=a.max(0).tolist()); acc.append(e); return len(acc) - 1
    world = {}
    def rotm(n): return np.array(nodes[n]['rot'], float) if nodes[n]['rot'] is not None else np.eye(3)
    def place(n):
        if n in world: return world[n]
        p = nodes[n]['parent']; R = rotm(n)                                             # `rot` and `at` are given in gun space, not relative to the parent
        world[n] = (np.array(nodes[n]['at'], float), R); return world[n]
    for n in nodes: idx[n] = len(out); out.append(dict(name=n))
    if tp: drop = [n for n in nodes if fixed(n) != n and not n.startswith(('sock_', 'hand_', 'muzzle', 'butt', 'fit_'))]
    for n, v in nodes.items():
        at, R = place(n); p = v['parent']
        if p: pa, PR = place(p); at, R = PR.T @ (at - pa), PR.T @ R
        t = Y(at) / 1000; out[idx[n]]['translation'] = [round(float(x), 6) for x in t]
        if not np.allclose(R, np.eye(3)): q, _ = _quat(R); out[idx[n]]['rotation'] = [float(x) for x in q]
        if p: out[idx[p]].setdefault('children', []).append(idx[n])
    use = np.array([p['file'] == name and (p['tp'] and p['mat'] not in ('reticle', 'led_red', 'led_green') if tp else True) for p in pcs]); mat = np.array([p['mat'] if p['mat'] in SPECIAL else j['set'] for p in pcs], object)
    if tp: mat[:] = j['set']; use &= np.array([p['mat'] != 'glass' for p in pcs])
    for n in nodes:
        for ma in sorted(set(mat[[p['i'] for p in pcs]].tolist())):
            sel = [p['i'] for p in pcs if use[p['i']] and mat[p['i']] == ma and fixed(p['node']) == n]
            if not sel: continue
            k = np.isin(d['piece'], sel)
            if not k.any(): continue
            at, R = place(n); P = ((d['P'][k] - at) @ R).reshape(-1, 3); N = (d['N'][k] @ R).reshape(-1, 3); X = T[k].reshape(-1, 4).astype('f8'); X[:, :3] = X[:, :3] @ R; uv = d['UV'][k].reshape(-1, 2); key = np.column_stack([np.round(P, 3), np.round(N, 3), np.round(uv, 6), np.round(X, 2)]); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
            tr = inv.reshape(-1, 3); tr = tr[(tr[:, 0] != tr[:, 1]) & (tr[:, 1] != tr[:, 2]) & (tr[:, 0] != tr[:, 2])]; tris += len(tr)
            if ma not in mats: mats.append(ma)
            at_ = dict(POSITION=accessor((Y(P[fi]) / 1000).astype('<f4'), 'VEC3', 5126, 34962, True), NORMAL=accessor(_unit(Y(N[fi])).astype('<f4'), 'VEC3', 5126, 34962), TANGENT=accessor(np.column_stack([_unit(Y(X[fi, :3])), X[fi, 3]]).astype('<f4'), 'VEC4', 5126, 34962), TEXCOORD_0=accessor(uv[fi].astype('<f4'), 'VEC2', 5126, 34962)); ia = accessor(tr.ravel().astype('<u4'), 'SCALAR', 5125, 34963)
            nm = f'{n}_mesh' if ma == j['set'] else f'{n}_{ma}'; out.append(dict(name=nm, mesh=len([o for o in out if 'mesh' in o]), _p=dict(attributes=at_, indices=ia, material=mats.index(ma)))); out[idx[n]].setdefault('children', []).append(len(out) - 1)
    meshes = [dict(name=o['name'], primitives=[o.pop('_p')]) for o in out if '_p' in o]
    if tp and drop:                                                                      # pivots of parts that do not move on soldiers
        dead = {idx[n] for n in drop}
        for n in drop: up = idx[fixed(n)]; kids = [c for c in out[idx[n]].get('children', []) if c not in dead]; kids and print(f'note {name}.tp: {n} keeps children, stays'); kids and dead.discard(idx[n])
        ren = {o: i for i, o in enumerate(x for x in range(len(out)) if x not in dead)}; out = [dict(o, children=[ren[c] for c in o.get('children', []) if c in ren]) for i, o in enumerate(out) if i not in dead]; idx = {n: ren[i] for n, i in idx.items() if i in ren}
    for o in out:
        if not o.get('children'): o.pop('children', None)
    g = dict(asset=dict(version='2.0', generator='ARA weapon kit'), scene=0, scenes=[dict(name=name.split('/')[-1], nodes=[i for n, i in idx.items() if not nodes[n]['parent'] or nodes[n]['parent'] not in idx])], nodes=out, meshes=meshes, materials=[dict(name=x, pbrMetallicRoughness=dict(metallicFactor=0.2, roughnessFactor=0.6, baseColorFactor=[.2, .2, .2, 1])) for x in mats], accessors=acc, bufferViews=views, buffers=[dict(byteLength=off[0])])
    if not meshes: g = {k: v for k, v in g.items() if k not in ('meshes', 'materials', 'accessors', 'bufferViews', 'buffers')}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bb = b''.join(bufs); os.makedirs(os.path.dirname(path), exist_ok=True); chunks = struct.pack('<II', len(js), 0x4E4F534A) + js + (struct.pack('<II', len(bb), 0x004E4942) + bb if bb else b''); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + len(chunks)) + chunks); return tris
def _unit(a): return a / (np.linalg.norm(a, axis=1, keepdims=True) + 1e-12)
def run(m, opt):
    d, j = m.load(); T = tangents(d['P'], d['N'], d['UV']); jobs = []; limit = {'weapon': 5600, 'attachment': 760, 'test': 5600}[j['kind']]
    for n, f in j['files'].items():
        if not any(p['file'] == n for p in j['pieces']): continue
        raw = f'{m.work}/raw/{n}.glb'; t = write(raw, j, n, d, T); jobs.append([raw, f'{j["out"]}/{n}.glb', 0])
        if f['tp']: r2 = f'{m.work}/raw/{n}.tp.glb'; t2 = write(r2, j, n, d, T, True); jobs.append([r2, f'{j["out"]}/{n}.tp.glb', int(opt.get('tp', 0)) or (limit if n == j['id'] else 760)])
    here = os.path.dirname(os.path.abspath(__file__)); r = subprocess.run(['node', f'{here}/pack.mjs', json.dumps(jobs)]); r.returncode and sys.exit(r.returncode)
