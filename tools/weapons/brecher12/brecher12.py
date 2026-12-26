"""Brecher 12: pump-action 12 gauge shotgun, own design on the mechanics of that type: milled steel receiver, tube magazine, twin action bars, perforated heat shield,
stained walnut furniture, shell carrier on the left. Run: tools/weapons/kit/run.sh tools/weapons/brecher12/brecher12.py [steps]"""
import sys; sys.path[:0] = ['/home/user/ara/tools/weapons', '/home/user/ara/tools/weapons/brecher12']
from kit import *
from kit.geo import rot
from dims import *
import receiver, front, furniture
def build(m):
    n = m.node; n('body'); n('bolt', (0, 150, B), 'body'); n('trigger', (0, 62, 25), 'body'); n('pump', (0, 402, T), 'body'); n('safety', (0, 4, 90), 'body', moves=True); n('catch', (-10.5, 112, 27), 'body', moves=True); n('lifter', (0, 106, 40), 'body', moves=True)
    n('magazine', (0, JOINT, T), 'body'); n('std_magazine', (0, JOINT, T), 'magazine'); n('sight', (0, 38, TOP), 'body', moves=False); n('std_optic', (0, 38, TOP), 'sight', moves=False)
    n('std_barrel', (0, SEAT, B), 'body', moves=False); n('std_muzzle', (0, SHOULDER, B), 'body', moves=False); n('std_stock', (0, STOCK, 62), 'body', moves=False)
    receiver.body(m); receiver.lower(m); receiver.action(m); receiver.carrier(m); receiver.rear_sight(m)
    front.barrel(m); front.shield(m); front.tube_(m); front.yoke(m); front.pump(m); front.muzzle(m); furniture.grip_(m); furniture.stock(m)
    s = m.sock; s('sock_optic', (0, SLOT + 7 * 10.01, TOP), 'body'); s('sock_rear', (0, SLOT + 10.01, TOP), 'body'); s('sock_front', (0, SLOT + 16 * 10.01, TOP), 'body'); s('sock_canted', (0, SLOT + 15 * 10.01, TOP), 'body')
    s('sock_muzzle', (0, SHOULDER, B), 'body'); s('sock_barrel', (0, SEAT, B), 'body'); s('sock_under', (0, 402, 19.4), 'pump'); s('sock_side', (28.5, 604, 59), 'body'); s('sock_mag', (0, JOINT, T), 'magazine'); s('sock_stock', (0, STOCK, 62), 'body'); s('sock_grip', (0, 0, 0), 'body')
    s('muzzle', (0, MUZZLE, B), 'body'); s('ejection', (17, 157, 77), 'body', rot('Y', 65)); s('aim', (0, -118, SIGHT), 'body'); s('butt', (0, BUTT, 14), 'body'); s('hand_r', (0, 0, 0), 'body', rot('Y', 90)); s('hand_l', (0, 402, 19.4), 'pump', rot('Z', -20) @ rot('Y', -150))
def walnut(old):
    """The kit's scanned veneer plus the slow figure of a solid block: growth layers cut at an angle, the same through grip, stock and fore-end."""
    import numpy as np
    def go(t, D, col, rough):
        old(t, D, col, rough); x, y, z = t.p.T; n = t.tri('soft', seed=7); b = t.tri('blotch', seed=9); d = np.hypot(x + 41, (z - 168) * .62) + 15 * (n - .5) + 5 * np.sin(y / 83 + 3 * n) + 5 * (b - .5)
        g = .5 + .5 * np.sin(2 * np.pi * d / 4.6 + 2.2 * b); w = .5 + .5 * np.sin(2 * np.pi * d / 15.5 + 5 * n); k = np.clip(.45 * g ** 2.4 + .75 * w ** 2.2 * (.4 + .9 * n), 0, 1)
        t.col *= ((1.42 - .98 * k)[:, None] * np.array([1, .97, .92], 'f4') ** (1 + k)[:, None]).astype('f4'); t.rough += (.05 * k).astype('f4')
    return go
class Brecher(Model):
    """Soldiers' file: everything fixed joins `body`, so two draws are left."""
    def run(s, build, argv=None):
        from kit import glb, paint; old = glb.write; f, *rest = paint.MAT['wood']; paint.MAT['wood'] = (walnut(f), *rest)
        def write(path, j, name, d, T, tp=False):
            if tp: j = dict(j, pieces=[dict(p, node='body' if p['node'] in ('std_barrel', 'std_muzzle', 'std_stock', 'std_optic', 'sight', 'std_magazine') else p['node']) for p in j['pieces']])
            return old(path, j, name, d, T, tp)
        glb.write = write; super().run(build, argv)
M = Brecher('brecher12')
if __name__ == '__main__': M.run(build)
