"""Step "hand": right hand and forearm of the CC0 MakeHuman body (sources: src/characters/pipeline/fetch_sources.sh), plain numpy, no Blender.
Writes hand.npz in hand space, millimetres: origin = wrist joint, +Y along the fingers, +Z out of the back of the hand, +X to the little finger side."""
import sys, gzip, json, os; sys.path.insert(0, '/home/user/ara/src/characters/pipeline')
import numpy as np
from presets import macro
WORK = '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal/arms'; MP = '/tmp/claude-0/s/922367658858/scratchpad/work/characters/src/raw/mpfb2/src/mpfb/data/'
FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky']
def unit(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
v, groups, cur = [], {}, None
for line in open(MP + '3dobjs/base.obj'):
    p = line.split()
    if not p: continue
    if p[0] == 'v': v.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': cur = groups.setdefault(p[1], [])
    elif p[0] == 'f': cur.append([int(q.split('/')[0]) - 1 for q in p[1:]])
v = np.array(v); t = macro(muscle=.8, weight=.52, height=.12); t['hands/r-hand-fingers-diameter-incr'] = .25
for name, w in t.items():
    for line in gzip.open(MP + f'targets/{name}.target.gz', 'rt'):
        p = line.split()
        if len(p) == 4 and p[0] != '#': v[int(p[0])] += w * np.array([float(x) for x in p[1:]])
co = np.stack([-v[:, 0], v[:, 2], v[:, 1]], 1) * .1; rig = json.load(open(MP + 'rigs/standard/rig.game_engine.json'))
def at(e): return co[e['vertex_index']] if e.get('strategy') == 'VERTEX' else co[e['vertex_indices']].mean(0) if e.get('strategy') == 'MEAN' else co[sorted({i for f in groups[e['cube_name']] for i in f})].mean(0)
J = {b: (at(rig[b]['head']), at(rig[b]['tail'])) for b in rig if b.endswith('_r')}; wt = json.load(open(MP + 'rigs/standard/weights.game_engine.json'))['weights']; names = [n for n in wt if n.endswith('_r')]; W = np.zeros((len(v), len(names)))
for j, n in enumerate(names):
    if wt[n]: a = np.array(wt[n]); W[a[:, 0].astype(int), j] = a[:, 1]
o = J['hand_r'][0]; y = unit(J['middle_01_r'][0] - o); z = unit(np.cross(J['pinky_01_r'][0] - J['index_01_r'][0], y)); R = np.stack([np.cross(y, z), y, z]); f = lambda p: (np.asarray(p) - o) @ R.T * 1000
arm = [i for i, n in enumerate(names) if any(k in n for k in FINGERS + ['hand', 'lowerarm', 'upperarm'])]; keep = W[:, arm].sum(1) > .5; fs = [q for q in groups['body'] if len(q) == 4 and all(keep[i] for i in q)]; used, F = np.unique(np.array(fs), return_inverse=True); fg = [i for i, n in enumerate(names) if any(k in n for k in FINGERS)]
os.makedirs(WORK, exist_ok=True); np.savez(f'{WORK}/hand.npz', v=f(co[used]), f=F.reshape(-1, 4), w=W[used][:, fg], names=np.array([names[i] for i in fg]), jn=np.array(list(J)), j=np.array([f(np.array(J[n])) for n in J])); print(len(used), len(fs), np.round(f(J['middle_01_r'][0]), 1), np.round(f(J['lowerarm_r'][0]), 1))
