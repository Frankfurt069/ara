"""Falk 7: measures shared by the gun and its parts (mm, gun space: x right, y muzzle, z up, origin in the palm)."""
B = 85.0                    # bore
TOP = 116.5                 # top of the rail; line of sight = TOP + 38
P = 10.01                   # rail pitch; a slot is centred on y = 60 and on every pitch from there
slot = lambda k: 60 + k * P
RECV = (-35.5, 159.6)       # upper receiver
HG = (160.6, 490.0)         # handguard
TOWER = (-52.0, -36.0)      # rear ring of the lower receiver
PLATE = -55.5               # back of the end plate = sock_stock; everything behind belongs to std_stock
SEAT = 161.0                # sock_barrel: the barrel leaves the receiver here
GAS = (384.0, 410.0)        # gas block on the barrel, journal radius 9.6. kurz/lang must keep it
SHOULDER = 550.0            # sock_muzzle: barrel shoulder, thread 550..565.5, radius 6.35
MUZZLE = 600.0              # front of the standard flash hider
BUTT = -286.0
MAG = (0, 122.5, 40)        # pivot of the magazine: middle of the well
TUBE_R = 14.8               # buffer tube
TAN = (.150, .111, .063)    # coat of the handguard, linear
TANP = (.118, .089, .054)   # matching polymer
BLK = (.022, .0225, .024)
from leanparts import *          # bevel, bevel_at, pin, qd, screw, rail with few triangles
def split(o, *preds):
    """Take faces out of an object, one new object per pred(centre, normal): inside walls and hidden sides get their own, lower texel density. Returns [rest, first, second ...]."""
    import bmesh; from kit import geo; out = []
    for p in preds:
        bm = bmesh.new(); bm.from_mesh(o.data); b2 = bm.copy(); bm.normal_update(); b2.normal_update()
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if p(f.calc_center_median(), f.normal)], context='FACES'); bmesh.ops.delete(b2, geom=[f for f in b2.faces if not p(f.calc_center_median(), f.normal)], context='FACES')
        bm.to_mesh(o.data); bm.free(); out.append(geo.obj(b2, fix=False))
    return [o] + out
