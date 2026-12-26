"""Brecher 12: measures shared by the gun and its parts (mm, gun space: x right, y muzzle, z up, origin in the palm)."""
B = 75.0                    # bore
T = 44.0                    # axis of the magazine tube
TOP = 103.0                 # top of the rail; optics look along TOP + 38
SIGHT = 114.0               # line of the own ghost ring sight
RECV = (-8.0, 212.0)        # receiver
PORT = (121.0, 192.0)       # ejection port
SEAT = 212.0                # sock_barrel: front face of the receiver
SHIELD = (234.0, 568.0)     # heat shield, inside radius 14.3: every barrel has to pass under it
PUMP = (304.0, 500.0)       # fore-end at rest (forward); travel 95 back
YOKE = (586.0, 622.0)       # clamp around barrel (journal radius 11.0) and tube (radius 12.9); carries the front sight and the side rail
SHOULDER = 668.0            # sock_muzzle: thread 668..684, radius 11.3
MUZZLE = 712.0
JOINT = 622.0               # sock_mag: everything of the tube in front of it is std_magazine
STOCK = -60.0               # sock_stock: rear face of the steel collar, centre at z 62
BUTT = -307.0
SLOT = 31.0                 # a rail slot is centred here and every 10.01 mm
WOOD = dict(mat='wood', dirt=0.7, color=(.47, .262, .135), rough=-.11)           # oiled walnut
GUN = dict(mat='blued', color=(.088, .092, .100), rough=.03)                     # worn grey steel of receiver and tang
BLUE = dict(mat='blued', color=(.046, .050, .060), rough=.02)                    # barrel and tube
