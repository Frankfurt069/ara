"""Builds one soldier: body_<id>, uniform_<id>, boots_<id>, gear_<id>, headgear_<id> .glb plus 2K texture sets.
Usage: python -I build_soldier.py a [--no-textures] [--preview dir]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mhlib import *; from presets import BODIES; import garments as G, uvtools as U, standin_gear as S, texbase as T
ID = sys.argv[1] if len(sys.argv) > 1 else 'a'; tex = '--no-textures' not in sys.argv; pv = sys.argv[sys.argv.index('--preview') + 1] if '--preview' in sys.argv else None

reset(); h = Human(BODIES[ID]); rig = h.armature(); W = h.weights(); B = h.bones; ix = lambda *n: [B.index(x) for x in n]
full = h.mesh('full', ['body']); h.skin(full, rig)                                             # weight source, never exported
skinw = W[:, [i for i, n in enumerate(B) if n in ('head', 'neck_01') or n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]].sum(1)
wrist = np.array([rig.data.bones['hand_l'].head_local, rig.data.bones['hand_r'].head_local])
near = lambda f: any(skinw[i] > .35 for i in f) or min(np.linalg.norm(wrist - h.co[f].mean(0), axis=1)) < .10
body = h.mesh('body', ['body'], near, source_uv=True); eyes = h.fitted('eyes', 'makehuman/makehuman/data/eyes/high-poly/high-poly.mhclo', lambda u, v: not (u > .87 and v < .14))
U.repack(body, scale=lambda c: 1.25 if c.z > 1.4 else 1.0)
col = h.mesh('collider', ['helper-tights']); uniform = G.uniform(h, col); transfer = lambda o: transfer_weights(full, o, rig)
transfer(uniform); soften_weights(uniform, h); U.unwrap(uniform, U.face_regions(uniform, h), rig); boots = G.boots(h); transfer(boots); U.smart(boots)
vest = S.vest(h, col, uniform); helmet = S.helmet(h, full); [U.smart(o) for o in (vest, helmet)]
transfer_weights(full, vest, rig, ['pelvis', 'spine_01', 'spine_02', 'spine_03']); [rigid(o, rig, 'head') for o in (helmet, eyes)]; h.skin(body, rig)
col.hide_render = full.hide_render = True
parts = {'body': [body, eyes], 'uniform': [uniform], 'boots': [boots], 'gear': [vest], 'headgear': [helmet]}
mats = {'body': ('skin', (.55, .36, .28), .5), 'eyes': ('eye', (.5, .5, .5), .1), 'uniform': ('uniform', (.13, .15, .125), .9), 'boots': ('boots', (.035, .03, .027), .55), 'vest': ('gear', (.07, .075, .065), .85), 'helmet': ('headgear', (.085, .09, .08), .6)}
for o in (body, eyes, uniform, boots, vest, helmet): o.data.materials.clear(); o.data.materials.append(material(*mats[o.name])); print(o.name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons), 'atlas m %.2f' % U.texel_metres(o))
if tex:
    ao = lambda o, n=1024: np.asarray(T.Image.fromarray(T.bake_ao(o, n, 20)).resize((2048, 2048), T.Image.BICUBIC))
    T.skin(body, 'skin_' + ID, h, ao=ao(body)); T.cloth(uniform, 'uniform_' + ID, h, (.40, .415, .345), ao=ao(uniform)); T.cloth(boots, 'boots_' + ID, h, (.235, .195, .165), rough=.62, dirt=.75, ao=ao(boots))
    T.cloth(vest, 'gear_' + ID, h, (.31, .305, .255), dirt=.25, ao=ao(vest)); T.cloth(helmet, 'headgear_' + ID, h, (.345, .35, .30), rough=.7, dirt=.15, ao=ao(helmet)); T.weave()
    im = T.Image.open(SRC + '/makehuman/makehuman/data/eyes/materials/brown_eye.png').convert('RGB'); a = np.asarray(im, np.float32) / 255; g = a.mean(-1, keepdims=True); iris = np.clip((a[..., :1] - a[..., 2:]) * 5 - .6, 0, 1)
    a = a * (1 - iris) + iris * (g * np.array([1.05, 1.0, .86]) * 1.7 + np.array([.01, .02, .02])); os.makedirs(T.TEX + '/shared', exist_ok=True); T.Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(T.TEX + '/shared/eye.webp', quality=92)      # grey-green iris
if pv:
    top = h.co[:13380, 2].max(); preview(pv + '/soldier.png', target=(0, 0, .95), dist=4.8, size=(700, 1000)); preview(pv + '/soldier_back.png', target=(0, 0, .95), dist=4.8, yaw=205, size=(500, 700)); preview(pv + '/head.png', target=(0, 0, top - .16), dist=1.3, height=top - .12, size=(700, 700))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.environ.get('ARA_BLEND_DIR', '/tmp/claude-0/s/922367658858/scratchpad/work/characters/out'), f'soldier_{ID}.blend'))
for name, obs in parts.items(): export(f'{OUT}/{name}_{ID}.glb', [rig, *obs])
