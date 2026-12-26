"""Keiler 762: long-stroke 7.62x39 rifle. Own design on the mechanics of that type: pressed and riveted receiver, hinged cover with rail, tangent rear sight, piston rod fixed to
the carrier, walnut lower handguard and stock, polymer grip and upper handguard, curved ribbed steel magazine. Run: tools/weapons/kit/run.sh tools/weapons/keiler762/keiler762.py [steps]"""
import sys; sys.path[:0] = ['/home/user/ara/tools/weapons', '/home/user/ara/tools/weapons/keiler762']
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
M = Keiler('keiler762', density=7.0)
if __name__ == '__main__': M.run(build)
