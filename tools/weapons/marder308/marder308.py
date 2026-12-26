"""Marder 308: semi-automatic 7.62 marksman rifle, gas tube, free-float tube handguard, stainless barrel, adjustable stock.
Run: tools/weapons/kit/run.sh tools/weapons/marder308/marder308.py [steps]"""
import os, sys; sys.path[:0] = ['/home/user/ara/tools/weapons', '/home/user/ara/tools/weapons/marder308']
from kit import *
from dims import *
import receiver, lower, front, furniture
# too small to be seen on a soldier: their triangles go to the large parts there
SMALL = set('takedown trigger_pin latchpin bandscrew clampscrew stock_screw dovestop qd qd_hg qd_stock catch_rod catch_boss assist_rod assist_pin cover_rod cover_boss cover_eyes cover_ribs cover_catch washer crown gasblock gastube clamp_lug length_wheel selhub magrelease_l lips extension'.split())
def build(m):
    m.node('body'); receiver.upper(m); receiver.cover(m); receiver.bolt(m); receiver.charge(m); lower.frame(m); lower.controls(m)
    front.handguard(m); front.gas(m); front.barrel(m); front.hider(m); furniture.grip_(m); furniture.stock(m); furniture.magazine(m)
    for p in m.pieces:
        unfold(p.obj)
        if p.label.split('.')[0] in SMALL: p.o['tp'] = False
        if p.mat == 'anodised_grey': p.o['color'] = TITAN
    for n, at in dict(sock_optic=(0, slot(0), TOP), sock_rear=(0, slot(-7), TOP), sock_front=(0, slot(45), TOP), sock_canted=(0, slot(10), TOP), sock_muzzle=(0, SHOULDER, B), sock_barrel=(0, SEAT, B), sock_under=(0, 415, ARCA), sock_side=(FLAT, 465, B), sock_stock=(0, PLATE, B), sock_grip=(0, 0, 0),
                      muzzle=(0, MUZZLE, B), ejection=(22, 125, 86), hand_r=(0, 0, 0), hand_l=(0, 340, ARCA - 1), aim=(0, -100, TOP + 38), butt=(0, BUTT, 45)).items(): m.sock(n, at, 'body')
M = Model('marder308', density=7.0, out=os.environ.get('OUT_DIR'))      # OUT_DIR: work in another folder, then move model and textures in place together
def light(write):
    """Soldiers' file: barrel and stock join the body, three draws in all (body, magazine, muzzle)."""
    def go(path, j, name, d, T, tp=False):
        if tp: j = {**j, 'pieces': [{**p, 'node': 'body' if p['node'] in ('std_barrel', 'std_stock') else p['node']} for p in j['pieces']]}
        return write(path, j, name, d, T, tp)
    return go
if __name__ == '__main__':
    from kit import glb, paint; from leanparts import lean; rub = paint.rub
    def calm(*a, **k): k['scr'] = k.get('scr', 1.0) * .4; return rub(*a, **k)      # fewer long scratches
    paint.rub = calm; glb.write = light(glb.write); full = glb.run
    glb.run = lambda m, o: (full(m, o), lean(m, std_muzzle_mesh=.2, std_barrel_mesh=.5, charge_mesh=.5, trigger_mesh=.4, release_mesh=.6, safety_mesh=.6, catch_mesh=.6, std_stock_mesh=2.0, std_magazine_mesh=.8, small=.7, **{'y28-97': .4, 'y183-541': .4})); M.run(build)
