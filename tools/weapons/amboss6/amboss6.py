"""Amboss 6: belt-fed light machine gun. Gas-operated from the open bolt, stamped receiver, belt from a box under the tray, feed cover hinged in front,
quick-change barrel with folding carry handle. Run: tools/weapons/kit/run.sh tools/weapons/amboss6/amboss6.py [steps]"""
import sys; sys.path[:0] = ['/home/user/ara/tools/weapons', '/home/user/ara/tools/weapons/amboss6']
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
class Gun(Model):
    def add(s, node, obj, mat, **k):
        n, w = whole(obj); w and print(f'{k.get("label")}: {w} faces filled wrongly'); return super().add(node, obj, mat, **k)
    def _buried(s, d):
        """Insides that were split off with part() count with their outside, otherwise that would no longer be a closed body."""
        pc = d['piece'].copy(); inner = [p for p in s.pieces if '_inside' in p.label]; mats = [p.mat for p in inner]
        for p in inner: pc[pc == p.i] = next(q.i for q in s.pieces if q.label == p.label.split('_inside')[0]); p.mat = 'glass'
        drop = super()._buried(dict(d, piece=pc))
        for p, x in zip(inner, mats): p.mat = x
        return drop
M = Gun('amboss6', density=7.0)
if __name__ == '__main__': M.run(build)
