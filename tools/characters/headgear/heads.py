"""The heads the headgear has to fit: all men of the Salzwacht, laid over each other at the head bone of body a (that is how the game places headgear).
run.sh heads.py  ->  WORK/heads.npz: per man the head and neck vertices in mm (x right, y forward, z up, origin between the ears of a), faces, envelope, weights, landmarks."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); PROJECT = os.path.abspath(HERE + '/../../..'); sys.dont_write_bytecode = True
sys.path[:0] = [PROJECT + '/src/characters/pipeline', PROJECT + '/tools/characters/body']
WORK = os.environ.get('ARA_HEADGEAR_WORK', '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/headgear')
def main():
    os.makedirs(WORK, exist_ok=True); from mhlib import reset, Human; from bodies import BODIES; import numpy as np
    out = {}; O = None
    for k, t in BODIES.items():
        reset(); h = Human(t); rig = h.armature(); W = h.weights(); B = h.bones; hb = np.array(rig.data.bones['head'].matrix_local); nb = np.array(rig.data.bones['neck_01'].head_local)
        hw, nw = W[:, B.index('head')], W[:, B.index('neck_01')]
        if O is None:
            A = hb; faces = [f for f, _ in h.groups['body'] if max(hw[i] + nw[i] for i in f) > .02 and h.co[f, 2].mean() > nb[2] - .06]; used = np.array(sorted({i for f in faces for i in f})); re = {a: b for b, a in enumerate(used)}
            tri = np.array([[re[f[0]], re[f[j]], re[f[j + 1]]] for f in faces for j in range(1, len(f) - 1)]); ears = np.array([h.co[h.joints['joint-head-2']].mean(0) if 'joint-head-2' in h.joints else h.co[h.joints['joint-head']].mean(0)])[0]; O = np.array([0, hb[1, 3], hb[2, 3]]); out['tri'] = tri; out['mh'] = used; out['headbone'] = (hb[:3, 3] - O) * 1000; out['origin'] = O; out['neck'] = (nb - O) * 1000; out['bones'] = np.array(B); out['W'] = W[used]
            quads = [[re[i] for i in f] + [-1] * (4 - len(f)) for f in faces]; out['quads'] = np.array(quads)
        if k == 'a':                                                                     # skeleton with the axis convention of the exporter, for lib.write
            from mhlib import export, material; t_ = h.mesh('skel', ['body']); t_.data.materials.append(material('skin')); h.skin(t_, rig); export(WORK + '/skel.glb', [rig, t_])
        M = A @ np.linalg.inv(hb); c = h.co[used] @ M[:3, :3].T + M[:3, 3]; out['co_' + k] = (c - O) * 1000
        for n in h.joints:
            if n in ('joint-l-eye', 'joint-r-eye', 'joint-mouth', 'joint-head', 'joint-neck', 'joint-jaw'): out[f'{n}_{k}'] = ((h.co[h.joints[n]].mean(0) @ M[:3, :3].T + M[:3, 3]) - O) * 1000
        c = out['co_' + k]; hd = c[W[used][:, B.index('head')] > .5]; print(k, 'head min', hd.min(0).round(), 'max', hd.max(0).round(), {n[6:]: out[f'{n}_{k}'].round() for n in h.joints if f'{n}_{k}' in out}, 'headbone', out['headbone'].round(1), 'rot diff', np.abs(A[:3, :3] - hb[:3, :3]).max().round(4))
    os.makedirs(WORK, exist_ok=True); np.savez(WORK + '/heads.npz', **out); print(len(used), 'vertices', len(tri), 'triangles')
if __name__ == '__main__': main()
