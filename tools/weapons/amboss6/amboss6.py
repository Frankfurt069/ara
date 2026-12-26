"""Amboss 6: belt-fed light machine gun. Gas-operated from the open bolt, stamped receiver, belt from a box under the tray, feed cover hinged in front,
quick-change barrel with folding carry handle. Run: tools/weapons/kit/run.sh tools/weapons/amboss6/amboss6.py [steps]"""
import sys; sys.path[:0] = ['/home/user/ara/tools/weapons', '/home/user/ara/tools/weapons/amboss6']
import os, json, subprocess
from kit import *
from dims import *
import receiver, feed, front, furniture, bipod
def build(m):
    m.node('body')
    receiver.shell_(m); receiver.trunnion(m); receiver.frame(m); receiver.bolt(m); receiver.charge(m); receiver.rear_sight(m)
    feed.tray(m); feed.cover(m); feed.mechanism(m); feed.belt(m); feed.box_(m)
    front.handguard(m); front.gas(m); front.barrel(m); front.shield(m); front.handle(m); front.hider(m)
    furniture.grip_(m); furniture.stock(m)
    for n, at in dict(sock_optic=(0, slot(0), TOP), sock_rear=(0, slot(-4), TOP), sock_front=(0, slot(12), TOP), sock_canted=(0, slot(8), TOP)).items(): m.sock(n, at, 'cover')
    for n, at in dict(sock_muzzle=(0, SHOULDER, B), sock_barrel=(0, SEAT, B), sock_under=UNDER, sock_side=(37.4, 380, 68), sock_stock=(0, PLATE, 72), sock_grip=(0, 0, 0),
                      muzzle=(0, MUZZLE, B), ejection=(24, 192, 68), hand_r=(0, 0, 0), hand_l=(0, 305, 32), aim=(0, -98, AIM), butt=(0, BUTT, 45)).items(): m.sock(n, at, 'body')
    bipod.build(m)
# The texture has to do for a gun of one metre: what the shooter never sees from close by gets less, sights, cover and rail keep theirs.
LESS = dict(receiver=.8, receiver_inside=.25, barrel_inside=.28, barrel=.75, gas_tube=.35, box=.62, box_rib=.6, lid=.72, stock=.5, stock_flange=.6, end_plate=.65, cheek=.62, pad=.4, grip=.68, backstrap=.7, housing=.78,
            handguard=.74, handguard_inside=.24, palm_pad=.45, carrier=.45, cover_inside=.4, trunnion_plate=.7, box_bracket=.45, gas_block=.95, handle_block=.8, shield=.88, bipod_block=.5, chimney=.8)
# Share of the allowed error when thin.mjs brings the first-person file under 32,000 triangles: below 1 = finer. Front end, sights and barrel show their outline.
FINE = {**dict(std_muzzle_mesh=.5, std_barrel_mesh=.6, leaf_front_mesh=.7, std_stock_mesh=2.2, bolt_mesh=1.2), 'hidden:cover_mesh': .35, 'hidden:belt_mesh': .25, 'hidden:body_mesh': .5, '@14,82,98': .4, '@-14,82,98': .4}
class Gun(Model):
    def add(s, node, obj, mat, **k):
        k['dens'] = LESS.get(k.get('label'), k.get('dens', 1.0)); n, w = whole(obj); w and print(f'{k.get("label")}: {w} faces filled wrongly'); return super().add(node, obj, mat, **k)
    def _buried(s, d):
        """Insides that were split off with part() count with their outside, otherwise that would no longer be a closed body."""
        pc = d['piece'].copy(); inner = [p for p in s.pieces if '_inside' in p.label]; mats = [p.mat for p in inner]
        for p in inner: pc[pc == p.i] = next(q.i for q in s.pieces if q.label == p.label.split('_inside')[0]); p.mat = 'glass'
        drop = super()._buried(dict(d, piece=pc))
        for p, x in zip(inner, mats): p.mat = x
        return drop
    def run(s, build, argv=None):
        """The soldiers' file: barrel and stock join the body, so that it stays at three draws (body, box, muzzle)."""
        from kit import glb; plain = glb.write; fixed = ('std_barrel', 'std_stock', 'handle')
        glb.write = lambda path, j, name, d, T, tp=False: plain(path, dict(j, pieces=[dict(p, node='body' if p['node'] in fixed else 'std_magazine' if p['node'] == 'release' else p['node']) for p in j['pieces']]) if tp else j, name, d, T, tp)
        full = glb.run; s.out = os.environ.get('OUT_DIR', s.out)
        def run(m, o):
            full(m, o); go = lambda tool, f, n, fine: subprocess.run(['node', f'/home/user/ara/tools/weapons/{tool}.mjs', f'{m.work}/raw/{f}.glb', f'{m.out}/{f}.glb', str(n), json.dumps(fine)], check=True)
            go('amboss6/thin', 'amboss6', 31900, FINE); go('lean', 'parts/zweibein', 9000, {})
        glb.run = run; super().run(build, argv)
M = Gun('amboss6', density=7.0)
if __name__ == '__main__': M.run(build)
