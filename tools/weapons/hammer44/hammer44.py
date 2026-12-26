"""HAMMER 44: large double-action revolver, own design. Swing-out cylinder, slab-sided barrel with ventilated rib and full lug, screwed-on barrel nut, walnut grips.
Run: tools/weapons/kit/run.sh tools/weapons/hammer44/hammer44.py mesh clay       Measures: dims.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dims import *
import frame, front, cylinder, furniture
from kit import paint
def walnut(t, D, col, rough):
    """The kit's wood with the grain along the grip instead of along the bore."""
    tri = t.tri; t.tri = lambda name, *a, **k: tri(name, *a, **({**k, 'along': 'z'} if name == 'wood' else k)); paint.wood(t, D, col, rough); del t.tri
def stainless(t, D, col, rough):
    """Brushed stainless steel: darker and cleaner than the kit's steel, polished on edges, oily finger marks, soft grime in corners."""
    ss = paint.ss; t.tri('grain', slope=0.45); b = paint.tools(t, D, 1.5); t.col[:] = 0.58 * col * (0.88 + 0.14 * t.soft + 0.08 * t.fine + 9 * b)[:, None]; t.rough[:] = rough + 0.06 * (t.blotch - 0.5); t.metal[:] = 1; paint.handling(t, 1.0)
    st = ss(0.45, 1.0, (1 - t.cav) * 0.95 + 0.25 * t.soft + 0.15 * (t.blotch - 0.5)); t.col *= (1 - 0.6 * st[:, None] * paint.C(.85, .95, 1.05)); t.rough += 0.16 * st; pol = ss(0.12, 0.9, t.edge * t.wear); t.rough -= 0.09 * pol; t.col *= (1 + 0.28 * pol)[:, None]; hair = ss(0.35, 0.9, t.scr); t.rough += 0.10 * hair; t.col *= (1 + 0.10 * hair)[:, None]; t.bare = np.ones(len(t.p), 'f4')
paint.MAT['stainless'] = (stainless, paint.C(.335, .328, .318), .27); paint.METALS_IRON += ('stainless',)
paint.MAT['wood'] = (walnut, *paint.MAT['wood'][1:])
bright = paint.MAT['steel']
def steel(t, D, col, rough): bright[0](t, D, col, rough); t.col *= 0.62      # sunlit bright steel turns white in the game otherwise
paint.MAT['steel'] = (steel, *bright[1:])
def nodes(m):
    n = m.node; n('body'); n('crane', (PX, WIN, PZ), 'body'); n('cylinder', (0, 50, A), 'crane'); n('ejector', (0, CY0, A), 'cylinder', moves=True); n('rounds', (0, CY0, A), 'cylinder', moves=True); n('bullets', (0, CY0, A), 'rounds', moves=True)
    n('hammer', (0, *HAM), 'body'); n('trigger', (0, *TRIG), 'body'); n('release', (-W, 0, 61.5), 'body', moves=True); n('sight', (0, 0, TOP), 'body'); n('std_optic', (0, 48, TOP), 'body'); n('std_barrel', (0, FRONT, B), 'body'); n('std_muzzle', (0, SHOULDER, B), 'body')
    for k, at in dict(sock_optic=(0, 48, TOP), sock_rear=(0, 0, TOP), sock_front=(0, 180, TOP), sock_canted=(0, 60, TOP), sock_muzzle=(0, SHOULDER, B), sock_barrel=(0, FRONT, B), sock_under=(0, 126, 52.2), sock_stock=(0, -36, 47), sock_grip=(0, 0, 0), muzzle=(0, MUZZLE, B), ejection=(-31, 20, 38), aim=(0, -300, AIM), butt=(0, -38, 10)).items(): m.sock(k, at, 'body')
    m.sock('sock_side', (0, 126, 52.2), 'body', rot('Z', 0)); m.sock('sock_mag', (0, CY0, A), 'cylinder'); m.sock('hand_r', (0, 0, 0), 'body', rot('Y', 90)); m.sock('hand_l', (-19, 12, -10), 'body', rot('Y', -90))
def build(m):
    nodes(m); frame.frame(m); frame.crane(m); frame.latch(m); front.barrel(m); front.nut_(m); cylinder.cylinder(m); cylinder.ejector(m); cylinder.rounds(m); furniture.grips(m); furniture.hammer(m); furniture.trigger_(m); furniture.sights(m); furniture.strap(m)
M = Model('hammer44', density=9, out=os.environ.get('OUT_DIR'))        # OUT_DIR: work in another folder, then move model and textures in place together
if __name__ == '__main__':
    from kit import glb; from leanparts import lean, lean_tp; full = glb.run      # what the eye is close to stays rounder
    glb.run = lambda m, o: (full(m, o), lean(m, sight_mesh=.5, cylinder_mesh=.6, std_muzzle_mesh=.4, std_barrel_mesh=.7, hammer_mesh=.7, small=.4, **{'y-60-23': .4}), lean_tp(m, 5900, **{'y-60-23': .35})); M.run(build)
