"""Keiler 762: long-stroke 7.62x39 rifle. Own design on the mechanics of that type: pressed and riveted receiver, hinged cover with rail, tangent rear sight, piston rod fixed to
the carrier, walnut lower handguard and stock, polymer grip and upper handguard, curved ribbed steel magazine. Run: tools/weapons/kit/run.sh tools/weapons/keiler762/keiler762.py [steps]"""
import os, sys; sys.path[:0] = ['/home/user/ara/tools/weapons', '/home/user/ara/tools/weapons/keiler762']
from kit import *
from dims import *
import receiver, front, furniture
def build(m):
    m.node('body'); m.node('sight', (0, 229, 115), 'body', moves=False)
    receiver.receiver(m); receiver.cover(m); receiver.bolt(m); receiver.controls(m)
    front.sightblock(m); front.upper(m); front.lower(m); front.gasblock(m); front.barrel(m); front.brake(m)
    furniture.grip_(m); furniture.stock(m); furniture.magazine(m)
    for n, at, r in (('sock_optic', (0, slot(0), TOP), None), ('sock_rear', (0, slot(-6), TOP), None), ('sock_front', (0, slot(9), TOP), None), ('sock_canted', (0, slot(9), TOP), None), ('sock_muzzle', (0, SHOULDER, B), None), ('sock_barrel', (0, SEAT, B), None),
                     ('sock_under', (0, 300, 43.2), None), ('sock_side', (29.4, 311, 68), None), ('sock_stock', (0, RECV[0], B), None), ('sock_grip', (0, 0, 0), None), ('muzzle', (0, MUZZLE, B), None), ('ejection', (18, 122, 88), rot('Y', 60)),
                     ('aim', (0, -100, SIGHT), None), ('butt', (0, BUTT, 24), None), ('hand_r', (0, 0, 0), rot('Y', 90)), ('hand_l', (0, 288, 44.5), rot('Z', -20) @ rot('Y', -150))): m.sock(n, at, 'body', r)
    m.sock('sock_mag', MAG, 'magazine')
class Keiler(Model):
    """Insides split off with part() still count as closed with their outside; the soldiers' copy joins everything fixed into `body`."""
    PAIR = {'receiver_inside': 'receiver', 'cover_inside': 'cover', 'upper_inside': 'upper', 'wood_top': 'lower', 'brake_inside': 'brake', 'magtop': 'magbody'}
    def _buried(s, d):
        pc = d['piece'].copy(); by = {p.label: p for p in s.pieces}; inner = [(by[a], by[b]) for a, b in s.PAIR.items() if a in by]; mats = [p.mat for p, _ in inner]
        for p, q in inner: pc[pc == p.i] = q.i; p.mat = 'glass'
        drop = super()._buried(dict(d, piece=pc))
        for (p, _), x in zip(inner, mats): p.mat = x
        return drop
    def run(s, build, argv=None):
        from kit import glb; old = glb.write
        def write(path, j, name, d, T, tp=False):
            if tp: j = dict(j, pieces=[dict(p, node='body' if p['node'] in ('std_barrel', 'std_stock', 'std_muzzle', 'sight', 'safety', 'release') else p['node']) for p in j['pieces']])
            return old(path, j, name, d, T, tp)
        glb.write = write; super().run(build, argv)
def looks():
    """Walnut with growth rings, and fewer long scratches in the coated steel."""
    from kit import paint; import numpy as np; ss = paint.ss; rub = paint.rub; plain = paint.wood
    def calm(*a, **k): k['scr'] = k.get('scr', 1.0) * .4; return rub(*a, **k)
    def walnut(t, D, col, rough):
        plain(t, D, col, rough); x, y, z = t.p.T; d = np.hypot(x + 52, z - 34 + .16 * y) + 1.7 * np.sin(y * .023 + z * .04) + .9 * np.sin(y * .061 + x * .13 + 1.3) + 2.2 * (t.soft - .5); f = d / 5.2 + .22 * np.sin(d * .31); f -= np.floor(f)
        ring = ss(.25, .93, f) * (1 - ss(.93, 1.0, f)); t.col *= (1.14 - .52 * ring)[:, None] * (1 - .16 * ring[:, None] * paint.C(0, .5, 1)); t.rough += .05 * ring
    paint.rub = calm; paint.MAT['wood'] = (walnut, *paint.MAT['wood'][1:])
M = Keiler('keiler762', density=7.0, out=os.environ.get('OUT_DIR'))      # OUT_DIR: work in another folder, then move model and textures in place together
if __name__ == '__main__':
    from kit import glb; from leanparts import lean; looks(); full = glb.run
    glb.run = lambda m, o: (full(m, o), lean(m, sight_mesh=.5, std_muzzle_mesh=.3, std_barrel_mesh=.5, bolt_mesh=.9, trigger_mesh=.4, release_mesh=.6, safety_mesh=.6, **{'y5-103': .4, 'y372-420': .5})); M.run(build)
