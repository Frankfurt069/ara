"""Weights per piece and the skinned GLB with levels of detail."""
import numpy as np, math
TRUNK = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r']
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def _const(n, names, **w): r = np.zeros(len(names)); [r.__setitem__(names.index(k), v) for k, v in w.items()]; return np.tile(r, (n, 1))
def weights(rule, P, B, centre):
    """P in body space (mm). Rules: plate (stiff, moves with the chest), side (cummerbund), strap (over the shoulder), belt, thigh, sling (belt to thigh), side! and strap! = whole piece as one."""
    names = TRUNK + ['thigh_r', 'thigh_l']; n = len(P); plate = _const(n, names, spine_02=.3, spine_03=.7)
    one = rule.endswith('!'); q = np.repeat(centre[None], n, 0) if one else P; rule = rule.rstrip('!')
    if rule == 'plate': return names, plate
    if rule == 'belt': return names, _const(n, names, pelvis=1.0)
    if rule == 'thigh': return names, _const(n, names, thigh_r=1.0)
    if rule == 'thighl': return names, _const(n, names, thigh_l=1.0)
    if rule == 'sling': k = sm(1040, 930, q[:, 2:3]); return names, _const(n, names, pelvis=1.0) * (1 - k) + _const(n, names, thigh_r=1.0) * k
    u, inv = np.unique(np.round(q, 1), axis=0, return_inverse=True); v = np.zeros((n, len(names))); v[:, :len(TRUNK)] = B.weights(u, TRUNK)[inv.ravel()]
    if rule == 'side': k = .75 * sm(118, 165, np.abs(q[:, 0:1])) * sm(-150, -60, -np.abs(q[:, 1:2] - 25)) if False else .7 * sm(110, 160, np.abs(q[:, 0:1])); return names, plate * (1 - k) + v * k
    if rule == 'strap': k = .85 * sm(1435, 1530, q[:, 2:3]); return names, plate * (1 - k) + v * k
    raise SystemExit(f'unknown rule {rule}')

def export(m, B, path, lods=(1,)):
    """Kit triangles + tangents -> skinned Blender mesh on the soldier's own skeleton -> GLB. Material name 'gear'."""
    import bpy, json, os
    from mhlib import export as gltf
    from kit.bake import tangents
    from mathutils import Matrix
    d, j = m.load(); js = json.load(open(f'{m.work}/sew.json')); P, N, UV, pc = d['P'], d['N'], d['UV'], d['piece']; W = None
    for i, rule in enumerate(js['skins']):
        k = np.flatnonzero(pc == i)
        if not len(k): continue
        q = P[k].reshape(-1, 3); names, w = weights(rule, q, B, (q.min(0) + q.max(0)) / 2)
        if W is None: W = np.zeros((len(P) * 3, len(names)), 'f4')
        W[(k[:, None] * 3 + np.arange(3)).ravel()] = w
    T = np.load(f'{m.work}/tan.npy').reshape(-1, 4); p, n, uv = P.reshape(-1, 3), N.reshape(-1, 3), UV.reshape(-1, 2); key = np.column_stack([np.round(p, 2), np.round(n, 2), np.round(uv, 5)]); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); tri = inv.ravel().reshape(-1, 3); ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2]); tri = tri[ok]
    w = W[fi]; o4 = np.argsort(-w, 1)[:, 4:]; np.put_along_axis(w, o4, 0, 1); w[w < .015] = 0; w /= w.sum(1, keepdims=True); np.savez(f'{m.work}/skinned.npz', p=p[fi], n=n[fi], uv=uv[fi], t=T[fi], w=w, tri=tri, names=np.array(names)); write(path, B.rig, p[fi] / 1000, n[fi], T[fi], uv[fi], tri, w, names); print(f'{path}: {len(tri)} triangles, {len(fi)} vertices')

def write(path, rig, p, n, t, uv, tri, w, names):
    """Own GLB writer: exact normals and tangents, the full 53-bone skeleton with the same rest transforms as the body."""
    import json, struct, os
    from mathutils import Matrix
    Y = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); C = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); bones = list(rig.data.bones); ix = {b.name: i for i, b in enumerate(bones)}; nodes = []; ibm = []; bufs, views, acc = [], [], []; off = [0]
    for b in bones:
        g = C @ b.matrix_local; l = (C @ b.parent.matrix_local).inverted() @ g if b.parent else g; tr, q, s = l.decompose(); e = dict(name=b.name, translation=list(tr), rotation=[q.x, q.y, q.z, q.w])
        if b.children: e['children'] = [ix[c.name] for c in b.children]
        nodes.append(e); ibm.append(np.array(g.inverted()).T.ravel())
    def add(a, typ, comp, target=None, mm=False, norm=False):
        b = a.tobytes(); v = dict(buffer=0, byteOffset=off[0], byteLength=len(b)); target and v.update(target=target); views.append(v); bufs.append(b + b'\0' * (-len(b) % 4)); off[0] += len(bufs[-1]); e = dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=typ); mm and e.update(min=a.min(0).tolist(), max=a.max(0).tolist()); norm and e.update(normalized=True); acc.append(e); return len(acc) - 1
    u = lambda a: a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); J = np.argsort(-w, 1)[:, :4]; Wt = np.take_along_axis(w, J, 1); Wt /= Wt.sum(1, keepdims=True); JN = np.array([ix[x] for x in names])[J]; JN[Wt == 0] = 0; T = np.column_stack([u(Y(t[:, :3])), t[:, 3]])
    at = dict(POSITION=add(Y(p).astype('<f4'), 'VEC3', 5126, 34962, True), NORMAL=add(u(Y(n)).astype('<f4'), 'VEC3', 5126, 34962), TANGENT=add(T.astype('<f4'), 'VEC4', 5126, 34962), TEXCOORD_0=add(uv.astype('<f4'), 'VEC2', 5126, 34962), JOINTS_0=add(JN.astype('u1'), 'VEC4', 5121, 34962), WEIGHTS_0=add(Wt.astype('<f4'), 'VEC4', 5126, 34962)); ia = add(tri.ravel().astype('<u4'), 'SCALAR', 5125, 34963); im = add(np.array(ibm, '<f4'), 'MAT4', 5126)
    root = [i for i, b in enumerate(bones) if not b.parent]; nodes.append(dict(name='gear', mesh=0, skin=0)); nodes.append(dict(name='rig', children=root + [len(nodes) - 1])); g = dict(asset=dict(version='2.0', generator='ARA gear'), scene=0, scenes=[dict(nodes=[len(nodes) - 1])], nodes=nodes, skins=[dict(joints=list(range(len(bones))), inverseBindMatrices=im, skeleton=root[0])], meshes=[dict(name='gear', primitives=[dict(attributes=at, indices=ia, material=0)])], materials=[dict(name='gear')], accessors=acc, bufferViews=views, buffers=[dict(byteLength=off[0])])
    s = json.dumps(g, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4); bb = b''.join(bufs); os.makedirs(os.path.dirname(path), exist_ok=True); body = struct.pack('<II', len(s), 0x4E4F534A) + s + struct.pack('<II', len(bb), 0x004E4942) + bb; open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + len(body)) + body)
