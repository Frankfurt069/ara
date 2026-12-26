"""Step "glb": both arms with skin into raw GLBs, then pack.mjs (meshopt, light copy). Game space: metres, -Z along the arm, +Y out of the back of the hand."""
import sys; sys.path.insert(0, "/home/user/ara/tools/arms")
import json, pickle, struct, subprocess
from fields import *
OUT = '/home/user/ara/public/models/arms'; Y = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)
NAME = dict(forearm='lowerarm', twist='lowerarm_twist_01')  # bone names of src/characters/rig.js, read by src/weapons/hands
def quat(m):
    w, V = np.linalg.eigh(np.array([[m[0, 0] - m[1, 1] - m[2, 2], 0, 0, 0], [m[0, 1] + m[1, 0], m[1, 1] - m[0, 0] - m[2, 2], 0, 0], [m[0, 2] + m[2, 0], m[1, 2] + m[2, 1], m[2, 2] - m[0, 0] - m[1, 1], 0], [m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1], m[0, 0] + m[1, 1] + m[2, 2]]]) / 3); return V[:, -1]
def sound(X, N):  # tangents of length zero (or along the normal) give invalid pixels: any direction across the normal does
    X = X.copy(); t = X[:, :3] - N * (X[:, :3] * N).sum(1, keepdims=True); bad = ~(np.linalg.norm(t, axis=1) > 1e-3)
    n = N[bad]; axis = np.eye(3)[np.abs(n).argmin(1)]; X[bad, :3] = norm(np.cross(n, axis)); X[~np.isfinite(X[:, 3]) | (X[:, 3] == 0), 3] = 1; return X
