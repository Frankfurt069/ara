"""Natter 57: compact personal defence weapon, 5.7x28. Magazine flat on top under a metal bridge, bolt behind the grip, cases fall out underneath, folding front grip.
Own design on the mechanics of that type. Run: tools/weapons/kit/run.sh tools/weapons/natter57/natter57.py [steps]"""
import sys; sys.path[:0] = ['/home/user/ara/tools/weapons', '/home/user/ara/tools/weapons/natter57']
from kit import *
from dims import *
import chassis, upper, magazine
def build(m):
    m.node('body'); chassis.shell(m); chassis.grip_(m); chassis.controls(m); chassis.pad(m); chassis.bolt(m); chassis.foregrip(m)
    upper.body(m); upper.charge(m); upper.barrel(m); upper.hider(m); magazine.magazine(m)
    for n, at in dict(sock_optic=(0, slot(0), TOP), sock_rear=(0, slot(-6), TOP), sock_front=(0, slot(6), TOP), sock_canted=(0, slot(5), TOP), sock_muzzle=(0, SHOULDER, B), sock_barrel=(0, SEAT, B), sock_under=(0, 100, 33), sock_side=(34.4, 105, 97.4), sock_stock=(0, -262, B), sock_grip=(0, 0, 0),
                      muzzle=(0, MUZZLE, B), ejection=(0, -151, 24), hand_r=(0, 0, 0), aim=(0, -100, TOP + 38), butt=(0, BUTT, 45)).items(): m.sock(n, at, 'body')
    m.sock('hand_l', (0, 121.5, -12), 'foregrip')
M = Model('natter57', density=7.0)
def light(write):
    """First person: without the closed magazine. Soldiers: barrel, front grip and flash hider join the body as far as attachments allow."""
    def go(path, j, name, d, T, tp=False):
        pc = [dict(p) for p in j['pieces']]
        for p in pc:
            if not tp and p['node'] == 'tp_mag': p['file'] = '-'
            if tp and p['node'] in ('tp_mag', 'std_magazine', 'follower', 'rounds'): p['node'] = 'magazine'
            if tp and p['node'] == 'std_barrel': p['node'] = 'body'
        return write(path, {**j, 'pieces': pc}, name, d, T, tp)
    return go
def even(load):
    """The chassis is cut into four pieces for the texture; they share one place in the grain, or the cuts would show."""
    def go(m, j): D = load(m, j); k = [p['i'] for p in j['pieces'] if p['label'].startswith('chassis_') and p['label'] != 'chassis_in']; D['off'][k] = D['off'][k[0]]; return D
    return go
if __name__ == '__main__':
    from kit import glb, paint; paint.load = even(paint.load); glb.write = light(glb.write); M.run(build)
