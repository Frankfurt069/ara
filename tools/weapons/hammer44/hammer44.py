"""HAMMER 44: large double-action revolver, own design. Swing-out cylinder, slab-sided barrel with ventilated rib and full lug, screwed-on barrel nut, walnut grips.
Run: tools/weapons/kit/run.sh tools/weapons/hammer44/hammer44.py mesh clay       Measures: dims.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dims import *
import frame, front, cylinder, furniture
from kit import paint
def walnut(t, D, col, rough):
    """The kit's wood with the grain along the grip instead of along the bore."""
    tri = t.tri; t.tri = lambda name, *a, **k: tri(name, *a, **({**k, 'along': 'z'} if name == 'wood' else k)); paint.wood(t, D, col, rough); del t.tri
paint.MAT['wood'] = (walnut, *paint.MAT['wood'][1:])
def nodes(m):
    n = m.node; n('body'); n('crane', (PX, WIN, PZ), 'body'); n('cylinder', (0, 50, A), 'crane'); n('ejector', (0, CY0, A), 'cylinder', moves=True); n('rounds', (0, CY0, A), 'cylinder', moves=True); n('bullets', (0, CY0, A), 'rounds', moves=True)
    n('hammer', (0, *HAM), 'body'); n('trigger', (0, *TRIG), 'body'); n('release', (-W, 0, 61.5), 'body', moves=True); n('sight', (0, 0, TOP), 'body'); n('std_optic', (0, 48, TOP), 'body'); n('std_barrel', (0, FRONT, B), 'body'); n('std_muzzle', (0, SHOULDER, B), 'body')
    for k, at in dict(sock_optic=(0, 48, TOP), sock_rear=(0, 0, TOP), sock_front=(0, 180, TOP), sock_canted=(0, 60, TOP), sock_muzzle=(0, SHOULDER, B), sock_barrel=(0, FRONT, B), sock_under=(0, 126, 52.2), sock_stock=(0, -36, 47), sock_grip=(0, 0, 0), muzzle=(0, MUZZLE, B), ejection=(-31, 20, 38), aim=(0, -300, AIM), butt=(0, -38, 10)).items(): m.sock(k, at, 'body')
    m.sock('sock_side', (0, 126, 52.2), 'body', rot('Z', 0)); m.sock('sock_mag', (0, CY0, A), 'cylinder'); m.sock('hand_r', (0, 0, 0), 'body', rot('Y', 90)); m.sock('hand_l', (-19, 12, -10), 'body', rot('Y', -90))
def build(m):
    nodes(m); frame.frame(m); frame.crane(m); frame.latch(m); front.barrel(m); front.nut_(m); cylinder.cylinder(m); cylinder.ejector(m); cylinder.rounds(m); furniture.grips(m); furniture.hammer(m); furniture.trigger_(m); furniture.sights(m); furniture.strap(m)
M = Model('hammer44', density=9)
if __name__ == '__main__': M.run(build)