def main():
    g = pickle.load(open(f'{WORK}/glove-done.pkl', 'rb')); s = pickle.load(open(f'{WORK}/sleeve-done.pkl', 'rb')); bones = ['upperarm', 'forearm', 'twist', 'hand'] + [f'{f}_{i}' for f in FINGERS for i in (1, 2, 3)]
    bind = dict(g['bind']); el = g['elbow']; u = unit([-.74, -.66, .05]); bind['upperarm'] = (el + u * 270, np.stack([np.cross(-u, unit(np.array([0, 0, 1.]) - u * u[2])), -u, unit(np.array([0, 0, 1.]) - u * u[2])], 1)); M3 = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]])
    nodes, meshes, acc, views, blob, skins, off = [], [], [], [], [], [], [0]
    def buf(a, target=None): b = a.tobytes(); views.append(dict(buffer=0, byteOffset=off[0], byteLength=len(b), **(dict(target=target) if target else {}))); blob.append(b + b'\0' * (-len(b) % 4)); off[0] += len(blob[-1]); return len(views) - 1
    def ac(a, typ, comp, target=None, mm=False): e = dict(bufferView=buf(a, target), componentType=comp, count=len(a), type=typ); mm and e.update(min=a.min(0).tolist(), max=a.max(0).tolist()); acc.append(e); return len(acc) - 1
    mats = ['glove', 'sleeve', 'glass']; root = dict(name='arms', children=[]); nodes.append(root); jobs = []
    for side, k in ((0, 'r'), (1, 'l')):
        S = np.diag([-1., 1, 1]) if side else np.eye(3); W = {}; ids = {}
        for b in bones: o, F = bind[b]; m = np.eye(4); m[:3, :3] = S @ (M3 @ F @ M3.T) @ S; m[:3, 3] = S @ Y(np.asarray(o, float)) / 1000; W[b] = m
        for b in bones:
            p = 'hand' if b[-2:] == '_1' else f'{b[:-1]}{int(b[-1]) - 1}' if b[-2:] in ('_2', '_3') else {'forearm': 'upperarm', 'twist': 'forearm', 'hand': 'forearm'}.get(b); L = np.linalg.inv(W[p]) @ W[b] if p else W[b]; ids[b] = len(nodes); nodes.append(dict(name=NAME.get(b, b.replace('_', '_0')) + '_' + k, translation=L[:3, 3].round(6).tolist(), rotation=quat(L[:3, :3]).tolist())); (nodes[ids[p]].setdefault('children', []) if p else root['children']).append(ids[b])
        ibm = np.array([np.linalg.inv(W[b]).T.ravel() for b in bones], '<f4'); skins.append(dict(name=k, joints=[ids[b] for b in bones], inverseBindMatrices=ac(ibm, 'MAT4', 5126)))
        for d, mat in ((g, 'glove'), (s, 'sleeve'), (g, 'glass')):
            A = {n: [] for n in ('P', 'N', 'X', 'U', 'J', 'W')}; TT = []; n = 0
            for e in d['atlas']:
                p = d['pieces'][e['piece']]
                if e['side'] != side or bool(p.get('glass')) != (mat == 'glass'): continue
                src = e['src']; P, N = p['P'][src], p['N'][src]; X = e['tan'] if 'tan' in e else np.tile([1., 0, 0, 1], (len(src), 1)); w = p['W'][src]; nm = p.get('names', p.get('bones', ['forearm', 'twist', 'upperarm'] if mat == 'sleeve' else g['names'])); o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); o = np.pad(o, ((0, 0), (0, 4 - o.shape[1]))); ww = np.pad(ww, ((0, 0), (0, 4 - ww.shape[1]))); ww[ww < .004] = 0; ww /= ww.sum(1, keepdims=True); J = np.array([bones.index(x) for x in nm])[o]; J[ww == 0] = 0
                T = e['T']; hand = X[:, 3].copy()
                if side: T = T[:, ::-1]; hand = -hand
                for key, v in zip('PNXUJW', (Y(P) @ S / 1000, norm(Y(N) @ S), np.column_stack([norm(Y(X[:, :3]) @ S), hand]), e['uv'], J, ww)): A[key].append(v)
                TT.append(T + n); n += len(src)
            if not TT: continue
            c = {q: np.concatenate(v) for q, v in A.items()}; at = dict(POSITION=ac(c['P'].astype('<f4'), 'VEC3', 5126, 34962, True), NORMAL=ac(c['N'].astype('<f4'), 'VEC3', 5126, 34962), TEXCOORD_0=ac(c['U'].astype('<f4'), 'VEC2', 5126, 34962), JOINTS_0=ac(c['J'].astype('<u2'), 'VEC4', 5123, 34962), WEIGHTS_0=ac(c['W'].astype('<f4'), 'VEC4', 5126, 34962))
            if mat != 'glass': at['TANGENT'] = ac(sound(c['X'], c['N']).astype('<f4'), 'VEC4', 5126, 34962)
            t = np.vstack(TT); meshes.append(dict(name=f'{mat}_{k}', primitives=[dict(attributes=at, indices=ac(t.ravel().astype('<u4'), 'SCALAR', 5125, 34963), material=mats.index(mat))])); root['children'].append(len(nodes)); nodes.append(dict(name=f'{mat}_{k}', mesh=len(meshes) - 1, skin=side)); print(f'{mat}_{k}', len(t), 'triangles', n, 'vertices')
    j = dict(asset=dict(version='2.0', generator='ARA arms'), scene=0, scenes=[dict(nodes=[0])], nodes=nodes, meshes=meshes, skins=skins, materials=[dict(name=m, pbrMetallicRoughness=dict(baseColorFactor=[.3, .28, .24, 1], metallicFactor=0, roughnessFactor=.8)) for m in mats], accessors=acc, bufferViews=views, buffers=[dict(byteLength=off[0])]); js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4); bb = b''.join(blob); raw = f'{WORK}/arms.raw.glb'; open(raw, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bb), 0x004E4942) + bb); os.makedirs(OUT, exist_ok=True); subprocess.run(['node', os.path.dirname(os.path.abspath(__file__)) + '/pack.mjs', raw, f'{OUT}/arms.glb', '0', f'{OUT}/arms.lo.glb', '11000'], check=True)
main()
