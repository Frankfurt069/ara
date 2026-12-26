"""Everything the six kinds wear, from ../gear (gear.py, extra.py) and ../headgear (build.py a): one shared atlas, one light mesh per kind.
-> <W>/kit.blend (kit = light union with UVs, kit_hi) and <W>/pieces.json"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import uvtools as U
A = '/tmp/claude-0/s/922367658858/scratchpad/work/arsenal'
SRCS = [('g', A + '/kit-out/gear_a-main', (0, 0, 0)), ('x', A + '/kit-out/gear_x-main', (0, 0, 0)), ('h', A + '/headgear/a', tuple(np.load(A + '/headgear/heads.npz')['origin'] * 1000))]
rg = lambda *a: {i for x in a for i in (range(x[0], x[1] + 1) if isinstance(x, tuple) else [x])}
CORE = rg((0, 19), (74, 80)); MAGS = rg((20, 46)); ADMIN = rg((47, 52)); FRAG = rg((53, 55)); UTIL = rg((56, 59)); CAN = rg((60, 73)); PIST = rg((81, 88)); DUMP = rg((89, 91)); IFAK = rg((92, 96)); TQ = rg((97, 101)); HOL = rg((104, 128)); PACK = rg((129, 160)); ROLL = rg((161, 171)); RADIO = rg((172, 178)); BOTTLE = rg(179, 180); PTT = rg((181, 183)); TUBE = rg((184, 187))
SHELL = rg((1, 7)); RAILS = rg((8, 31)); CUPS = rg((32, 53)); CHIN = rg((54, 62)); GOG = rg((63, 74)); TOP = rg((75, 85))
KINDS = {                                        # gear indices, extra label starts, headgear indices
    'posten':   (CORE | MAGS | PIST | IFAK | FRAG | UTIL, (), SHELL | CHIN | RAILS),
    'stoss':    (CORE | MAGS | ADMIN | FRAG | UTIL | CAN | PIST | DUMP | IFAK | TQ | HOL | PACK | TUBE, (), SHELL | RAILS | CUPS | CHIN | GOG | TOP),
    'brecher':  (CORE | ADMIN | UTIL | CAN | IFAK | TQ | HOL | BOTTLE, ('shell', 'tape_x'), None),
    'schwer':   (CORE | ADMIN | IFAK | PACK | BOTTLE | CAN, ('arm', 'thigh', 'collar', 'groin', 'ammo'), SHELL | RAILS | CUPS | GOG | TOP),
    'schuetze': (CORE | MAGS | HOL | ROLL | DUMP | BOTTLE | PIST, ('boonie', 'scarf'), set()),
    'fuehrer':  (CORE | MAGS | ADMIN | RADIO | PTT | HOL | FRAG | IFAK | TQ | PIST, ('cap',), CUPS)}
KINDS['brecher'] = (KINDS['brecher'][0], ('shell', 'mask'), SHELL | RAILS | TOP)
bpy.ops.wm.open_mainfile(filepath=W + '/base.blend'); _m = bpy.data.objects['base_hi']; decimate(_m, 60000); MV, MF = coords(_m), tris(_m); np.savez(W + '/man_tree.npz', V=MV, F=MF)
from mathutils.bvhtree import BVHTree as BT
DIRS = (lambda k: np.stack([np.sqrt(1 - ((2 * k + 1) / 32 - 1) ** 2) * np.cos(k * 2.39996), np.sqrt(1 - ((2 * k + 1) / 32 - 1) ** 2) * np.sin(k * 2.39996), (2 * k + 1) / 32 - 1], 1))(np.arange(32))
def cull(ob, trees, reach=.09):
    """Removes faces nobody can see: every way out is blocked close by."""
    X, T = coords(ob), tris(ob); P = X[T]; n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n = unit(n); dead = []
    for i in range(len(T)):
        seen = 0
        for w in ((.34, .33, .33), (.8, .1, .1), (.1, .8, .1), (.1, .1, .8)):
            o = P[i].T @ np.array(w) + n[i] * .0012
            for d in DIRS[(DIRS @ n[i]) > .22]:
                if not any(t.ray_cast(Vector(o), Vector(d), reach)[0] for t in trees): seen += 1
            if seen > 4: break
        if seen < 4: dead.append(i)
    if dead and len(dead) < len(T): bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in dead], context='FACES'); bm.to_mesh(ob.data); bm.free()
    return len(dead)
def shade_group(tag, i, own):
    """Who may darken whom: things that are never worn together must not."""
    if tag == 'h': return 2 if i in CUPS else 1
    if tag == 'x': return 3 if own.startswith('cap') else 4 if own.startswith('boonie') else 5 if own.startswith('mask') else 6 if own.startswith('scarf') else 7 if own.startswith('ammo') else 8 if own.startswith('shell') else 9
    return 10 if i in PACK else 11 if i in ROLL else 12 if i in RADIO | PTT else 13 if i in MAGS else 0
reset(); los, his, info = [], [], []
P0, N0, F0, G0 = [], [], [], []
for tag, path, org in SRCS:
    d = np.load(path + '/mesh.npz'); j = json.load(open(path + '/model.json')); sk = json.load(open(path + '/sew.json'))['skins']; lab = [p['label'].split('.')[0] for p in j['pieces']]; owner = ''
    for p in j['pieces']:
        i = p['i']; k = np.flatnonzero(d['piece'] == i); l = lab[i]
        if tag == 'x':                                                   # tapes belong to the item before them; shells come after their own tapes
            if l == 'tape': near = [q for q in lab[i::-1] if q != 'tape']; own = near[0]; own = own if not own.startswith('ammo') or True else own
            else: own = l
        else: own = l
        if not len(k) or p['mat'] == 'shade': continue
        who = [n for n, (g, x, h) in KINDS.items() if (tag == 'g' and i in g) or (tag == 'x' and own.startswith(tuple(x) or ('~',))) or (tag == 'h' and i in (h or ()))]
        if not who: continue
        rule = sk[i] if isinstance(sk, list) else sk[str(i)]; P = d['P'][k].reshape(-1, 3) + org; N = d['N'][k].reshape(-1, 3)
        u, first, inv = np.unique(np.round(P, 2), axis=0, return_index=True, return_inverse=True); V = P[first] / 1000; F = inv.reshape(-1, 3); ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2]); F, Nn = F[ok], N.reshape(-1, 3, 3)[ok]
        if not len(F): continue
        area = .5 * np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1).sum() * 1e4; n = len(info)
        big = l in ('body_1',) or own.startswith(('cap', 'boonie', 'mask_b', 'scarf')); c = 2.5 * (2.2 if big else (2.6 if 8 <= i <= 48 else 1.6) if tag == 'h' else 1.7 if l in ('antenna', 'mag', 'can', 'radio') else .75 if l in ('lining', 'pull', 'bungee', 'zipcord') else 1.05 if own.startswith('shell') else 1); want = int(min(len(F), max(8, c * area ** .66)))
        o = make(f'p{n}', V, F); lo = decimate(o, want) if want < len(F) * .95 else o; f = len(lo.data.polygons); dens = .4 if l in ('lining',) else .5 if own.startswith('scarf') or l == 'roll' else .75 if l in ('pack', 'bagb') else 1.3 if tag == 'h' or own.startswith(('cap', 'boonie', 'mask')) else .9 if l in ('bagb', 'pack') else 1.0
        los.append(lo); g0 = shade_group(tag, i, own); lo['who'] = json.dumps(who); lo['core'] = len(who) == 6; lo['dens'] = dens; lo['aog'] = g0; f = 0
        base = sum(len(x) for x in P0); P0.append(V); F0.append(F + base); N0.append(Nn.reshape(-1, 3)); g0 = shade_group(tag, i, own); G0.append(np.full(len(F), g0, np.int32))
        info.append(dict(src=tag, i=i, label=own, name=l, mat=p['mat'], color=p['color'], rule=rule, kinds=who, area=float(area), tris=len(tris(lo)), centre=((P.min(0) + P.max(0)) / 2).tolist()))
tm = BT.FromPolygons(MV.tolist(), MF.tolist()); cv, cf, b0 = [], [], 0
for o in los:
    if o['core']: X, T = coords(o), tris(o); cv.append(X); cf.append(T + b0); b0 += len(X)
tc = BT.FromPolygons(np.concatenate(cv).tolist(), np.concatenate(cf).tolist()); cut = 0
for n, o in enumerate(los):
    own = [] if o['core'] else [BT.FromPolygons(coords(o).tolist(), tris(o).tolist())]; cut += cull(o, [tm, tc] + own); info[n]['tris'] = len(tris(o)); f = len(o.data.polygons)
    for nme, t, v in (('pid', 'INT', n), ('mat', 'INT', n), ('dens', 'FLOAT', o['dens']), ('grp', 'INT', 0), ('aog', 'INT', o['aog'])): o.data.attributes.new(nme, t, 'FACE').data.foreach_set('value', np.full(f, v, np.int32 if t == 'INT' else np.float32))
print('hidden faces removed', cut)
json.dump(info, open(W + '/pieces.json', 'w')); print(len(info), 'pieces', {k: sum(q['tris'] for q in info if k in q['kinds']) for k in KINDS}, 'union', sum(q['tris'] for q in info), 'm2', sum(q['area'] for q in info) / 1e4); print(sorted(((q['tris'], q['label'], q['i']) for q in info), reverse=True)[:14])
hi = make('kit_hi', np.concatenate(P0), np.concatenate(F0)); hi.data.attributes.new('aog', 'INT', 'FACE').data.foreach_set('value', np.concatenate(G0)); hi.data.attributes.new('grp', 'INT', 'FACE').data.foreach_set('value', np.zeros(len(hi.data.polygons), np.int32)); hi.data.normals_split_custom_set(unit(np.concatenate(N0)).tolist())
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in los]; bpy.context.view_layer.objects.active = los[0]; bpy.ops.object.join(); kit = los[0]; kit.name = 'kit'
for u in list(kit.data.uv_layers): kit.data.uv_layers.remove(u)
kit.data.uv_layers.new(name='UVMap'); U.smart(kit, 82, 0)
bpy.ops.object.select_all(action='DESELECT'); kit.select_set(True); bpy.context.view_layer.objects.active = kit; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
a = np.zeros(len(kit.data.loops) * 2); u = kit.data.uv_layers['UVMap'].data; u.foreach_get('uv', a); dn = np.zeros(len(kit.data.polygons)); kit.data.attributes['dens'].data.foreach_get('value', dn); lt = np.zeros(len(dn), int); kit.data.polygons.foreach_get('loop_total', lt); u.foreach_set('uv', (a.reshape(-1, 2) * np.repeat(dn, lt)[:, None]).ravel())
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0009, rotate=True, shape_method='AABB' if '--fast' in sys.argv else 'CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); print('atlas metres', U.texel_metres(kit)); kit.data.shade_smooth()
bpy.ops.wm.save_as_mainfile(filepath=W + '/kit.blend')
