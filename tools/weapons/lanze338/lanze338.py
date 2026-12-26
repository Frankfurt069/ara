"""Lanze 338: heavy bolt-action precision rifle. Three-lug bolt with a 60 degree throw, steel receiver in an aluminium chassis, free-floating fluted barrel,
three-chamber brake, folding stock with adjustable cheek rest and butt. Run: tools/weapons/kit/run.sh tools/weapons/lanze338/lanze338.py [steps]"""
import sys; sys.path[:0] = ['/home/user/ara/tools/weapons', '/home/user/ara/tools/weapons/lanze338']
from kit import *
from dims import *
import action, front, chassis, furniture
def build(m):
    m.node('body'); m.node('bolt', (0, 0, B), 'body'); m.node('charge', (0, 0, B), 'bolt')
    action.receiver(m); action.top_rail(m); action.bolt(m); action.shroud(m)
    front.handguard(m); front.barrel(m); front.brake(m)
    chassis.body(m); chassis.controls(m); chassis.grip_(m)
    furniture.stock(m); furniture.magazine(m)
    for n, at in dict(sock_optic=(0, slot(0), TOP), sock_rear=(0, slot(-4), TOP), sock_front=(0, slot(45), TOP), sock_canted=(0, slot(21), TOP), sock_muzzle=(0, SHOULDER, B), sock_barrel=(0, SEAT, B), sock_under=(0, 462, ARCA), sock_side=(35.4, 420, B), sock_stock=(0, HINGE, SZ), sock_grip=(0, 0, 0),
                      muzzle=(0, MUZZLE, B), ejection=(19, 157, 86), hand_r=(0, 0, 0), hand_l=(0, 318, ARCA), aim=(0, -100, TOP + 38), butt=(0, BUTT, 30)).items(): m.sock(n, at, 'body')
M = Model('lanze338', density=7.0)
if __name__ == '__main__': M.run(build)
