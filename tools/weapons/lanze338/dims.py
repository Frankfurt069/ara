"""Lanze 338: measures shared by the gun and its parts (mm, gun space: x right, y muzzle, z up, origin in the palm)."""
import math
B = 80.0                    # bore
TOP = 116.5                 # top of the rail; line of sight = TOP + 38
P = 10.01                   # rail pitch; a slot is centred on y = 50 and on every pitch from there
slot = lambda k: 50 + k * P
RECV = (-6.0, 246.0)        # receiver (steel)
PORT = (106.0, 208.0)       # ejection port
BREECH = 212.0              # face of the closed bolt
SEAT = 246.0                # sock_barrel: the barrel leaves the receiver here
FORE = (249.0, 516.0)       # handguard, inside clear radius 22 round the bore
ARCA = 43.8                 # lower face of the dovetail = sock_under
SHOULDER = 800.0            # sock_muzzle: barrel shoulder, thread 800..817, radius 9
MUZZLE = 890.0              # front of the standard brake
MAG = (0, 155.0, 40)        # pivot of the magazine; body 30 x 100, y 105..205
HINGE = -60.0               # sock_stock: everything behind belongs to std_stock
SX, SZ = -15.5, 48.0        # hinge pin (vertical) and its middle height
BUTT = -314.0
STROKE = 118.0              # travel of the bolt; it turns 60 degrees (node `charge`) before it slides (node `bolt`)
OLIVE = (.105, .100, .062)  # coat of chassis and handguard, linear
BLK = (.022, .0225, .024)   # polymer and rubber
GREY = (.040, .041, .042)
def bevel(o, *a, **k):
    """The kit's bevel; a warning names the line that asked for it."""
    import io, sys, contextlib; from kit import geo
    s = io.StringIO()
    with contextlib.redirect_stdout(s): o = geo.bevel(o, *a, **k)
    if s.getvalue(): f = sys._getframe(1); print(f'{f.f_code.co_filename.split("/")[-1]}:{f.f_lineno} {s.getvalue().strip()[:80]}', flush=True)
    return o
def bevel_at(o, w, region, seg=2, ang=35):
    """Bevel only the edges whose middle lies in region(x, y, z): for openings cut after the outside is finished."""
    return bevel(o, w, seg, ang, only=lambda e: region(*((e.verts[0].co + e.verts[1].co) / 2)))
