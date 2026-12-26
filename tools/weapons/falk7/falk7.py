"""Falk 7: modern 5.56 carbine, short-stroke gas piston, free-float handguard, two-tone. Run: tools/weapons/kit/run.sh tools/weapons/falk7/falk7.py [steps]"""
import sys; import os; sys.path[:0] = ['/home/user/ara/tools/weapons', os.path.dirname(os.path.abspath(__file__))]
from kit import *
from dims import *
import receiver, front, furniture
def build(m):
    m.node('body'); receiver.upper(m); receiver.cover(m); receiver.bolt(m); receiver.lower(m); receiver.controls(m)
    front.handguard(m); front.gas(m); front.barrel(m); front.hider(m); furniture.grip_(m); furniture.stock(m); furniture.magazine(m)
    for n, at in dict(sock_optic=(0, slot(0), TOP), sock_rear=(0, slot(-7), TOP), sock_front=(0, slot(40), TOP), sock_canted=(0, slot(9), TOP), sock_muzzle=(0, SHOULDER, B), sock_barrel=(0, SEAT, B), sock_under=(0, 345, 60.4), sock_side=(22.6, 425, 85.5), sock_stock=(0, PLATE, B), sock_grip=(0, 0, 0),
                      muzzle=(0, MUZZLE, B), ejection=(20, 118, 88), hand_r=(0, 0, 0), hand_l=(0, 325, 58), aim=(0, -100, TOP + 38), butt=(0, BUTT, 50)).items(): m.sock(n, at, 'body')
M = Model('falk7', density=7.0, out=os.environ.get('OUT_DIR'))        # OUT_DIR: work in another folder, then move model and textures in place together
def light(write):
    """Soldiers' file: barrel and stock join the body, three draws in all (body, magazine, muzzle)."""
    def go(path, j, name, d, T, tp=False):
        if tp: j = {**j, 'pieces': [{**p, 'node': 'body' if p['node'] in ('std_barrel', 'std_stock') else p['node']} for p in j['pieces']]}
        return write(path, j, name, d, T, tp)
    return go
if __name__ == '__main__':
    from kit import glb; glb.write = light(glb.write); full = glb.run; glb.run = lambda m, o: (full(m, o), lean(m, std_barrel_mesh=.35, std_muzzle_mesh=.2, std_stock_mesh=.8, bolt_mesh=1.3)); M.run(build)
